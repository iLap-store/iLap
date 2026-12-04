import React, { useEffect, useState } from 'react';
import { X, ShoppingBag, Minus, Plus, Laptop, Banknote, Truck } from 'lucide-react';
import { Product } from '../types';
import {
  DELIVERY_FEE_IQD,
  formatIqd,
  getCategoryLabel,
  getDiscountedPriceIqd,
  resolveAssetUrl,
} from '../utils/format';

interface ProductDetailModalProps {
  product: Product | null;
  categoryLabel?: string;
  onClose: () => void;
  onAddToCart: (product: Product, quantity: number) => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  categoryLabel,
  onClose,
  onAddToCart,
}) => {
  const [quantity, setQuantity] = useState(1);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setQuantity(1);
    setImgFailed(false);
  }, [product?.id]);

  if (!product) return null;

  const maxQty = Math.max(1, product.stock);
  const outOfStock = product.stock <= 0;
  const discount = Math.min(95, Math.max(0, Math.round(product.discountPercent || 0)));
  const finalPrice = getDiscountedPriceIqd(product.priceIqd, discount);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 dark:bg-black/70 backdrop-blur-md p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
    >
      <div
        className="relative w-full max-w-3xl overflow-hidden rounded-3xl border border-white/60 dark:border-slate-700/70 glass-modal shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق التفاصيل"
          className="absolute left-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-xl bg-white/85 dark:bg-slate-900/85 backdrop-blur-md text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white border border-slate-200/70 dark:border-slate-700 transition-colors cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-2 items-stretch">
          {/* Product Image */}
          <div className="aspect-[4/3] md:aspect-auto md:h-full bg-slate-100 dark:bg-slate-800">
            {!imgFailed && product.imageUrl ? (
              <img
                src={resolveAssetUrl(product.imageUrl)}
                alt={product.name}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full min-h-[260px] w-full flex-col items-center justify-center gap-2 bg-slate-100 dark:bg-slate-800 text-slate-400">
                <Laptop className="h-12 w-12" />
                <span className="text-xs text-slate-500 dark:text-slate-400">{product.name}</span>
              </div>
            )}
          </div>

          {/* Contiguous Purchase Module */}
          <div className="flex flex-col justify-between p-6 sm:p-8">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-2">
                <span>{categoryLabel || getCategoryLabel(product.category)}</span>
                <span aria-hidden="true">·</span>
                <span className={outOfStock ? 'text-rose-600 dark:text-rose-400 font-semibold' : 'text-emerald-700 dark:text-emerald-400 font-medium'}>
                  {outOfStock ? 'نفذت الكمية' : `متوفر (${product.stock} قطعة)`}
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

              <h2 id="pdp-title" className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 leading-snug">
                {product.name}
              </h2>

              <div className="mt-4 flex flex-wrap items-baseline gap-3">
                <span className="font-mono-num text-2xl font-extrabold text-[#0057A3] dark:text-sky-400">
                  {formatIqd(finalPrice)}
                </span>
                {discount > 0 && (
                  <span className="font-mono-num text-sm text-slate-400 dark:text-slate-500 line-through">
                    {formatIqd(product.priceIqd)}
                  </span>
                )}
              </div>

              <p className="mt-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                {product.description}
              </p>

              <div className="mt-6 space-y-2 border-t border-slate-200/70 dark:border-slate-700/70 pt-4 text-xs text-slate-600 dark:text-slate-300">
                <div className="flex items-center gap-2">
                  <Banknote className="h-4 w-4 text-[#0057A3] dark:text-sky-400 shrink-0" />
                  <span>الدفع نقداً عند الاستلام بالدينار العراقي</span>
                </div>
                <div className="flex items-center gap-2">
                  <Truck className="h-4 w-4 text-[#0057A3] dark:text-sky-400 shrink-0" />
                  <span>
                    توصيل إلى بغداد والمحافظات بسعر ثابت ({formatIqd(DELIVERY_FEE_IQD)})
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-6 flex items-center gap-3 pt-4 border-t border-slate-200/70 dark:border-slate-700/70">
              {!outOfStock && (
                <div className="flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-800/90">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="تقليل الكمية"
                    className="flex h-11 w-10 items-center justify-center text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="font-mono-num w-8 text-center text-sm font-bold text-slate-900 dark:text-slate-100">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                    aria-label="زيادة الكمية"
                    className="flex h-11 w-10 items-center justify-center text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              )}

              <button
                type="button"
                disabled={outOfStock}
                onClick={() => {
                  onAddToCart(product, quantity);
                  onClose();
                }}
                className={`flex-1 flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold min-h-[44px] transition-colors ${
                  outOfStock
                    ? 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed'
                    : 'bg-[#0057A3] dark:bg-sky-600 text-white hover:bg-[#004685] dark:hover:bg-sky-500 cursor-pointer'
                }`}
              >
                <ShoppingBag className="h-4 w-4" />
                <span>{outOfStock ? 'غير متوفر حالياً' : 'إضافة إلى السلة'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
