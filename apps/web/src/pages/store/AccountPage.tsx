import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FileText, LogOut, MapPin, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { formatBDT, formatDhakaDateTime, type OnlineOrder, type SavedAddress } from '@feni/shared';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useSettings } from '../../context/SettingsContext';
import { EmptyState, ErrorBanner, LoadingState, OrderStatusBadge, PaymentStatusBadge, SuccessBanner } from '../../components/UiStates';

export function AccountPage() {
  const { user, login, register, logout } = useAuth();
  const { addItem } = useCart();
  const { settings } = useSettings();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [identifier, setIdentifier] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [orders, setOrders] = useState<OnlineOrder[]>([]);
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  // New Address Form
  const [addrLabel, setAddrLabel] = useState('বাসা');
  const [addrRecipient, setAddrRecipient] = useState('');
  const [addrPhone, setAddrPhone] = useState('');
  const [addrArea, setAddrArea] = useState('feni-town');
  const [addrLine, setAddrLine] = useState('');

  async function loadAccountData() {
    setLoading(true);
    try {
      const [ordRes, addrRes] = await Promise.all([api.getMyOrders(), api.getSavedAddresses()]);
      setOrders(ordRes.orders);
      setAddresses(addrRes.addresses);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (user) {
      loadAccountData();
      setAddrRecipient(user.name);
      setAddrPhone(user.phone);
    }
  }, [user]);

  async function handleAuth(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    try {
      if (mode === 'login') {
        await login(identifier, password);
      } else {
        await register({ name, phone, email, password });
      }
    } catch (err: any) {
      setError(err.message || 'লগইন করা যায়নি');
    }
  }

  async function handleAddAddress(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    try {
      await api.saveAddress({
        label: addrLabel,
        recipientName: addrRecipient,
        phone: addrPhone,
        areaId: addrArea,
        addressLine: addrLine,
        isDefault: addresses.length === 0,
      });
      setAddrLine('');
      await loadAccountData();
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function handleReorder(order: OnlineOrder) {
    setError('');
    setInfoMsg('');
    try {
      // Revalidate current catalog prices & availability from server
      const res = await api.getProducts();
      const variantMap = new Map<string, { product: any; variant: any }>();
      for (const p of res.products) {
        for (const v of p.variants) {
          variantMap.set(v.id, { product: p, variant: v });
        }
      }
      let addedCount = 0;
      for (const item of order.items) {
        const current = variantMap.get(item.variantId);
        if (current && current.variant.stockQty > 0) {
          addItem({
            variantId: current.variant.id,
            productId: current.product.id,
            productSlug: current.product.slug,
            nameBn: current.product.nameBn,
            nameEn: current.product.nameEn,
            sku: current.variant.sku,
            size: current.variant.size,
            qualityGrade: current.variant.qualityGrade,
            materialOrColor: current.variant.materialOrColor,
            image: current.product.images[0],
            unitPrice: current.variant.offerPrice ?? current.variant.sellingPrice,
            qty: Math.min(item.qty, current.variant.stockQty),
          });
          addedCount++;
        }
      }
      if (addedCount === 0) {
        setError('এই অর্ডারের কোনো পণ্য বর্তমানে স্টকে নেই');
      } else {
        navigate('/cart');
      }
    } catch (err: any) {
      setError(err.message || 'রি-অর্ডার করতে সমস্যা হয়েছে');
    }
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-10">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h1 className="text-xl font-bold text-slate-900">
            {mode === 'login' ? 'গ্রাহক লগইন (Customer Login)' : 'নতুন অ্যাকাউন্ট খুলুন'}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            সংরক্ষিত ঠিকানা, অর্ডার ইতিহাস এবং দ্রুত রি-অর্ডারের জন্য লগইন করুন।
          </p>

          {error && (
            <div className="mt-4">
              <ErrorBanner message={error} />
            </div>
          )}

          <form onSubmit={handleAuth} className="mt-5 space-y-3.5">
            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">নাম *</label>
                  <input
                    required
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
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
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">ইমেইল (ঐচ্ছিক)</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </div>
              </>
            )}

            {mode === 'login' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">মোবাইল নম্বর বা ইমেইল *</label>
                <input
                  required
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="01711223344"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">পাসওয়ার্ড *</label>
              <input
                required
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              className="w-full min-h-[44px] rounded-xl bg-teal-700 text-sm font-bold text-white hover:bg-teal-800"
            >
              {mode === 'login' ? 'লগইন করুন' : 'রেজিস্টার করুন'}
            </button>
          </form>

          {(import.meta as any).env?.VITE_DEMO_MODE !== 'false' && mode === 'login' && (
            <button
              type="button"
              onClick={() => login('customer@feniporda.com', 'DemoCust!2026')}
              className="mt-3 w-full rounded-xl border border-teal-200 bg-teal-50 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-100"
            >
              ডেমো গ্রাহক হিসেবে লগইন করুন (ফারহানা আক্তার)
            </button>
          )}

          <div className="mt-4 text-center text-xs text-slate-600">
            {mode === 'login' ? (
              <button type="button" onClick={() => setMode('register')} className="font-semibold text-teal-700 hover:underline">
                নতুন অ্যাকাউন্ট খুলতে এখানে ক্লিক করুন
              </button>
            ) : (
              <button type="button" onClick={() => setMode('login')} className="font-semibold text-teal-700 hover:underline">
                আগে থেকেই অ্যাকাউন্ট আছে? লগইন করুন
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div>
          <h1 className="text-xl font-bold text-slate-900">{user.name}</h1>
          <p className="text-sm text-slate-500">{user.phone} {user.email ? `• ${user.email}` : ''}</p>
        </div>
        <div className="flex items-center gap-3">
          {user.role !== 'customer' && (
            <Link to="/admin" className="rounded-xl bg-teal-700 px-4 py-2 text-xs font-bold text-white">
              অ্যাডমিন প্যানেল
            </Link>
          )}
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <LogOut className="h-4 w-4" />
            লগআউট
          </button>
        </div>
      </div>

      {error && <ErrorBanner message={error} />}
      {infoMsg && <SuccessBanner message={infoMsg} />}
      {loading && <LoadingState />}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Order History */}
        <div className="lg:col-span-2 space-y-4">
          <h2 className="text-lg font-bold text-slate-900">আমার অর্ডারসমূহ (Order History)</h2>
          {orders.length === 0 ? (
            <EmptyState title="এখনো কোনো অর্ডার নেই" />
          ) : (
            orders.map((o) => (
              <div key={o.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono font-bold text-teal-900">{o.orderRef}</span>
                    <span className="ml-2 text-xs text-slate-500">{formatDhakaDateTime(o.createdAt)}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <OrderStatusBadge status={o.status} />
                    <PaymentStatusBadge status={o.paymentStatus} />
                  </div>
                </div>

                <div className="text-xs text-slate-600">
                  {o.items.map((i) => `${i.productNameBn} (${i.qty} পিস)`).join(', ')}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <div className="font-bold text-slate-900">{formatBDT(o.totalAmount)}</div>
                  <div className="flex flex-wrap gap-2">
                    <Link
                      to={`/track?orderRef=${encodeURIComponent(o.orderRef)}&token=${encodeURIComponent(o.trackingToken || '')}`}
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      ট্র্যাক করুন
                    </Link>
                    {o.status !== 'pending' && o.status !== 'cancelled' && (
                      <Link
                        to={`/admin/invoice/online/${o.id}?token=${encodeURIComponent(o.trackingToken || '')}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        ইনভয়েস
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => handleReorder(o)}
                      className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      আবার অর্ডার (Reorder)
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Saved Addresses */}
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-slate-900">সংরক্ষিত ঠিকানা (Saved Addresses)</h2>
          {addresses.map((a) => (
            <div key={a.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex items-start justify-between gap-2">
              <div className="text-sm">
                <div className="font-bold text-teal-900 flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" />
                  {a.label}
                </div>
                <div className="text-slate-800 font-medium">{a.recipientName} • {a.phone}</div>
                <div className="text-xs text-slate-600 mt-0.5">{a.addressLine}</div>
              </div>
              <button
                type="button"
                aria-label="ঠিকানা মুছুন"
                onClick={async () => {
                  await api.deleteAddress(a.id);
                  loadAccountData();
                }}
                className="text-rose-600 hover:bg-rose-50 p-1.5 rounded-lg"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}

          <form onSubmit={handleAddAddress} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
              <Plus className="h-4 w-4 text-teal-700" />
              নতুন ঠিকানা যোগ করুন
            </h3>
            <input
              required
              value={addrLabel}
              onChange={(e) => setAddrLabel(e.target.value)}
              placeholder="লেবেল (যেমন: বাসা / অফিস)"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              required
              value={addrRecipient}
              onChange={(e) => setAddrRecipient(e.target.value)}
              placeholder="প্রাপকের নাম"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              required
              value={addrPhone}
              onChange={(e) => setAddrPhone(e.target.value)}
              placeholder="মোবাইল নম্বর"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <select
              value={addrArea}
              onChange={(e) => setAddrArea(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              {settings.deliveryAreas.map((area) => (
                <option key={area.id} value={area.id}>
                  {area.nameBn}
                </option>
              ))}
            </select>
            <textarea
              required
              rows={2}
              value={addrLine}
              onChange={(e) => setAddrLine(e.target.value)}
              placeholder="বিস্তারিত ঠিকানা"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-teal-700 py-2 text-xs font-bold text-white hover:bg-teal-800"
            >
              ঠিকানা সংরক্ষণ করুন
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
