import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, ShieldCheck, Sparkles, Truck } from 'lucide-react';
import { BUSINESS_INFO, type Product } from '@feni/shared';
import { api, resolveImageUrl } from '../../lib/api';
import { ProductCard } from '../../components/ProductCard';
import { ErrorBanner, LoadingState } from '../../components/UiStates';

export function HomePage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [slide, setSlide] = useState(0);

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

  useEffect(() => {
    const timer = setInterval(() => {
      setSlide((s) => (s + 1) % 3);
    }, 6000);
    return () => clearInterval(timer);
  }, []);

  const curtainProducts = products.filter((p) => p.categoryId === 'curtain');
  const silkChinaCurtains = curtainProducts.slice(0, 4);
  const specialCurtains = curtainProducts.slice(4, 12);
  const mattressAndFoam = products.filter((p) => p.categoryId === 'mattress' || p.categoryId === 'foam').slice(0, 4);
  const pillowAndCovers = products
    .filter((p) => ['pillow', 'mattress_cover', 'foam_cover', 'pillow_cover'].includes(p.categoryId))
    .slice(0, 4);

  return (
    <div className="space-y-10 pb-12">
      {/* 3-Slide Hero Carousel */}
      <section className="relative overflow-hidden bg-teal-950 text-white">
        <div className="relative mx-auto max-w-7xl">
          {slide === 0 && (
            <div className="grid grid-cols-1 md:grid-cols-12 items-center min-h-[340px] sm:min-h-[380px]">
              <div className="md:col-span-6 p-6 sm:p-10 space-y-4">
                <span className="inline-block rounded-full bg-amber-400/20 border border-amber-300/40 px-3 py-1 text-xs font-bold text-amber-300">
                  {BUSINESS_INFO.nameEn} • {BUSINESS_INFO.addressBn}
                </span>
                <h1 className="text-3xl sm:text-4xl font-extrabold leading-tight">
                  ঘরের সৌন্দর্যে নতুন ছোঁয়া
                </h1>
                <p className="text-sm sm:text-base text-teal-100">
                  প্রিমিয়াম পর্দা • আধুনিক চায়না ও সিল্ক ডিজাইন • অর্থোপেডিক ম্যাট্রেস ও ফোম • সাশ্রয়ী মূল্য
                </p>
                <div className="pt-2 flex flex-wrap gap-3">
                  <Link
                    to="/products?category=curtain"
                    className="inline-flex items-center gap-1.5 rounded-full bg-amber-400 px-6 py-2.5 text-sm font-extrabold text-slate-900 hover:bg-amber-300 shadow"
                  >
                    এখনই অর্ডার করুন &gt;
                  </Link>
                  <Link
                    to="/products"
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/30 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/10"
                  >
                    সব পণ্য দেখুন
                  </Link>
                </div>
              </div>
              <div className="md:col-span-6 h-56 sm:h-[380px]">
                <img
                  src={resolveImageUrl('/images/fb/cover.jpg')}
                  alt={BUSINESS_INFO.nameBn}
                  className="h-full w-full object-cover"
                />
              </div>
            </div>
          )}

          {slide === 1 && (
            <div className="bg-gradient-to-r from-teal-900 via-teal-800 to-emerald-800 p-8 sm:p-14 min-h-[340px] sm:min-h-[380px] flex flex-col justify-center">
              <div className="max-w-2xl space-y-4">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-300">
                  <Sparkles className="h-4 w-4" />
                  {BUSINESS_INFO.nameBn}
                </span>
                <h2 className="text-3xl sm:text-4xl font-extrabold">
                  আপনার ঘর সাজুক স্টাইলে ও আরামে
                </h2>
                <p className="text-sm sm:text-base text-teal-100">
                  {BUSINESS_INFO.taglineBn}
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2 text-xs">
                  <div className="rounded-xl bg-white/10 px-3 py-2.5 flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-amber-300 shrink-0" />
                    <span>নিজস্ব কারিগরের তৈরি</span>
                  </div>
                  <div className="rounded-xl bg-white/10 px-3 py-2.5 flex items-center gap-2">
                    <Truck className="h-4 w-4 text-amber-300 shrink-0" />
                    <span>সারা দেশে নিরাপদ ডেলিভারি</span>
                  </div>
                  <div className="rounded-xl bg-white/10 px-3 py-2.5 flex items-center gap-2 col-span-2 sm:col-span-1">
                    <Sparkles className="h-4 w-4 text-amber-300 shrink-0" />
                    <span>পাইকারী ও খুচরা বিক্রয়</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {slide === 2 && (
            <div className="grid grid-cols-1 md:grid-cols-12 items-center min-h-[340px] sm:min-h-[380px] bg-gradient-to-r from-slate-900 to-teal-900">
              <div className="md:col-span-6 p-6 sm:p-10 space-y-4">
                <span className="text-xs font-bold uppercase tracking-wider text-teal-300">
                  New Curtain Arrival
                </span>
                <h2 className="text-3xl sm:text-4xl font-extrabold">
                  ২৪০+ আধুনিক পর্দার বিশাল কালেকশন
                </h2>
                <p className="text-sm text-slate-200">
                  সিল্ক নেট ঝালর পর্দা মাত্র ৳৫৫০ থেকে শুরু! ৪ কুচি ও ৬ কুচি কাস্টম সাইজে অর্ডার করুন।
                </p>
                <Link
                  to="/products?category=curtain"
                  className="inline-flex items-center gap-1.5 rounded-full bg-teal-500 px-6 py-2.5 text-sm font-extrabold text-white hover:bg-teal-400"
                >
                  পর্দা কালেকশন দেখুন &gt;
                </Link>
              </div>
              <div className="md:col-span-6 grid grid-cols-2 gap-2 p-4 h-56 sm:h-[380px]">
                <img
                  src={resolveImageUrl('/images/fb/curtain-col-1.jpg')}
                  alt="Curtain 1"
                  className="h-full w-full rounded-xl object-cover"
                />
                <img
                  src={resolveImageUrl('/images/fb/china-curtain-1.jpg')}
                  alt="Curtain 2"
                  className="h-full w-full rounded-xl object-cover"
                />
              </div>
            </div>
          )}

          {/* Carousel Controls */}
          <button
            type="button"
            aria-label="Previous slide"
            onClick={() => setSlide((s) => (s + 2) % 3)}
            className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 h-9 w-9 items-center justify-center rounded-full bg-black/35 text-white hover:bg-black/60"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            aria-label="Next slide"
            onClick={() => setSlide((s) => (s + 1) % 3)}
            className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 h-9 w-9 items-center justify-center rounded-full bg-black/35 text-white hover:bg-black/60"
          >
            <ChevronRight className="h-5 w-5" />
          </button>

          {/* Pagination Dots */}
          <div className="absolute bottom-3 inset-x-0 flex justify-center gap-2">
            {[0, 1, 2].map((i) => (
              <button
                key={i}
                type="button"
                aria-label={`Slide ${i + 1}`}
                onClick={() => setSlide(i)}
                className={`h-2.5 rounded-full transition-all ${
                  slide === i ? 'w-7 bg-amber-400' : 'w-2.5 bg-white/50'
                }`}
              />
            ))}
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
            products={silkChinaCurtains}
          />
          <CuratedSection
            title="ডিজাইনার ও চায়না পর্দা (DESIGNER CURTAINS)"
            viewAllTo="/products?category=curtain"
            products={specialCurtains}
          />
          <CuratedSection
            title="ম্যাট্রেস ও ফোম (MATTRESS & FOAM)"
            viewAllTo="/products?category=mattress"
            products={mattressAndFoam}
          />
          <CuratedSection
            title="বালিশ ও কাভার (PILLOW & COVERS)"
            viewAllTo="/products?category=pillow"
            products={pillowAndCovers}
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
