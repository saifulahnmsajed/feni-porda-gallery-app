import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle, MapPin, MessageCircle, ShieldCheck, Truck } from 'lucide-react';
import { BUSINESS_INFO, CATEGORIES, buildGeneralWhatsAppUrl, type Product } from '@feni/shared';
import { api, resolveImageUrl } from '../../lib/api';
import { FB_GALLERY_PHOTOS } from '../../lib/fbGallery';
import { ProductCard } from '../../components/ProductCard';
import { ErrorBanner, LoadingState } from '../../components/UiStates';

export function HomePage() {
  const [featured, setFeatured] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const res = await api.getProducts({ featured: true });
      setFeatured(res.products);
    } catch (err: any) {
      setError(err.message || 'পণ্য লোড করতে সমস্যা হয়েছে');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <div>
      {/* Hero Banner */}
      <section className="bg-gradient-to-br from-teal-900 via-teal-800 to-emerald-800 text-white">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:py-14 grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-teal-100">
              <MapPin className="h-3.5 w-3.5" />
              {BUSINESS_INFO.addressBn}
            </span>
            <h1 className="mt-4 text-3xl sm:text-4xl font-bold leading-tight">
              ঘরের আরাম ও সৌন্দর্যে <span className="text-amber-300">{BUSINESS_INFO.nameBn}</span>
            </h1>
            <p className="mt-3 text-sm sm:text-base text-teal-100 leading-relaxed">
              {BUSINESS_INFO.taglineBn}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                to="/products"
                className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-sm font-bold text-slate-900 hover:bg-amber-300 shadow-sm"
              >
                সব পণ্য দেখুন (Browse Catalog)
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href={buildGeneralWhatsAppUrl()}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-5 py-3 text-sm font-semibold text-white hover:bg-white/20"
              >
                <MessageCircle className="h-4 w-4" />
                WhatsApp অর্ডার / তথ্য
              </a>
            </div>
          </div>

          <div className="space-y-3">
            <div className="overflow-hidden rounded-2xl border border-white/20 shadow-lg">
              <img
                src={resolveImageUrl('/images/fb/cover.jpg')}
                alt={`${BUSINESS_INFO.nameBn} শোরুম`}
                className="w-full h-48 sm:h-56 object-cover"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-white/10 border border-white/15 p-3.5 backdrop-blur-sm">
                <Truck className="h-5 w-5 text-amber-300 mb-1" />
                <div className="font-bold text-xs sm:text-sm">দ্রুত ডেলিভারি</div>
                <div className="text-[11px] text-teal-100 mt-0.5">ফেনী শহরে ৳৬০ ও শোরুম পিকআপ ফ্রি</div>
              </div>
              <div className="rounded-2xl bg-white/10 border border-white/15 p-3.5 backdrop-blur-sm">
                <ShieldCheck className="h-5 w-5 text-amber-300 mb-1" />
                <div className="font-bold text-xs sm:text-sm">পাইকারী ও খুচরা</div>
                <div className="text-[11px] text-teal-100 mt-0.5">নিজস্ব কারিগরের তৈরি মানসম্মত পণ্য</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Categories */}
      <section className="mx-auto max-w-7xl px-4 py-8">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg sm:text-xl font-bold text-slate-900">ক্যাটাগরি অনুযায়ী খুঁজুন (Categories)</h2>
          <Link to="/products" className="text-sm font-semibold text-teal-700 hover:underline">
            সব দেখুন →
          </Link>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {CATEGORIES.map((cat) => (
            <Link
              key={cat.id}
              to={`/products?category=${cat.id}`}
              className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-4 text-center shadow-sm hover:border-teal-500 hover:bg-teal-50/40 transition"
            >
              <span className="text-sm font-bold text-teal-900">{cat.nameBn}</span>
              <span className="text-[11px] text-slate-500 mt-0.5">{cat.nameEn}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured Products */}
      <section className="mx-auto max-w-7xl px-4 pb-10">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900">জনপ্রিয় ও বিশেষ পণ্য (Featured Products)</h2>
            <p className="text-xs text-slate-500">দোকানের সর্বাধিক চাহিদাসম্পন্ন ম্যাট্রেস, ফোম, বালিশ ও পর্দা</p>
          </div>
          <Link to="/products" className="text-sm font-semibold text-teal-700 hover:underline">
            সম্পূর্ণ ক্যাটালগ →
          </Link>
        </div>

        {loading && <LoadingState />}
        {error && <ErrorBanner message={error} onRetry={load} />}
        {!loading && !error && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {featured.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </section>

      {/* Real Showroom Photo Gallery Preview */}
      <section className="mx-auto max-w-7xl px-4 pb-12">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900">
              পর্দা কালেকশন গ্যালারী ({FB_GALLERY_PHOTOS.length}টি পর্দার ছবি)
            </h2>
            <p className="text-xs text-slate-500">আমাদের পর্দা সেকশনের আসল ডিজাইন ও কালার কালেকশন</p>
          </div>
          <Link to="/products?category=curtain" className="text-sm font-semibold text-teal-700 hover:underline">
            সব {FB_GALLERY_PHOTOS.length}টি পর্দা দেখুন →
          </Link>
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
          {FB_GALLERY_PHOTOS.slice(0, 12).map((src, i) => (
            <Link
              key={src}
              to="/products?category=curtain"
              className="aspect-square overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm hover:border-teal-500 transition"
            >
              <img
                src={resolveImageUrl(src)}
                alt={`Showroom photo ${i + 1}`}
                loading="lazy"
                className="h-full w-full object-cover hover:scale-105 transition"
              />
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
