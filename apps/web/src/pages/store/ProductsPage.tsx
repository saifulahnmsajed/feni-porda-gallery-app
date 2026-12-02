import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Filter, MessageCircle, Search, X } from 'lucide-react';
import { CATEGORIES, buildGeneralWhatsAppUrl, type Product } from '@feni/shared';
import { api, resolveImageUrl } from '../../lib/api';
import { FB_GALLERY_PHOTOS } from '../../lib/fbGallery';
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
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);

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
  }, [category, grade, inStock, sort]);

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
            <label className="block text-xs font-semibold text-slate-600 mb-1">গ্রেড (Quality)</label>
            <select
              value={grade}
              onChange={(e) => setGrade(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">সব গ্রেড</option>
              <option value="Premium">Premium</option>
              <option value="Luxury">Luxury</option>
              <option value="Standard">Standard</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">সর্বোচ্চ মূল্য (৳)</label>
            <input
              type="number"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              placeholder="যেমন: 15000"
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

        <label className="mt-3 inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={inStock}
            onChange={(e) => setInStock(e.target.checked)}
            className="rounded border-slate-300 text-teal-700"
          />
          শুধুমাত্র স্টকে থাকা পণ্য দেখান (In Stock Only)
        </label>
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

      {/* Curtain (পর্দা) Section Full Photo Collection */}
      {category === 'curtain' && (
        <section className="mt-10 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-6">
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                পর্দা সেকশন ফটো কালেকশন ({FB_GALLERY_PHOTOS.length}টি ডিজাইন)
              </h2>
              <p className="text-xs text-slate-500">
                আমাদের দোকানের সকল পর্দার ডিজাইন — পছন্দ হলে ছবিতে ক্লিক করে বড় করে দেখুন অথবা WhatsApp-এ অর্ডার করুন
              </p>
            </div>
            <a
              href={buildGeneralWhatsAppUrl('আসসালামু আলাইকুম, পর্দা সেকশন থেকে একটি পর্দার ডিজাইনের দাম জানতে চাই।')}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
            >
              <MessageCircle className="h-4 w-4" />
              WhatsApp-এ পর্দা অর্ডার
            </a>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
            {FB_GALLERY_PHOTOS.map((src, idx) => (
              <button
                key={src}
                type="button"
                onClick={() => setLightboxSrc(src)}
                className="group relative aspect-square overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm hover:border-teal-500 transition"
              >
                <img
                  src={resolveImageUrl(src)}
                  alt={`পর্দা ডিজাইন #${idx + 1}`}
                  loading="lazy"
                  className="h-full w-full object-cover group-hover:scale-105 transition duration-300"
                />
                <span className="absolute bottom-1.5 right-1.5 rounded bg-slate-900/70 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                  পর্দা #{idx + 1}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {lightboxSrc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4"
          onClick={() => setLightboxSrc(null)}
        >
          <div className="relative max-w-3xl w-full" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setLightboxSrc(null)}
              className="absolute -top-10 right-0 rounded-full bg-white/20 p-2 text-white hover:bg-white/30"
            >
              <X className="h-5 w-5" />
            </button>
            <img
              src={resolveImageUrl(lightboxSrc)}
              alt="পর্দা প্রিভিউ"
              className="w-full max-h-[80vh] object-contain rounded-2xl bg-black"
            />
          </div>
        </div>
      )}
    </div>
  );
}
