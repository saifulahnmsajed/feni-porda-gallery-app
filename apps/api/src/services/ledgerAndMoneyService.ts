import crypto from 'node:crypto';
import {
  dailyCashSchema,
  getDhakaDateString,
  getDhakaDayBoundsUtc,
  ledgerSettleSchema,
  manualLedgerSchema,
  moneyTxSchema,
  type DailyCashSession,
  type DashboardSummary,
  type LedgerEntry,
  type MoneyAccount,
  type MoneyTransaction,
  type UserProfile,
} from '@feni/shared';
import { getDb, withTransaction } from '../db/connection.js';
import { ServiceError } from './orderService.js';
import { listPurchases } from './inventoryAndPosService.js';

export function listLedgerEntries(ledgerType?: 'receivable' | 'payable'): LedgerEntry[] {
  const db = getDb();
  const rows = (
    ledgerType
      ? db.prepare('SELECT * FROM ledger_entries WHERE ledger_type = ? ORDER BY entry_date DESC, created_at DESC').all(ledgerType)
      : db.prepare('SELECT * FROM ledger_entries ORDER BY entry_date DESC, created_at DESC').all()
  ) as any[];

  const settlements = db
    .prepare('SELECT * FROM ledger_settlements ORDER BY settlement_date DESC, created_at DESC')
    .all() as any[];

  const map = new Map<string, any[]>();
  for (const s of settlements) {
    const arr = map.get(s.ledger_entry_id) ?? [];
    arr.push({
      id: s.id,
      ledgerEntryId: s.ledger_entry_id,
      amount: Number(s.amount),
      paymentMethod: s.payment_method,
      accountType: s.account_type,
      reference: s.reference,
      note: s.note,
      isReversal: Boolean(s.is_reversal),
      reversedSettlementId: s.reversed_settlement_id,
      settlementDate: s.settlement_date,
      staffName: s.staff_name,
      createdAt: s.created_at,
    });
    map.set(s.ledger_entry_id, arr);
  }

  return rows.map((r) => ({
    id: r.id,
    ledgerType: r.ledger_type,
    partyName: r.party_name,
    partyPhone: r.party_phone,
    sourceType: r.source_type,
    sourceId: r.source_id,
    sourceRef: r.source_ref,
    originalAmount: Number(r.original_amount),
    settledAmount: Number(r.settled_amount),
    outstandingAmount: Number(r.outstanding_amount),
    status: r.status,
    entryDate: r.entry_date,
    note: r.note,
    settlements: map.get(r.id) ?? [],
    createdAt: r.created_at,
  }));
}

export function createManualLedgerEntry(rawBody: unknown, staff: UserProfile): LedgerEntry {
  const parsed = manualLedgerSchema.safeParse(rawBody);
  if (!parsed.success) {
    throw new ServiceError(parsed.error.issues[0]?.message || 'Invalid ledger input', 400);
  }
  const input = parsed.data;
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  const db = getDb();
  db.prepare(`
    INSERT INTO ledger_entries (
      id, ledger_type, party_name, party_phone, source_type, source_id, source_ref,
      original_amount, settled_amount, outstanding_amount, status, entry_date, note, staff_id, created_at
    ) VALUES (?, ?, ?, ?, ?, NULL, ?, ?, 0, ?, 'open', ?, ?, ?, ?)
  `).run(
    id,
    input.ledgerType,
    input.partyName,
    input.partyPhone || null,
    input.sourceType,
    `MAN-${id.slice(0, 6).toUpperCase()}`,
    input.amount,
    input.amount,
    input.entryDate,
    input.note || null,
    staff.id,
    now,
  );

  return listLedgerEntries().find((e) => e.id === id)!;
}

