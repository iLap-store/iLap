import React, { useEffect, useState } from 'react';
import {
  X,
  Banknote,
  CheckCircle2,
  Truck,
  Loader2,
  LogIn,
  Tag,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { CartItem, Coupon, PaymentMethod } from '../types';
import {
  applyCouponDiscountIqd,
  DELIVERY_FEE_IQD,
  formatIqd,
  getDiscountedPriceIqd,
  IRAQI_GOVERNORATES,
} from '../utils/format';

interface CheckoutModalProps {
  isOpen: boolean;
  user: User | null;
  items: CartItem[];
  appliedCoupon: Coupon | null;
  onClose: () => void;
  onSignIn: () => Promise<void>;
  onApplyCoupon: (code: string) => Promise<{ ok: boolean; message: string }>;
  onRemoveCoupon: () => void;
  onOrderSuccess: (orderId: string, paymentMethod: PaymentMethod, totalIqd: number) => void;
}

export const CheckoutModal: React.FC<CheckoutModalProps> = ({
  isOpen,
  user,
  items,
  appliedCoupon,
  onClose,
  onSignIn,
  onApplyCoupon,
  onRemoveCoupon,
  onOrderSuccess,
}) => {
  const [customerName, setCustomerName] = useState(user?.displayName || '');
  const [phone, setPhone] = useState('');
  const [governorate, setGovernorate] = useState('بغداد');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');

  const [couponInput, setCouponInput] = useState('');
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponError, setCouponError] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<{
    id: string;
    totalIqd: number;
    couponCode?: string;
    couponSavings?: number;
  } | null>(null);

  useEffect(() => {
    if (user?.displayName && !customerName) {
      setCustomerName(user.displayName);
    }
  }, [user?.displayName, customerName]);

  if (!isOpen) return null;

  const subtotalIqd = items.reduce(
    (sum, item) =>
      sum +
      getDiscountedPriceIqd(item.product.priceIqd, item.product.discountPercent) * item.quantity,
    0
  );
  const { finalSubtotal, savings, minOrderNotMet } = applyCouponDiscountIqd(
    subtotalIqd,
    appliedCoupon
  );
  const totalIqd = finalSubtotal + DELIVERY_FEE_IQD;

  const handleApplyCouponClick = async () => {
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!user) {
      setError('يرجى تسجيل الدخول بحساب Google أولاً لتوثيق وحفظ طلبك.');
      return;
    }

    const cleanName = customerName.trim();
    const cleanPhone = phone.trim();
    const cleanAddress = address.trim();
    const cleanNotes = notes.trim();

    if (cleanName.length < 2 || cleanName.length > 120) {
      setError('يرجى إدخال الاسم الكامل بشكل صحيح.');
      return;
    }
    if (!/^[0-9+\-\s]{7,25}$/.test(cleanPhone)) {
      setError('يرجى إدخال رقم هاتف عراقي صحيح (أرقام فقط).');
      return;
    }
    if (cleanAddress.length < 3) {
      setError('يرجى كتابة العنوان التفصيلي للاستلام.');
      return;
    }

    setSubmitting(true);
    try {
      const orderPayload = {
        userId: user.uid,
        userEmail: (user.email || 'customer@ilap.iq').slice(0, 200),
        customerName: cleanName.slice(0, 120),
        phone: cleanPhone.slice(0, 25),
        governorate: governorate.slice(0, 60),
        address: cleanAddress.slice(0, 300),
        notes: cleanNotes.slice(0, 400),
        paymentMethod: 'cod' as PaymentMethod,
        qiCardLast4: '',
        paymentStatus: 'pending_cod',
        status: 'pending',
        items: items.slice(0, 20).map((item) => ({
          productId: item.product.id,
          name: item.product.name.slice(0, 120),
          priceIqd: getDiscountedPriceIqd(item.product.priceIqd, item.product.discountPercent),
          quantity: item.quantity,
          imageUrl: item.product.imageUrl.slice(0, 350000),
        })),
        couponCode: !minOrderNotMet && appliedCoupon ? appliedCoupon.code : '',
        couponDiscountPercent:
          !minOrderNotMet && appliedCoupon && appliedCoupon.discountType === 'percent'
            ? appliedCoupon.discountPercent
            : 0,
        couponDiscountIqd: !minOrderNotMet ? Math.round(savings) : 0,
        deliveryFeeIqd: DELIVERY_FEE_IQD,
        totalIqd: Math.round(totalIqd),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      const docRef = await addDoc(collection(db, 'orders'), orderPayload);
      setConfirmedOrder({
        id: docRef.id,
        totalIqd,
        couponCode: !minOrderNotMet && appliedCoupon ? appliedCoupon.code : undefined,
        couponSavings: !minOrderNotMet ? savings : 0,
      });
      onOrderSuccess(docRef.id, 'cod', totalIqd);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'orders');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCloseAndReset = () => {
    setConfirmedOrder(null);
    setError('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 dark:bg-black/75 backdrop-blur-md p-4 overflow-y-auto"
      onClick={handleCloseAndReset}
      role="dialog"
      aria-modal="true"
      aria-label="إتمام الطلب"
    >
      <div
        className="relative my-auto w-full max-w-2xl rounded-3xl border border-white/60 dark:border-slate-700/70 glass-modal shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800 px-6 py-4">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            {confirmedOrder ? 'تم تأكيد طلبك بنجاح' : 'إتمام الطلب (الدفع عند الاستلام)'}
          </h2>
          <button
            type="button"
            onClick={handleCloseAndReset}
            aria-label="إغلاق نافذة الطلب"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {confirmedOrder ? (
          <div className="p-8 text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-9 w-9" />
            </div>
            <h3 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              شكراً لتسوقك من iLap
            </h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              تم تسجيل طلبك رقم{' '}
              <span className="font-mono-num font-bold text-slate-900 dark:text-slate-100">
                #{confirmedOrder.id.slice(0, 8).toUpperCase()}
              </span>{' '}
              وهو الآن قيد المراجعة والتجهيز.
            </p>

            <div className="mt-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 p-5 text-right space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">طريقة الدفع</span>
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  الدفع عند الاستلام
                </span>
              </div>
              {confirmedOrder.couponCode && (confirmedOrder.couponSavings || 0) > 0 && (
                <div className="flex justify-between">
                  <span className="text-emerald-700 dark:text-emerald-400">
                    خصم الكود ({confirmedOrder.couponCode})
                  </span>
                  <span className="font-mono-num font-bold text-emerald-700 dark:text-emerald-400">
                    -{formatIqd(confirmedOrder.couponSavings || 0)}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">أجور التوصيل</span>
                <span className="font-mono-num font-semibold text-slate-900 dark:text-slate-100">
                  {formatIqd(DELIVERY_FEE_IQD)}
                </span>
              </div>
              <div className="flex justify-between border-t border-slate-100 dark:border-slate-800 pt-2.5">
                <span className="text-slate-500 dark:text-slate-400">المبلغ الإجمالي عند الاستلام</span>
                <span className="font-mono-num font-bold text-[#0057A3] dark:text-sky-400">
                  {formatIqd(confirmedOrder.totalIqd)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleCloseAndReset}
              className="mt-6 w-full rounded-xl bg-[#0057A3] dark:bg-sky-600 px-5 py-3 text-sm font-semibold text-white hover:bg-[#004685] dark:hover:bg-sky-500 transition-colors cursor-pointer"
            >
              متابعة التسوق
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
            {!user && (
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 rounded-2xl border border-[#0057A3]/25 dark:border-sky-500/30 bg-[#0057A3]/5 dark:bg-sky-500/10 p-4">
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    سجّل الدخول بحساب Google لإرسال الطلب
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    يتم ربط الطلب بحسابك لمتابعة حالة الشحن والفاتورة بأمان.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void onSignIn()}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#0057A3] dark:bg-sky-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#004685] dark:hover:bg-sky-500 shrink-0 cursor-pointer"
                >
                  <LogIn className="h-4 w-4" />
                  <span>تسجيل الدخول بـ Google</span>
                </button>
              </div>
            )}

            {/* Payment Method Notice (Cash on Delivery) */}
            <div className="flex items-center gap-3.5 rounded-2xl border border-[#0057A3]/30 dark:border-sky-500/35 bg-[#0057A3]/6 dark:bg-sky-500/10 p-4">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0057A3] dark:bg-sky-600 text-white shrink-0">
                <Banknote className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  الدفع نقداً عند الاستلام
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-400">
                  ادفع المبلغ بالكامل للمندوب عند استلام الطلب في منزلك أو عملك.
                </div>
              </div>
            </div>

            {/* Delivery Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  الاسم الكامل
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="مثال: علي حسين"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/90 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#0057A3] dark:focus:border-sky-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  رقم الهاتف العراقي
                </label>
                <input
                  type="tel"
                  required
                  dir="ltr"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0770 123 4567"
                  className="font-mono-num w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/90 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 text-right placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#0057A3] dark:focus:border-sky-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  المحافظة
                </label>
                <select
                  value={governorate}
                  onChange={(e) => setGovernorate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/90 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-[#0057A3] dark:focus:border-sky-400 focus:outline-none"
                >
                  {IRAQI_GOVERNORATES.map((gov) => (
                    <option key={gov} value={gov}>
                      {gov}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  العنوان التفصيلي (المنطقة / الشارع)
                </label>
                <input
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="مثال: الكرادة، شارع 62"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/90 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#0057A3] dark:focus:border-sky-400 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                ملاحظات التوصيل (اختياري)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="أقرب نقطة دالة أو وقت مفضل للاتصال"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/90 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#0057A3] dark:focus:border-sky-400 focus:outline-none"
              />
            </div>

            {/* Promo Code Input */}
            <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/75 dark:bg-slate-900/75 p-4 space-y-2.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                كود الخصم (اختياري)
              </label>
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
                          ? `خصم ${formatIqd(appliedCoupon.discountAmountIqd)}`
                          : `خصم ${appliedCoupon.discountPercent}%`}
                        )
                      </div>
                      {minOrderNotMet ? (
                        <div className="mt-0.5 text-[11px] font-medium">
                          يتطلب طلباً بقيمة {formatIqd(appliedCoupon.minOrderIqd)} على الأقل لتفعيل الخصم.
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
                    className="text-rose-600 dark:text-rose-400 hover:text-rose-700 font-bold shrink-0 cursor-pointer"
                  >
                    إزالة
                  </button>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <Tag className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        dir="ltr"
                        value={couponInput}
                        onChange={(e) => {
                          setCouponInput(e.target.value.toUpperCase());
                          if (couponError) setCouponError('');
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            void handleApplyCouponClick();
                          }
                        }}
                        placeholder="أدخل كود الخصم (مثال: ILAP10)"
                        className="font-mono-num w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/90 pr-9 pl-3 py-2 text-sm text-slate-900 dark:text-slate-100 text-right placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#0057A3] dark:focus:border-sky-400 focus:outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={couponLoading}
                      onClick={() => void handleApplyCouponClick()}
                      className="inline-flex items-center justify-center rounded-xl bg-slate-900 dark:bg-slate-700 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 dark:hover:bg-slate-600 disabled:opacity-60 min-h-[38px] cursor-pointer"
                    >
                      {couponLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'تطبيق'}
                    </button>
                  </div>
                  {couponError && (
                    <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                      {couponError}
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Order Cost Breakdown */}
            <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/75 dark:bg-slate-900/75 p-4 space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-slate-600 dark:text-slate-400">مجموع المنتجات</span>
                <span className="font-mono-num font-semibold text-slate-900 dark:text-slate-100">
                  {formatIqd(subtotalIqd)}
                </span>
              </div>
              {savings > 0 && appliedCoupon && (
                <div className="flex items-center justify-between">
                  <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                    خصم الكود ({appliedCoupon.code})
                  </span>
                  <span className="font-mono-num font-bold text-emerald-700 dark:text-emerald-400">
                    -{formatIqd(savings)}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                  <Truck className="h-4 w-4 text-[#0057A3] dark:text-sky-400" />
                  <span>سعر التوصيل</span>
                </span>
                <span className="font-mono-num font-semibold text-slate-900 dark:text-slate-100">
                  {formatIqd(DELIVERY_FEE_IQD)}
                </span>
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/60 px-4 py-3 text-xs font-medium text-rose-700 dark:text-rose-300">
                {error}
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-slate-200/80 dark:border-slate-800 pt-4">
              <div>
                <span className="text-xs text-slate-500 dark:text-slate-400 block">
                  الإجمالي المطلوب عند الاستلام
                </span>
                <span className="font-mono-num text-xl font-extrabold text-slate-900 dark:text-slate-100">
                  {formatIqd(totalIqd)}
                </span>
              </div>
              <button
                type="submit"
                disabled={submitting || items.length === 0}
                className="w-full sm:w-auto flex items-center justify-center gap-2 rounded-xl bg-[#0057A3] dark:bg-sky-600 px-7 py-3.5 text-sm font-semibold text-white hover:bg-[#004685] dark:hover:bg-sky-500 disabled:opacity-60 transition-colors min-h-[48px] cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>جاري تنفيذ الطلب...</span>
                  </>
                ) : (
                  <span>تأكيد الطلب (الدفع عند الاستلام)</span>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
