import React, { useEffect, useState } from 'react';
import { RotateCcw, Wallet } from 'lucide-react';
import {
  formatBDT,
  getDhakaDateString,
  type LedgerEntry,
  type MoneyAccountType,
} from '@feni/shared';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { ConfirmModal, EmptyState, ErrorBanner, LoadingState, SuccessBanner } from '../../components/UiStates';

export function AdminLedgerPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState<'receivable' | 'payable'>('receivable');
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Manual Entry Form
  const [partyName, setPartyName] = useState('');
  const [partyPhone, setPartyPhone] = useState('');
  const [sourceType, setSourceType] = useState<'manual_due' | 'manual_opening'>('manual_due');
  const [amount, setAmount] = useState(0);
  const [entryDate, setEntryDate] = useState(getDhakaDateString());
  const [note, setNote] = useState('');

  // Settlement Form
  const [activeEntry, setActiveEntry] = useState<LedgerEntry | null>(null);
  const [settleAmount, setSettleAmount] = useState(0);
  const [settleAccount, setSettleAccount] = useState<MoneyAccountType>('cash');
  const [settleRef, setSettleRef] = useState('');
  const [settleNote, setSettleNote] = useState('');
  const [settleDate, setSettleDate] = useState(getDhakaDateString());

  // Reversal confirmation
  const [reverseTarget, setReverseTarget] = useState<{ entryId: string; settlementId: string } | null>(null);
  const [reverseReason, setReverseReason] = useState('ভুল এন্ট্রি সংশোধন');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const res = await api.getLedgerEntries(tab);
      setEntries(res.entries);
      if (activeEntry) {
        const ref = res.entries.find((e) => e.id === activeEntry.id);
        setActiveEntry(ref || null);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setActiveEntry(null);
    load();
  }, [tab]);

  async function handleManualAdd(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      await api.createManualLedger({
        ledgerType: tab,
        partyName,
        partyPhone: partyPhone || null,
        sourceType,
        amount: Number(amount),
        entryDate,
        note: note || null,
      });
      setPartyName('');
      setPartyPhone('');
      setAmount(0);
      setNote('');
      setSuccess('নতুন বাকি হিসাব যোগ হয়েছে।');
      load();
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function handleSettle(e: React.FormEvent) {
    e.preventDefault();
    if (!activeEntry) return;
    setError('');
    setSuccess('');
    try {
      await api.settleLedgerEntry(activeEntry.id, {
        amount: Number(settleAmount),
        paymentMethod: settleAccount,
        accountType: settleAccount,
        reference: settleRef || null,
        note: settleNote || null,
        settlementDate: settleDate,
      });
      setSettleRef('');
      setSettleNote('');
      setSuccess('বাকি জমা/পরিশোধ সফলভাবে আপডেট হয়েছে (অ্যাকাউন্ট ব্যালেন্স হালনাগাদ)।');
      load();
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function handleReverse() {
    if (!reverseTarget) return;
    setError('');
    setSuccess('');
    try {
      await api.reverseLedgerSettlement(reverseTarget.entryId, reverseTarget.settlementId, reverseReason);
      setReverseTarget(null);
      setSuccess('লেনদেনটি অডিটযোগ্যভাবে রিভার্স করা হয়েছে।');
      load();
    } catch (err: any) {
      setError(err.message);
    }
  }

  const totalOutstanding = entries.reduce((s, e) => s + e.outstandingAmount, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">বাকি হিসাব (Due Ledger)</h1>
          <p className="text-xs text-slate-500">ক্রেতার বাকি আদায় (Receivable) ও মহাজনের দেনা পরিশোধ (Payable)</p>
        </div>
        <div className="rounded-xl bg-teal-50 border border-teal-200 px-4 py-2 text-sm font-bold text-teal-900">
          মোট বকেয়া: {formatBDT(totalOutstanding)}
        </div>
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setTab('receivable')}
          className={`rounded-xl px-4 py-2 text-xs font-bold border ${
            tab === 'receivable' ? 'bg-teal-700 text-white border-teal-700' : 'bg-white text-slate-700 border-slate-300'
          }`}
        >
          ক্রেতার পাওনা (Customer Receivables)
        </button>
        <button
          type="button"
          onClick={() => setTab('payable')}
          className={`rounded-xl px-4 py-2 text-xs font-bold border ${
            tab === 'payable' ? 'bg-teal-700 text-white border-teal-700' : 'bg-white text-slate-700 border-slate-300'
          }`}
        >
          সরবরাহকারীর দেনা (Supplier Payables)
        </button>
      </div>

      {error && <ErrorBanner message={error} />}
      {success && <SuccessBanner message={success} />}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Entries Table + Manual Form */}
        <div className="lg:col-span-7 space-y-4">
          {loading ? (
            <LoadingState />
          ) : entries.length === 0 ? (
            <EmptyState title="কোনো বকেয়া হিসাব নেই" />
          ) : (
            <div className="space-y-2.5">
              {entries.map((e) => (
                <button
                  key={e.id}
                  type="button"
                  onClick={() => {
                    setActiveEntry(e);
                    setSettleAmount(e.outstandingAmount);
                  }}
                  className={`w-full text-left rounded-2xl border p-4 bg-white shadow-sm transition ${
                    activeEntry?.id === e.id ? 'border-teal-700 ring-1 ring-teal-700' : 'border-slate-200 hover:border-teal-400'
                  }`}
                >
                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <div className="font-bold text-slate-900">{e.partyName}</div>
                      <div className="text-xs text-slate-500">
                        {e.partyPhone || '-'} • উৎস: {e.sourceRef || e.sourceType} • {e.entryDate}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-bold text-rose-700">বাকি: {formatBDT(e.outstandingAmount)}</div>
                      <div className="text-[11px] text-slate-500">
                        মোট: {formatBDT(e.originalAmount)} • জমা: {formatBDT(e.settledAmount)}
                      </div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* Manual Entry */}
          <form onSubmit={handleManualAdd} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
            <h2 className="text-sm font-bold text-slate-900">
              {tab === 'receivable' ? 'ম্যানুয়াল ক্রেতা বাকি / ওপেনিং ব্যালেন্স' : 'ম্যানুয়াল সরবরাহকারী দেনা / ওপেনিং ব্যালেন্স'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <input
                required
                value={partyName}
                onChange={(e) => setPartyName(e.target.value)}
                placeholder="নাম *"
                className="rounded-xl border border-slate-300 px-3 py-2"
              />
              <input
                value={partyPhone}
                onChange={(e) => setPartyPhone(e.target.value)}
                placeholder="ফোন নম্বর"
                className="rounded-xl border border-slate-300 px-3 py-2"
              />
              <select
                value={sourceType}
                onChange={(e) => setSourceType(e.target.value as any)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2"
              >
                <option value="manual_due">নতুন বাকি (Manual Due)</option>
                <option value="manual_opening">পূর্বের জের (Opening Balance)</option>
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <input
                required
                type="number"
                min={1}
                value={amount || ''}
                onChange={(e) => setAmount(Number(e.target.value))}
                placeholder="টাকার পরিমাণ *"
                className="rounded-xl border border-slate-300 px-3 py-2"
              />
              <input
                required
                type="date"
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2"
              />
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="নোট"
                className="rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
            <button type="submit" className="rounded-xl bg-teal-700 px-4 py-2 text-xs font-bold text-white">
              হিসাব যোগ করুন
            </button>
          </form>
        </div>

        {/* Settlement & History */}
        <div className="lg:col-span-5">
          {!activeEntry ? (
            <EmptyState title="আদায় বা পরিশোধ করতে বাম দিক থেকে একটি নাম নির্বাচন করুন" />
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-5">
              <div>
                <h2 className="text-lg font-bold text-slate-900">{activeEntry.partyName}</h2>
                <p className="text-xs text-slate-500">
                  মোট: {formatBDT(activeEntry.originalAmount)} • বাকি: <strong className="text-rose-700">{formatBDT(activeEntry.outstandingAmount)}</strong>
                </p>
                {activeEntry.note && <p className="text-xs text-slate-600 mt-1">নোট: {activeEntry.note}</p>}
              </div>

              {activeEntry.outstandingAmount > 0 && (
                <form onSubmit={handleSettle} className="space-y-3 border-t border-slate-100 pt-4">
                  <h3 className="text-sm font-bold text-teal-900 flex items-center gap-1.5">
                    <Wallet className="h-4 w-4" />
                    {tab === 'receivable' ? 'বাকি আদায় (Collect Due)' : 'দেনা পরিশোধ (Pay Supplier)'}
                  </h3>
                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <div>
                      <label className="block font-semibold mb-1">পরিমাণ (সর্বোচ্চ {activeEntry.outstandingAmount})</label>
                      <input
                        required
                        type="number"
                        min={1}
                        max={activeEntry.outstandingAmount}
                        value={settleAmount}
                        onChange={(e) => setSettleAmount(Number(e.target.value))}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">অ্যাকাউন্ট / মাধ্যম</label>
                      <select
                        value={settleAccount}
                        onChange={(e) => setSettleAccount(e.target.value as MoneyAccountType)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                      >
                        <option value="cash">Cash</option>
                        <option value="bkash">bKash</option>
                        <option value="nagad">Nagad</option>
                        <option value="bank">Bank</option>
                      </select>
                    </div>
                    <input
                      type="date"
                      value={settleDate}
                      onChange={(e) => setSettleDate(e.target.value)}
                      className="rounded-xl border border-slate-300 px-3 py-2"
                    />
                    <input
                      value={settleRef}
                      onChange={(e) => setSettleRef(e.target.value)}
                      placeholder="রসিদ / রেফারেন্স"
                      className="rounded-xl border border-slate-300 px-3 py-2"
                    />
                  </div>
                  <input
                    value={settleNote}
                    onChange={(e) => setSettleNote(e.target.value)}
                    placeholder="মন্তব্য (ঐচ্ছিক)"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    className="w-full rounded-xl bg-teal-700 py-2.5 text-xs font-bold text-white hover:bg-teal-800"
                  >
                    জমা / পরিশোধ নিশ্চিত করুন
                  </button>
                </form>
              )}

              {/* Transaction History */}
              <div className="border-t border-slate-100 pt-4 space-y-2">
                <h3 className="text-xs font-bold uppercase text-slate-600">লেনদেনের ইতিহাস (Settlement History)</h3>
                {(activeEntry.settlements || []).length === 0 ? (
                  <p className="text-xs text-slate-400">এখনো কোনো জমা/পরিশোধ হয়নি</p>
                ) : (
                  (activeEntry.settlements || []).map((s) => (
                    <div key={s.id} className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 text-xs flex justify-between items-center gap-2">
                      <div>
                        <div className={`font-bold ${s.isReversal ? 'text-rose-700' : 'text-slate-900'}`}>
                          {s.isReversal ? `Reversal (${formatBDT(s.amount)})` : formatBDT(s.amount)} • {s.accountType}
                        </div>
                        <div className="text-slate-500">
                          {s.settlementDate} • {s.note || s.reference || '-'} ({s.staffName})
                        </div>
                      </div>
                      {!s.isReversal && user?.role === 'owner' && (
                        <button
                          type="button"
                          onClick={() => setReverseTarget({ entryId: activeEntry.id, settlementId: s.id })}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
                        >
                          <RotateCcw className="h-3 w-3" />
                          রিভার্স
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <ConfirmModal
        open={Boolean(reverseTarget)}
        danger
        title="লেনদেন রিভার্স নিশ্চিত করুন"
        message={`কারণ: "${reverseReason}" — রিভার্স করলে বকেয়া এবং ক্যাশ/ব্যাংক ব্যালেন্স পূর্বের অবস্থায় ফিরে যাবে।`}
        confirmLabel="হ্যাঁ, রিভার্স করুন"
        onCancel={() => setReverseTarget(null)}
        onConfirm={handleReverse}
      />
    </div>
  );
}
