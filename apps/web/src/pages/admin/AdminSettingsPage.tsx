import React, { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import type { DeliveryArea, OnlinePaymentMethod } from '@feni/shared';
import { api } from '../../lib/api';
import { useSettings } from '../../context/SettingsContext';
import { ErrorBanner, SuccessBanner } from '../../components/UiStates';

export function AdminSettingsPage() {
  const { settings, refreshSettings } = useSettings();
  const [paymentNumber, setPaymentNumber] = useState(settings.paymentNumber);
  const [paymentAccountType, setPaymentAccountType] = useState(settings.paymentAccountType);
  const [enabledMethods, setEnabledMethods] = useState<OnlinePaymentMethod[]>(settings.enabledPaymentMethods);
  const [deliveryAreas, setDeliveryAreas] = useState<DeliveryArea[]>(settings.deliveryAreas);
  const [maxDiscount, setMaxDiscount] = useState(settings.maxSalespersonDiscountPercent);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    setPaymentNumber(settings.paymentNumber);
    setPaymentAccountType(settings.paymentAccountType);
    setEnabledMethods(settings.enabledPaymentMethods);
    setDeliveryAreas(settings.deliveryAreas);
    setMaxDiscount(settings.maxSalespersonDiscountPercent);
  }, [settings]);

  function toggleMethod(m: OnlinePaymentMethod) {
    setEnabledMethods((prev) => (prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      await api.updateSettings({
        paymentNumber,
        paymentAccountType,
        enabledPaymentMethods: enabledMethods,
        deliveryAreas,
        maxSalespersonDiscountPercent: Number(maxDiscount),
      });
      await refreshSettings();
      setSuccess('দোকানের সেটিংস সফলভাবে সংরক্ষণ করা হয়েছে!');
    } catch (err: any) {
      setError(err.message);
    }
  }

  return (
    <div className="max-w-3xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">দোকানের সেটিংস (Shop Settings)</h1>
        <p className="text-xs text-slate-500">পেমেন্ট নম্বর, সক্রিয় পেমেন্ট মাধ্যম, ডেলিভারি চার্জ ও ডিসকাউন্ট সীমা</p>
      </div>

      {error && <ErrorBanner message={error} />}
      {success && <SuccessBanner message={success} />}

      <form onSubmit={handleSave} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1">bKash / Nagad নম্বর *</label>
            <input
              required
              value={paymentNumber}
              onChange={(e) => setPaymentNumber(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">অ্যাকাউন্ট ধরন</label>
            <select
              value={paymentAccountType}
              onChange={(e) => setPaymentAccountType(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="Personal">Personal</option>
              <option value="Merchant">Merchant</option>
              <option value="Agent">Agent</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Salesperson সর্বোচ্চ ডিসকাউন্ট (%)</label>
            <input
              type="number"
              min={0}
              max={100}
              value={maxDiscount}
              onChange={(e) => setMaxDiscount(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-2">সক্রিয় অনলাইন পেমেন্ট মাধ্যম</label>
          <div className="flex flex-wrap gap-4 text-sm">
            {(['cod', 'bkash', 'nagad'] as OnlinePaymentMethod[]).map((m) => (
              <label key={m} className="inline-flex items-center gap-2 font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={enabledMethods.includes(m)}
                  onChange={() => toggleMethod(m)}
                />
                <span className="uppercase">{m}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="space-y-2 border-t border-slate-100 pt-4">
          <div className="text-xs font-bold text-slate-700">ডেলিভারি এলাকা ও ফি (Delivery Areas & Fees)</div>
          {deliveryAreas.map((area, idx) => (
            <div key={area.id} className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-center rounded-xl bg-slate-50 p-2.5 text-xs">
              <input
                value={area.nameBn}
                onChange={(e) =>
                  setDeliveryAreas((prev) => prev.map((a, i) => (i === idx ? { ...a, nameBn: e.target.value } : a)))
                }
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
              />
              <input
                value={area.nameEn}
                onChange={(e) =>
                  setDeliveryAreas((prev) => prev.map((a, i) => (i === idx ? { ...a, nameEn: e.target.value } : a)))
                }
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
              />
              <input
                type="number"
                min={0}
                value={area.fee}
                onChange={(e) =>
                  setDeliveryAreas((prev) =>
                    prev.map((a, i) => (i === idx ? { ...a, fee: Number(e.target.value) } : a)),
                  )
                }
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-bold"
              />
              <label className="inline-flex items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={area.enabled}
                  onChange={(e) =>
                    setDeliveryAreas((prev) =>
                      prev.map((a, i) => (i === idx ? { ...a, enabled: e.target.checked } : a)),
                    )
                  }
                />
                সক্রিয়
              </label>
            </div>
          ))}
        </div>

        <button
          type="submit"
          className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-teal-800"
        >
          <Save className="h-4 w-4" />
          সেটিংস সংরক্ষণ করুন
        </button>
      </form>
    </div>
  );
}