export function settleLedgerEntry(entryId: string, rawBody: unknown, staff: UserProfile): LedgerEntry {
  const parsed = ledgerSettleSchema.safeParse(rawBody);
  if (!parsed.success) {
    throw new ServiceError(parsed.error.issues[0]?.message || 'Invalid settlement input', 400);
  }
  const input = parsed.data;

  return withTransaction((db) => {
    const entry = db.prepare('SELECT * FROM ledger_entries WHERE id = ?').get(entryId) as any;
    if (!entry) throw new ServiceError('বকেয়া এন্ট্রি পাওয়া যায়নি', 404);

    const outstanding = Number(entry.outstanding_amount);
    if (outstanding <= 0) {
      throw new ServiceError('এই হিসাবটি ইতিমধ্যে সম্পূর্ণ পরিশোধিত', 400);
    }
    if (input.amount > outstanding) {
      throw new ServiceError(
        `জমা/পরিশোধের পরিমাণ বকেয়া (${outstanding} টাকা) এর চেয়ে বেশি হতে পারবে না`,
        400,
      );
    }

    const now = new Date().toISOString();
    const newSettled = Number(entry.settled_amount) + input.amount;
    const newOutstanding = outstanding - input.amount;
    const newStatus = newOutstanding === 0 ? 'settled' : 'partial';

    db.prepare(`
      UPDATE ledger_entries
      SET settled_amount = ?, outstanding_amount = ?, status = ?
      WHERE id = ?
    `).run(newSettled, newOutstanding, newStatus, entryId);

    const settlementId = crypto.randomUUID();
    db.prepare(`
      INSERT INTO ledger_settlements (
        id, ledger_entry_id, amount, payment_method, account_type, reference, note,
        is_reversal, settlement_date, staff_id, staff_name, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?)
    `).run(
      settlementId,
      entryId,
      input.amount,
      input.paymentMethod,
      input.accountType,
      input.reference || null,
      input.note || null,
      input.settlementDate,
      staff.id,
      staff.name,
      now,
    );

    const isReceivable = entry.ledger_type === 'receivable';
    const delta = isReceivable ? input.amount : -input.amount;
    const txType = isReceivable ? 'due_collection' : 'supplier_settlement';
    const direction = isReceivable ? 'in' : 'out';

    db.prepare('UPDATE money_accounts SET balance = balance + ?, updated_at = ? WHERE account_type = ?').run(
      delta,
      now,
      input.accountType,
    );

    db.prepare(`
      INSERT INTO money_transactions (
        id, tx_type, account_type, amount, direction, category, description,
        reference_type, reference_id, tx_date, staff_id, staff_name, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'ledger_settlement', ?, ?, ?, ?, ?)
    `).run(
      crypto.randomUUID(),
      txType,
      input.accountType,
      input.amount,
      direction,
      isReceivable ? 'Due Collection' : 'Supplier Settlement',
      `${isReceivable ? 'বাকি আদায়' : 'সরবরাহকারী পরিশোধ'}: ${entry.party_name}${input.reference ? ` (${input.reference})` : ''}`,
      settlementId,
      input.settlementDate,
      staff.id,
      staff.name,
      now,
    );

    return listLedgerEntries().find((e) => e.id === entryId)!;
  });
}

