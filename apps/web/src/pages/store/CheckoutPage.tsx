import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, MessageCircle, ShieldAlert, Truck, WifiOff } from 'lucide-react';
import {
  buildOrderWhatsAppUrl,
  formatBDT,
  type OnlineOrder,
  type OnlinePaymentMethod,
  type SavedAddress,
} from '@feni/shared';
import { api } from '../../lib/api';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { useSettings } from '../../context/SettingsContext';
import { EmptyState, ErrorBanner, OrderStatusBadge, PaymentStatusBadge } from '../../components/UiStates';

export function CheckoutPage() {
  const { items, subtotal, clearCart } = useCart();
  const { user } = useAuth();
  const { settings, isOnline } = useSettings();

  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [customerName, setCustomerName] = useState(user?.name || '');
  const [customerPhone, setCustomerPhone] = useState(user?.phone || '');
  const [deliveryAreaId, setDeliveryAreaId] = useState(
    settings.deliveryAreas.find((a) => a.enabled)?.id || 'feni-town',
  );
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<OnlinePaymentMethod>(
    settings.enabledPaymentMethods[0] || 'cod',
  );
  const [senderNumber, setSenderNumber] = useState('');
  const [transactionId, setTransactionId] = useState('');
  const [bkashGatewayReady, setBkashGatewayReady] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdOrder, setCreatedOrder] = useState<OnlineOrder | null>(null);
  const clientRequestIdRef = useRef(`chk-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);

  useEffect(() => {
    api
      .getBkashGatewayStatus()
      .then((s) => setBkashGatewayReady(Boolean(s.gatewayConfigured)))
      .catch(() => setBkashGatewayReady(false));
  }, []);

  useEffect(() => {
    if (user) {
      setCustomerName((prev) => prev || user.name);
      setCustomerPhone((prev) => prev || user.phone);
      api
        .getSavedAddresses()
        .then((res) => {
          setSavedAddresses(res.addresses);
          const def = res.addresses.find((a) => a.isDefault) || res.addresses[0];
          if (def && !deliveryAddress) {
            setCustomerName(def.recipientName);
            setCustomerPhone(def.phone);
            setDeliveryAreaId(def.areaId);
            setDeliveryAddress(def.addressLine);
          }
        })
        .catch(() => {});
    }
  }, [user]);

  const selectedArea = settings.deliveryAreas.find((a) => a.id === deliveryAreaId);
  const deliveryFee = selectedArea ? selectedArea.fee : 0;
  const grandTotal = subtotal + deliveryFee;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!isOnline) {
      setError('ইন্টারনেট সংযোগ নেই। দাম এবং স্টক যাচাই করে অর্ডার পাঠাতে অনলাইন সংযোগ প্রয়োজন।');
      return;
    }

    setSubmitting(true);
    try {
      if (paymentMethod === 'bkash' && bkashGatewayReady && !transactionId.trim()) {
        const gw = await api.createBkashGatewayPayment({
          checkoutPayload: {
            clientRequestId: clientRequestIdRef.current,
            customerName,
            customerPhone,
            deliveryAreaId,
            deliveryAddress,
            deliveryNotes: deliveryNotes || null,
            paymentMethod: 'cod', // order created first, then verified via bKash gateway callback
            items: items.map((i) => ({ variantId: i.variantId, qty: i.qty })),
          },
        });
        clearCart();
        window.location.href = gw.bkashURL;
        return;
      }

      const res = await api.createOrder({
        clientRequestId: clientRequestIdRef.current,
        customerName,
        customerPhone,
        deliveryAreaId,
        deliveryAddress,
        deliveryNotes: deliveryNotes || null,
        paymentMethod,
        senderNumber: paymentMethod === 'cod' ? null : senderNumber,
        transactionId: paymentMethod === 'cod' ? null : transactionId,
        items: items.map((i) => ({ variantId: i.variantId, qty: i.qty })),
      });
      setCreatedOrder(res.order);
      clearCart();
    } catch (err: any) {
      setError(err.message || 'অর্ডার জমা দিতে সমস্যা হয়েছে');
    } finally {
      setSubmitting(false);
    }
  }

  if (createdOrder) {
    const trackUrl = `/track?orderRef=${encodeURIComponent(createdOrder.orderRef)}&token=${encodeURIComponent(createdOrder.trackingToken || '')}`;
    return (
      <div className="mx-auto max-w-2xl px-4 py-10">
        <div className="rounded-2xl border border-emerald-200 bg-white p-6 sm:p-8 shadow-sm text-center">
          <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-600" />
          <h1 className="mt-3 text-2xl font-bold text-slate-900">অর্ডার সফলভাবে জমা হয়েছে!</h1>
          <p className="mt-1 text-sm text-slate-600">
            দোকান থেকে অর্ডারটি গ্রহণ (Accept) করার পর স্টক নিশ্চিত করা হবে।
          </p>

          <div className="mt-5 rounded-xl bg-teal-50 p-4 text-left text-sm space-y-2">
            <div className="flex justify-between">
              <span className="text-slate-600">অর্ডার নম্বর (Order Ref):</span>
              <span className="font-mono font-bold text-teal-900">{createdOrder.orderRef}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">মোট বিল (Total):</span>
              <span className="font-bold text-slate-900">{formatBDT(createdOrder.totalAmount)}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-600">অর্ডার অবস্থা:</span>
              <OrderStatusBadge status={createdOrder.status} />
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-600">পেমেন্ট অবস্থা:</span>
              <PaymentStatusBadge status={createdOrder.paymentStatus} />
            </div>
          </div>

          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              to={trackUrl}
              className="rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-teal-800"
            >
              অর্ডার ট্র্যাক করুন (Track Order)
            </Link>
            <a
              href={buildOrderWhatsAppUrl(createdOrder.orderRef, createdOrder.customerName)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-700"
            >
              <MessageCircle className="h-4 w-4" />
              WhatsApp সহায়তা
            </a>
          </div>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <EmptyState
          title="চেকআউট করার জন্য কার্টে কোনো পণ্য নেই"
          action={
            <Link to="/products" className="rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white">
              পণ্য দেখুন
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <h1 className="text-2xl font-bold text-slate-900 mb-6">চেকআউট ও অর্ডার নিশ্চিতকরণ (Checkout)</h1>

      {!isOnline && (
        <div className="mb-6 flex items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <WifiOff className="h-5 w-5 shrink-0 text-amber-700" />
          <span>অর্ডার সাবমিট করতে এবং সর্বশেষ স্টক ও দাম যাচাই করতে ইন্টারনেট সংযোগ চালু করুন।</span>
        </div>
      )}

      {error && (
        <div className="mb-6">
          <ErrorBanner message={error} />
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Saved addresses */}
          {savedAddresses.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-sm font-bold text-slate-800 mb-3">সংরক্ষিত ঠিকানা (Saved Addresses)</h2>
              <div className="flex flex-wrap gap-2">
                {savedAddresses.map((addr) => (
                  <button
                    key={addr.id}
                    type="button"
                    onClick={() => {
                      setCustomerName(addr.recipientName);
                      setCustomerPhone(addr.phone);
                      setDeliveryAreaId(addr.areaId);
                      setDeliveryAddress(addr.addressLine);
                    }}
                    className="rounded-xl border border-teal-200 bg-teal-50/50 px-3 py-2 text-left text-xs hover:bg-teal-100"
                  >
                    <div className="font-bold text-teal-900">{addr.label}</div>
                    <div className="text-slate-600">{addr.addressLine}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Customer & Delivery */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Truck className="h-5 w-5 text-teal-700" />
              ডেলিভারি তথ্য (Delivery Details)
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ক্রেতার নাম (Full Name) *</label>
                <input
                  required
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="আপনার পূর্ণ নাম লিখুন"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">মোবাইল নম্বর (BD Mobile) *</label>
                <input
                  required
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">ডেলিভারি এলাকা (Delivery Area) *</label>
              <select
                value={deliveryAreaId}
                onChange={(e) => setDeliveryAreaId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium"
              >
                {settings.deliveryAreas
                  .filter((a) => a.enabled)
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.nameBn} ({a.nameEn}) — {a.fee === 0 ? 'ফ্রি' : formatBDT(a.fee)}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">সম্পূর্ণ ঠিকানা (Address) *</label>
              <textarea
                required
                rows={2}
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                placeholder="বাসা/ফ্ল্যাট নম্বর, রোড, এলাকা বা কুরিয়ার পয়েন্ট"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">ডেলিভারি নোট (ঐচ্ছিক)</label>
              <input
                type="text"
                value={deliveryNotes}
                onChange={(e) => setDeliveryNotes(e.target.value)}
                placeholder="যেমন: বিকেল ৫টার পর ডেলিভারি"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>
          </div>

          {/* Payment Method */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <h2 className="text-base font-bold text-slate-900">পেমেন্ট পদ্ধতি (Payment Method)</h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {settings.enabledPaymentMethods.map((method) => {
                const labels: Record<OnlinePaymentMethod, { title: string; sub: string }> = {
                  cod: { title: 'Cash on Delivery', sub: 'পণ্য হাতে পেয়ে পরিশোধ' },
                  bkash: { title: 'bKash (বিকাশ)', sub: 'ম্যানুয়াল সেন্ড মানি' },
                  nagad: { title: 'Nagad (নগদ)', sub: 'ম্যানুয়াল সেন্ড মানি' },
                };
                const active = paymentMethod === method;
                return (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setPaymentMethod(method)}
                    className={`rounded-xl border p-3.5 text-left transition ${
                      active ? 'border-teal-700 bg-teal-50 ring-1 ring-teal-700' : 'border-slate-200 hover:border-teal-400'
                    }`}
                  >
                    <div className="text-sm font-bold text-slate-900">{labels[method].title}</div>
                    <div className="text-xs text-slate-500 mt-0.5">{labels[method].sub}</div>
                  </button>
                );
              })}
            </div>

            {(paymentMethod === 'bkash' || paymentMethod === 'nagad') && (
              <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-4 space-y-3">
                {paymentMethod === 'bkash' && bkashGatewayReady ? (
                  <div className="text-sm text-teal-950 space-y-1">
                    <div className="font-bold text-emerald-800">
                      bKash Tokenized Checkout Gateway সক্রিয় আছে (Merchant: {settings.paymentNumber})
                    </div>
                    <p className="text-xs text-slate-600">
                      “অর্ডার কনফার্ম করুন” বাটনে ক্লিক করলে আপনাকে সরাসরি bKash-এর অফিসিয়াল পেমেন্ট গেটওয়েতে নিয়ে যাওয়া হবে।
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="text-sm text-teal-950">
                      {paymentMethod === 'bkash' ? (
                        <>
                          আপনার bKash অ্যাপ থেকে <strong>Make Payment (পেমেন্ট করুন)</strong> অপশনে গিয়ে নিচের মার্চেন্ট নম্বরে{' '}
                          <strong className="text-base">{formatBDT(grandTotal)}</strong> পেমেন্ট করুন ({settings.paymentAccountType}):
                        </>
                      ) : (
                        <>
                          নিচের নম্বরে <strong className="text-base">{formatBDT(grandTotal)}</strong> Nagad Send Money করুন:
                        </>
                      )}
                      <div className="mt-1 font-mono text-lg font-bold text-teal-800">{settings.paymentNumber}</div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">যে নম্বর থেকে পাঠিয়েছেন *</label>
                        <input
                          required
                          type="tel"
                          value={senderNumber}
                          onChange={(e) => setSenderNumber(e.target.value)}
                          placeholder="01XXXXXXXXX"
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Transaction ID (TrxID) *</label>
                        <input
                          required
                          type="text"
                          value={transactionId}
                          onChange={(e) => setTransactionId(e.target.value)}
                          placeholder="যেমন: BKA98451234"
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-mono"
                        />
                      </div>
                    </div>
                    <p className="text-xs text-teal-800 flex items-center gap-1.5">
                      <ShieldAlert className="h-4 w-4 shrink-0" />
                      সাবমিট করার পর পেমেন্টটি “যাচাইয়ের অপেক্ষায় (Awaiting Verification)” হিসেবে থাকবে।
                    </p>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Summary */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm h-fit space-y-4">
          <h2 className="text-base font-bold text-slate-900">অর্ডার সামারি ({items.length} আইটেম)</h2>
          <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto">
            {items.map((item) => (
              <div key={item.variantId} className="py-2.5 flex justify-between text-sm gap-2">
                <div>
                  <div className="font-semibold text-slate-800">{item.nameBn}</div>
                  <div className="text-xs text-slate-500">
                    {item.size} × {item.qty} পিস
                  </div>
                </div>
                <div className="font-bold text-slate-900">{formatBDT(item.unitPrice * item.qty)}</div>
              </div>
            ))}
          </div>

          <div className="border-t border-slate-200 pt-3 space-y-2 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>সাবটোটাল (Subtotal)</span>
              <span className="font-semibold text-slate-900">{formatBDT(subtotal)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>ডেলিভারি চার্জ ({selectedArea?.nameBn})</span>
              <span className="font-semibold text-slate-900">{formatBDT(deliveryFee)}</span>
            </div>
            <div className="flex justify-between text-base font-bold text-teal-900 border-t border-slate-200 pt-2">
              <span>সর্বমোট (Grand Total)</span>
              <span>{formatBDT(grandTotal)}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || !isOnline}
            className="w-full min-h-[48px] rounded-xl bg-teal-700 px-5 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-50"
          >
            {submitting ? 'অর্ডার পাঠানো হচ্ছে...' : 'অর্ডার কনফার্ম করুন (Confirm Order)'}
          </button>
        </div>
      </form>
    </div>
  );
}
