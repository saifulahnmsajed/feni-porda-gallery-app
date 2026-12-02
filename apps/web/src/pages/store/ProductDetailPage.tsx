import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, MessageCircle, Minus, Plus, ShoppingBag, Zap } from 'lucide-react';
import { buildProductWhatsAppUrl, formatBDT, type Product, type ProductVariant } from '@feni/shared';
import { api, resolveImageUrl } from '../../lib/api';
import { useCart } from '../../context/CartContext';
import { ErrorBanner, LoadingState, SuccessBanner } from '../../components/UiStates';

export function ProductDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { addItem } = useCart();

  const [product, setProduct] = useState<Product | null>(null);
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(null);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [qty, setQty] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [addedFeedback, setAddedFeedback] = useState(false);

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    setError('');
    api
      .getProductBySlug(slug)
      .then((res) => {
        setProduct(res.product);
        setSelectedVariant(res.product.variants[0] ?? null);
        setActiveImageIdx(0);
        setQty(1);
      })
      .catch((err: any) => setError(err.message || 'পণ্য পাওয়া যায়নি'))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) return <LoadingState />;
  if (error || !product || !selectedVariant) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8">
        <ErrorBanner message={error || 'পণ্য পাওয়া যায়নি'} />
        <Link to="/products" className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700">
          <ArrowLeft className="h-4 w-4" /> পণ্য তালিকায় ফিরুন
        </Link>
      </div>
    );
  }

  const effectivePrice = selectedVariant.offerPrice ?? selectedVariant.sellingPrice;
  const images = product.images.length > 0 ? product.images : ['/images/products/orthopedic-mattress.svg'];
  const productUrl = typeof window !== 'undefined' ? window.location.href : '';

  function handleAddToCart(buyNow = false) {
    if (!product || !selectedVariant || selectedVariant.stockQty < 1) return;
    addItem({
      variantId: selectedVariant.id,
      productId: product.id,
      productSlug: product.slug,
      nameBn: product.nameBn,
      nameEn: product.nameEn,
      sku: selectedVariant.sku,
      size: selectedVariant.size,
      qualityGrade: selectedVariant.qualityGrade,
      materialOrColor: selectedVariant.materialOrColor,
      image: images[0],
      unitPrice: effectivePrice,
      qty,
    });
    if (buyNow) {
      navigate('/checkout');
    } else {
      setAddedFeedback(true);
      setTimeout(() => setAddedFeedback(false), 3000);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <Link to="/products" className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 hover:underline mb-4">
        <ArrowLeft className="h-4 w-4" />
        সব পণ্য (Catalog)
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm">
        {/* Photo Gallery */}
        <div>
          <div className="aspect-[4/3] overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
            <img
              src={resolveImageUrl(images[activeImageIdx])}
              alt={product.nameBn}
              className="h-full w-full object-cover"
            />
          </div>
          {images.length > 1 && (
            <div className="mt-3 flex gap-2 overflow-x-auto">
              {images.map((img, i) => (
                <button
                  key={img + i}
                  type="button"
                  onClick={() => setActiveImageIdx(i)}
                  className={`h-16 w-20 shrink-0 overflow-hidden rounded-xl border-2 ${
                    i === activeImageIdx ? 'border-teal-700' : 'border-slate-200'
                  }`}
                >
                  <img src={resolveImageUrl(img)} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Product Details & Variant Selection */}
        <div className="flex flex-col">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{product.nameBn}</h1>
          <p className="text-sm font-medium text-slate-500 mt-0.5">{product.nameEn}</p>

          <div className="mt-4 flex items-baseline gap-3">
            <span className="text-3xl font-bold text-teal-800">{formatBDT(effectivePrice)}</span>
            {selectedVariant.offerPrice && selectedVariant.offerPrice < selectedVariant.sellingPrice && (
              <span className="text-base text-slate-400 line-through">
                {formatBDT(selectedVariant.sellingPrice)}
              </span>
            )}
            <span className="text-xs font-semibold text-slate-500">/ প্রতি পিস</span>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono font-semibold text-slate-700">
              SKU: {selectedVariant.sku}
            </span>
            <span
              className={`rounded-lg px-2.5 py-1 font-semibold ${
                selectedVariant.stockQty === 0
                  ? 'bg-rose-100 text-rose-800'
                  : selectedVariant.stockQty <= selectedVariant.lowStockThreshold
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              {selectedVariant.stockQty > 0
                ? `উপলব্ধ পরিমাণ: ${selectedVariant.stockQty} পিস`
                : 'বর্তমানে স্টক শেষ'}
            </span>
          </div>

          {/* Variants */}
          <div className="mt-6">
            <h2 className="text-sm font-bold text-slate-800 mb-2">সাইজ ও কোয়ালিটি নির্বাচন করুন (Select Variant)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {product.variants.map((v) => {
                const active = v.id === selectedVariant.id;
                const price = v.offerPrice ?? v.sellingPrice;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => {
                      setSelectedVariant(v);
                      setQty(1);
                    }}
                    className={`flex flex-col items-start rounded-xl border p-3 text-left transition ${
                      active
                        ? 'border-teal-700 bg-teal-50/70 ring-1 ring-teal-700'
                        : 'border-slate-200 hover:border-teal-400'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between">
                      <span className="text-sm font-bold text-slate-900">{v.size}</span>
                      <span className="text-sm font-bold text-teal-800">{formatBDT(price)}</span>
                    </div>
                    <div className="text-xs text-slate-600 mt-0.5">
                      {v.qualityGrade} {v.materialOrColor ? `• ${v.materialOrColor}` : ''}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1">
                      স্টক: {v.stockQty} পিস
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quantity & Actions */}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center rounded-xl border border-slate-300 bg-slate-50">
              <button
                type="button"
                aria-label="পরিমাণ কমান"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="p-3 text-slate-700 hover:bg-slate-200 rounded-l-xl"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-12 text-center font-bold text-slate-900">{qty}</span>
              <button
                type="button"
                aria-label="পরিমাণ বাড়ান"
                onClick={() => setQty((q) => Math.min(Math.max(1, selectedVariant.stockQty), q + 1))}
                className="p-3 text-slate-700 hover:bg-slate-200 rounded-r-xl"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={selectedVariant.stockQty < 1}
              onClick={() => handleAddToCart(false)}
              className="flex-1 min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl border-2 border-teal-700 px-5 text-sm font-bold text-teal-800 hover:bg-teal-50 disabled:opacity-50"
            >
              <ShoppingBag className="h-4 w-4" />
              কার্টে যোগ করুন
            </button>

            <button
              type="button"
              disabled={selectedVariant.stockQty < 1}
              onClick={() => handleAddToCart(true)}
              className="flex-1 min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-50"
            >
              <Zap className="h-4 w-4" />
              এখনই কিনুন (Buy Now)
            </button>
          </div>

          {addedFeedback && (
            <div className="mt-3">
              <SuccessBanner message="পণ্যটি কার্টে যোগ করা হয়েছে! চেকআউট করতে কার্ট পেজে যান।" />
            </div>
          )}

          {/* WhatsApp Product Inquiry */}
          <a
            href={buildProductWhatsAppUrl({
              productNameBn: product.nameBn,
              productNameEn: product.nameEn,
              sku: selectedVariant.sku,
              size: selectedVariant.size,
              price: effectivePrice,
              productUrl,
            })}
            target="_blank"
            rel="noreferrer"
            className="mt-4 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm font-semibold text-emerald-800 hover:bg-emerald-100"
          >
            <MessageCircle className="h-4 w-4" />
            WhatsApp-এ এই পণ্য সম্পর্কে জিজ্ঞাসা করুন
          </a>

          {/* Description */}
          <div className="mt-6 border-t border-slate-200 pt-4 text-sm text-slate-600 space-y-2">
            <h3 className="font-bold text-slate-900">পণ্যের বিবরণ (Description)</h3>
            <p className="leading-relaxed">{product.descriptionBn}</p>
            {product.descriptionEn && <p className="text-xs text-slate-500">{product.descriptionEn}</p>}
          </div>

          <div className="mt-4 rounded-xl bg-slate-50 p-3 text-xs text-slate-600 flex items-start gap-2">
            <Check className="h-4 w-4 text-teal-700 shrink-0 mt-0.5" />
            <span>অনলাইন অর্ডার দোকান থেকে গ্রহণের পর স্টক নিশ্চিত করা হয় (Availability is confirmed upon order acceptance).</span>
          </div>
        </div>
      </div>
    </div>
  );
}