export function reverseLedgerSettlement(
  entryId: string,
  settlementId: string,
  reason: string,
  staff: UserProfile,
): LedgerEntry {
  if (!reason || reason.trim().length < 3) {
    throw new ServiceError('রিভার্স করার কারণ লিখুন', 400);
  }
  return withTransaction((db) => {
    const entry = db.prepare('SELECT * FROM ledger_entries WHERE id = ?').get(entryId) as any;
    if (!entry) throw new ServiceError('বকেয়া এন্ট্রি পাওয়া যায়নি', 404);

    const orig = db
      .prepare('SELECT * FROM ledger_settlements WHERE id = ? AND ledger_entry_id = ?')
      .get(settlementId, entryId) as any;
    if (!orig) throw new ServiceError('লেনদেন পাওয়া যায়নি', 404);
    if (orig.is_reversal) throw new ServiceError('রিভার্সাল এন্ট্রি আবার রিভার্স করা যাবে না', 400);

    const alreadyReversed = db
      .prepare('SELECT id FROM ledger_settlements WHERE reversed_settlement_id = ?')
      .get(settlementId);
    if (alreadyReversed) {
      throw new ServiceError('এই লেনদেনটি ইতিমধ্যে রিভার্স করা হয়েছে', 409);
    }

    const amount = Number(orig.amount);
    const now = new Date().toISOString();
    const todayDhaka = getDhakaDateString();

    const newSettled = Math.max(0, Number(entry.settled_amount) - amount);
    const newOutstanding = Math.min(Number(entry.original_amount), Number(entry.outstanding_amount) + amount);
    const newStatus = newSettled === 0 ? 'open' : 'partial';

    db.prepare(`
      UPDATE ledger_entries
      SET settled_amount = ?, outstanding_amount = ?, status = ?
      WHERE id = ?
    `).run(newSettled, newOutstanding, newStatus, entryId);

    const revId = crypto.randomUUID();
    db.prepare(`
      INSERT INTO ledger_settlements (
        id, ledger_entry_id, amount, payment_method, account_type, reference, note,
        is_reversal, reversed_settlement_id, settlement_date, staff_id, staff_name, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?)
    `).run(
      revId,
      entryId,
      -amount,
      orig.payment_method,
      orig.account_type,
      orig.reference,
      `Reversal: ${reason.trim()}`,
      settlementId,
      todayDhaka,
      staff.id,
      staff.name,
      now,
    );

    const isReceivable = entry.ledger_type === 'receivable';
    const delta = isReceivable ? -amount : amount;
    db.prepare('UPDATE money_accounts SET balance = balance + ?, updated_at = ? WHERE account_type = ?').run(
      delta,
      now,
      orig.account_type,
    );

    db.prepare(`
      INSERT INTO money_transactions (
        id, tx_type, account_type, amount, direction, category, description,
        reference_type, reference_id, tx_date, staff_id, staff_name, created_at
      ) VALUES (?, 'refund', ?, ?, ?, 'Ledger Reversal', ?, 'ledger_settlement_reversal', ?, ?, ?, ?, ?)
    `).run(
      crypto.randomUUID(),
      orig.account_type,
      amount,
      isReceivable ? 'out' : 'in',
      `বকেয়া এন্ট্রি সংশোধন/রিভার্সাল (${entry.party_name}): ${reason.trim()}`,
      revId,
      todayDhaka,
      staff.id,
      staff.name,
      now,
    );

    return listLedgerEntries().find((e) => e.id === entryId)!;
  });
}

export function getMoneyOverview(fromDate?: string, toDate?: string): {
  accounts: MoneyAccount[];
  transactions: MoneyTransaction[];
  dailyCashSessions: DailyCashSession[];
} {
  const db = getDb();
  const accounts = db.prepare('SELECT * FROM money_accounts').all().map((a: any) => ({
    accountType: a.account_type,
    labelBn: a.label_bn,
    labelEn: a.label_en,
    balance: Number(a.balance),
    updatedAt: a.updated_at,
  }));

  const txConds: string[] = [];
  const txArgs: any[] = [];
  if (fromDate) {
    txConds.push('tx_date >= ?');
    txArgs.push(fromDate);
  }
  if (toDate) {
    txConds.push('tx_date <= ?');
    txArgs.push(toDate);
  }
  const where = txConds.length ? `WHERE ${txConds.join(' AND ')}` : '';
  const transactions = db
    .prepare(`SELECT * FROM money_transactions ${where} ORDER BY tx_date DESC, created_at DESC`)
    .all(...txArgs)
    .map((t: any) => ({
      id: t.id,
      txType: t.tx_type,
      accountType: t.account_type,
      relatedAccountType: t.related_account_type,
      amount: Number(t.amount),
      direction: t.direction,
      category: t.category,
      description: t.description,
      referenceType: t.reference_type,
      referenceId: t.reference_id,
      txDate: t.tx_date,
      staffName: t.staff_name,
      createdAt: t.created_at,
    }));

  const dailyCashSessions = db
    .prepare('SELECT * FROM daily_cash_sessions ORDER BY session_date DESC LIMIT 30')
    .all()
    .map((s: any) => ({
      id: s.id,
      sessionDate: s.session_date,
      openingCash: Number(s.opening_cash),
      closingCash: s.closing_cash !== null ? Number(s.closing_cash) : null,
      expectedClosingCash: s.expected_closing_cash !== null ? Number(s.expected_closing_cash) : null,
      note: s.note,
      openedByName: s.opened_by_name,
      closedByName: s.closed_by_name,
      closedAt: s.closed_at,
    }));

  return { accounts, transactions, dailyCashSessions };
}

