import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, Minus, Plus, Receipt, Search, Trash2 } from 'lucide-react';
import { formatBDT, formatDhakaDateTime, type PaymentMethod, type PosSale, type Product } from '@feni/shared';
import { api } from '../../lib/api';
import { ErrorBanner, LoadingState, SuccessBanner } from '../../components/UiStates';

interface PosCartLine {
  variantId: string;
  sku: string;
  nameBn: string;
  variantLabel: string;
  unitPrice: number;
  maxStock: number;
  qty: number;
}

export function AdminPosPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [recentSales, setRecentSales] = useState<PosSale[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [lines, setLines] = useState<PosCartLine[]>([]);
  const [discount, setDiscount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [paidAmount, setPaidAmount] = useState(0);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [note, setNote] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [completedSale, setCompletedSale] = useState<PosSale | null>(null);
  const reqIdRef = useRef(`pos-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);

  async function load() {
    setLoading(true);
    try {
      const [prodRes, salesRes] = await Promise.all([
        api.getProducts({ includeAll: true }),
        api.getPosSales(),
      ]);
      setProducts(prodRes.products.filter((p) => p.status !== 'archived'));
      setRecentSales(salesRes.sales);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const allSkus = products.flatMap((p) =>
    p.variants.map((v) => ({
      variantId: v.id,
      sku: v.sku,
      nameBn: p.nameBn,
      nameEn: p.nameEn,
      variantLabel: `${v.size} / ${v.qualityGrade}`,
      unitPrice: v.offerPrice ?? v.sellingPrice,
      stockQty: v.stockQty,
    })),
  );

  const filteredSkus = allSkus.filter((s) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      s.sku.toLowerCase().includes(q) ||
      s.nameBn.toLowerCase().includes(q) ||
      s.nameEn.toLowerCase().includes(q)
    );
  });

  function addLine(skuItem: (typeof allSkus)[number]) {
    if (skuItem.stockQty < 1) {
      setError(`${skuItem.nameBn} (${skuItem.sku}) স্টক শেষ!`);
      return;
    }
    setError('');
    setLines((prev) => {
      const existing = prev.find((l) => l.variantId === skuItem.variantId);
      if (existing) {
        if (existing.qty >= skuItem.stockQty) return prev;
        return prev.map((l) => (l.variantId === skuItem.variantId ? { ...l, qty: l.qty + 1 } : l));
      }
      return [
        ...prev,
        {
          variantId: skuItem.variantId,
          sku: skuItem.sku,
          nameBn: skuItem.nameBn,
          variantLabel: skuItem.variantLabel,
          unitPrice: skuItem.unitPrice,
          maxStock: skuItem.stockQty,
          qty: 1,
        },
      ];
    });
  }

  const subtotal = lines.reduce((s, l) => s + l.unitPrice * l.qty, 0);
  const netTotal = Math.max(0, subtotal - discount);
  const effectivePaid = paymentMethod === 'credit' ? 0 : paidAmount;
  const dueBalance = Math.max(0, netTotal - effectivePaid);
  const cashChange = Math.max(0, effectivePaid - netTotal);

  useEffect(() => {
    if (paymentMethod === 'credit') {
      setPaidAmount(0);
    } else {
      setPaidAmount(netTotal);
    }
  }, [netTotal, paymentMethod]);

  async function handleCompleteSale(e: React.FormEvent) {
    e.preventDefault();
    if (lines.length === 0) return;
    setError('');
    setSubmitting(true);
    try {
      const res = await api.createPosSale({
        clientRequestId: reqIdRef.current,
        customerName: customerName.trim() || null,
        customerPhone: customerPhone.trim() || null,
        discount: Number(discount),
        paymentMethod,
        paidAmount: Number(effectivePaid),
        note: note || null,
        items: lines.map((l) => ({ variantId: l.variantId, qty: l.qty })),
      });
      setCompletedSale(res.sale);
      setLines([]);
      setDiscount(0);
      setCustomerName('');
      setCustomerPhone('');
      setNote('');
      reqIdRef.current = `pos-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      load();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">কাউন্টার বিক্রয় / পিওএস (Counter Sale / POS)</h1>
        <p className="text-xs text-slate-500">দ্রুত SKU সার্চ, নগদ/বিকাশ/বাকি বিক্রয় এবং প্রিন্টেবল ইনভয়েস</p>
      </div>

      {error && <ErrorBanner message={error} />}
      {completedSale && (
        <div className="space-y-2">
          <SuccessBanner
            message={`বিক্রয় সম্পন্ন! ইনভয়েস: ${completedSale.invoiceNo} (মোট: ${formatBDT(completedSale.totalAmount)}, বাকি: ${formatBDT(completedSale.dueAmount)})`}
          />
          <Link
            to={`/admin/invoice/pos/${completedSale.id}`}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-bold text-white"
          >
            <FileText className="h-4 w-4" />
            ইনভয়েস প্রিন্ট করুন ({completedSale.invoiceNo})
          </Link>
        </div>
      )}

      {loading ? (
        <LoadingState />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Product Picker */}
          <div className="lg:col-span-7 space-y-3">
            <div className="relative">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="SKU বা পণ্যের নাম লিখুন (যেমন: FPG-MAT বা বালিশ)..."
                className="w-full rounded-xl border border-slate-300 bg-white pl-4 pr-10 py-2.5 text-sm shadow-sm"
              />
              <Search className="h-4 w-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[500px] overflow-y-auto pr-1">
              {filteredSkus.map((s) => (
                <button
                  key={s.variantId}
                  type="button"
                  disabled={s.stockQty === 0}
                  onClick={() => addLine(s)}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-3.5 text-left hover:border-teal-500 disabled:opacity-50 transition"
                >
                  <div>
                    <div className="text-sm font-bold text-slate-900">{s.nameBn}</div>
                    <div className="text-xs text-slate-500">{s.variantLabel}</div>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs">
                    <span className="font-mono text-slate-500">{s.sku}</span>
                    <span className="font-bold text-teal-800">{formatBDT(s.unitPrice)}</span>
                  </div>
                  <div className="mt-1 text-[11px] font-semibold text-slate-600">
                    স্টক: {s.stockQty} পিস
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* POS Bill */}
          <form
            onSubmit={handleCompleteSale}
            className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4 h-fit"
          >
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Receipt className="h-5 w-5 text-teal-700" />
              বিল মেমো (Current Bill)
            </h2>

            {lines.length === 0 ? (
              <div className="rounded-xl bg-slate-50 p-6 text-center text-xs text-slate-500">
                বাম পাশ থেকে পণ্যে ক্লিক করে বিলে যোগ করুন
              </div>
            ) : (
              <div className="divide-y divide-slate-100 max-h-56 overflow-y-auto">
                {lines.map((l) => (
                  <div key={l.variantId} className="py-2 flex items-center justify-between gap-2 text-xs">
                    <div className="flex-1">
                      <div className="font-bold text-slate-900">{l.nameBn}</div>
                      <div className="text-slate-500">{l.sku} • {formatBDT(l.unitPrice)}</div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setLines((prev) =>
                            prev.map((x) =>
                              x.variantId === l.variantId ? { ...x, qty: Math.max(1, x.qty - 1) } : x,
                            ),
                          )
                        }
                        className="rounded border p-1"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-6 text-center font-bold">{l.qty}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setLines((prev) =>
                            prev.map((x) =>
                              x.variantId === l.variantId ? { ...x, qty: Math.min(x.maxStock, x.qty + 1) } : x,
                            ),
                          )
                        }
                        className="rounded border p-1"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                    <div className="font-bold w-16 text-right">{formatBDT(l.unitPrice * l.qty)}</div>
                    <button
                      type="button"
                      onClick={() => setLines((prev) => prev.filter((x) => x.variantId !== l.variantId))}
                      className="text-rose-600 p-1"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-600 mb-1">ডিসকাউন্ট (৳)</label>
                <input
                  type="number"
                  min={0}
                  max={subtotal}
                  value={discount}
                  onChange={(e) => setDiscount(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">পেমেন্ট মাধ্যম</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="cash">নগদ (Cash)</option>
                  <option value="bkash">bKash</option>
                  <option value="nagad">Nagad</option>
                  <option value="bank">Bank</option>
                  <option value="credit">সম্পূর্ণ বাকি (Credit)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">জমা টাকা (Paid Amount ৳)</label>
              <input
                type="number"
                min={0}
                disabled={paymentMethod === 'credit'}
                value={effectivePaid}
                onChange={(e) => setPaidAmount(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold disabled:bg-slate-100"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <input
                required={dueBalance > 0}
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder={dueBalance > 0 ? 'ক্রেতার নাম (বাধ্যতামূলক) *' : 'ক্রেতার নাম (ঐচ্ছিক)'}
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                required={dueBalance > 0}
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder={dueBalance > 0 ? 'মোবাইল (01XXXXXXXXX) *' : 'মোবাইল (ঐচ্ছিক)'}
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </div>

            <div className="rounded-xl bg-teal-50 p-3 space-y-1 text-sm">
              <div className="flex justify-between">
                <span>মোট বিল (Net Total):</span>
                <strong className="text-teal-950">{formatBDT(netTotal)}</strong>
              </div>
              {dueBalance > 0 && (
                <div className="flex justify-between text-rose-700 font-bold">
                  <span>বাকি / বকেয়া (Due Balance):</span>
                  <span>{formatBDT(dueBalance)}</span>
                </div>
              )}
              {cashChange > 0 && (
                <div className="flex justify-between text-emerald-700 font-bold">
                  <span>ফেরত টাকা (Cash Change):</span>
                  <span>{formatBDT(cashChange)}</span>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting || lines.length === 0}
              className="w-full min-h-[46px] rounded-xl bg-teal-700 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-50"
            >
              {submitting ? 'সম্পন্ন হচ্ছে...' : 'বিক্রয় সম্পন্ন করুন (Complete Sale)'}
            </button>
          </form>
        </div>
      )}

      {/* Recent POS Sales */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-bold text-slate-900 mb-3">সাম্প্রতিক POS বিক্রয়</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-slate-50 text-xs text-slate-600 border-b">
              <tr>
                <th className="p-3">ইনভয়েস</th>
                <th className="p-3">তারিখ</th>
                <th className="p-3">ক্রেতা</th>
                <th className="p-3">মোট</th>
                <th className="p-3">পরিশোধ</th>
                <th className="p-3">বাকি</th>
                <th className="p-3 text-right">প্রিন্ট</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recentSales.map((s) => (
                <tr key={s.id}>
                  <td className="p-3 font-mono font-bold text-teal-900">{s.invoiceNo}</td>
                  <td className="p-3 text-xs text-slate-500">{formatDhakaDateTime(s.createdAt)}</td>
                  <td className="p-3">{s.customerName || 'Walk-in'} {s.customerPhone ? `(${s.customerPhone})` : ''}</td>
                  <td className="p-3 font-bold">{formatBDT(s.totalAmount)}</td>
                  <td className="p-3 text-emerald-700">{formatBDT(s.paidAmount)}</td>
                  <td className="p-3 text-rose-700 font-semibold">{formatBDT(s.dueAmount)}</td>
                  <td className="p-3 text-right">
                    <Link
                      to={`/admin/invoice/pos/${s.id}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold hover:bg-slate-50"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      ইনভয়েস
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
