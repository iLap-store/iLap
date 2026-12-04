import React, { useState } from 'react';
import { X, Trash2, Plus, Minus, ShoppingBag, ArrowLeft, Truck, Tag, Loader2 } from 'lucide-react';
import { CartItem, Coupon } from '../types';
import {
  applyCouponDiscountIqd,
  DELIVERY_FEE_IQD,
  formatIqd,
  getDiscountedPriceIqd,
  resolveAssetUrl,
} from '../utils/format';

interface CartDrawerProps {
  isOpen: boolean;
  items: CartItem[];
  appliedCoupon: Coupon | null;
  onClose: () => void;
  onUpdateQty: (productId: string, delta: number) => void;
  onRemoveItem: (productId: string) => void;
  onApplyCoupon: (code: string) => Promise<{ ok: boolean; message: string }>;
  onRemoveCoupon: () => void;
  onCheckout: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  items,
  appliedCoupon,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onApplyCoupon,
  onRemoveCoupon,
  onCheckout,
}) => {
  const [couponInput, setCouponInput] = useState('');
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponError, setCouponError] = useState('');

  if (!isOpen) return null;

  const subtotal = items.reduce(
    (sum, item) =>
      sum +
      getDiscountedPriceIqd(item.product.priceIqd, item.product.discountPercent) * item.quantity,
    0
  );
  const { finalSubtotal, savings, minOrderNotMet } = applyCouponDiscountIqd(
    subtotal,
    appliedCoupon
  );
  const grandTotal = finalSubtotal + DELIVERY_FEE_IQD;

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setCouponError('');
    if (!couponInput.trim()) {
      setCouponError('يرجى إدخال كود الخصم أولاً.');
      return;
    }
    setCouponLoading(true);
    try {
      const res = await onApplyCoupon(couponInput);
      if (!res.ok) {
        setCouponError(res.message);
      } else {
        setCouponInput('');
      }
    } catch {
      setCouponError('تعذر التحقق من الكود، يرجى المحاولة لاحقاً.');
    } finally {
      setCouponLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/45 dark:bg-black/65 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="سلة المشتريات"
    >
      <aside
        className="flex h-full w-full max-w-md flex-col glass-modal border-r border-white/60 dark:border-slate-800 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-[#0057A3] dark:text-sky-400" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">سلة المشتريات</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق السلة"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center py-12">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400">
                <ShoppingBag className="h-7 w-7" />
              </div>
              <p className="text-base font-semibold text-slate-900 dark:text-slate-100">السلة فارغة حالياً</p>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 max-w-xs">
                تصفح أحدث أجهزة اللابتوب والإكسسوارات في متجر iLap وأضف ما يناسبك.
              </p>
            </div>
          ) : (
            items.map(({ product, quantity }) => {
              const unitPrice = getDiscountedPriceIqd(product.priceIqd, product.discountPercent);
              const hasDiscount = (product.discountPercent || 0) > 0;
              return (
                <div
                  key={product.id}
                  className="flex gap-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 p-3.5"
                >
                  <img
                    src={resolveAssetUrl(product.imageUrl)}
                    alt={product.name}
                    referrerPolicy="no-referrer"
                    className="h-20 w-20 rounded-xl object-cover bg-slate-100 dark:bg-slate-800 shrink-0"
                  />
                  <div className="flex flex-1 flex-col justify-between min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 line-clamp-1">
                        {product.name}
                      </h3>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(product.id)}
                        aria-label="حذف المنتج"
                        className="text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors p-1 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2 mt-2">
                      <div>
                        <span className="font-mono-num text-sm font-bold text-[#0057A3] dark:text-sky-400 block">
                          {formatIqd(unitPrice * quantity)}
                        </span>
                        {hasDiscount && (
                          <span className="font-mono-num text-[11px] text-slate-400 dark:text-slate-500 line-through">
                            {formatIqd(product.priceIqd * quantity)}
                          </span>
                        )}
                      </div>

                    <div className="flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(product.id, -1)}
                        aria-label="إنقاص الكمية"
                        className="flex h-8 w-8 items-center justify-center text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="font-mono-num w-7 text-center text-xs font-bold text-slate-900 dark:text-slate-100">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        disabled={quantity >= product.stock}
                        onClick={() => onUpdateQty(product.id, 1)}
                        aria-label="زيادة الكمية"
                        className="flex h-8 w-8 items-center justify-center text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white disabled:opacity-40 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-slate-200/80 dark:border-slate-800 bg-white/85 dark:bg-slate-900/90 p-6 space-y-3">
            {/* Promo Code Box */}
            {appliedCoupon ? (
              <div
                className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
                  minOrderNotMet
                    ? 'border-amber-200 dark:border-amber-800/70 bg-amber-50/85 dark:bg-amber-950/40'
                    : 'border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/80 dark:bg-emerald-950/40'
                }`}
              >
                <div
                  className={`flex items-start gap-2 font-semibold ${
                    minOrderNotMet
                      ? 'text-amber-800 dark:text-amber-300'
                      : 'text-emerald-800 dark:text-emerald-300'
                  }`}
                >
                  <Tag className="h-4 w-4 shrink-0 mt-0.5" />
                  <div>
                    <div>
                      كود الخصم:{' '}
                      <span className="font-mono-num font-extrabold">{appliedCoupon.code}</span>{' '}
                      (
                      {appliedCoupon.discountType === 'fixed'
                        ? `-${formatIqd(appliedCoupon.discountAmountIqd)}`
                        : `-${appliedCoupon.discountPercent}%`}
                      )
                    </div>
                    {minOrderNotMet ? (
                      <div className="mt-0.5 text-[11px] font-medium">
                        يتطلب مجموع منتجات لا يقل عن{' '}
                        <span className="font-mono-num font-bold">
                          {formatIqd(appliedCoupon.minOrderIqd)}
                        </span>{' '}
                        (المتبقي{' '}
                        <span className="font-mono-num font-bold">
                          {formatIqd(appliedCoupon.minOrderIqd - subtotal)}
                        </span>
                        )
                      </div>
                    ) : appliedCoupon.minOrderIqd > 0 ? (
                      <div className="mt-0.5 text-[11px] opacity-80">
                        الحد الأدنى للطلب: {formatIqd(appliedCoupon.minOrderIqd)}
                      </div>
                    ) : null}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCouponError('');
                    onRemoveCoupon();
                  }}
                  aria-label="إزالة كود الخصم"
                  className="text-rose-600 dark:text-rose-400 hover:text-rose-700 font-bold px-1.5 py-0.5 shrink-0 cursor-pointer"
                >
                  إزالة
                </button>
              </div>
            ) : (
              <form onSubmit={(e) => void handleApplyCoupon(e)} className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Tag className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      dir="ltr"
                      value={couponInput}
                      onChange={(e) => {
                        setCouponInput(e.target.value.toUpperCase());
                        if (couponError) setCouponError('');
                      }}
                      placeholder="كود الخصم (مثال: ILAP10)"
                      className="font-mono-num w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/90 pr-9 pl-3 py-2 text-xs text-slate-900 dark:text-slate-100 text-right placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#0057A3] dark:focus:border-sky-400 focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={couponLoading}
                    className="inline-flex items-center justify-center rounded-xl bg-slate-900 dark:bg-slate-700 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 dark:hover:bg-slate-600 disabled:opacity-60 min-h-[34px] cursor-pointer"
                  >
                    {couponLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'تطبيق'}
                  </button>
                </div>
                {couponError && (
                  <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                    {couponError}
                  </p>
                )}
              </form>
            )}

            <div className="flex items-center justify-between text-sm pt-1">
              <span className="text-slate-600 dark:text-slate-400">مجموع المنتجات</span>
              <span className="font-mono-num font-semibold text-slate-900 dark:text-slate-100">
                {formatIqd(subtotal)}
              </span>
            </div>
            {savings > 0 && appliedCoupon && (
              <div className="flex items-center justify-between text-sm">
                <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                  خصم الكود ({appliedCoupon.code})
                </span>
                <span className="font-mono-num font-bold text-emerald-700 dark:text-emerald-400">
                  -{formatIqd(savings)}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between text-sm">
              <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                <Truck className="h-4 w-4 text-[#0057A3] dark:text-sky-400" />
                <span>سعر التوصيل</span>
              </span>
              <span className="font-mono-num font-semibold text-slate-900 dark:text-slate-100">
                {formatIqd(DELIVERY_FEE_IQD)}
              </span>
            </div>
            <div className="flex items-center justify-between border-t border-slate-200/80 dark:border-slate-800 pt-3">
              <span className="text-sm font-bold text-slate-900 dark:text-slate-100">الإجمالي الكلي</span>
              <span className="font-mono-num text-xl font-extrabold text-[#0057A3] dark:text-sky-400">
                {formatIqd(grandTotal)}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              الدفع نقداً عند الاستلام للمندوب بالدينار العراقي.
            </p>
            <button
              type="button"
              onClick={onCheckout}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0057A3] dark:bg-sky-600 px-5 py-3.5 text-sm font-semibold text-white hover:bg-[#004685] dark:hover:bg-sky-500 transition-colors min-h-[48px] cursor-pointer"
            >
              <span>إتمام الطلب</span>
              <ArrowLeft className="h-4 w-4" />
            </button>
          </div>
        )}
      </aside>
    </div>
  );
};
