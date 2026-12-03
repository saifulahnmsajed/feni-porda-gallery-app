import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, MapPin, MessageCircle, ShieldCheck, Sparkles, Truck } from 'lucide-react';
import { BUSINESS_INFO, buildGeneralWhatsAppUrl, type Product } from '@feni/shared';
import { api, resolveImageUrl } from '../../lib/api';
import { ProductCard } from '../../components/ProductCard';
import { ErrorBanner, LoadingState } from '../../components/UiStates';

export function HomePage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const res = await api.getProducts();
      setProducts(res.products);
    } catch (err: any) {
      setError(err.message || 'পণ্য লোড করতে সমস্যা হয়েছে');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const curtainProducts = products.filter((p) => p.categoryId === 'curtain').slice(0, 8);
  const sofaCoverProducts = products.filter((p) => p.categoryId === 'sofa_cover').slice(0, 4);
  const sofaMatProducts = products.filter((p) => p.categoryId === 'sofa_mat').slice(0, 4);
  const mattressProducts = products.filter((p) => p.categoryId === 'mattress').slice(0, 4);
  const foamProducts = products.filter((p) => p.categoryId === 'foam').slice(0, 4);
  const pillowProducts = products.filter((p) => p.categoryId === 'pillow').slice(0, 4);
  const pillowCoverProducts = products.filter((p) => p.categoryId === 'pillow_cover').slice(0, 4);

  return (
    <div className="space-y-10 pb-12">
      {/* Modern Luxury Home-Decor Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-teal-950 via-teal-900 to-emerald-900 text-white">
        <div className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-teal-500/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-amber-400/10 blur-3xl" />

        <div className="relative mx-auto max-w-7xl px-4 py-8 sm:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left Copy */}
          <div className="lg:col-span-6 space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-teal-400/30 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-teal-100 backdrop-blur-sm">
              <MapPin className="h-3.5 w-3.5 text-amber-300" />
              <span>{BUSINESS_INFO.addressBn}</span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-extrabold leading-tight tracking-tight">
              ঘরের সৌন্দর্য ও আরামে{' '}
              <span className="text-amber-300">{BUSINESS_INFO.nameBn}</span>
            </h1>

            <p className="text-sm sm:text-base text-teal-100/90 leading-relaxed max-w-xl">
              {BUSINESS_INFO.taglineBn}
            </p>

            {/* Trust Highlights */}
            <div className="grid grid-cols-2 gap-2.5 text-xs sm:text-sm max-w-lg">
              <div className="flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2 border border-white/10">
                <Sparkles className="h-4 w-4 text-amber-300 shrink-0" />
                <span>২৪০+ পর্দার ডিজাইন</span>
              </div>
              <div className="flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2 border border-white/10">
                <ShieldCheck className="h-4 w-4 text-amber-300 shrink-0" />
                <span>নিজস্ব কারিগরের তৈরি</span>
              </div>
              <div className="flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2 border border-white/10">
                <CheckCircle2 className="h-4 w-4 text-amber-300 shrink-0" />
                <span>পাইকারী ও খুচরা বিক্রয়</span>
              </div>
              <div className="flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2 border border-white/10">
                <Truck className="h-4 w-4 text-amber-300 shrink-0" />
                <span>সারা বাংলাদেশে ডেলিভারি</span>
              </div>
            </div>

            {/* CTAs */}
            <div className="pt-1 flex flex-wrap gap-3">
              <Link
                to="/products?category=curtain"
                className="inline-flex items-center gap-2 rounded-full bg-amber-400 px-6 py-3 text-sm font-extrabold text-slate-950 hover:bg-amber-300 shadow-lg transition"
              >
                পর্দা কালেকশন দেখুন
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/products"
                className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-5 py-3 text-sm font-semibold text-white hover:bg-white/20 transition"
              >
                সব পণ্য (All Products)
              </Link>
              <a
                href={buildGeneralWhatsAppUrl()}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-5 py-3 text-sm font-bold text-white hover:bg-emerald-500 transition"
              >
                <MessageCircle className="h-4 w-4" />
                WhatsApp
              </a>
            </div>
          </div>

          {/* Right Showcase Collage */}
          <div className="lg:col-span-6 grid grid-cols-12 gap-3 items-stretch">
            <div className="col-span-7 overflow-hidden rounded-2xl border border-white/20 shadow-2xl relative group">
              <img
                src={resolveImageUrl('/images/fb/cover.jpg')}
                alt={BUSINESS_INFO.nameBn}
                className="h-64 sm:h-80 w-full object-cover group-hover:scale-105 transition duration-500"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent p-3.5">
                <div className="text-xs font-bold text-amber-300">শোরুম ঠিকানা</div>
                <div className="text-xs text-white/95">{BUSINESS_INFO.addressBn}</div>
              </div>
            </div>
            <div className="col-span-5 flex flex-col gap-3">
              <Link
                to="/products?category=curtain"
                className="flex-1 overflow-hidden rounded-2xl border border-white/20 shadow-lg relative group"
              >
                <img
                  src={resolveImageUrl('/images/fb/curtain-col-1.jpg')}
                  alt="Curtain Collection"
                  className="h-32 sm:h-[154px] w-full object-cover group-hover:scale-105 transition duration-500"
                />
                <span className="absolute bottom-2 left-2 rounded-full bg-teal-950/85 px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
                  নতুন পর্দা • ৳550+
                </span>
              </Link>
              <Link
                to="/products?category=curtain"
                className="flex-1 overflow-hidden rounded-2xl border border-white/20 shadow-lg relative group"
              >
                <img
                  src={resolveImageUrl('/images/fb/china-curtain-1.jpg')}
                  alt="China Designer Curtain"
                  className="h-32 sm:h-[154px] w-full object-cover group-hover:scale-105 transition duration-500"
                />
                <span className="absolute bottom-2 left-2 rounded-full bg-teal-950/85 px-2.5 py-0.5 text-[11px] font-bold text-white">
                  চায়না ডিজাইনার পর্দা
                </span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {loading && <LoadingState />}
      {error && (
        <div className="mx-auto max-w-7xl px-4">
          <ErrorBanner message={error} onRetry={load} />
        </div>
      )}

      {!loading && !error && (
        <div className="mx-auto max-w-7xl px-4 space-y-12">
          <CuratedSection
            title="পর্দা কালেকশন (CURTAINS)"
            viewAllTo="/products?category=curtain"
            products={curtainProducts}
          />
          <CuratedSection
            title="সোফার কাভার (SOFA COVER)"
            viewAllTo="/products?category=sofa_cover"
            products={sofaCoverProducts}
          />
          <CuratedSection
            title="সোফার ম্যাট (SOFA MAT)"
            viewAllTo="/products?category=sofa_mat"
            products={sofaMatProducts}
          />
          <CuratedSection
            title="ফোম (FOAM)"
            viewAllTo="/products?category=foam"
            products={foamProducts}
          />
          <CuratedSection
            title="বালিশ (PILLOW)"
            viewAllTo="/products?category=pillow"
            products={pillowProducts}
          />
          <CuratedSection
            title="বালিশের কাভার (PILLOW COVER)"
            viewAllTo="/products?category=pillow_cover"
            products={pillowCoverProducts}
          />
          <CuratedSection
            title="ম্যাট্রেস (MATTRESS)"
            viewAllTo="/products?category=mattress"
            products={mattressProducts}
          />
        </div>
      )}
    </div>
  );
}

function CuratedSection({
  title,
  viewAllTo,
  products,
}: {
  title: string;
  viewAllTo: string;
  products: Product[];
}) {
  if (products.length === 0) return null;
  return (
    <section>
      <div className="flex items-center gap-4 mb-5">
        <div className="h-px flex-1 bg-slate-200" />
        <h2 className="text-center text-base sm:text-xl font-extrabold uppercase tracking-wide text-teal-800">
          {title}
        </h2>
        <div className="h-px flex-1 bg-slate-200" />
        <Link
          to={viewAllTo}
          className="shrink-0 text-xs sm:text-sm font-bold text-emerald-700 hover:underline"
        >
          View all &gt;
        </Link>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-5">
        {products.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
    </section>
  );
}
