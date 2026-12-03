import React, { useEffect, useState } from 'react';
import { Lock, X, Delete, ShieldAlert } from 'lucide-react';
import { DEFAULT_SELLER_PIN, hashSellerPin } from '../utils/format';

interface SellerPinModalProps {
  isOpen: boolean;
  expectedPinHash: string | null;
  onClose: () => void;
  onSuccess: () => void;
}

export const SellerPinModal: React.FC<SellerPinModalProps> = ({
  isOpen,
  expectedPinHash,
  onClose,
  onSuccess,
}) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setPin('');
      setError(false);
    }
  }, [isOpen]);

  const trySubmit = async (nextPin: string) => {
    if (nextPin.length === 4) {
      try {
        const enteredHash = await hashSellerPin(nextPin);
        const targetHash = expectedPinHash || (await hashSellerPin(DEFAULT_SELLER_PIN));
        if (enteredHash === targetHash) {
          setError(false);
          onSuccess();
          return;
        }
      } catch {
        if (!expectedPinHash && nextPin === DEFAULT_SELLER_PIN) {
          setError(false);
          onSuccess();
          return;
        }
      }
      setError(true);
      setTimeout(() => {
        setPin('');
      }, 450);
    }
  };

  const appendDigit = (digit: string) => {
    if (pin.length >= 4) return;
    setError(false);
    const next = `${pin}${digit}`;
    setPin(next);
    void trySubmit(next);
  };

  const handleBackspace = () => {
    setError(false);
    setPin((prev) => prev.slice(0, -1));
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (/^[0-9]$/.test(e.key)) {
        appendDigit(e.key);
      } else if (e.key === 'Backspace') {
        handleBackspace();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 dark:bg-black/75 backdrop-blur-xl p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="دخول صفحة البائع"
    >
      <div
        className="w-full max-w-sm rounded-3xl border border-white/60 dark:border-slate-700/70 glass-modal p-7 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0057A3]/10 dark:bg-sky-500/15 text-[#0057A3] dark:text-sky-400">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">بوابة البائع</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">أدخل الرمز السري للمتابعة</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 4-digit PIN Indicators */}
        <div className="mb-6 flex justify-center gap-3" dir="ltr">
          {[0, 1, 2, 3].map((idx) => {
            const filled = idx < pin.length;
            return (
              <div
                key={idx}
                className={`flex h-14 w-12 items-center justify-center rounded-2xl border text-xl font-bold transition-all ${
                  error
                    ? 'border-rose-400 bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400'
                    : filled
                    ? 'border-[#0057A3] dark:border-sky-400 bg-[#0057A3]/10 dark:bg-sky-500/20 text-[#0057A3] dark:text-sky-300'
                    : 'border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-800/80 text-slate-300 dark:text-slate-600'
                }`}
              >
                {filled ? '•' : ''}
              </div>
            );
          })}
        </div>

        {error && (
          <div className="mb-4 flex items-center justify-center gap-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400">
            <ShieldAlert className="h-4 w-4" />
            <span>الرمز السري غير صحيح، حاول مرة أخرى</span>
          </div>
        )}

        {/* Touch Keypad */}
        <div className="grid grid-cols-3 gap-2.5" dir="ltr">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button
              key={digit}
              type="button"
              onClick={() => appendDigit(digit)}
              className="font-mono-num flex h-13 items-center justify-center rounded-2xl border border-slate-200/80 dark:border-slate-700 bg-white/85 dark:bg-slate-800/90 text-lg font-bold text-slate-900 dark:text-slate-100 hover:bg-white dark:hover:bg-slate-800 hover:border-[#0057A3]/40 dark:hover:border-sky-400/50 active:scale-95 transition-all cursor-pointer"
            >
              {digit}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setPin('')}
            className="flex h-13 items-center justify-center rounded-2xl border border-slate-200/80 dark:border-slate-700 bg-white/70 dark:bg-slate-800/60 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
          >
            مسح
          </button>
          <button
            type="button"
            onClick={() => appendDigit('0')}
            className="font-mono-num flex h-13 items-center justify-center rounded-2xl border border-slate-200/80 dark:border-slate-700 bg-white/85 dark:bg-slate-800/90 text-lg font-bold text-slate-900 dark:text-slate-100 hover:bg-white dark:hover:bg-slate-800 hover:border-[#0057A3]/40 dark:hover:border-sky-400/50 active:scale-95 transition-all cursor-pointer"
          >
            0
          </button>
          <button
            type="button"
            onClick={handleBackspace}
            aria-label="حذف رقم"
            className="flex h-13 items-center justify-center rounded-2xl border border-slate-200/80 dark:border-slate-700 bg-white/70 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
          >
            <Delete className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  );
};
