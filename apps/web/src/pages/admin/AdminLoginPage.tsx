import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { KeyRound, ShieldCheck } from 'lucide-react';
import { BUSINESS_INFO } from '@feni/shared';
import { useAuth } from '../../context/AuthContext';
import { ErrorBanner } from '../../components/UiStates';

export function AdminLoginPage() {
  const { login, loginDemoPin } = useAuth();
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const isDemoMode = (import.meta as any).env?.VITE_DEMO_MODE !== 'false';

  async function handlePasswordLogin(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    try {
      const user = await login(identifier, password);
      if (user.role === 'customer') {
        setError('এটি গ্রাহক অ্যাকাউন্ট — অ্যাডমিন প্যানেলে প্রবেশের অনুমতি নেই');
        return;
      }
      navigate('/admin');
    } catch (err: any) {
      setError(err.message || 'লগইন ব্যর্থ হয়েছে');
    }
  }

  async function handlePinLogin(pinVal: string, role?: string) {
    setError('');
    try {
      await loginDemoPin(pinVal, role);
      navigate('/admin');
    } catch (err: any) {
      setError(err.message || 'ডেমো পিন কাজ করেনি');
    }
  }

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-6">
        <div className="text-center">
          <div className="mx-auto h-12 w-12 rounded-2xl bg-teal-700 text-white flex items-center justify-center mb-3">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold text-slate-900">{BUSINESS_INFO.nameBn} — স্টাফ প্যানেল</h1>
          <p className="text-xs text-slate-500 mt-1">Owner, Salesperson & Inventory Staff Login</p>
        </div>

        {error && <ErrorBanner message={error} />}

        <form onSubmit={handlePasswordLogin} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">ইমেইল বা ফোন নম্বর</label>
            <input
              required
              type="text"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="owner@feniporda.com"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">পাসওয়ার্ড</label>
            <input
              required
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>
          <button
            type="submit"
            className="w-full min-h-[44px] rounded-xl bg-teal-700 text-sm font-bold text-white hover:bg-teal-800"
          >
            স্টাফ লগইন (Sign In)
          </button>
        </form>

        {isDemoMode && (
          <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-4 space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-bold text-teal-900">
              <KeyRound className="h-4 w-4" />
              লোকাল ডেমো পিন (Demo PIN: 1234)
            </div>
            <div className="flex gap-2">
              <input
                type="password"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="PIN (1234)"
                className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-mono"
              />
              <button
                type="button"
                onClick={() => handlePinLogin(pin || '1234')}
                className="rounded-xl bg-teal-700 px-4 py-2 text-xs font-bold text-white"
              >
                প্রবেশ
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2 pt-1">
              <button
                type="button"
                onClick={() => handlePinLogin('1234', 'owner')}
                className="rounded-lg bg-white border border-teal-300 py-1.5 text-[11px] font-bold text-teal-900 hover:bg-teal-100"
              >
                Owner (1234)
              </button>
              <button
                type="button"
                onClick={() => handlePinLogin('2345', 'salesperson')}
                className="rounded-lg bg-white border border-teal-300 py-1.5 text-[11px] font-bold text-teal-900 hover:bg-teal-100"
              >
                Sales (2345)
              </button>
              <button
                type="button"
                onClick={() => handlePinLogin('3456', 'inventory_staff')}
                className="rounded-lg bg-white border border-teal-300 py-1.5 text-[11px] font-bold text-teal-900 hover:bg-teal-100"
              >
                Stock (3456)
              </button>
            </div>
          </div>
        )}

        <div className="text-center">
          <Link to="/" className="text-xs font-semibold text-teal-700 hover:underline">
            ← কাস্টমার শপে ফিরে যান
          </Link>
        </div>
      </div>
    </div>
  );
}
