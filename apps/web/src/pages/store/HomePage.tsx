import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle, MapPin, MessageCircle, ShieldCheck, Truck } from 'lucide-react';
import { BUSINESS_INFO, CATEGORIES, buildGeneralWhatsAppUrl, type Product } from '@feni/shared';
import { api } from '../../lib/api';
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
              উন্নতমানের অর্থোপেডিক ও স্প্রিং ম্যাট্রেস, সুপার হার্ড ফোম, বালিশ, জিপার কাভার এবং তুর্কি ব্ল্যাকআউট পর্দা — সরাসরি ফেনী শোরুম থেকে সারা বাংলাদেশে ডেলিভারি।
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

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-white/10 border border-white/15 p-4 backdrop-blur-sm">
              <Truck className="h-6 w-6 text-amber-300 mb-2" />
              <div className="font-bold text-sm">দ্রুত ডেলিভারি</div>
              <div className="text-xs text-teal-100 mt-0.5">ফেনী শহরে মাত্র ৳৬০ এবং শোরুম পিকআপ ফ্রি</div>
            </div>
            <div className="rounded-2xl bg-white/10 border border-white/15 p-4 backdrop-blur-sm">
              <ShieldCheck className="h-6 w-6 text-amber-300 mb-2" />
              <div className="font-bold text-sm">অরিজিনাল কোয়ালিটি</div>
              <div className="text-xs text-teal-100 mt-0.5">সঠিক সাইজ, গ্রেড ও মূল্যের নিশ্চয়তা</div>
            </div>
            <div className="rounded-2xl bg-white/10 border border-white/15 p-4 backdrop-blur-sm">
              <CheckCircle className="h-6 w-6 text-amber-300 mb-2" />
              <div className="font-bold text-sm">সহজ পেমেন্ট</div>
              <div className="text-xs text-teal-100 mt-0.5">Cash on Delivery, bKash ও Nagad ({BUSINESS_INFO.phone})</div>
            </div>
            <div className="rounded-2xl bg-white/10 border border-white/15 p-4 backdrop-blur-sm">
              <MessageCircle className="h-6 w-6 text-amber-300 mb-2" />
              <div className="font-bold text-sm">সরাসরি সাপোর্ট</div>
              <div className="text-xs text-teal-100 mt-0.5">সকাল ৯টা – রাত ১০টা পর্যন্ত শোরুম সেবা</div>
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
    </div>
  );
}
