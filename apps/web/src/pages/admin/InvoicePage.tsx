import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Download, Printer } from 'lucide-react';
import { formatBDT, formatDhakaDateTime, type InvoiceData } from '@feni/shared';
import { api } from '../../lib/api';
import { ErrorBanner, LoadingState } from '../../components/UiStates';

export function InvoicePage() {
  const { type, id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [invoice, setInvoice] = useState<InvoiceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!type || !id || (type !== 'online' && type !== 'pos')) {
      setError('ভুল ইনভয়েস লিংক');
      setLoading(false);
      return;
    }
    const token = searchParams.get('token') || undefined;
    api
      .getInvoice(type, id, token)
      .then((res) => setInvoice(res.invoice))
      .catch((err: any) => setError(err.message || 'ইনভয়েস লোড করা যায়নি'))
      .finally(() => setLoading(false));
  }, [type, id]);

  if (loading) return <LoadingState />;
  if (error || !invoice) {
    return (
      <div className="mx-auto max-w-2xl p-6 space-y-4">
        <ErrorBanner message={error || 'ইনভয়েস পাওয়া যায়নি'} />
        <button type="button" onClick={() => navigate(-1)} className="text-sm font-semibold text-teal-700">
          ← ফিরে যান
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 py-6 px-4">
      {/* Print & Back Controls */}
      <div className="mx-auto max-w-3xl mb-4 flex flex-wrap items-center justify-between gap-3 no-print">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          ফিরে যান
        </button>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
          >
            <Printer className="h-4 w-4" />
            প্রিন্ট করুন (Print Invoice)
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50"
          >
            <Download className="h-4 w-4" />
            PDF ডাউনলোড (Save as PDF)
          </button>
        </div>
      </div>

      {/* Black & White Printable Invoice */}
      <div className="print-only-container mx-auto max-w-3xl bg-white text-black border border-black p-6 sm:p-8 shadow-sm">
        <div className="border-b-2 border-black pb-4 flex flex-wrap justify-between items-start gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{invoice.shop.nameBn}</h1>
            <p className="text-sm font-semibold">{invoice.shop.nameEn}</p>
            <p className="text-xs mt-1">{invoice.shop.addressBn} ({invoice.shop.addressEn})</p>
            <p className="text-xs">ফোন / WhatsApp: {invoice.shop.phone}</p>
          </div>
          <div className="text-right">
            <div className="text-lg font-bold uppercase border border-black px-3 py-1 inline-block">
              INVOICE / ক্যাশ মেমো
            </div>
            <div className="mt-2 text-xs font-mono font-bold">ID: {invoice.invoiceNo}</div>
            <div className="text-xs">তারিখ: {formatDhakaDateTime(invoice.date)}</div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 py-4 border-b border-black text-xs">
          <div>
            <div className="font-bold uppercase mb-1">ক্রেতার তথ্য (Customer):</div>
            <div className="font-semibold text-sm">{invoice.customerName}</div>
            <div>ফোন: {invoice.customerPhone}</div>
            {invoice.customerAddress && <div>ঠিকানা: {invoice.customerAddress}</div>}
          </div>
          <div className="text-right">
            <div className="font-bold uppercase mb-1">পেমেন্ট তথ্য:</div>
            <div>মাধ্যম: <span className="uppercase font-semibold">{invoice.paymentMethod}</span></div>
            <div>অবস্থা: <span className="uppercase font-semibold">{invoice.paymentStatus}</span></div>
            {invoice.orderStatus && <div>অর্ডার স্ট্যাটাস: <span className="uppercase">{invoice.orderStatus}</span></div>}
          </div>
        </div>

        <table className="w-full text-left text-xs mt-4 border-collapse">
          <thead>
            <tr className="border-y-2 border-black">
              <th className="py-2 pr-2">#</th>
              <th className="py-2 pr-2">পণ্য ও ভ্যারিয়েন্ট (Item & Variant)</th>
              <th className="py-2 pr-2 text-right">পরিমাণ (পিস)</th>
              <th className="py-2 pr-2 text-right">দর (Unit)</th>
              <th className="py-2 text-right">মোট (Total)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-300">
            {invoice.items.map((item, idx) => (
              <tr key={item.sku + idx}>
                <td className="py-2 pr-2">{idx + 1}</td>
                <td className="py-2 pr-2">
                  <div className="font-semibold">{item.productNameBn}</div>
                  <div className="text-[11px] text-gray-700">
                    {item.variantLabel} • SKU: {item.sku}
                  </div>
                </td>
                <td className="py-2 pr-2 text-right font-semibold">{item.qty} পিস</td>
                <td className="py-2 pr-2 text-right">{formatBDT(item.unitPrice)}</td>
                <td className="py-2 text-right font-semibold">{formatBDT(item.lineTotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-6 flex justify-end">
          <div className="w-full sm:w-64 space-y-1.5 text-xs border-t-2 border-black pt-3">
            <div className="flex justify-between">
              <span>সাবটোটাল (Subtotal):</span>
              <span>{formatBDT(invoice.subtotal)}</span>
            </div>
            {invoice.discount > 0 && (
              <div className="flex justify-between">
                <span>ডিসকাউন্ট (Discount):</span>
                <span>-{formatBDT(invoice.discount)}</span>
              </div>
            )}
            {invoice.deliveryFee > 0 && (
              <div className="flex justify-between">
                <span>ডেলিভারি ফি (Delivery):</span>
                <span>{formatBDT(invoice.deliveryFee)}</span>
              </div>
            )}
            <div className="flex justify-between text-sm font-bold border-y border-black py-1.5">
              <span>সর্বমোট (Grand Total):</span>
              <span>{formatBDT(invoice.totalAmount)}</span>
            </div>
            <div className="flex justify-between">
              <span>পরিশোধিত (Paid):</span>
              <span className="font-semibold">{formatBDT(invoice.paidAmount)}</span>
            </div>
            <div className="flex justify-between font-bold text-sm">
              <span>বাকি / বকেয়া (Due):</span>
              <span>{formatBDT(invoice.dueAmount)}</span>
            </div>
          </div>
        </div>

        <div className="mt-10 pt-4 border-t border-dashed border-gray-400 flex justify-between text-[11px] text-gray-700">
          <span>ধন্যবাদ! আবার আসবেন — {invoice.shop.nameBn}</span>
          <span>ক্রেতার স্বাক্ষর / বিক্রেতার স্বাক্ষর</span>
        </div>
      </div>
    </div>
  );
}
