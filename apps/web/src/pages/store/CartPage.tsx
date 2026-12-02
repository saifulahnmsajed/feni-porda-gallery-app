import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { formatBDT } from '@feni/shared';
import { useCart } from '../../context/CartContext';
import { resolveImageUrl } from '../../lib/api';
import { EmptyState } from '../../components/UiStates';

export function CartPage() {
  const { items, subtotal, updateQty, removeItem } = useCart();
  const navigate = useNavigate();

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10">
        <EmptyState
          title="আপনার কার্ট খালি (Your Cart is Empty)"
          description="পছন্দের ম্যাট্রেস, ফোম, বালিশ বা পর্দা কার্টে যোগ করুন।"
          action={
            <Link
              to="/products"
              className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white"
            >
              <ShoppingBag className="h-4 w-4" />
              পণ্য ব্রাউজ করুন
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      <h1 className="text-2xl font-bold text-slate-900 mb-6">শপিং কার্ট (Shopping Cart)</h1>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-3">
          {items.map((item) => (
            <div
              key={item.variantId}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className="flex items-center gap-3.5">
                <img
                  src={resolveImageUrl(item.image)}
                  alt={item.nameBn}
                  className="h-20 w-24 rounded-xl object-cover border border-slate-200 shrink-0"
                />
                <div>
                  <Link to={`/products/${item.productSlug}`} className="font-bold text-slate-900 hover:text-teal-700">
                    {item.nameBn}
                  </Link>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {item.size} • {item.qualityGrade} • SKU: {item.sku}
                  </div>
                  <div className="text-sm font-bold text-teal-800 mt-1">
                    {formatBDT(item.unitPrice)} / পিস
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-4">
                <div className="inline-flex items-center rounded-xl border border-slate-300 bg-slate-50">
                  <button
                    type="button"
                    aria-label="পরিমাণ কমান"
                    onClick={() => updateQty(item.variantId, item.qty - 1)}
                    className="p-2 text-slate-700 hover:bg-slate-200 rounded-l-xl"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="w-10 text-center text-sm font-bold">{item.qty}</span>
                  <button
                    type="button"
                    aria-label="পরিমাণ বাড়ান"
                    onClick={() => updateQty(item.variantId, item.qty + 1)}
                    className="p-2 text-slate-700 hover:bg-slate-200 rounded-r-xl"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                <div className="text-right min-w-[85px]">
                  <div className="text-sm font-bold text-slate-900">{formatBDT(item.unitPrice * item.qty)}</div>
                </div>

                <button
                  type="button"
                  aria-label="আইটেম মুছুন"
                  onClick={() => removeItem(item.variantId)}
                  className="rounded-lg p-2 text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm h-fit">
          <h2 className="text-lg font-bold text-slate-900 mb-4">অর্ডার সারাংশ (Summary)</h2>
          <div className="space-y-2.5 text-sm border-b border-slate-200 pb-4">
            <div className="flex justify-between">
              <span className="text-slate-600">পণ্যের মোট মূল্য (Subtotal)</span>
              <span className="font-bold text-slate-900">{formatBDT(subtotal)}</span>
            </div>
            <div className="flex justify-between text-xs text-slate-500">
              <span>ডেলিভারি চার্জ</span>
              <span>চেকআউটে এলাকা অনুযায়ী যোগ হবে</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate('/checkout')}
            className="mt-5 w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 text-sm font-bold text-white hover:bg-teal-800"
          >
            চেকআউটে যান (Proceed to Checkout)
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
