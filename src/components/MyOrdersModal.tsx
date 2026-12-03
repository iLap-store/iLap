import React from 'react';
import { X, Package, CreditCard, Banknote, LogIn } from 'lucide-react';
import { User } from 'firebase/auth';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { Order } from '../types';
import {
  formatIqd,
  formatTimestamp,
  ORDER_STATUS_LABELS,
  ORDER_STATUS_TONES,
} from '../utils/format';

interface MyOrdersModalProps {
  isOpen: boolean;
  user: User | null;
  orders: Order[];
  onClose: () => void;
  onSignIn: () => Promise<void>;
}

export const MyOrdersModal: React.FC<MyOrdersModalProps> = ({
  isOpen,
  user,
  orders,
  onClose,
  onSignIn,
}) => {
  if (!isOpen) return null;

  const handleCancelOrder = async (orderId: string) => {
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        status: 'cancelled',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 dark:bg-black/75 backdrop-blur-md p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="طلباتي"
    >
      <div
        className="w-full max-w-2xl rounded-3xl border border-white/60 dark:border-slate-700/70 glass-modal shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Package className="h-5 w-5 text-[#0057A3] dark:text-sky-400" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">متابعة طلباتي</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="max-h-[75vh] overflow-y-auto p-6 space-y-4">
          {!user ? (
            <div className="py-10 text-center">
              <p className="text-base font-bold text-slate-900 dark:text-slate-100 mb-2">
                سجّل الدخول لعرض سجل طلباتك
              </p>
              <p className="text-sm text-slate-600 dark:text-slate-400 mb-5">
                اربط حسابك عبر Google لمتابعة حالة الشحن والفواتير.
              </p>
              <button
                type="button"
                onClick={() => void onSignIn()}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0057A3] dark:bg-sky-600 px-5 py-3 text-sm font-semibold text-white hover:bg-[#004685] dark:hover:bg-sky-500 cursor-pointer"
              >
                <LogIn className="h-4 w-4" />
                <span>تسجيل الدخول عبر Google</span>
              </button>
            </div>
          ) : orders.length === 0 ? (
            <div className="py-12 text-center">
              <Package className="mx-auto mb-3 h-10 w-10 text-slate-300 dark:text-slate-600" />
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                لا توجد طلبات مسجلة بعد
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                ستظهر طلباتك هنا فور إتمام عملية الشراء.
              </p>
            </div>
          ) : (
            orders.map((order) => (
              <div
                key={order.id}
                className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/85 dark:bg-slate-900/85 p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                  <div>
                    <span className="font-mono-num text-xs font-bold text-slate-900 dark:text-slate-100">
                      #{order.id.slice(0, 8).toUpperCase()}
                    </span>
                    <span className="mx-2 text-slate-300 dark:text-slate-700">·</span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {formatTimestamp(order.createdAt)}
                    </span>
                  </div>
                  <span
                    className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${ORDER_STATUS_TONES[order.status]}`}
                  >
                    {ORDER_STATUS_LABELS[order.status]}
                  </span>
                </div>

                <div className="space-y-2">
                  {order.items.map((item, idx) => (
                    <div key={`${item.productId}-${idx}`} className="flex items-center justify-between text-sm">
                      <span className="text-slate-700 dark:text-slate-300">
                        {item.name} × <span className="font-mono-num">{item.quantity}</span>
                      </span>
                      <span className="font-mono-num font-semibold text-slate-900 dark:text-slate-100">
                        {formatIqd(item.priceIqd * item.quantity)}
                      </span>
                    </div>
                  ))}
                  {order.couponCode && (order.couponDiscountIqd || 0) > 0 && (
                    <div className="flex items-center justify-between text-xs text-emerald-700 dark:text-emerald-400 pt-1">
                      <span>
                        كود الخصم (<span className="font-mono-num font-bold">{order.couponCode}</span>
                        {order.couponDiscountPercent ? ` -${order.couponDiscountPercent}%` : ''})
                      </span>
                      <span className="font-mono-num font-semibold">
                        -{formatIqd(order.couponDiscountIqd || 0)}
                      </span>
                    </div>
                  )}
                  {typeof order.deliveryFeeIqd === 'number' && order.deliveryFeeIqd > 0 && (
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pt-1">
                      <span>سعر التوصيل</span>
                      <span className="font-mono-num font-semibold text-slate-700 dark:text-slate-300">
                        {formatIqd(order.deliveryFeeIqd)}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 dark:border-slate-800 pt-3 text-xs">
                  <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
                    {order.paymentMethod === 'qi_card' ? (
                      <>
                        <CreditCard className="h-4 w-4 text-[#0057A3] dark:text-sky-400" />
                        <span>Qi Card (**** {order.qiCardLast4})</span>
                      </>
                    ) : (
                      <>
                        <Banknote className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                        <span>الدفع عند الاستلام</span>
                      </>
                    )}
                    <span className="text-slate-300 dark:text-slate-700">·</span>
                    <span>{order.governorate}</span>
                  </div>

                  <div className="flex items-center gap-3">
                    {order.status === 'pending' && (
                      <button
                        type="button"
                        onClick={() => void handleCancelOrder(order.id)}
                        className="text-rose-600 dark:text-rose-400 hover:text-rose-700 font-semibold cursor-pointer"
                      >
                        إلغاء الطلب
                      </button>
                    )}
                    <span className="font-mono-num text-sm font-bold text-[#0057A3] dark:text-sky-400">
                      {formatIqd(order.totalIqd)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
