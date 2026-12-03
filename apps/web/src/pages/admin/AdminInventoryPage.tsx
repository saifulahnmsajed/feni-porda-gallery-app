import React, { useEffect, useState } from 'react';
import { ArrowDownCircle, History, Search, SlidersHorizontal } from 'lucide-react';
import {
  CATEGORIES,
  formatBDT,
  formatDhakaDateTime,
  getDhakaDateString,
  type MoneyAccountType,
  type Product,
  type PurchaseRecord,
  type StockMovement,
} from '@feni/shared';
import { api, resolveImageUrl } from '../../lib/api';
import { ErrorBanner, LoadingState, SuccessBanner } from '../../components/UiStates';

interface VariantPickerItem {
  id: string;
  sku: string;
  size: string;
  stockQty: number;
  purchaseCost?: number | null;
  productNameBn: string;
  productImage?: string | null;
  categoryId: string;
}

function VisualVariantPicker({
  label,
  items,
  selectedId,
  onSelect,
}: {
  label: string;
  items: VariantPickerItem[];
  selectedId: string;
  onSelect: (item: VariantPickerItem) => void;
}) {
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState('all');
  const [open, setOpen] = useState(false);

  const selected = items.find((v) => v.id === selectedId);
  const filtered = items
    .filter((v) => {
      if (cat !== 'all' && v.categoryId !== cat) return false;
      if (!query.trim()) return true;
      const q = query.trim().toLowerCase();
      return v.productNameBn.toLowerCase().includes(q) || v.sku.toLowerCase().includes(q);
    })
    .slice(0, 30);

  return (
    <div className="space-y-2">
      <label className="block text-xs font-semibold">{label}</label>
      {selected && (
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="w-full flex items-center justify-between gap-3 rounded-xl border border-teal-300 bg-teal-50/50 p-2.5 text-left hover:bg-teal-50"
        >
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={resolveImageUrl(selected.productImage || undefined)}
              alt={selected.productNameBn}
              className="h-12 w-12 rounded-lg object-cover border border-slate-200 shrink-0 bg-white"
            />
            <div className="min-w-0">
              <span className="inline-block rounded bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold text-teal-800 border border-teal-200">
                কোড: {selected.sku}
              </span>
              <div className="text-sm font-bold text-slate-900 truncate">{selected.productNameBn}</div>
              <div className="text-xs text-slate-600">
                {selected.size} • বর্তমান স্টক: <strong>{selected.stockQty} পিস</strong>
              </div>
            </div>
          </div>
          <span className="rounded-lg bg-teal-700 px-2.5 py-1 text-xs font-bold text-white shrink-0">
            {open ? 'বন্ধ করুন' : 'পরিবর্তন করুন'}
          </span>
        </button>
      )}

      {(open || !selected) && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="কোড বা পণ্যের নাম লিখে খুঁজুন..."
                className="w-full rounded-lg border border-slate-300 bg-white pl-3 pr-8 py-1.5 text-xs"
              />
              <Search className="h-3.5 w-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2" />
            </div>
            <select
              value={cat}
              onChange={(e) => setCat(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            >
              <option value="all">সব ক্যাটাগরি</option>
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nameBn}
                </option>
              ))}
            </select>
          </div>
          <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
            {filtered.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => {
                  onSelect(v);
                  setOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 rounded-lg border p-2 text-left text-xs transition ${
                  v.id === selectedId
                    ? 'border-teal-600 bg-teal-50'
                    : 'border-slate-200 bg-white hover:border-teal-400'
                }`}
              >
                <img
                  src={resolveImageUrl(v.productImage || undefined)}
                  alt={v.productNameBn}
                  className="h-10 w-10 rounded-md object-cover border border-slate-200 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-slate-900 truncate">{v.productNameBn}</div>
                  <div className="text-[11px] text-slate-500 font-mono">
                    কোড: {v.sku} • স্টক: {v.stockQty} পিস
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminInventoryPage() {
  const [tab, setTab] = useState<'quick' | 'movements' | 'purchase' | 'adjust'>('quick');
  const [products, setProducts] = useState<Product[]>([]);
  const [purchases, setPurchases] = useState<PurchaseRecord[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Quick Stock +/- state
  const [quickSearch, setQuickSearch] = useState('');
  const [quickCat, setQuickCat] = useState('all');
  const [onlyLowStock, setOnlyLowStock] = useState(false);
  const [quickPage, setQuickPage] = useState(1);
  const [updatingVarId, setUpdatingVarId] = useState<string | null>(null);
  const [customDeltas, setCustomDeltas] = useState<Record<string, string>>({});

  // Purchase form
  const [supplierName, setSupplierName] = useState('');
  const [supplierPhone, setSupplierPhone] = useState('');
  const [purchaseRef, setPurchaseRef] = useState(`PUR-${Date.now().toString().slice(-5)}`);
  const [purchaseDate, setPurchaseDate] = useState(getDhakaDateString());
  const [variantId, setVariantId] = useState('');
  const [qty, setQty] = useState(5);
  const [unitCost, setUnitCost] = useState(0);
  const [paidAmount, setPaidAmount] = useState(0);
  const [paymentAccount, setPaymentAccount] = useState<MoneyAccountType>('cash');
  const [note, setNote] = useState('');

  // Adjustment form
  const [adjVariantId, setAdjVariantId] = useState('');
  const [adjType, setAdjType] = useState<'adjustment' | 'damage'>('adjustment');
  const [adjQtyChange, setAdjQtyChange] = useState(-1);
  const [adjReason, setAdjReason] = useState('');

  const allVariants: VariantPickerItem[] = products.flatMap((p) =>
    p.variants.map((v) => ({
      ...v,
      productNameBn: p.nameBn,
      productImage: p.images[0] || null,
      categoryId: p.categoryId,
    })),
  );

  async function load() {
    setLoading(true);
    setError('');
    try {
      const [prodRes, movRes] = await Promise.all([
        api.getProducts({ includeAll: true }),
        api.getStockMovements(),
      ]);
      setProducts(prodRes.products);
      setMovements(movRes.movements);
      const firstVar = prodRes.products[0]?.variants[0];
      if (firstVar && !variantId) {
        setVariantId(firstVar.id);
        setAdjVariantId(firstVar.id);
        setUnitCost(firstVar.purchaseCost ?? 0);
      }
      try {
        const purRes = await api.getPurchases();
        setPurchases(purRes.purchases);
      } catch {
        // salesperson cannot access purchases list
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handlePurchase(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      await api.createPurchase({
        supplierName,
        supplierPhone: supplierPhone || null,
        purchaseRef,
        purchaseDate,
        paidAmount: Number(paidAmount),
        paymentAccount,
        note: note || null,
        items: [{ variantId, qty: Number(qty), unitCost: Number(unitCost) }],
      });
      setSuccess('স্টক ইন (Purchase) এবং ওয়েটেড অ্যাভারেজ কস্ট আপডেট হয়েছে!');
      setPurchaseRef(`PUR-${Date.now().toString().slice(-5)}`);
      setSupplierName('');
      load();
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function handleQuickStockChange(v: VariantPickerItem, qtyChange: number) {
    if (qtyChange === 0) return;
    if (v.stockQty + qtyChange < 0) {
      setError(`${v.productNameBn} এর স্টক ০ এর নিচে নামানো যাবে না (বর্তমান: ${v.stockQty} পিস)`);
      return;
    }
    setError('');
    setSuccess('');
    setUpdatingVarId(v.id);
    try {
      await api.createStockAdjustment({
        variantId: v.id,
        movementType: 'adjustment',
        qtyChange,
        reason: 'দৈনিক স্টক আপডেট (+/-)',
      });
      const nextStock = v.stockQty + qtyChange;
      setSuccess(`${v.productNameBn} (${v.sku}): স্টক ${v.stockQty} → ${nextStock} পিস হয়েছে!`);
      setProducts((prev) =>
        prev.map((p) => ({
          ...p,
          variants: p.variants.map((vr) => (vr.id === v.id ? { ...vr, stockQty: nextStock } : vr)),
        })),
      );
      const movRes = await api.getStockMovements();
      setMovements(movRes.movements);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setUpdatingVarId(null);
    }
  }

  async function handleAdjustment(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      await api.createStockAdjustment({
        variantId: adjVariantId,
        movementType: adjType,
        qtyChange: Number(adjQtyChange),
        reason: adjReason,
      });
      setSuccess('স্টক সমন্বয় (Stock Adjustment) সফলভাবে সংরক্ষিত হয়েছে।');
      setAdjReason('');
      load();
    } catch (err: any) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">স্টক ইন ও ইনভেন্টরি (Stock In & Movements)</h1>
        <p className="text-xs text-slate-500">সরবরাহকারী থেকে ক্রয় (Weighted Avg Cost), ড্যামেজ ও স্টক সমন্বয়</p>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTab('quick')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold border ${
            tab === 'quick' ? 'bg-teal-700 text-white border-teal-700' : 'bg-white text-slate-700 border-slate-300'
          }`}
        >
          <SlidersHorizontal className="h-4 w-4" />
          দ্রুত স্টক +/- (Quick Stock)
        </button>
        <button
          type="button"
          onClick={() => setTab('purchase')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold border ${
            tab === 'purchase' ? 'bg-teal-700 text-white border-teal-700' : 'bg-white text-slate-700 border-slate-300'
          }`}
        >
          <ArrowDownCircle className="h-4 w-4" />
          স্টক ইন / ক্রয় (Stock In)
        </button>
        <button
          type="button"
          onClick={() => setTab('adjust')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold border ${
            tab === 'adjust' ? 'bg-teal-700 text-white border-teal-700' : 'bg-white text-slate-700 border-slate-300'
          }`}
        >
          <SlidersHorizontal className="h-4 w-4" />
          বিস্তারিত সমন্বয় / ক্ষতি
        </button>
        <button
          type="button"
          onClick={() => setTab('movements')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold border ${
            tab === 'movements' ? 'bg-teal-700 text-white border-teal-700' : 'bg-white text-slate-700 border-slate-300'
          }`}
        >
          <History className="h-4 w-4" />
          স্টক মুভমেন্ট ({movements.length})
        </button>
      </div>

      {error && <ErrorBanner message={error} />}
      {success && <SuccessBanner message={success} />}
      {loading && <LoadingState />}

      {!loading && tab === 'quick' && (() => {
        const quickFiltered = allVariants.filter((v) => {
          if (quickCat !== 'all' && v.categoryId !== quickCat) return false;
          if (onlyLowStock && v.stockQty > 3) return false;
          if (!quickSearch.trim()) return true;
          const q = quickSearch.trim().toLowerCase();
          return v.productNameBn.toLowerCase().includes(q) || v.sku.toLowerCase().includes(q);
        });
        const QUICK_PAGE_SIZE = 25;
        const totalQuickPages = Math.max(1, Math.ceil(quickFiltered.length / QUICK_PAGE_SIZE));
        const safeQuickPage = Math.min(quickPage, totalQuickPages);
        const pagedQuick = quickFiltered.slice(
          (safeQuickPage - 1) * QUICK_PAGE_SIZE,
          safeQuickPage * QUICK_PAGE_SIZE,
        );

        return (
          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <input
                    type="text"
                    value={quickSearch}
                    onChange={(e) => {
                      setQuickSearch(e.target.value);
                      setQuickPage(1);
                    }}
                    placeholder="কোড বা পণ্যের নাম লিখে খুঁজুন (যেমন: FPG-CUR বা সোফা ম্যাট)..."
                    className="w-full rounded-xl border border-slate-300 bg-white pl-4 pr-10 py-2 text-sm"
                  />
                  <Search className="h-4 w-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setOnlyLowStock((prev) => !prev);
                    setQuickPage(1);
                  }}
                  className={`rounded-xl px-4 py-2 text-xs font-bold border transition ${
                    onlyLowStock
                      ? 'bg-amber-600 text-white border-amber-600'
                      : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                  }`}
                >
                  কম স্টক ফিল্টার ({allVariants.filter((v) => v.stockQty <= 3).length})
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setQuickCat('all');
                    setQuickPage(1);
                  }}
                  className={`rounded-full px-3 py-1 text-xs font-semibold border ${
                    quickCat === 'all'
                      ? 'bg-teal-700 text-white border-teal-700'
                      : 'bg-white text-slate-700 border-slate-300'
                  }`}
                >
                  সব ({allVariants.length})
                </button>
                {CATEGORIES.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setQuickCat(c.id);
                      setQuickPage(1);
                    }}
                    className={`rounded-full px-3 py-1 text-xs font-semibold border ${
                      quickCat === c.id
                        ? 'bg-teal-700 text-white border-teal-700'
                        : 'bg-white text-slate-700 border-slate-300'
                    }`}
                  >
                    {c.nameBn}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              {pagedQuick.map((v) => {
                const busy = updatingVarId === v.id;
                const customVal = customDeltas[v.id] ?? '';
                return (
                  <div
                    key={v.id}
                    className="flex flex-col md:flex-row md:items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={resolveImageUrl(v.productImage || undefined)}
                        alt={v.productNameBn}
                        className="h-14 w-14 rounded-xl object-cover border border-slate-200 shrink-0 bg-slate-50"
                      />
                      <div className="min-w-0">
                        <span className="inline-block rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-700">
                          কোড: {v.sku}
                        </span>
                        <div className="text-sm font-bold text-slate-900 truncate mt-0.5">{v.productNameBn}</div>
                        <div className="text-xs text-slate-500">{v.size}</div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                      <button
                        type="button"
                        disabled={busy || v.stockQty < 5}
                        onClick={() => handleQuickStockChange(v, -5)}
                        className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-40"
                      >
                        -5
                      </button>
                      <button
                        type="button"
                        disabled={busy || v.stockQty < 1}
                        onClick={() => handleQuickStockChange(v, -1)}
                        className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-40"
                      >
                        -1
                      </button>

                      <span
                        className={`min-w-[82px] text-center rounded-xl px-3 py-1.5 text-xs font-extrabold border ${
                          v.stockQty <= 3
                            ? 'bg-amber-50 text-amber-800 border-amber-300'
                            : 'bg-slate-100 text-slate-900 border-slate-200'
                        }`}
                      >
                        {v.stockQty} পিস
                      </span>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleQuickStockChange(v, 1)}
                        className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100 disabled:opacity-40"
                      >
                        +1
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleQuickStockChange(v, 5)}
                        className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100 disabled:opacity-40"
                      >
                        +5
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleQuickStockChange(v, 10)}
                        className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100 disabled:opacity-40"
                      >
                        +10
                      </button>

                      <div className="flex items-center gap-1 ml-1">
                        <input
                          type="number"
                          value={customVal}
                          onChange={(e) => setCustomDeltas((prev) => ({ ...prev, [v.id]: e.target.value }))}
                          placeholder="+/-"
                          className="w-16 rounded-lg border border-slate-300 px-2 py-1 text-xs text-center"
                        />
                        <button
                          type="button"
                          disabled={busy || !customVal || Number(customVal) === 0}
                          onClick={() => {
                            const delta = Number(customVal);
                            if (!Number.isNaN(delta) && delta !== 0) {
                              handleQuickStockChange(v, delta);
                              setCustomDeltas((prev) => ({ ...prev, [v.id]: '' }));
                            }
                          }}
                          className="rounded-lg bg-teal-700 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-teal-800 disabled:opacity-40"
                        >
                          সেভ
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {totalQuickPages > 1 && (
              <div className="flex items-center justify-between text-xs text-slate-600 pt-1">
                <span>
                  পৃষ্ঠা {safeQuickPage} / {totalQuickPages} (মোট {quickFiltered.length} টি পণ্য)
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={safeQuickPage <= 1}
                    onClick={() => setQuickPage((p) => Math.max(1, p - 1))}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1 font-semibold disabled:opacity-40"
                  >
                    আগের পাতা
                  </button>
                  <button
                    type="button"
                    disabled={safeQuickPage >= totalQuickPages}
                    onClick={() => setQuickPage((p) => Math.min(totalQuickPages, p + 1))}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1 font-semibold disabled:opacity-40"
                  >
                    পরের পাতা
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {!loading && tab === 'purchase' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={handlePurchase} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <h2 className="text-base font-bold text-slate-900">নতুন ক্রয় / স্টক ইন (Purchase & Restock)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">সরবরাহকারী (Supplier) *</label>
                <input
                  required
                  value={supplierName}
                  onChange={(e) => setSupplierName(e.target.value)}
                  placeholder="যেমন: ঢাকা ফোম ইন্ডাস্ট্রিজ"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">ক্রয় রেফারেন্স *</label>
                <input
                  required
                  value={purchaseRef}
                  onChange={(e) => setPurchaseRef(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">ক্রয় তারিখ *</label>
                <input
                  required
                  type="date"
                  value={purchaseDate}
                  onChange={(e) => setPurchaseDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">সরবরাহকারীর ফোন</label>
                <input
                  value={supplierPhone}
                  onChange={(e) => setSupplierPhone(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <VisualVariantPicker
              label="পণ্য / কোড নির্বাচন করুন *"
              items={allVariants}
              selectedId={variantId}
              onSelect={(v) => {
                setVariantId(v.id);
                setUnitCost(v.purchaseCost ?? 0);
              }}
            />

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">পরিমাণ (পিস)</label>
                <input
                  required
                  type="number"
                  min={1}
                  value={qty}
                  onChange={(e) => setQty(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">প্রতি পিস ক্রয় (৳)</label>
                <input
                  required
                  type="number"
                  min={0}
                  value={unitCost}
                  onChange={(e) => setUnitCost(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">নগদ পরিশোধ (৳)</label>
                <input
                  required
                  type="number"
                  min={0}
                  max={qty * unitCost}
                  value={paidAmount}
                  onChange={(e) => setPaidAmount(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">অ্যাকাউন্ট</label>
                <select
                  value={paymentAccount}
                  onChange={(e) => setPaymentAccount(e.target.value as MoneyAccountType)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="cash">Cash</option>
                  <option value="bkash">bKash</option>
                  <option value="nagad">Nagad</option>
                  <option value="bank">Bank</option>
                </select>
              </div>
            </div>

            <div className="rounded-xl bg-teal-50 p-3 text-xs font-semibold text-teal-900 flex justify-between">
              <span>মোট বিল: {formatBDT(qty * unitCost)}</span>
              <span>বাকি (Payable): {formatBDT(Math.max(0, qty * unitCost - paidAmount))}</span>
            </div>

            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="নোট (ঐচ্ছিক)"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />

            <button type="submit" className="w-full rounded-xl bg-teal-700 py-2.5 text-sm font-bold text-white hover:bg-teal-800">
              স্টক ইন সম্পন্ন করুন
            </button>
          </form>

          {/* Purchase History */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <h2 className="text-base font-bold text-slate-900">ক্রয় ইতিহাস (Purchase History)</h2>
            <div className="space-y-2.5 max-h-[450px] overflow-y-auto">
              {purchases.map((p) => (
                <div key={p.id} className="rounded-xl border border-slate-200 p-3 text-xs space-y-1">
                  <div className="flex justify-between font-bold text-slate-900">
                    <span>{p.purchaseRef} — {p.supplierName}</span>
                    <span>{formatBDT(p.totalAmount)}</span>
                  </div>
                  <div className="text-slate-600">
                    তারিখ: {p.purchaseDate} • পরিশোধিত: {formatBDT(p.paidAmount)} • বাকি: <strong className="text-rose-700">{formatBDT(p.unpaidAmount)}</strong>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {!loading && tab === 'adjust' && (
        <form onSubmit={handleAdjustment} className="max-w-xl rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-slate-900">স্টক সমন্বয় বা ড্যামেজ (Adjustment / Damage)</h2>
          <VisualVariantPicker
            label="পণ্য / কোড নির্বাচন করুন *"
            items={allVariants}
            selectedId={adjVariantId}
            onSelect={(v) => setAdjVariantId(v.id)}
          />

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">ধরন</label>
              <select
                value={adjType}
                onChange={(e) => setAdjType(e.target.value as 'adjustment' | 'damage')}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="adjustment">সমন্বয় (Adjustment +/-)</option>
                <option value="damage">ক্ষতি/নষ্ট (Damage -)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">পরিবর্তন সংখ্যা (+ বা - পিস)</label>
              <input
                required
                type="number"
                value={adjQtyChange}
                onChange={(e) => setAdjQtyChange(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">কারণ (Required Reason) *</label>
            <input
              required
              value={adjReason}
              onChange={(e) => setAdjReason(e.target.value)}
              placeholder="যেমন: শোরুম ডিসপ্লে বা পরিবহন ক্ষতি"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <button type="submit" className="w-full rounded-xl bg-teal-700 py-2.5 text-sm font-bold text-white">
            সমন্বয় সংরক্ষণ করুন
          </button>
        </form>
      )}

      {!loading && tab === 'movements' && (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-600 border-b border-slate-200">
              <tr>
                <th className="p-3.5">সময়</th>
                <th className="p-3.5">SKU ও পণ্য</th>
                <th className="p-3.5">ধরন</th>
                <th className="p-3.5">পরিবর্তন</th>
                <th className="p-3.5">আগে → পরে</th>
                <th className="p-3.5">কারণ ও স্টাফ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {movements.map((m) => (
                <tr key={m.id}>
                  <td className="p-3.5 text-xs text-slate-500 whitespace-nowrap">{formatDhakaDateTime(m.createdAt)}</td>
                  <td className="p-3.5">
                    <div className="flex items-center gap-2.5">
                      <img
                        src={resolveImageUrl(m.productImage || undefined)}
                        alt={m.productNameBn}
                        className="h-10 w-10 rounded-lg object-cover border border-slate-200 shrink-0 bg-slate-50"
                      />
                      <div>
                        <div className="font-semibold text-slate-900">{m.productNameBn}</div>
                        <div className="font-mono text-xs text-slate-500">কোড: {m.sku}</div>
                      </div>
                    </div>
                  </td>
                  <td className="p-3.5">
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold">{m.movementType}</span>
                  </td>
                  <td className={`p-3.5 font-bold ${m.qtyChange > 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                    {m.qtyChange > 0 ? `+${m.qtyChange}` : m.qtyChange} পিস
                  </td>
                  <td className="p-3.5 text-xs">
                    {m.qtyBefore} → <strong>{m.qtyAfter}</strong>
                  </td>
                  <td className="p-3.5 text-xs text-slate-600">
                    <div>{m.reason}</div>
                    <div className="text-[11px] text-slate-400">স্টাফ: {m.staffName || '-'}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
