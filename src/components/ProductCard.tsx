import React, { useState } from 'react';
import { Laptop, ShoppingBag, Eye } from 'lucide-react';
import { Product } from '../types';
import { formatIqd, getCategoryLabel, getDiscountedPriceIqd, resolveAssetUrl } from '../utils/format';

interface ProductCardProps {
  product: Product;
  categoryLabel?: string;
  onAddToCart: (product: Product) => void;
  onViewDetails: (product: Product) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  categoryLabel,
  onAddToCart,
  onViewDetails,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const outOfStock = product.stock <= 0;
  const discount = Math.min(95, Math.max(0, Math.round(product.discountPercent || 0)));
  const finalPrice = getDiscountedPriceIqd(product.priceIqd, discount);

  return (
    <article className="group flex flex-col rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-slate-200/60 dark:hover:shadow-black/40">
      {/* Product Imagery (65%+ visual weight) */}
      <button
        type="button"
        onClick={() => onViewDetails(product)}
        className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100 dark:bg-slate-800 text-right cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0057A3]"
      >
        {!imgFailed && product.imageUrl ? (
          <img
            src={resolveAssetUrl(product.imageUrl)}
            alt={product.name}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-slate-100 to-slate-200/80 dark:from-slate-800 dark:to-slate-900 p-6 text-slate-400">
            <Laptop className="h-10 w-10 text-slate-400" />
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 text-center line-clamp-1">
              {product.name}
            </span>
          </div>
        )}
        <div className="absolute bottom-3 left-3 flex h-9 w-9 items-center justify-center rounded-xl bg-white/85 dark:bg-slate-900/85 backdrop-blur-md text-slate-700 dark:text-slate-200 opacity-0 group-hover:opacity-100 transition-opacity shadow-sm">
          <Eye className="h-4 w-4" />
        </div>
      </button>

      {/* Card Body */}
      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          {/* Unboxed Zero-Pill Metadata */}
          <div className="mb-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>{categoryLabel || getCategoryLabel(product.category)}</span>
            <span aria-hidden="true">·</span>
            <span className={outOfStock ? 'text-rose-600 dark:text-rose-400 font-medium' : 'text-slate-500 dark:text-slate-400'}>
              {outOfStock ? 'نفذت الكمية' : `متوفر ${product.stock} قطعة`}
            </span>
            {discount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num font-bold text-rose-600 dark:text-rose-400">
                  خصم {discount}%
                </span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => onViewDetails(product)}
            className="text-right w-full cursor-pointer"
          >
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 leading-snug line-clamp-1 group-hover:text-[#0057A3] dark:group-hover:text-sky-400 transition-colors">
              {product.name}
            </h3>
          </button>

          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2">
            {product.description}
          </p>
        </div>

        {/* Price & Action Footer */}
        <div className="mt-5 flex items-center justify-between gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
          <div className="min-w-0">
            <span className="block text-[11px] text-slate-400 dark:text-slate-500">السعر</span>
            <div className="flex flex-col">
              <span className="font-mono-num text-base font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                {formatIqd(finalPrice)}
              </span>
              {discount > 0 && (
                <span className="font-mono-num text-xs text-slate-400 dark:text-slate-500 line-through whitespace-nowrap">
                  {formatIqd(product.priceIqd)}
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            disabled={outOfStock}
            onClick={() => onAddToCart(product)}
            className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition-colors min-h-[44px] whitespace-nowrap shrink-0 ${
              outOfStock
                ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed'
                : 'bg-[#0057A3] dark:bg-sky-600 text-white hover:bg-[#004685] dark:hover:bg-sky-500 cursor-pointer'
            }`}
          >
            <ShoppingBag className="h-4 w-4" />
            <span>{outOfStock ? 'غير متوفر' : 'أضف للسلة'}</span>
          </button>
        </div>
      </div>
    </article>
  );
};
