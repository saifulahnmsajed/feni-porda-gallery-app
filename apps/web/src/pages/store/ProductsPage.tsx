import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Filter, Search, X } from 'lucide-react';
import { CATEGORIES, type Product } from '@feni/shared';
import { api } from '../../lib/api';
import { ProductCard } from '../../components/ProductCard';
import { EmptyState, ErrorBanner, LoadingState } from '../../components/UiStates';

export function ProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [q, setQ] = useState(searchParams.get('q') || '');
  const [category, setCategory] = useState(searchParams.get('category') || 'all');
  const [size, setSize] = useState('');
  const [grade, setGrade] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [inStock, setInStock] = useState(false);
  const [sort, setSort] = useState<'newest' | 'price_asc' | 'price_desc'>('newest');

  useEffect(() => {
    setQ(searchParams.get('q') || '');
    setCategory(searchParams.get('category') || 'all');
  }, [searchParams]);

  async function fetchProducts() {
    setLoading(true);
    setError('');
    try {
      const res = await api.getProducts({
        q: q || undefined,
        category: category !== 'all' ? category : undefined,
        size: size || undefined,
        grade: grade || undefined,
        minPrice: minPrice ? Number(minPrice) : undefined,
        maxPrice: maxPrice ? Number(maxPrice) : undefined,
        inStock: inStock || undefined,
        sort,
      });
      setProducts(res.products);
    } catch (err: any) {
      setError(err.message || 'পণ্য তালিকা লোড করা যায়নি');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchProducts();
  }, [category, grade, inStock, sort, minPrice, maxPrice]);

  function resetFilters() {
    setQ('');
    setCategory('all');
    setSize('');
    setGrade('');
    setMinPrice('');
    setMaxPrice('');
    setInStock(false);
    setSort('newest');
    setSearchParams({});
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">সকল পণ্য (Product Catalog)</h1>
          <p className="text-sm text-slate-500">ম্যাট্রেস, ফোম, বালিশ, কাভার ও পর্দা — নাম বা SKU দিয়ে খুঁজুন</p>
        </div>
        <div className="flex items-center gap-2">
          <select
            aria-label="Sort products"
            value={sort}
            onChange={(e) => setSort(e.target.value as any)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium"
          >
            <option value="newest">নতুন পণ্য (Newest)</option>
            <option value="price_asc">কম থেকে বেশি দাম</option>
            <option value="price_desc">বেশি থেকে কম দাম</option>
          </select>
        </div>
      </div>

      {/* Category Pills */}
      <div className="mb-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setCategory('all')}
          className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border transition ${
            category === 'all'
              ? 'bg-teal-700 text-white border-teal-700'
              : 'bg-white text-slate-700 border-slate-300 hover:border-teal-500'
          }`}
        >
          সব ক্যাটাগরি (All)
        </button>
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCategory(c.id)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border transition ${
              category === c.id
                ? 'bg-teal-700 text-white border-teal-700'
                : 'bg-white text-slate-700 border-slate-300 hover:border-teal-500'
            }`}
          >
            {c.nameBn} ({c.nameEn})
          </button>
        ))}
      </div>

      {/* Search & Attribute Filter Bar */}
      <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
          <div className="lg:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 mb-1">নাম বা SKU</label>
            <div className="relative">
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && fetchProducts()}
                placeholder="যেমন: Orthopedic বা FPG-MAT-67-PRM"
                className="w-full rounded-xl border border-slate-300 pl-3 pr-9 py-2 text-sm"
              />
              <Search className="h-4 w-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">সাইজ (Size)</label>
            <input
              type="text"
              value={size}
              onChange={(e) => setSize(e.target.value)}
              placeholder="6x7, 5x7, Std"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">সর্বনিম্ন মূল্য (৳)</label>
            <input
              type="number"
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value)}
              placeholder="যেমন: 500"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">সর্বোচ্চ মূল্য (৳)</label>
            <input
              type="number"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              placeholder="যেমন: 1500"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchProducts}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-3 py-2 text-sm font-semibold text-white hover:bg-teal-800"
            >
              <Filter className="h-4 w-4" />
              ফিল্টার
            </button>
            <button
              type="button"
              onClick={resetFilters}
              title="ফিল্টার রিসেট করুন"
              className="rounded-xl border border-slate-300 p-2 text-slate-600 hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="font-semibold text-slate-600">দাম অনুযায়ী দ্রুত ফিল্টার:</span>
            {[
              { label: '৫০০–৭০০৳', min: '500', max: '700' },
              { label: '৭০১–১,০০০৳', min: '701', max: '1000' },
              { label: '১,০০১–২,০০০৳', min: '1001', max: '2000' },
              { label: '২,০০০৳+', min: '2001', max: '' },
            ].map((tier) => {
              const active = minPrice === tier.min && maxPrice === tier.max;
              return (
                <button
                  key={tier.label}
                  type="button"
                  onClick={() => {
                    if (active) {
                      setMinPrice('');
                      setMaxPrice('');
                    } else {
                      setMinPrice(tier.min);
                      setMaxPrice(tier.max);
                    }
                  }}
                  className={`rounded-full px-3 py-1 font-semibold border transition ${
                    active
                      ? 'bg-teal-700 text-white border-teal-700'
                      : 'bg-slate-50 text-slate-700 border-slate-300 hover:border-teal-500'
                  }`}
                >
                  {tier.label}
                </button>
              );
            })}
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={inStock}
              onChange={(e) => setInStock(e.target.checked)}
              className="rounded border-slate-300 text-teal-700"
            />
            শুধুমাত্র স্টকে থাকা পণ্য দেখান (In Stock Only)
          </label>
        </div>
      </div>

      {loading && <LoadingState />}
      {error && <ErrorBanner message={error} onRetry={fetchProducts} />}
      {!loading && !error && products.length === 0 && (
        <EmptyState
          title="কোনো পণ্য পাওয়া যায়নি"
          description="অনুগ্রহ করে অন্য নাম, SKU বা ফিল্টার দিয়ে চেষ্টা করুন।"
          action={
            <button
              type="button"
              onClick={resetFilters}
              className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white"
            >
              সব ফিল্টার মুছুন
            </button>
          }
        />
      )}
      {!loading && !error && products.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </div>
  );
}
