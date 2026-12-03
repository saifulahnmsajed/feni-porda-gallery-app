import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, FileText, Search, XCircle } from 'lucide-react';
import {
  formatBDT,
  formatDhakaDateTime,
  type OnlineOrder,
  type OrderStatus,
} from '@feni/shared';
import { api, resolveImageUrl } from '../../lib/api';
import {
  ConfirmModal,
  EmptyState,
  ErrorBanner,
  LoadingState,
  OrderStatusBadge,
  PaymentStatusBadge,
  SuccessBanner,
} from '../../components/UiStates';

export function AdminOrdersPage() {
  const [orders, setOrders] = useState<OnlineOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [methodFilter, setMethodFilter] = useState('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const [selectedOrder, setSelectedOrder] = useState<OnlineOrder | null>(null);
  const [confirmCancelOrder, setConfirmCancelOrder] = useState<OnlineOrder | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [restockQty, setRestockQty] = useState(0);
  const [refundAmt, setRefundAmt] = useState(0);

  async function load() {
    setLoading(true);
    setError('');
    try {
      const res = await api.getAdminOrders({
        q: q || undefined,
        status: statusFilter !== 'all' ? statusFilter : undefined,
        paymentMethod: methodFilter !== 'all' ? methodFilter : undefined,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
      });
      setOrders(res.orders);
      if (selectedOrder) {
        const refreshed = res.orders.find((o) => o.id === selectedOrder.id);
        if (refreshed) setSelectedOrder(refreshed);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [statusFilter, methodFilter, fromDate, toDate]);

  async function handleStatus(orderId: string, status: OrderStatus, note?: string) {
    setError('');
    setSuccess('');
    try {
      const res = await api.updateOrderStatus(orderId, { status, note });
      setSuccess(`অর্ডার ${res.order.orderRef} এখন "${status}" অবস্থায় আপডেট হয়েছে।`);
      await load();
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function handlePaymentDecision(orderId: string, paymentId: string, action: 'verify' | 'reject') {
    setError('');
    setSuccess('');
    try {
      await api.verifyOrderPayment(orderId, paymentId, {
        action,
        reason: action === 'reject' ? rejectReason : undefined,
      });
      setRejectReason('');
      setSuccess(action === 'verify' ? 'পেমেন্ট যাচাই সম্পন্ন ও অ্যাকাউন্টে জমা হয়েছে!' : 'পেমেন্ট বাতিল করা হয়েছে।');
      await load();
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function handleResolveRequest(orderId: string, requestId: string, decision: 'approved' | 'rejected') {
    setError('');
    setSuccess('');
    try {
      await api.resolveOrderRequest(orderId, requestId, {
        decision,
        restockQty,
        refundAmount: refundAmt,
        staffNote: decision === 'approved' ? 'অনুরোধ অনুমোদিত হয়েছে' : 'অনুরোধ প্রত্যাখ্যান করা হয়েছে',
      });
      setSuccess(`অনুরোধ ${decision} হয়েছে।`);
      await load();
    } catch (err: any) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">অনলাইন অর্ডার ব্যবস্থাপনা (Online Orders)</h1>
        <p className="text-xs text-slate-500">পেমেন্ট যাচাই, অর্ডার গ্রহণ (Accept করলে স্টক কাটা হয়), ডেলিভারি ও রিটার্ন</p>
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative lg:col-span-2">
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && load()}
            placeholder="Order Ref, ক্রেতার নাম বা ফোন..."
            className="w-full rounded-xl border border-slate-300 pl-3 pr-9 py-2 text-sm"
          />
          <button type="button" onClick={load} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500">
            <Search className="h-4 w-4" />
          </button>
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="all">সব স্ট্যাটাস</option>
          <option value="pending">Pending (অপেক্ষমান)</option>
          <option value="accepted">Accepted (গৃহীত)</option>
          <option value="packed">Packed</option>
          <option value="shipped">Shipped</option>
          <option value="delivered">Delivered</option>
          <option value="cancelled">Cancelled</option>
          <option value="returned">Returned</option>
        </select>
        <select
          value={methodFilter}
          onChange={(e) => setMethodFilter(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="all">সব পেমেন্ট মেথড</option>
          <option value="cod">Cash on Delivery</option>
          <option value="bkash">bKash</option>
          <option value="nagad">Nagad</option>
        </select>
        <div className="flex gap-2">
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="w-1/2 rounded-xl border border-slate-300 px-2 py-2 text-xs"
          />
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="w-1/2 rounded-xl border border-slate-300 px-2 py-2 text-xs"
          />
        </div>
      </div>

      {error && <ErrorBanner message={error} />}
      {success && <SuccessBanner message={success} />}

      {loading ? (
        <LoadingState />
      ) : orders.length === 0 ? (
        <EmptyState title="কোনো অর্ডার পাওয়া যায়নি" />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
          {/* Orders List */}
          <div className="lg:col-span-2 space-y-3">
            {orders.map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => {
                  setSelectedOrder(o);
                  setRestockQty(o.items.reduce((s, i) => s + i.qty, 0));
                  setRefundAmt(o.paidAmount);
                }}
                className={`w-full text-left rounded-2xl border p-4 bg-white shadow-sm transition ${
                  selectedOrder?.id === o.id ? 'border-teal-700 ring-1 ring-teal-700' : 'border-slate-200 hover:border-teal-400'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-sm font-bold text-teal-900">{o.orderRef}</span>
                  <span className="text-sm font-bold text-slate-900">{formatBDT(o.totalAmount)}</span>
                </div>
                <div className="text-xs font-medium text-slate-700 mt-1">
                  {o.customerName} • {o.customerPhone}
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <OrderStatusBadge status={o.status} />
                  <PaymentStatusBadge status={o.paymentStatus} />
                </div>
                <div className="mt-1.5 text-[11px] text-slate-400">{formatDhakaDateTime(o.createdAt)}</div>
              </button>
            ))}
          </div>

          {/* Detail Panel */}
          <div className="lg:col-span-3">
            {!selectedOrder ? (
              <EmptyState title="বিস্তারিত দেখতে বাম পাশ থেকে একটি অর্ডার নির্বাচন করুন" />
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <div className="font-mono text-lg font-bold text-teal-900">{selectedOrder.orderRef}</div>
                    <div className="text-sm font-semibold text-slate-800">
                      {selectedOrder.customerName} ({selectedOrder.customerPhone})
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {selectedOrder.deliveryAddress} — {selectedOrder.deliveryAreaName}
                    </div>
                    {selectedOrder.deliveryNotes && (
                      <div className="text-xs text-amber-700 mt-1">নোট: {selectedOrder.deliveryNotes}</div>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <OrderStatusBadge status={selectedOrder.status} />
                    <PaymentStatusBadge status={selectedOrder.paymentStatus} />
                  </div>
                </div>

                {/* Items */}
                <div className="space-y-2 text-sm">
                  <h3 className="font-bold text-slate-800 text-xs uppercase">পণ্য তালিকা</h3>
                  {selectedOrder.items.map((item) => (
                    <div key={item.id} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 p-2.5">
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={resolveImageUrl(item.productImage || undefined)}
                          alt={item.productNameBn}
                          className="h-12 w-12 rounded-lg object-cover border border-slate-200 shrink-0 bg-white"
                        />
                        <div className="min-w-0">
                          <div className="font-semibold truncate">{item.productNameBn}</div>
                          <div className="text-xs text-slate-500">
                            <span className="font-mono font-semibold text-slate-700">কোড: {item.sku}</span> • {item.variantLabel} × {item.qty} পিস
                          </div>
                        </div>
                      </div>
                      <div className="font-bold shrink-0">{formatBDT(item.lineTotal)}</div>
                    </div>
                  ))}
                  <div className="flex justify-between text-xs text-slate-600 pt-1">
                    <span>ডেলিভারি ফি</span>
                    <span>{formatBDT(selectedOrder.deliveryFee)}</span>
                  </div>
                  <div className="flex justify-between font-bold text-base text-teal-900">
                    <span>মোট বিল (পরিশোধ: {formatBDT(selectedOrder.paidAmount)} / বাকি: {formatBDT(selectedOrder.dueAmount)})</span>
                    <span>{formatBDT(selectedOrder.totalAmount)}</span>
                  </div>
                </div>

                {/* Payment Submissions Verification */}
                {selectedOrder.payments.length > 0 && (
                  <div className="rounded-xl border border-slate-200 p-4 space-y-3">
                    <h3 className="text-xs font-bold uppercase text-slate-700">পেমেন্ট ভেরিফিকেশন ({selectedOrder.paymentMethod})</h3>
                    {selectedOrder.payments.map((p) => (
                      <div key={p.id} className="space-y-2 text-xs">
                        <div className="flex justify-between">
                          <span>Sender: <strong>{p.senderNumber}</strong> • TrxID: <strong className="font-mono">{p.transactionId}</strong></span>
                          <span className="font-bold">{formatBDT(p.amount)}</span>
                        </div>
                        {p.status === 'awaiting_verification' && (
                          <div className="space-y-2 pt-1">
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => handlePaymentDecision(selectedOrder.id, p.id, 'verify')}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 font-bold text-white hover:bg-emerald-700"
                              >
                                <Check className="h-3.5 w-3.5" />
                                পেমেন্ট যাচাই ও গ্রহণ (Verify)
                              </button>
                              <input
                                value={rejectReason}
                                onChange={(e) => setRejectReason(e.target.value)}
                                placeholder="বাতিলের কারণ লিখুন..."
                                className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
                              />
                              <button
                                type="button"
                                onClick={() => handlePaymentDecision(selectedOrder.id, p.id, 'reject')}
                                className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 font-bold text-white hover:bg-rose-700"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                Reject
                              </button>
                            </div>
                          </div>
                        )}
                        {p.rejectionReason && (
                          <div className="text-rose-700">বাতিলের কারণ: {p.rejectionReason}</div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* Order Status Actions */}
                <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                  {selectedOrder.status === 'pending' && (
                    <button
                      type="button"
                      onClick={() => handleStatus(selectedOrder.id, 'accepted')}
                      className="rounded-xl bg-teal-700 px-4 py-2 text-xs font-bold text-white hover:bg-teal-800"
                    >
                      অর্ডার গ্রহণ করুন (Accept & Deduct Stock)
                    </button>
                  )}
                  {selectedOrder.status === 'accepted' && (
                    <button
                      type="button"
                      onClick={() => handleStatus(selectedOrder.id, 'packed')}
                      className="rounded-xl bg-sky-700 px-4 py-2 text-xs font-bold text-white"
                    >
                      প্যাক সম্পন্ন (Pack)
                    </button>
                  )}
                  {(selectedOrder.status === 'accepted' || selectedOrder.status === 'packed') && (
                    <button
                      type="button"
                      onClick={() => handleStatus(selectedOrder.id, 'shipped')}
                      className="rounded-xl bg-indigo-700 px-4 py-2 text-xs font-bold text-white"
                    >
                      পাঠানো হয়েছে (Ship)
                    </button>
                  )}
                  {['accepted', 'packed', 'shipped'].includes(selectedOrder.status) && (
                    <button
                      type="button"
                      onClick={() => handleStatus(selectedOrder.id, 'delivered')}
                      className="rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white"
                    >
                      ডেলিভারি সম্পন্ন (Deliver)
                    </button>
                  )}
                  {['pending', 'accepted', 'packed', 'shipped'].includes(selectedOrder.status) && (
                    <button
                      type="button"
                      onClick={() => setConfirmCancelOrder(selectedOrder)}
                      className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
                    >
                      বাতিল করুন (Cancel)
                    </button>
                  )}
                  {selectedOrder.status !== 'pending' && selectedOrder.status !== 'cancelled' && (
                    <Link
                      to={`/admin/invoice/online/${selectedOrder.id}`}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50"
                    >
                      <FileText className="h-4 w-4 text-teal-700" />
                      প্রিন্ট ইনভয়েস (Invoice)
                    </Link>
                  )}
                </div>

                {/* Customer Cancel / Return Requests */}
                {selectedOrder.requests.length > 0 && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4 space-y-3">
                    <h3 className="text-xs font-bold uppercase text-amber-900">গ্রাহকের অনুরোধ (Requests)</h3>
                    {selectedOrder.requests.map((r) => (
                      <div key={r.id} className="text-xs space-y-2 border-b border-amber-200/60 pb-2 last:border-none">
                        <div className="flex justify-between font-bold">
                          <span>{r.requestType === 'cancel' ? 'বাতিল অনুরোধ' : 'রিটার্ন অনুরোধ'} ({r.status})</span>
                        </div>
                        <p>কারণ: {r.reason}</p>
                        {r.status === 'requested' && (
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            {r.requestType === 'return' && (
                              <>
                                <label className="text-[11px]">
                                  রিস্টক (পিস):
                                  <input
                                    type="number"
                                    min={0}
                                    value={restockQty}
                                    onChange={(e) => setRestockQty(Number(e.target.value))}
                                    className="ml-1 w-16 rounded border border-slate-300 bg-white px-2 py-1"
                                  />
                                </label>
                                <label className="text-[11px]">
                                  রিফান্ড (৳):
                                  <input
                                    type="number"
                                    min={0}
                                    value={refundAmt}
                                    onChange={(e) => setRefundAmt(Number(e.target.value))}
                                    className="ml-1 w-20 rounded border border-slate-300 bg-white px-2 py-1"
                                  />
                                </label>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => handleResolveRequest(selectedOrder.id, r.id, 'approved')}
                              className="rounded-lg bg-emerald-600 px-3 py-1.5 font-bold text-white"
                            >
                              অনুমোদন (Approve)
                            </button>
                            <button
                              type="button"
                              onClick={() => handleResolveRequest(selectedOrder.id, r.id, 'rejected')}
                              className="rounded-lg bg-rose-600 px-3 py-1.5 font-bold text-white"
                            >
                              প্রত্যাখ্যান (Reject)
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* Status History */}
                <div className="text-xs space-y-1.5 border-t border-slate-100 pt-3">
                  <div className="font-bold text-slate-700">স্ট্যাটাস ইতিহাস</div>
                  {selectedOrder.statusHistory.map((h) => (
                    <div key={h.id} className="text-slate-600">
                      <span className="font-semibold">{h.toStatus}</span> — {h.note || '-'} ({h.changedByName || 'System'}, {formatDhakaDateTime(h.createdAt)})
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(confirmCancelOrder)}
        danger
        title="অর্ডার বাতিল নিশ্চিত করুন"
        message={`আপনি কি নিশ্চিতভাবে ${confirmCancelOrder?.orderRef} অর্ডারটি বাতিল করতে চান? পূর্বে গৃহীত অর্ডারের স্টক পুনরায় যোগ হয়ে যাবে।`}
        confirmLabel="হ্যাঁ, বাতিল করুন"
        onCancel={() => setConfirmCancelOrder(null)}
        onConfirm={() => {
          if (confirmCancelOrder) {
            handleStatus(confirmCancelOrder.id, 'cancelled', 'স্টাফ কর্তৃক বাতিলকৃত');
            setConfirmCancelOrder(null);
          }
        }}
      />
    </div>
  );
}