export function recordMoneyTransaction(rawBody: unknown, staff: UserProfile): MoneyTransaction {
  const parsed = moneyTxSchema.safeParse(rawBody);
  if (!parsed.success) {
    throw new ServiceError(parsed.error.issues[0]?.message || 'Invalid transaction', 400);
  }
  const input = parsed.data;
  const now = new Date().toISOString();

  return withTransaction((db) => {
    if (input.txType === 'transfer') {
      if (!input.toAccountType || input.toAccountType === input.accountType) {
        throw new ServiceError('ট্রান্সফারের জন্য ভিন্ন গন্তব্য অ্যাকাউন্ট নির্বাচন করুন', 400);
      }
      const outId = crypto.randomUUID();
      const inId = crypto.randomUUID();
      db.prepare('UPDATE money_accounts SET balance = balance - ?, updated_at = ? WHERE account_type = ?').run(
        input.amount,
        now,
        input.accountType,
      );
      db.prepare('UPDATE money_accounts SET balance = balance + ?, updated_at = ? WHERE account_type = ?').run(
        input.amount,
        now,
        input.toAccountType,
      );

      db.prepare(`
        INSERT INTO money_transactions (
          id, tx_type, account_type, related_account_type, amount, direction,
          category, description, tx_date, staff_id, staff_name, created_at
        ) VALUES (?, 'transfer_out', ?, ?, ?, 'out', ?, ?, ?, ?, ?, ?)
      `).run(
        outId,
        input.accountType,
        input.toAccountType,
        input.amount,
        input.category,
        `${input.description} (হস্তান্তর: ${input.accountType} -> ${input.toAccountType})`,
        input.txDate,
        staff.id,
        staff.name,
        now,
      );

      db.prepare(`
        INSERT INTO money_transactions (
          id, tx_type, account_type, related_account_type, amount, direction,
          category, description, tx_date, staff_id, staff_name, created_at
        ) VALUES (?, 'transfer_in', ?, ?, ?, 'in', ?, ?, ?, ?, ?, ?)
      `).run(
        inId,
        input.toAccountType,
        input.accountType,
        input.amount,
        input.category,
        `${input.description} (গ্রহণ: ${input.accountType} -> ${input.toAccountType})`,
        input.txDate,
        staff.id,
        staff.name,
        now,
      );

      return getMoneyOverview().transactions.find((t) => t.id === outId)!;
    }

    const direction = input.txType === 'income' ? 'in' : 'out';
    const delta = direction === 'in' ? input.amount : -input.amount;
    const id = crypto.randomUUID();

    db.prepare('UPDATE money_accounts SET balance = balance + ?, updated_at = ? WHERE account_type = ?').run(
      delta,
      now,
      input.accountType,
    );

    db.prepare(`
      INSERT INTO money_transactions (
        id, tx_type, account_type, amount, direction,
        category, description, tx_date, staff_id, staff_name, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      input.txType,
      input.accountType,
      input.amount,
      direction,
      input.category,
      input.description,
      input.txDate,
      staff.id,
      staff.name,
      now,
    );

    return getMoneyOverview().transactions.find((t) => t.id === id)!;
  });
}

export function submitDailyCash(rawBody: unknown, staff: UserProfile): DailyCashSession {
  const parsed = dailyCashSchema.safeParse(rawBody);
  if (!parsed.success) {
    throw new ServiceError(parsed.error.issues[0]?.message || 'Invalid daily cash payload', 400);
  }
  const input = parsed.data;
  const db = getDb();

  if (input.action === 'open') {
    const existing = db
      .prepare('SELECT id FROM daily_cash_sessions WHERE session_date = ?')
      .get(input.sessionDate);
    if (existing) {
      throw new ServiceError(`${input.sessionDate} তারিখের প্রারম্ভিক ক্যাশ ইতিমধ্যে খোলা হয়েছে`, 409);
    }
    const id = crypto.randomUUID();
    db.prepare(`
      INSERT INTO daily_cash_sessions (id, session_date, opening_cash, note, opened_by, opened_by_name)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(id, input.sessionDate, input.amount, input.note || null, staff.id, staff.name);
  } else {
    const existing = db
      .prepare('SELECT * FROM daily_cash_sessions WHERE session_date = ?')
      .get(input.sessionDate) as any;
    if (!existing) {
      throw new ServiceError(`${input.sessionDate} তারিখের প্রারম্ভিক ক্যাশ পাওয়া যায়নি`, 404);
    }
    const cashTxNet = db
      .prepare(`
        SELECT COALESCE(SUM(CASE WHEN direction = 'in' THEN amount ELSE -amount END), 0) as net
        FROM money_transactions
        WHERE account_type = 'cash' AND tx_date = ?
      `)
      .get(input.sessionDate) as { net: number };
    const expectedClosing = Number(existing.opening_cash) + Number(cashTxNet.net || 0);
    db.prepare(`
      UPDATE daily_cash_sessions
      SET closing_cash = ?, expected_closing_cash = ?, note = COALESCE(?, note), closed_by = ?, closed_by_name = ?, closed_at = ?
      WHERE id = ?
    `).run(
      input.amount,
      expectedClosing,
      input.note || null,
      staff.id,
      staff.name,
      new Date().toISOString(),
      existing.id,
    );
  }

  return getMoneyOverview().dailyCashSessions.find((s) => s.sessionDate === input.sessionDate)!;
}

export function getDashboardSummary(fromDate?: string, toDate?: string): DashboardSummary {
  const db = getDb();
  const today = getDhakaDateString();
  const from = fromDate || '2020-01-01';
  const to = toDate || today;

  const { startIso } = getDhakaDayBoundsUtc(from);
  const { endIso } = getDhakaDayBoundsUtc(to);

  // Accepted/packed/shipped/delivered online sales in Dhaka date range
  const onlineAgg = db
    .prepare(`
      SELECT
        COALESCE(SUM(total_amount), 0) as total,
        COUNT(*) as cnt
      FROM online_orders
      WHERE status IN ('accepted', 'packed', 'shipped', 'delivered')
        AND created_at >= ? AND created_at <= ?
    `)
    .get(startIso, endIso) as { total: number; cnt: number };

  const pendingAgg = db
    .prepare("SELECT COUNT(*) as cnt FROM online_orders WHERE status = 'pending'")
    .get() as { cnt: number };

  const posAgg = db
    .prepare(`
      SELECT COALESCE(SUM(total_amount), 0) as total, COUNT(*) as cnt
      FROM pos_sales
      WHERE created_at >= ? AND created_at <= ?
    `)
    .get(startIso, endIso) as { total: number; cnt: number };

  // Gross Profit: (revenue - unit_cost_at_sale * qty) on accepted/fulfilled online items + POS items
  const onlineCogs = db
    .prepare(`
      SELECT COALESCE(SUM(oi.qty * oi.unit_cost_at_sale), 0) as cogs,
             COALESCE(SUM(oi.line_total), 0) as rev
      FROM order_items oi
      JOIN online_orders o ON o.id = oi.order_id
      WHERE o.status IN ('accepted', 'packed', 'shipped', 'delivered')
        AND o.created_at >= ? AND o.created_at <= ?
    `)
    .get(startIso, endIso) as { cogs: number; rev: number };

  const posCogs = db
    .prepare(`
      SELECT COALESCE(SUM(psi.qty * psi.unit_cost_at_sale), 0) as cogs,
             COALESCE(SUM(psi.line_total), 0) as rev,
             COALESCE(SUM(ps.discount), 0) as disc
      FROM pos_sale_items psi
      JOIN pos_sales ps ON ps.id = psi.pos_sale_id
      WHERE ps.created_at >= ? AND ps.created_at <= ?
    `)
    .get(startIso, endIso) as { cogs: number; rev: number; disc: number };

  // Notice: subtract POS discount once per sale! Wait: posCogs joined pos_sale_items so SUM(ps.discount) would multiply by item count if summed there!
  const posDiscountRow = db
    .prepare(`
      SELECT COALESCE(SUM(discount), 0) as disc
      FROM pos_sales
      WHERE created_at >= ? AND created_at <= ?
    `)
    .get(startIso, endIso) as { disc: number };

  const grossProfit =
    Number(onlineCogs.rev) -
    Number(onlineCogs.cogs) +
    (Number(posCogs.rev) - Number(posDiscountRow.disc) - Number(posCogs.cogs));

  // Cash collected in range (excluding transfers!)
  const cashCollectedRow = db
    .prepare(`
      SELECT COALESCE(SUM(amount), 0) as total
      FROM money_transactions
      WHERE direction = 'in'
        AND tx_type IN ('sale', 'due_collection', 'income')
        AND tx_date >= ? AND tx_date <= ?
    `)
    .get(from, to) as { total: number };

  const expensesRow = db
    .prepare(`
      SELECT COALESCE(SUM(amount), 0) as total
      FROM money_transactions
      WHERE direction = 'out' AND tx_type = 'expense' AND tx_date >= ? AND tx_date <= ?
    `)
    .get(from, to) as { total: number };

  const purchasesRow = db
    .prepare(`
      SELECT COALESCE(SUM(total_amount), 0) as total
      FROM purchases
      WHERE purchase_date >= ? AND purchase_date <= ?
    `)
    .get(from, to) as { total: number };

  const recRow = db
    .prepare("SELECT COALESCE(SUM(outstanding_amount), 0) as total FROM ledger_entries WHERE ledger_type = 'receivable' AND status <> 'reversed'")
    .get() as { total: number };

  const payRow = db
    .prepare("SELECT COALESCE(SUM(outstanding_amount), 0) as total FROM ledger_entries WHERE ledger_type = 'payable' AND status <> 'reversed'")
    .get() as { total: number };

  const invRow = db
    .prepare('SELECT COALESCE(SUM(stock_qty * purchase_cost), 0) as val FROM product_variants WHERE is_active = 1')
    .get() as { val: number };

  const lowStockRow = db
    .prepare('SELECT COUNT(*) as cnt FROM product_variants WHERE is_active = 1 AND stock_qty > 0 AND stock_qty <= low_stock_threshold')
    .get() as { cnt: number };

  const outOfStockRow = db
    .prepare('SELECT COUNT(*) as cnt FROM product_variants WHERE is_active = 1 AND stock_qty = 0')
    .get() as { cnt: number };

  const { accounts } = getMoneyOverview();

  return {
    fromDate: from,
    toDate: to,
    totalSales: Number(onlineAgg.total) + Number(posAgg.total),
    onlineSales: Number(onlineAgg.total),
    posSalesTotal: Number(posAgg.total),
    cashCollected: Number(cashCollectedRow.total),
    grossProfit: Number(grossProfit.toFixed(2)),
    customerReceivables: Number(recRow.total),
    supplierPayables: Number(payRow.total),
    inventoryValueAtCost: Number(invRow.val),
    onlineOrdersCount: Number(onlineAgg.cnt),
    pendingOrdersCount: Number(pendingAgg.cnt),
    posSalesCount: Number(posAgg.cnt),
    lowStockCount: Number(lowStockRow.cnt),
    outOfStockCount: Number(outOfStockRow.cnt),
    expensesTotal: Number(expensesRow.total),
    purchasesTotal: Number(purchasesRow.total),
    accountBalances: accounts,
  };
}

export function getReportsData(fromDate?: string, toDate?: string) {
  const db = getDb();
  const today = getDhakaDateString();
  const from = fromDate || '2020-01-01';
  const to = toDate || today;
  const { startIso } = getDhakaDayBoundsUtc(from);
  const { endIso } = getDhakaDayBoundsUtc(to);

  const summary = getDashboardSummary(from, to);

  const collectionsByMethod = db
    .prepare(`
      SELECT account_type as method, COALESCE(SUM(amount), 0) as amount
      FROM money_transactions
      WHERE direction = 'in'
        AND tx_type IN ('sale', 'due_collection', 'income')
        AND tx_date >= ? AND tx_date <= ?
      GROUP BY account_type
    `)
    .all(from, to)
    .map((r: any) => ({ method: r.method, amount: Number(r.amount) }));

  const topProducts = db
    .prepare(`
      SELECT sku, product_name_bn as productNameBn, variant_label as variantLabel,
             SUM(qty) as qtySold, SUM(line_total) as revenue
      FROM (
        SELECT oi.sku, oi.product_name_bn, oi.variant_label, oi.qty, oi.line_total
        FROM order_items oi
        JOIN online_orders o ON o.id = oi.order_id
        WHERE o.status IN ('accepted', 'packed', 'shipped', 'delivered')
          AND o.created_at >= ? AND o.created_at <= ?
        UNION ALL
        SELECT psi.sku, psi.product_name_bn, psi.variant_label, psi.qty, psi.line_total
        FROM pos_sale_items psi
        JOIN pos_sales ps ON ps.id = psi.pos_sale_id
        WHERE ps.created_at >= ? AND ps.created_at <= ?
      ) combined
      GROUP BY sku, product_name_bn, variant_label
      ORDER BY qtySold DESC, revenue DESC
      LIMIT 15
    `)
    .all(startIso, endIso, startIso, endIso)
    .map((r: any) => ({
      sku: r.sku,
      productNameBn: r.productNameBn,
      variantLabel: r.variantLabel,
      qtySold: Number(r.qtySold),
      revenue: Number(r.revenue),
    }));

  const { transactions } = getMoneyOverview(from, to);
  const expenses = transactions.filter((t) => t.txType === 'expense');
  const purchases = listPurchases().filter((p) => p.purchaseDate >= from && p.purchaseDate <= to);
  const movements = db
    .prepare('SELECT * FROM stock_movements WHERE created_at >= ? AND created_at <= ? ORDER BY created_at DESC LIMIT 200')
    .all(startIso, endIso)
    .map((row: any) => ({
      id: row.id,
      variantId: row.variant_id,
      sku: row.sku,
      productNameBn: row.product_name_bn,
      variantLabel: row.variant_label,
      movementType: row.movement_type,
      qtyChange: Number(row.qty_change),
      qtyBefore: Number(row.qty_before),
      qtyAfter: Number(row.qty_after),
      unitCost: row.unit_cost !== null ? Number(row.unit_cost) : null,
      reason: row.reason,
      referenceType: row.reference_type,
      referenceId: row.reference_id,
      reversedMovementId: row.reversed_movement_id,
      staffId: row.staff_id,
      staffName: row.staff_name,
      createdAt: row.created_at,
    }));

  const dues = listLedgerEntries().filter((d) => d.outstandingAmount > 0);

  return {
    summary,
    collectionsByMethod,
    topProducts,
    expenses,
    purchases,
    movements,
    dues,
  };
}
