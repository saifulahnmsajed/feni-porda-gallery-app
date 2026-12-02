import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Banknote,
  Boxes,
  CreditCard,
  PackageCheck,
  Receipt,
  TrendingUp,
} from 'lucide-react';
import { formatBDT, getDhakaDateString, type DashboardSummary } from '@feni/shared';
import { api } from '../../lib/api';
import { ErrorBanner, LoadingState } from '../../components/UiStates';

export function AdminDashboardPage() {
  const today = getDhakaDateString();
  const [fromDate, setFromDate] = useState('2020-01-01');
  const [toDate, setToDate] = useState(today);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const data = await api.getDashboardSummary(fromDate, toDate);
      setSummary(data);
    } catch (err: any) {
      setError(err.message || 'ড্যাশবোর্ড লোড করা যায়নি');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [fromDate, toDate]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">মালিক ড্যাশবোর্ড (Owner Dashboard)</h1>
          <p className="text-xs text-slate-500">Asia/Dhaka সময় অনুযায়ী দৈনিক ও মাসিক সারসংক্ষেপ</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setFromDate(today);
              setToDate(today);
            }}
            className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold hover:bg-slate-50"
          >
            আজকের হিসাব (Today)
          </button>
          <button
            type="button"
            onClick={() => {
              setFromDate('2020-01-01');
              setToDate(today);
            }}
            className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold hover:bg-slate-50"
          >
            সব সময় (All Time)
          </button>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
          />
          <span className="text-xs text-slate-500">থেকে</span>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
          />
        </div>
      </div>

      {loading && <LoadingState />}
      {error && <ErrorBanner message={error} onRetry={load} />}

      {summary && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard
              title="মোট বিক্রয় (Total Sales)"
              value={formatBDT(summary.totalSales)}
              sub={`অনলাইন: ${formatBDT(summary.onlineSales)} • POS: ${formatBDT(summary.posSalesTotal)}`}
              icon={TrendingUp}
              accent="teal"
            />
            <KpiCard
              title="নগদ আদায় (Cash Collected)"
              value={formatBDT(summary.cashCollected)}
              sub="বিক্রয় ও বাকি আদায় (ট্রান্সফার বাদে)"
              icon={Banknote}
              accent="emerald"
            />
            <KpiCard
              title="মোট মুনাফা (Gross Profit)"
              value={formatBDT(summary.grossProfit)}
              sub="বিক্রয়কালীন ইউনিট কস্ট অনুযায়ী"
              icon={TrendingUp}
              accent="teal"
            />
            <KpiCard
              title="মজুদ পণ্যের মূল্য (Stock Value)"
              value={formatBDT(summary.inventoryValueAtCost)}
              sub={`কম স্টক: ${summary.lowStockCount} • স্টক শেষ: ${summary.outOfStockCount}`}
              icon={Boxes}
              accent="slate"
            />
            <KpiCard
              title="গ্রাহকের কাছে পাওনা (Receivables)"
              value={formatBDT(summary.customerReceivables)}
              sub="ক্রেতাদের বকেয়া হিসাব"
              icon={CreditCard}
              accent="amber"
            />
            <KpiCard
              title="সরবরাহকারীর দেনা (Payables)"
              value={formatBDT(summary.supplierPayables)}
              sub="মহাজনের বাকি বিল"
              icon={CreditCard}
              accent="rose"
            />
            <KpiCard
              title="অনলাইন অর্ডার ও POS"
              value={`${summary.onlineOrdersCount} / ${summary.posSalesCount}`}
              sub={`অপেক্ষমান (Pending): ${summary.pendingOrdersCount}টি`}
              icon={PackageCheck}
              accent="teal"
            />
            <KpiCard
              title="লো স্টক সতর্কতা (Alerts)"
              value={`${summary.lowStockCount + summary.outOfStockCount} SKU`}
              sub={`স্বল্প: ${summary.lowStockCount} • শূন্য: ${summary.outOfStockCount}`}
              icon={AlertTriangle}
              accent={summary.lowStockCount + summary.outOfStockCount > 0 ? 'amber' : 'emerald'}
            />
          </div>

          {/* Account Balances */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-bold text-slate-900 mb-3">অ্যাকাউন্ট ব্যালেন্স (Cash, bKash, Nagad & Bank)</h2>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {summary.accountBalances.map((acc) => (
                <div key={acc.accountType} className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                  <div className="text-xs font-semibold text-slate-600">{acc.labelBn}</div>
                  <div className="text-lg font-bold text-teal-900 mt-1">{formatBDT(acc.balance)}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Quick Actions */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Link to="/admin/pos" className="rounded-xl bg-teal-700 p-4 text-white font-bold text-sm flex items-center gap-2 hover:bg-teal-800">
              <Receipt className="h-5 w-5" />
              নতুন POS বিক্রয়
            </Link>
            <Link to="/admin/orders" className="rounded-xl bg-white border border-slate-200 p-4 text-slate-800 font-bold text-sm flex items-center gap-2 hover:border-teal-500">
              <PackageCheck className="h-5 w-5 text-teal-700" />
              অর্ডার দেখুন ({summary.pendingOrdersCount} নতুন)
            </Link>
            <Link to="/admin/inventory" className="rounded-xl bg-white border border-slate-200 p-4 text-slate-800 font-bold text-sm flex items-center gap-2 hover:border-teal-500">
              <Boxes className="h-5 w-5 text-teal-700" />
              স্টক ইন (Stock In)
            </Link>
            <Link to="/admin/ledger" className="rounded-xl bg-white border border-slate-200 p-4 text-slate-800 font-bold text-sm flex items-center gap-2 hover:border-teal-500">
              <CreditCard className="h-5 w-5 text-teal-700" />
              বাকি হিসাব (Due Ledger)
            </Link>
          </div>
        </>
      )}
    </div>
  );
}

function KpiCard({
  title,
  value,
  sub,
  icon: Icon,
  accent,
}: {
  title: string;
  value: string;
  sub: string;
  icon: any;
  accent: 'teal' | 'emerald' | 'amber' | 'rose' | 'slate';
}) {
  const badgeColor: Record<string, string> = {
    teal: 'bg-teal-50 text-teal-700',
    emerald: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
    rose: 'bg-rose-50 text-rose-700',
    slate: 'bg-slate-100 text-slate-700',
  };
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-semibold text-slate-500">{title}</span>
        <div className={`rounded-lg p-2 ${badgeColor[accent]}`}>
          <Icon className="h-4 w-4" />
        </div>
      </div>
      <div className="mt-2 text-xl sm:text-2xl font-bold text-slate-900">{value}</div>
      <div className="mt-1 text-xs text-slate-500">{sub}</div>
    </div>
  );
}
