import { Link } from 'react-router-dom';
import { formatBDT, type Product } from '@feni/shared';
import { resolveImageUrl } from '../lib/api';

export function ProductCard({ product }: { product: Product }) {
  const variants = product.variants;
  const primary = variants[0];
  const totalStock = variants.reduce((s, v) => s + v.stockQty, 0);
  const lowThreshold = Math.min(...variants.map((v) => v.lowStockThreshold));
  const minEffectivePrice = Math.min(...variants.map((v) => v.offerPrice ?? v.sellingPrice));
  const matchingVariant = variants.find((v) => (v.offerPrice ?? v.sellingPrice) === minEffectivePrice) ?? primary;

  return (
    <Link
      to={`/products/${product.slug}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm hover:border-teal-400 hover:shadow-md transition"
    >
      <div className="relative aspect-[4/3] bg-slate-100 overflow-hidden">
        <img
          src={resolveImageUrl(product.images[0])}
          alt={product.nameBn}
          loading="lazy"
          className="h-full w-full object-cover group-hover:scale-[1.03] transition duration-300"
        />
        <span
          className={`absolute top-2.5 left-2.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold shadow-sm ${
            totalStock === 0
              ? 'bg-rose-600 text-white'
              : totalStock <= lowThreshold
                ? 'bg-amber-500 text-white'
                : 'bg-emerald-600 text-white'
          }`}
        >
          {totalStock === 0 ? 'স্টক শেষ (Out of Stock)' : totalStock <= lowThreshold ? 'সীমিত স্টক' : 'স্টকে আছে'}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <h3 className="text-sm sm:text-base font-bold text-slate-900 line-clamp-2 group-hover:text-teal-800">
          {product.nameBn}
        </h3>
        <p className="text-xs text-slate-500 line-clamp-1 mt-0.5">{product.nameEn}</p>

        {primary && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            <span className="rounded-md bg-teal-50 px-2 py-0.5 text-[11px] font-medium text-teal-800">
              {primary.size}
            </span>
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
              {primary.qualityGrade}
            </span>
            {variants.length > 1 && (
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] text-slate-500">
                +{variants.length - 1} সাইজ
              </span>
            )}
          </div>
        )}

        <div className="mt-auto pt-3 flex items-baseline justify-between gap-2">
          <div className="flex items-baseline gap-2">
            <span className="text-base sm:text-lg font-bold text-teal-800">
              {formatBDT(minEffectivePrice)}
            </span>
            {matchingVariant?.offerPrice && matchingVariant.offerPrice < matchingVariant.sellingPrice && (
              <span className="text-xs text-slate-400 line-through">
                {formatBDT(matchingVariant.sellingPrice)}
              </span>
            )}
          </div>
          <span className="text-xs font-semibold text-teal-700 group-hover:underline">বিস্তারিত →</span>
        </div>
      </div>
    </Link>
  );
}
