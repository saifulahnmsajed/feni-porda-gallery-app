import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, FileText, KeyRound, MessageCircle, PackageSearch, Send } from 'lucide-react';
import {
  buildOrderWhatsAppUrl,
  formatBDT,
  formatDhakaDateTime,
  ORDER_STATUS_LABELS,
  type OnlineOrder,
} from '@feni/shared';
import { api } from '../../lib/api';
import { ErrorBanner, LoadingState, OrderStatusBadge, PaymentStatusBadge, SuccessBanner } from '../../components/UiStates';

export function TrackOrderPage() {
  const [searchParams] = useSearchParams();
  const [orderRef, setOrderRef] = useState(searchParams.get('orderRef') || '');
  const [token, setToken] = useState(searchParams.get('token') || '');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [demoOtpHint, setDemoOtpHint] = useState('');

  const [order, setOrder] = useState<OnlineOrder | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [reqType, setReqType] = useState<'cancel' | 'return'>('cancel');
  const [reqReason, setReqReason] = useState('');
  const [reqSuccess, setReqSuccess] = useState('');

  async function fetchOrder(refVal: string, tokVal?: string, phoneVal?: string, otpVal?: string) {
    setLoading(true);
    setError('');
    try {
      const res = await api.trackOrder({
        orderRef: refVal,
        token: tokVal || undefined,
        phone: phoneVal || undefined,
        otp: otpVal || undefined,
      });
      setOrder(res.order);
      setReqType(res.order.status === 'delivered' ? 'return' : 'cancel');
    } catch (err: any) {
      setOrder(null);
      setError(err.message || 'অর্ডার তথ্য যাচাই করা যায়নি');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const qRef = searchParams.get('orderRef');
    const qTok = searchParams.get('token');
    if (qRef && qTok) {
      setOrderRef(qRef);
      setToken(qTok);
      fetchOrder(qRef, qTok);
    }
  }, [searchParams]);

  async function handleRequestOtp(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    try {
      const res = await api.requestTrackingOtp(orderRef, phone);
      setOtpSent(true);
      if (res.demoOtp) setDemoOtpHint(res.demoOtp);
    } catch (err: any) {
      setError(err.message || 'OTP পাঠানো যায়নি');
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    await fetchOrder(orderRef, undefined, phone, otp);
  }

  async function handleSubmitCustomerRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!order) return;
    setError('');
    setReqSuccess('');
    try {
      const res = await api.submitOrderRequest(order.id, {
        requestType: reqType,
        reason: reqReason,
        trackingToken: token || order.trackingToken,
      });
      setOrder(res.order);
      setReqReason('');
      setReqSuccess('আপনার অনুরোধটি সফলভাবে দোকানে পাঠানো হয়েছে।');
    } catch (err: any) {
      setError(err.message || 'অনুরোধ পাঠানো যায়নি');
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">অর্ডার ট্র্যাকিং (Track Order)</h1>
        <p className="text-sm text-slate-500">
          নিরাপদ ট্র্যাকিং লিংক অথবা অর্ডার নম্বর + মোবাইল নম্বর ও OTP যাচাইয়ের মাধ্যমে অর্ডারের অবস্থা দেখুন।
        </p>
      </div>

      {!order && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <form onSubmit={otpSent ? handleVerifyOtp : handleRequestOtp} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">অর্ডার নম্বর (Order Ref) *</label>
                <input
                  required
                  type="text"
                  value={orderRef}
                  onChange={(e) => setOrderRef(e.target.value)}
                  placeholder="যেমন: FPG-2611-1001"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">মোবাইল নম্বর *</label>
                <input
                  required
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>

            {otpSent && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">যাচাইকরণ কোড (OTP) *</label>
                <input
                  required
                  type="text"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  placeholder="৪-৬ সংখ্যার OTP দিন"
                  className="w-full sm:w-64 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono"
                />
                {demoOtpHint && (
                  <p className="mt-1 text-xs font-semibold text-teal-700">
                    ডেমো OTP কোড: <span className="font-mono">{demoOtpHint}</span>
                  </p>
                )}
              </div>
            )}

            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-teal-800"
            >
              {otpSent ? <PackageSearch className="h-4 w-4" /> : <KeyRound className="h-4 w-4" />}
              {otpSent ? 'OTP যাচাই করে অর্ডার দেখুন' : 'OTP কোড পাঠান'}
            </button>
          </form>
        </div>
      )}

      {loading && <LoadingState />}
      {error && <ErrorBanner message={error} />}
      {reqSuccess && <SuccessBanner message={reqSuccess} />}

      {order && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <div className="text-xs text-slate-500">অর্ডার নম্বর</div>
                <div className="text-xl font-bold font-mono text-teal-900">{order.orderRef}</div>
                <div className="text-xs text-slate-500 mt-1">{formatDhakaDateTime(order.createdAt)}</div>
              </div>
              <div className="flex flex-wrap gap-2">
                <OrderStatusBadge status={order.status} />
                <PaymentStatusBadge status={order.paymentStatus} />
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <div className="text-xs font-semibold text-slate-500">ডেলিভারি ঠিকানা</div>
                <div className="font-semibold text-slate-900">{order.customerName} ({order.customerPhone})</div>
                <div className="text-slate-600">{order.deliveryAddress} — {order.deliveryAreaName}</div>
              </div>
              <div className="sm:text-right">
                <div className="text-xs font-semibold text-slate-500">বিলের বিবরণ</div>
                <div className="text-slate-800">মোট: <strong>{formatBDT(order.totalAmount)}</strong></div>
                <div className="text-xs text-slate-600">
                  পরিশোধিত: {formatBDT(order.paidAmount)} • বাকি: {formatBDT(order.dueAmount)}
                </div>
              </div>
            </div>

            {/* Items */}
            <div className="mt-4 border-t border-slate-100 pt-4 space-y-2">
              {order.items.map((item) => (
                <div key={item.id} className="flex justify-between text-sm">
                  <span>
                    {item.productNameBn} ({item.variantLabel}) × {item.qty} পিস
                  </span>
                  <span className="font-semibold">{formatBDT(item.lineTotal)}</span>
                </div>
              ))}
            </div>

            <div className="mt-5 flex flex-wrap gap-3">
              {order.status !== 'pending' && order.status !== 'cancelled' && (
                <Link
                  to={`/admin/invoice/online/${order.id}?token=${encodeURIComponent(token || order.trackingToken || '')}`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                >
                  <FileText className="h-4 w-4 text-teal-700" />
                  ইনভয়েস দেখুন / প্রিন্ট
                </Link>
              )}
              <a
                href={buildOrderWhatsAppUrl(order.orderRef, order.customerName)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <MessageCircle className="h-4 w-4" />
                অর্ডার সাপোর্ট (WhatsApp)
              </a>
            </div>
          </div>

          {/* Timeline */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-bold text-slate-900 mb-4">অর্ডার টাইমলাইন (Status Timeline)</h2>
            <ol className="space-y-4 border-l-2 border-teal-200 pl-4 ml-2">
              {order.statusHistory.map((h) => (
                <li key={h.id} className="relative">
                  <CheckCircle2 className="h-4 w-4 text-teal-700 bg-white absolute -left-[25px] top-0.5" />
                  <div className="text-sm font-bold text-slate-900">
                    {ORDER_STATUS_LABELS[h.toStatus]?.bn} ({ORDER_STATUS_LABELS[h.toStatus]?.en})
                  </div>
                  {h.note && <div className="text-xs text-slate-600">{h.note}</div>}
                  <div className="text-[11px] text-slate-400 mt-0.5">{formatDhakaDateTime(h.createdAt)}</div>
                </li>
              ))}
            </ol>
          </div>

          {/* Cancellation / Return Requests */}
          {(order.requests.length > 0 || ['pending', 'accepted', 'packed', 'delivered'].includes(order.status)) && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
              <h2 className="text-base font-bold text-slate-900">
                {order.status === 'delivered' ? 'রিটার্ন অনুরোধ (Return Request)' : 'অর্ডার বাতিলের অনুরোধ (Cancellation Request)'}
              </h2>

              {order.requests.map((r) => (
                <div key={r.id} className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-bold">
                      {r.requestType === 'cancel' ? 'বাতিল অনুরোধ' : 'রিটার্ন অনুরোধ'}
                    </span>
                    <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-semibold uppercase">
                      {r.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1">কারণ: {r.reason}</p>
                  {r.staffNote && <p className="text-xs text-teal-800 mt-1">দোকানের মন্তব্য: {r.staffNote}</p>}
                </div>
              ))}

              {['pending', 'accepted', 'packed', 'delivered'].includes(order.status) && (
                <form onSubmit={handleSubmitCustomerRequest} className="space-y-3">
                  <textarea
                    required
                    rows={2}
                    value={reqReason}
                    onChange={(e) => setReqReason(e.target.value)}
                    placeholder="বাতিল বা রিটার্ন করার কারণ বিস্তারিত লিখুন..."
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-2 text-xs font-bold text-rose-800 hover:bg-rose-100"
                  >
                    <Send className="h-3.5 w-3.5" />
                    অনুরোধ পাঠান
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
