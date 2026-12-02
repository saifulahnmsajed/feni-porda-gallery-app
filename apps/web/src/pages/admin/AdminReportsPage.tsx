import { useEffect, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { formatBDT, getDhakaDateString, toCsv } from '@feni/shared';
import { api } from '../../lib/api';
import { ErrorBanner, LoadingState } from '../../components/UiStates';

export function AdminReportsPage() {
  const today = getDhakaDateString();
  const [fromDate, setFromDate] = useState('2020-01-01');
  const [toDate, setToDate] = useState(today);
  const [data, setData] = useState<Awaited<ReturnType<typeof api.getReports>> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const res = await api.getReports(fromDate, toDate);
      setData(res);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [fromDate, toDate]);

  function downloadSalesSummaryCsv() {
    if (!data) return;
    const csv = toCsv(
      ['Metric', 'Value_BDT'],
      [
        ['From Date', data.summary.fromDate],
        ['To Date', data.summary.toDate],
        ['Total Sales', data.summary.totalSales],
        ['Online Sales', data.summary.onlineSales],
        ['POS Sales', data.summary.posSalesTotal],
        ['Cash Collected', data.summary.cashCollected],
        ['Gross Profit', data.summary.grossProfit],
        ['Purchases Total', data.summary.purchasesTotal],
        ['Expenses Total', data.summary.expensesTotal],
        ['Customer Receivables', data.summary.customerReceivables],
        ['Supplier Payables', data.summary.supplierPayables],
      ],
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `feni-porda-report-${fromDate}-to-${toDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6 print-only-container">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">ব্যবসায়িক রিপোর্ট (Reports & Analytics)</h1>
          <p className="text-xs text-slate-500">বিক্রয়, সংগ্রহ, ক্রয়, খরচ, মুনাফা, বকেয়া ও শীর্ষ বিক্রিত পণ্য</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 no-print">
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
          />
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
          />
          <button
            type="button"
            onClick={downloadSalesSummaryCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            CSV এক্সপোর্ট
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-1.5 text-xs font-bold text-white"
          >
            <Printer className="h-3.5 w-3.5" />
            প্রিন্ট রিপোর্ট
          </button>
        </div>
      </div>

      {loading && <LoadingState />}
      {error && <ErrorBanner message={error} />}

      {data && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <Stat label="মোট বিক্রয়" value={formatBDT(data.summary.totalSales)} />
            <Stat label="মোট মুনাফা" value={formatBDT(data.summary.grossProfit)} />
            <Stat label="মোট ক্রয়" value={formatBDT(data.summary.purchasesTotal)} />
            <Stat label="মোট খরচ" value={formatBDT(data.summary.expensesTotal)} />
            <Stat label="মোট আদায়" value={formatBDT(data.summary.cashCollected)} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Collections by Method */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-base font-bold text-slate-900 mb-3">পেমেন্ট মাধ্যম অনুযায়ী সংগ্রহ</h2>
              <div className="space-y-2 text-sm">
                {data.collectionsByMethod.map((c) => (
                  <div key={c.method} className="flex justify-between rounded-xl bg-slate-50 px-3.5 py-2.5">
                    <span className="uppercase font-semibold text-slate-700">{c.method}</span>
                    <span className="font-bold text-teal-900">{formatBDT(c.amount)}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Top Selling Products */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-base font-bold text-slate-900 mb-3">সর্বাধিক বিক্রিত পণ্য (Top Products)</h2>
              <div className="space-y-2 text-xs sm:text-sm">
                {data.topProducts.map((tp) => (
                  <div key={tp.sku} className="flex justify-between items-center border-b border-slate-100 pb-2">
                    <div>
                      <div className="font-bold text-slate-900">{tp.productNameBn}</div>
                      <div className="text-xs text-slate-500">{tp.sku} • {tp.variantLabel}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-teal-800">{tp.qtySold} পিস</div>
                      <div className="text-xs text-slate-500">{formatBDT(tp.revenue)}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="text-xs text-slate-500 font-semibold">{label}</div>
      <div className="text-lg font-bold text-teal-900 mt-1">{value}</div>
    </div>
  );
}
