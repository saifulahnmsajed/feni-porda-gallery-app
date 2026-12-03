import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShoppingBag } from 'lucide-react';
import { formatBDT, type Product } from '@feni/shared';
import { resolveImageUrl } from '../lib/api';
import { useCart } from '../context/CartContext';

export function ProductCard({ product }: { product: Product }) {
  const navigate = useNavigate();
  const { addItem } = useCart();

  const variants = product.variants;
  const primary = variants[0];
  const totalStock = variants.reduce((s, v) => s + v.stockQty, 0);
  const minEffectivePrice = Math.min(...variants.map((v) => v.offerPrice ?? v.sellingPrice));
  const matchingVariant = variants.find((v) => (v.offerPrice ?? v.sellingPrice) === minEffectivePrice) ?? primary;
  const hasSale = Boolean(matchingVariant?.offerPrice && matchingVariant.offerPrice < matchingVariant.sellingPrice);

  function handleQuickOrder(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!matchingVariant || matchingVariant.stockQty < 1) {
      navigate(`/products/${product.slug}`);
      return;
    }
    addItem({
      variantId: matchingVariant.id,
      productId: product.id,
      productSlug: product.slug,
      nameBn: product.nameBn,
      nameEn: product.nameEn,
      sku: matchingVariant.sku,
      size: matchingVariant.size,
      qualityGrade: matchingVariant.qualityGrade,
      materialOrColor: matchingVariant.materialOrColor,
      image: product.images[0],
      unitPrice: matchingVariant.offerPrice ?? matchingVariant.sellingPrice,
      qty: 1,
    });
    navigate('/checkout');
  }

  return (
    <div className="group relative flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm hover:shadow-md hover:border-teal-400 transition">
      {hasSale && (
        <span className="absolute top-2.5 left-2.5 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-slate-900 text-[11px] font-bold text-white shadow">
          Sale!
        </span>
      )}

      <Link to={`/products/${product.slug}`} className="block aspect-square bg-slate-100 overflow-hidden relative">
        <img
          src={resolveImageUrl(product.images[0])}
          alt={product.nameBn}
          loading="lazy"
          className="h-full w-full object-cover group-hover:scale-105 transition duration-300"
        />
        {totalStock === 0 && (
          <span className="absolute bottom-2 right-2 rounded bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white">
            স্টক শেষ
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-3.5 text-center">
        <Link to={`/products/${product.slug}`} className="block">
          {primary?.sku && (
            <span className="inline-block rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-600 mb-1">
              কোড: {primary.sku}
            </span>
          )}
          <h3 className="text-sm font-bold text-slate-900 line-clamp-2 group-hover:text-teal-800">
            {product.nameBn}
          </h3>
          <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
            {primary?.size} {variants.length > 1 ? `(+${variants.length - 1} সাইজ)` : ''}
          </p>
        </Link>

        <div className="mt-2 flex items-baseline justify-center gap-2">
          {hasSale && matchingVariant && (
            <span className="text-xs text-slate-400 line-through">
              {formatBDT(matchingVariant.sellingPrice)}
            </span>
          )}
          <span className="text-base font-extrabold text-teal-800">
            {formatBDT(minEffectivePrice)}
          </span>
        </div>

        <button
          type="button"
          onClick={handleQuickOrder}
          disabled={totalStock === 0}
          className="mt-auto pt-3 w-full"
        >
          <span className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-teal-700 py-2 text-xs font-bold text-white hover:bg-teal-800 transition">
            <ShoppingBag className="h-3.5 w-3.5" />
            {totalStock === 0 ? 'স্টক শেষ' : 'এখনই অর্ডার (ORDER NOW)'}
          </span>
        </button>
      </div>
    </div>
  );
}
