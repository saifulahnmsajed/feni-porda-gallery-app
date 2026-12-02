import React, { useEffect, useState } from 'react';
import { ArrowLeftRight, DollarSign, Lock } from 'lucide-react';
import {
  formatBDT,
  getDhakaDateString,
  type DailyCashSession,
  type MoneyAccount,
  type MoneyAccountType,
  type MoneyTransaction,
} from '@feni/shared';
import { api } from '../../lib/api';
import { ErrorBanner, LoadingState, SuccessBanner } from '../../components/UiStates';

export function AdminMoneyPage() {
  const [accounts, setAccounts] = useState<MoneyAccount[]>([]);
  const [transactions, setTransactions] = useState<MoneyTransaction[]>([]);
  const [sessions, setSessions] = useState<DailyCashSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Tx Form
  const [txType, setTxType] = useState<'expense' | 'income' | 'transfer' | 'refund'>('expense');
  const [accountType, setAccountType] = useState<MoneyAccountType>('cash');
  const [toAccountType, setToAccountType] = useState<MoneyAccountType>('bank');
  const [amount, setAmount] = useState(0);
  const [category, setCategory] = useState('Shop Expense');
  const [description, setDescription] = useState('');
  const [txDate, setTxDate] = useState(getDhakaDateString());

  // Daily Cash Form
  const [cashAction, setCashAction] = useState<'open' | 'close'>('close');
  const [cashDate, setCashDate] = useState(getDhakaDateString());
  const [cashAmount, setCashAmount] = useState(0);
  const [cashNote, setCashNote] = useState('');

  async function load() {
    setLoading(true);
    try {
      const res = await api.getMoneyOverview();
      setAccounts(res.accounts);
      setTransactions(res.transactions);
      setSessions(res.dailyCashSessions);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleTxSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      await api.recordMoneyTransaction({
        txType,
        accountType,
        toAccountType: txType === 'transfer' ? toAccountType : null,
        amount: Number(amount),
        category,
        description,
        txDate,
      });
      setAmount(0);
      setDescription('');
      setSuccess('লেনদেন সফলভাবে সংরক্ষণ করা হয়েছে!');
      load();
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function handleDailyCash(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      await api.submitDailyCash({
        action: cashAction,
        sessionDate: cashDate,
        amount: Number(cashAmount),
        note: cashNote || null,
      });
      setSuccess('দৈনিক ক্যাশ হিসাব আপডেট হয়েছে।');
      load();
    } catch (err: any) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">টাকা ও দৈনিক ক্যাশ ব্যবস্থাপনা (Money Management)</h1>
        <p className="text-xs text-slate-500">Cash, bKash, Nagad ও Bank হিসাব, খরচ, ট্রান্সফার এবং প্রারম্ভিক/সমাপনী ক্যাশ</p>
      </div>

      {error && <ErrorBanner message={error} />}
      {success && <SuccessBanner message={success} />}
      {loading && <LoadingState />}

      {/* Account Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {accounts.map((acc) => (
          <div key={acc.accountType} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-xs font-semibold text-slate-500">{acc.labelBn}</div>
            <div className="text-xl font-bold text-teal-900 mt-1">{formatBDT(acc.balance)}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Record Income / Expense / Transfer */}
        <form onSubmit={handleTxSubmit} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3.5">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <ArrowLeftRight className="h-5 w-5 text-teal-700" />
            আয় / ব্যয় / ট্রান্সফার এন্ট্রি
          </h2>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-semibold mb-1">ধরন (Type)</label>
              <select
                value={txType}
                onChange={(e) => setTxType(e.target.value as any)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="expense">খরচ (Expense)</option>
                <option value="income">অন্যান্য আয় (Income)</option>
                <option value="transfer">অ্যাকাউন্ট ট্রান্সফার (Transfer)</option>
                <option value="refund">রিফান্ড (Refund)</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">{txType === 'transfer' ? 'কোন অ্যাকাউন্ট থেকে' : 'অ্যাকাউন্ট'}</label>
              <select
                value={accountType}
                onChange={(e) => setAccountType(e.target.value as MoneyAccountType)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="cash">Cash</option>
                <option value="bkash">bKash</option>
                <option value="nagad">Nagad</option>
                <option value="bank">Bank</option>
              </select>
            </div>
          </div>

          {txType === 'transfer' && (
            <div>
              <label className="block text-xs font-semibold mb-1">কোন অ্যাকাউন্টে যাবে (To Account)</label>
              <select
                value={toAccountType}
                onChange={(e) => setToAccountType(e.target.value as MoneyAccountType)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="bank">Bank</option>
                <option value="cash">Cash</option>
                <option value="bkash">bKash</option>
                <option value="nagad">Nagad</option>
              </select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-semibold mb-1">টাকার পরিমাণ (৳) *</label>
              <input
                required
                type="number"
                min={1}
                value={amount || ''}
                onChange={(e) => setAmount(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">তারিখ</label>
              <input
                required
                type="date"
                value={txDate}
                onChange={(e) => setTxDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <input
              required
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="খাত (যেমন: ভাড়া, বিদ্যুৎ, যাতায়াত)"
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="বিস্তারিত বিবরণ *"
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <button type="submit" className="w-full rounded-xl bg-teal-700 py-2.5 text-sm font-bold text-white hover:bg-teal-800">
            লেনদেন সংরক্ষণ করুন
          </button>
        </form>

        {/* Daily Opening / Closing Cash */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Lock className="h-5 w-5 text-teal-700" />
            দৈনিক ক্যাশ খোলা ও বন্ধ (Opening / Closing Cash)
          </h2>
          <form onSubmit={handleDailyCash} className="grid grid-cols-2 gap-3 text-xs">
            <select
              value={cashAction}
              onChange={(e) => setCashAction(e.target.value as 'open' | 'close')}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="open">সকালের ক্যাশ (Open Day)</option>
              <option value="close">রাতের সমাপনী (Close Day)</option>
            </select>
            <input
              type="date"
              value={cashDate}
              onChange={(e) => setCashDate(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              required
              type="number"
              min={0}
              value={cashAmount}
              onChange={(e) => setCashAmount(Number(e.target.value))}
              placeholder="হাতে থাকা নগদ টাকা (৳)"
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold"
            />
            <input
              value={cashNote}
              onChange={(e) => setCashNote(e.target.value)}
              placeholder="মন্তব্য"
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <button type="submit" className="col-span-2 rounded-xl bg-slate-900 py-2.5 text-xs font-bold text-white hover:bg-slate-800">
              দৈনিক ক্যাশ জমা দিন
            </button>
          </form>

          <div className="space-y-2 max-h-44 overflow-y-auto pt-2 border-t border-slate-100 text-xs">
            {sessions.map((s) => (
              <div key={s.id} className="rounded-xl bg-slate-50 p-2.5 flex justify-between">
                <div>
                  <div className="font-bold">{s.sessionDate}</div>
                  <div className="text-slate-500">ওপেন: {formatBDT(s.openingCash)}</div>
                </div>
                <div className="text-right">
                  {s.closingCash !== null && s.closingCash !== undefined ? (
                    <>
                      <div className="font-bold text-teal-900">ক্লোজ: {formatBDT(s.closingCash)}</div>
                      <div className="text-slate-500">সিস্টেম হিসাব: {formatBDT(s.expectedClosingCash)}</div>
                    </>
                  ) : (
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-800 font-semibold">চলমান</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Transactions Log */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-bold text-slate-900 mb-3 flex items-center gap-2">
          <DollarSign className="h-5 w-5 text-teal-700" />
          সাম্প্রতিক আর্থিক লেনদেন (Money Ledger)
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-slate-50 text-xs text-slate-600 border-b">
              <tr>
                <th className="p-3">তারিখ</th>
                <th className="p-3">ধরন</th>
                <th className="p-3">অ্যাকাউন্ট</th>
                <th className="p-3">বিবরণ</th>
                <th className="p-3 text-right">পরিমাণ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {transactions.map((t) => (
                <tr key={t.id}>
                  <td className="p-3 whitespace-nowrap text-xs">{t.txDate}</td>
                  <td className="p-3">
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold">{t.txType}</span>
                  </td>
                  <td className="p-3 uppercase text-xs font-semibold">{t.accountType}</td>
                  <td className="p-3 text-xs text-slate-700">{t.description}</td>
                  <td className={`p-3 text-right font-bold ${t.direction === 'in' ? 'text-emerald-700' : 'text-rose-700'}`}>
                    {t.direction === 'in' ? '+' : '-'}{formatBDT(t.amount)}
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
