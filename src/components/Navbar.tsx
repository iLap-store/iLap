import React from 'react';
import { Lock, Unlock, ShoppingBag, User as UserIcon, LogOut, Sun, Moon } from 'lucide-react';
import { User } from 'firebase/auth';

interface NavbarProps {
  user: User | null;
  cartCount: number;
  isSellerOpen: boolean;
  isDark: boolean;
  onToggleTheme: () => void;
  onOpenCart: () => void;
  onOpenLock: () => void;
  onExitSeller: () => void;
  onOpenOrders: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  user,
  cartCount,
  isSellerOpen,
  isDark,
  onToggleTheme,
  onOpenCart,
  onOpenLock,
  onExitSeller,
  onOpenOrders,
  onSignIn,
  onSignOut,
}) => {
  return (
    <header className="sticky top-0 z-40 h-16 glass-surface border-b border-slate-200/80 dark:border-slate-800/80 transition-colors">
      <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-3 sm:gap-8 px-4 sm:px-6">
        {/* Zone 1: Brand Wordmark / Logo */}
        <a
          href="#top"
          onClick={(e) => {
            if (isSellerOpen) {
              e.preventDefault();
              onExitSeller();
            }
          }}
          className="flex items-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0057A3] rounded-xl dark:bg-white/95 dark:px-2 dark:py-0.5 transition-colors"
          aria-label="iLap الصفحة الرئيسية"
        >
          <img
            src="./assets/aistudio/1796318853951_fa9453a8.jpg"
            alt="iLap"
            className="h-9 sm:h-10 w-auto rounded-lg object-contain mix-blend-multiply dark:mix-blend-normal"
            referrerPolicy="no-referrer"
          />
        </a>

        {/* Zone 2: Clean Single-Line Nav Links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
          <a
            href="#catalog"
            onClick={() => {
              if (isSellerOpen) onExitSeller();
            }}
            className="hover:text-[#0057A3] dark:hover:text-sky-400 transition-colors whitespace-nowrap shrink-0"
          >
            المتجر
          </a>
          <a
            href="#categories"
            onClick={() => {
              if (isSellerOpen) onExitSeller();
            }}
            className="hover:text-[#0057A3] dark:hover:text-sky-400 transition-colors whitespace-nowrap shrink-0"
          >
            الأقسام
          </a>
          <button
            type="button"
            onClick={onOpenOrders}
            className="hover:text-[#0057A3] dark:hover:text-sky-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            طلباتي
          </button>
          <a
            href="#footer"
            className="hover:text-[#0057A3] dark:hover:text-sky-400 transition-colors whitespace-nowrap shrink-0"
          >
            تواصل معنا
          </a>
        </nav>

        {/* Zone 3: Theme Toggle + Account + Top Lock Button + Cart CTA */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'تفعيل الوضع الفاتح' : 'تفعيل الوضع الداكن'}
            title={isDark ? 'الوضع الفاتح' : 'الوضع الداكن'}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-white/75 dark:bg-slate-800/80 text-slate-700 dark:text-amber-300 hover:bg-white dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {user ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onOpenOrders}
                title={user.displayName || user.email || 'حسابي'}
                className="flex items-center gap-2 rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-white/75 dark:bg-slate-800/80 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 transition-colors min-h-[40px] whitespace-nowrap shrink-0 cursor-pointer"
              >
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'المستخدم'}
                    className="h-6 w-6 rounded-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <UserIcon className="h-4 w-4 text-[#0057A3] dark:text-sky-400" />
                )}
                <span className="hidden sm:inline max-w-[90px] truncate">
                  {user.displayName?.split(' ')[0] || 'حسابي'}
                </span>
              </button>
              <button
                type="button"
                onClick={onSignOut}
                title="تسجيل الخروج"
                aria-label="تسجيل الخروج"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-white/75 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-white dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="flex items-center gap-1.5 rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-white/75 dark:bg-slate-800/80 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-600 transition-colors min-h-[40px] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <UserIcon className="h-4 w-4 text-[#0057A3] dark:text-sky-400" />
              <span>دخول</span>
            </button>
          )}

          {/* Top Lock Button for Seller Panel (PIN 2014) */}
          <button
            type="button"
            onClick={isSellerOpen ? onExitSeller : onOpenLock}
            aria-label={isSellerOpen ? 'العودة إلى واجهة المتجر' : 'قفل لوحة البائع'}
            title={isSellerOpen ? 'العودة للمتجر' : 'دخول البائع (رمز سري)'}
            className={`flex h-10 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
              isSellerOpen
                ? 'border-[#0057A3] bg-[#0057A3]/15 text-[#0057A3] dark:border-sky-400 dark:bg-sky-500/20 dark:text-sky-300'
                : 'border-slate-200/80 dark:border-slate-700/80 bg-white/75 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800'
            }`}
          >
            {isSellerOpen ? <Unlock className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
            <span className="hidden sm:inline">{isSellerOpen ? 'المتجر' : 'البائع'}</span>
          </button>

          {/* Primary Storefront CTA: Cart */}
          <button
            type="button"
            onClick={onOpenCart}
            aria-label="سلة المشتريات"
            className="flex h-10 items-center gap-2 rounded-xl bg-[#0057A3] px-3.5 sm:px-4 text-xs font-semibold text-white hover:bg-[#004685] dark:bg-sky-600 dark:hover:bg-sky-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="h-4 w-4" />
            <span>السلة</span>
            <span className="font-mono-num rounded-md bg-white/20 px-1.5 py-0.5 text-[11px] leading-none">
              {cartCount}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
};
