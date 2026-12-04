import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Banknote,
  ShieldCheck,
  Truck,
  ArrowDownLeft,
  Check,
} from 'lucide-react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  ADMIN_EMAIL,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './firebase';
import { INITIAL_CATALOG_PRODUCTS } from './data/initialCatalog';
import { Coupon, CouponDiscountType, Order, PaymentMethod, Product, ProductCategory, StoreCategory } from './types';
import {
  DEFAULT_CATEGORIES,
  DELIVERY_FEE_IQD,
  formatIqd,
  getCategoryLabel,
  getDiscountedPriceIqd,
} from './utils/format';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar } from './components/Navbar';
import { ProductCard } from './components/ProductCard';
import { ProductDetailModal } from './components/ProductDetailModal';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutModal } from './components/CheckoutModal';
import { MyOrdersModal } from './components/MyOrdersModal';
import { SellerPinModal } from './components/SellerPinModal';
import { SellerDashboard } from './components/SellerDashboard';

interface StoreCartItem {
  product: Product;
  quantity: number;
}

function StorefrontApp() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [products, setProducts] = useState<Product[]>([]);
  const [productsLoaded, setProductsLoaded] = useState(false);
  const [catalogSeeded, setCatalogSeeded] = useState<boolean>(false);

  const [customerOrders, setCustomerOrders] = useState<Order[]>([]);
  const [adminOrders, setAdminOrders] = useState<Order[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [customCategories, setCustomCategories] = useState<StoreCategory[]>([]);
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [sellerPinHash, setSellerPinHash] = useState<string | null>(null);

  // Dark Mode state persisted in localStorage
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem('ilap_theme');
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
      return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      window.localStorage.setItem('ilap_theme', isDark ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [isDark]);

  // UI state
  const [selectedCategory, setSelectedCategory] = useState<'all' | ProductCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [detailProduct, setDetailProduct] = useState<Product | null>(null);
  const [cart, setCart] = useState<StoreCartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isOrdersOpen, setIsOrdersOpen] = useState(false);
  const [isPinOpen, setIsPinOpen] = useState(false);
  const [isSellerUnlocked, setIsSellerUnlocked] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const isStoreAdmin = Boolean(
    user && user.emailVerified && user.email?.toLowerCase() === ADMIN_EMAIL
  );

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 2800);
  };

  // Auth listener & User Profile persistence
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);

      if (currentUser && currentUser.emailVerified) {
        try {
          const userRef = doc(db, 'users', currentUser.uid);
          const snap = await getDoc(userRef);
          if (!snap.exists()) {
            await setDoc(userRef, {
              uid: currentUser.uid,
              displayName: (currentUser.displayName || currentUser.email?.split('@')[0] || 'مستخدم').slice(0, 120),
              email: (currentUser.email || 'user@ilap.iq').slice(0, 200),
              photoURL: (currentUser.photoURL || '').slice(0, 500),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `users/${currentUser.uid}`);
        }
      }
    });
    return () => unsubscribe();
  }, []);

  // Listen to catalog seed flag
  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'settings', 'catalog'),
      (snap) => {
        setCatalogSeeded(snap.exists() && Boolean(snap.data()?.seeded));
      },
      (err) => handleFirestoreError(err, OperationType.GET, 'settings/catalog')
    );
    return () => unsub();
  }, []);

  // Listen to seller security PIN hash
  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'settings', 'security'),
      (snap) => {
        const pinHash = snap.data()?.pinHash;
        setSellerPinHash(snap.exists() && typeof pinHash === 'string' ? pinHash : null);
      },
      (err) => handleFirestoreError(err, OperationType.GET, 'settings/security')
    );
    return () => unsub();
  }, []);

  // Listen to public products collection
  useEffect(() => {
    const q = query(collection(db, 'products'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const list: Product[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            name: String(data.name || ''),
            description: String(data.description || ''),
            priceIqd: Number(data.priceIqd || 0),
            discountPercent: Number(data.discountPercent || 0),
            stock: Number(data.stock || 0),
            category: (data.category as ProductCategory) || 'accessories',
            imageUrl: String(data.imageUrl || ''),
            ownerId: String(data.ownerId || ''),
            createdAt: data.createdAt,
            updatedAt: data.updatedAt,
          };
        });
        setProducts(list);
        setProductsLoaded(true);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'products')
    );
    return () => unsub();
  }, []);

  // Listen to custom store categories created by the seller
  useEffect(() => {
    const q = query(collection(db, 'categories'), orderBy('createdAt', 'asc'));
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const list: StoreCategory[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            name: String(data.name || ''),
            isDefault: false,
            ownerId: String(data.ownerId || ''),
            createdAt: data.createdAt,
            updatedAt: data.updatedAt,
          };
        });
        setCustomCategories(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'categories')
    );
    return () => unsub();
  }, []);

  // Auto-seed initial catalog into Firestore once when admin signs in and catalog has never been seeded
  useEffect(() => {
    if (!authReady || !isStoreAdmin || !productsLoaded) return;
    if (products.length === 0 && !catalogSeeded && user) {
      const seedOnce = async () => {
        try {
          const batch = writeBatch(db);
          for (const item of INITIAL_CATALOG_PRODUCTS) {
            batch.set(doc(db, 'products', item.id), {
              name: item.name,
              description: item.description,
              priceIqd: item.priceIqd,
              stock: item.stock,
              category: item.category,
              imageUrl: item.imageUrl,
              ownerId: user.uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          batch.set(doc(db, 'settings', 'catalog'), {
            seeded: true,
            updatedAt: serverTimestamp(),
          });
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, 'products');
        }
      };
      void seedOnce();
    }
  }, [authReady, isStoreAdmin, productsLoaded, products.length, catalogSeeded, user]);

  // Listen to authenticated customer's own orders
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) {
      setCustomerOrders([]);
      return;
    }
    const q = query(collection(db, 'orders'), where('userId', '==', user.uid));
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Order, 'id'>),
        }));
        setCustomerOrders(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'orders')
    );
    return () => unsub();
  }, [authReady, user]);

  // Listen to all orders for store admin
  useEffect(() => {
    if (!authReady || !isStoreAdmin || !isSellerUnlocked) {
      setAdminOrders([]);
      return;
    }
    const q = query(collection(db, 'orders'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Order, 'id'>),
        }));
        setAdminOrders(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'orders')
    );
    return () => unsub();
  }, [authReady, isStoreAdmin, isSellerUnlocked]);

  // Listen to promotional coupons for store admin
  useEffect(() => {
    if (!authReady || !isStoreAdmin || !isSellerUnlocked) {
      setCoupons([]);
      return;
    }
    const q = query(collection(db, 'coupons'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const list: Coupon[] = snapshot.docs.map((d) => {
          const data = d.data();
          const discountType: CouponDiscountType = data.discountType === 'fixed' ? 'fixed' : 'percent';
          return {
            id: d.id,
            code: String(data.code || d.id),
            discountType,
            discountPercent: Number(data.discountPercent || 0),
            discountAmountIqd: Number(data.discountAmountIqd || 0),
            minOrderIqd: Number(data.minOrderIqd || 0),
            active: Boolean(data.active),
            ownerId: String(data.ownerId || ''),
            createdAt: data.createdAt,
            updatedAt: data.updatedAt,
          };
        });
        setCoupons(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'coupons')
    );
    return () => unsub();
  }, [authReady, isStoreAdmin, isSellerUnlocked]);

  const storeCategories: StoreCategory[] = useMemo(
    () => [...DEFAULT_CATEGORIES, ...customCategories],
    [customCategories]
  );

  useEffect(() => {
    if (
      selectedCategory !== 'all' &&
      !storeCategories.some((cat) => cat.id === selectedCategory)
    ) {
      setSelectedCategory('all');
    }
  }, [selectedCategory, storeCategories]);

  const displayProducts: Product[] = useMemo(() => {
    if (products.length > 0 || catalogSeeded) return products;
    return INITIAL_CATALOG_PRODUCTS.map((item) => ({
      ...item,
      ownerId: 'showcase',
      isPreviewOnly: true,
    }));
  }, [products, catalogSeeded]);

  const filteredProducts = useMemo(() => {
    return displayProducts.filter((p) => {
      const matchesCat = selectedCategory === 'all' || p.category === selectedCategory;
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q || p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [displayProducts, selectedCategory, searchQuery]);

  const handleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('تم تسجيل الدخول بنجاح');
    } catch {
      showToast('تعذر إتمام تسجيل الدخول عبر Google');
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    showToast('تم تسجيل الخروج');
  };

  const handleAddToCart = (product: Product, qty = 1) => {
    if (product.stock <= 0) return;
    setCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        const nextQty = Math.min(product.stock, existing.quantity + qty);
        return prev.map((i) =>
          i.product.id === product.id ? { ...i, quantity: nextQty } : i
        );
      }
      return [...prev, { product, quantity: Math.min(product.stock, qty) }];
    });
    showToast(`تمت إضافة "${product.name}" إلى السلة`);
  };

  const handleUpdateCartQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.product.id === productId
            ? {
                ...item,
                quantity: Math.min(item.product.stock, item.quantity + delta),
              }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveCartItem = (productId: string) => {
    setCart((prev) => {
      const next = prev.filter((item) => item.product.id !== productId);
      if (next.length === 0) {
        setAppliedCoupon(null);
      }
      return next;
    });
  };

  const handleApplyCouponCode = async (
    rawCode: string
  ): Promise<{ ok: boolean; message: string }> => {
    const cleanCode = rawCode.trim().toUpperCase();
    if (!/^[A-Z0-9_-]{2,32}$/.test(cleanCode)) {
      return {
        ok: false,
        message: 'أدخل كود خصم صحيحاً (أحرف إنجليزية وأرقام فقط، 2 إلى 32 رمزاً).',
      };
    }

    try {
      const snap = await getDoc(doc(db, 'coupons', cleanCode));
      if (!snap.exists()) {
        return { ok: false, message: 'كود الخصم غير موجود أو غير صحيح.' };
      }
      const data = snap.data();
      if (!data.active) {
        return { ok: false, message: 'هذا الكود متوقف حالياً.' };
      }
      const discountType: CouponDiscountType = data.discountType === 'fixed' ? 'fixed' : 'percent';
      const discountPercent = Number(data.discountPercent || 0);
      const discountAmountIqd = Number(data.discountAmountIqd || 0);
      const minOrderIqd = Math.max(0, Number(data.minOrderIqd || 0));

      if (
        discountType === 'percent' &&
        (!Number.isFinite(discountPercent) || discountPercent < 1 || discountPercent > 95)
      ) {
        return { ok: false, message: 'قيمة الخصم في هذا الكود غير صالحة.' };
      }
      if (
        discountType === 'fixed' &&
        (!Number.isFinite(discountAmountIqd) || discountAmountIqd < 250)
      ) {
        return { ok: false, message: 'مبلغ الخصم في هذا الكود غير صالح.' };
      }

      const currentCartSubtotal = cart.reduce(
        (sum, item) =>
          sum +
          getDiscountedPriceIqd(item.product.priceIqd, item.product.discountPercent) * item.quantity,
        0
      );
      if (minOrderIqd > 0 && currentCartSubtotal < minOrderIqd) {
        return {
          ok: false,
          message: `يتطلب هذا الكود طلباً بقيمة ${formatIqd(minOrderIqd)} على الأقل.`,
        };
      }

      const coupon: Coupon = {
        id: snap.id,
        code: String(data.code || snap.id),
        discountType,
        discountPercent: discountType === 'percent' ? discountPercent : 0,
        discountAmountIqd: discountType === 'fixed' ? discountAmountIqd : 0,
        minOrderIqd,
        active: true,
        ownerId: String(data.ownerId || ''),
        createdAt: data.createdAt,
        updatedAt: data.updatedAt,
      };
      setAppliedCoupon(coupon);
      const discountLabel =
        discountType === 'fixed' ? formatIqd(discountAmountIqd) : `${discountPercent}%`;
      showToast(`تم تطبيق كود الخصم ${coupon.code} (-${discountLabel})`);
      return { ok: true, message: `تم تطبيق خصم ${discountLabel}` };
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `coupons/${cleanCode}`);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
  };

  const handleOrderSuccess = (_orderId: string, _method: PaymentMethod) => {
    setCart([]);
    setAppliedCoupon(null);
    showToast('تم تأكيد الطلب بنظام الدفع عند الاستلام');
  };

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div
      id="top"
      className="min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 transition-colors duration-200"
    >
      {/* Subtle Ambient Background Gradient Mesh */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      >
        <div className="absolute -top-32 right-0 h-[420px] w-[420px] rounded-full bg-[#0057A3]/8 dark:bg-sky-500/10 blur-3xl" />
        <div className="absolute top-1/3 -left-24 h-[360px] w-[360px] rounded-full bg-sky-200/35 dark:bg-blue-900/20 blur-3xl" />
      </div>

      <Navbar
        user={user}
        cartCount={cartCount}
        isSellerOpen={isSellerUnlocked}
        isDark={isDark}
        onToggleTheme={() => setIsDark((prev) => !prev)}
        onOpenCart={() => setIsCartOpen(true)}
        onOpenLock={() => setIsPinOpen(true)}
        onExitSeller={() => setIsSellerUnlocked(false)}
        onOpenOrders={() => setIsOrdersOpen(true)}
        onSignIn={() => void handleSignIn()}
        onSignOut={() => void handleSignOut()}
      />

      {/* Toast Feedback */}
      {toastMessage && (
        <div className="fixed bottom-5 left-5 z-50 flex items-center gap-2 rounded-2xl border border-slate-200/80 dark:border-slate-700 glass-modal px-4 py-3 text-xs font-bold text-slate-900 dark:text-slate-100 shadow-lg">
          <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      <main className="flex-1">
        {isSellerUnlocked ? (
          <SellerDashboard
            user={user}
            isStoreAdmin={isStoreAdmin}
            products={displayProducts}
            orders={adminOrders}
            coupons={coupons}
            categories={storeCategories}
            onSignIn={handleSignIn}
            onExitSeller={() => setIsSellerUnlocked(false)}
            onPinChanged={() => showToast('تم تحديث الكود السري بنجاح')}
          />
        ) : (
          <>
            {/* Storefront Hero Section */}
            <section className="mx-auto max-w-7xl px-4 sm:px-6 pt-8 pb-10">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                <div className="lg:col-span-6 flex flex-col justify-between rounded-3xl border border-slate-200/80 dark:border-slate-800 glass-surface p-7 sm:p-10">
                  <div>
                    <div className="mb-4 text-xs font-medium text-slate-500 dark:text-slate-400">
                      <span>متجر iLap الرسمي</span>
                      <span className="mx-2" aria-hidden="true">·</span>
                      <span>التسوق الإلكتروني في العراق</span>
                    </div>

                    <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-slate-900 dark:text-slate-50 leading-tight [text-wrap:balance]">
                      حواسيب وإكسسوارات تقنية مختارة بعناية
                    </h1>

                    <p className="mt-4 text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                      تصفح أحدث أجهزة اللابتوب والإكسسوارات بأسعار شفافة بالدينار العراقي، مع خدمة التوصيل المباشر لجميع المحافظات والدفع عند الاستلام.
                    </p>
                  </div>

                  <div className="mt-8 flex flex-wrap items-center gap-3">
                    <a
                      href="#catalog"
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0057A3] dark:bg-sky-600 px-6 py-3.5 text-sm font-semibold text-white hover:bg-[#004685] dark:hover:bg-sky-500 transition-colors min-h-[48px]"
                    >
                      <span>تصفح المنتجات</span>
                      <ArrowDownLeft className="h-4 w-4" />
                    </a>
                    <button
                      type="button"
                      onClick={() => setIsOrdersOpen(true)}
                      className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-800/80 px-5 py-3.5 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 transition-colors min-h-[48px] cursor-pointer"
                    >
                      <span>متابعة طلباتي</span>
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-6 relative overflow-hidden rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 min-h-[260px]">
                  <img
                    src="./src/assets/images/hero_ilap_showcase_1796322753607.jpg"
                    alt="حاسوب محمول من متجر iLap"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-x-4 bottom-4 rounded-2xl border border-white/50 dark:border-slate-700/70 glass-modal px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
                      <Banknote className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                      <span>الدفع نقداً عند الاستلام</span>
                    </div>
                    <div className="flex items-center gap-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
                      <Truck className="h-4 w-4 text-[#0057A3] dark:text-sky-400" />
                      <span>التوصيل لجميع المحافظات ({formatIqd(DELIVERY_FEE_IQD)})</span>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Category Filter & Search Toolbar */}
            <section id="categories" className="mx-auto max-w-7xl px-4 sm:px-6 pb-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 glass-surface p-4">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
                  <button
                    type="button"
                    onClick={() => setSelectedCategory('all')}
                    className={`rounded-xl px-4 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer ${
                      selectedCategory === 'all'
                        ? 'bg-[#0057A3] dark:bg-sky-600 text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    الكل
                  </button>
                  {storeCategories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCategory(cat.id)}
                      className={`rounded-xl px-4 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer ${
                        selectedCategory === cat.id
                          ? 'bg-[#0057A3] dark:bg-sky-600 text-white'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {cat.name}
                    </button>
                  ))}
                </div>

                <div className="relative w-full md:w-72">
                  <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ابحث عن لابتوب أو إكسسوار..."
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white/85 dark:bg-slate-900/90 pr-10 pl-4 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#0057A3] dark:focus:border-sky-400 focus:outline-none"
                  />
                </div>
              </div>
            </section>

            {/* Product Catalog Grid */}
            <section id="catalog" className="mx-auto max-w-7xl px-4 sm:px-6 pb-14">
              <div className="mb-6 flex items-baseline justify-between">
                <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100">
                  المنتجات المتوفرة
                </h2>
                <span className="font-mono-num text-xs font-medium text-slate-500 dark:text-slate-400">
                  {filteredProducts.length} منتج
                </span>
              </div>

              {!productsLoaded && products.length === 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {[1, 2, 3].map((idx) => (
                    <div
                      key={idx}
                      className="h-96 rounded-2xl border border-slate-200/70 dark:border-slate-800 bg-white/60 dark:bg-slate-900/60 animate-pulse"
                    />
                  ))}
                </div>
              ) : filteredProducts.length === 0 ? (
                <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 glass-surface p-12 text-center">
                  <p className="text-base font-bold text-slate-900 dark:text-slate-100">
                    لم يتم العثور على منتجات مطابقة
                  </p>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    جرّب تغيير كلمة البحث أو اختيار قسم آخر.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredProducts.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      categoryLabel={getCategoryLabel(product.category, storeCategories)}
                      onAddToCart={(p) => handleAddToCart(p, 1)}
                      onViewDetails={(p) => setDetailProduct(p)}
                    />
                  ))}
                </div>
              )}
            </section>

            {/* Trust & Delivery Overview */}
            <section className="mx-auto max-w-7xl px-4 sm:px-6 pb-16">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 glass-surface p-6">
                  <Banknote className="h-6 w-6 text-[#0057A3] dark:text-sky-400 mb-3" />
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">الدفع عند الاستلام</h3>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    اطلب جهازك الآن وادفع المبلغ نقداً بالدينار العراقي عند وصول المندوب إلى باب منزلك.
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 glass-surface p-6">
                  <Truck className="h-6 w-6 text-[#0057A3] dark:text-sky-400 mb-3" />
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    توصيل موحّد بـ {formatIqd(DELIVERY_FEE_IQD)}
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    توصيل سريع ومضمون إلى بغداد وجميع المحافظات العراقية بتكلفة توصيل ثابتة.
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 glass-surface p-6">
                  <ShieldCheck className="h-6 w-6 text-[#0057A3] dark:text-sky-400 mb-3" />
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">أسعار شفافة بالدينار العراقي</h3>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    تحديث مباشر للمخزون والأسعار بالدينار العراقي مع متابعة فورية لحالة الطلب.
                  </p>
                </div>
              </div>
            </section>
          </>
        )}
      </main>

      {/* Clean Minimal Footer */}
      <footer
        id="footer"
        className="border-t border-slate-200/80 dark:border-slate-800 bg-white/75 dark:bg-slate-900/75 backdrop-blur-md"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-3">
            <span className="inline-flex rounded-lg dark:bg-white/95 dark:px-2 dark:py-0.5">
              <img
                src="./assets/aistudio/1796318853951_fa9453a8.jpg"
                alt="iLap"
                className="h-7 w-auto object-contain mix-blend-multiply dark:mix-blend-normal"
              />
            </span>
            <span>جميع الحقوق محفوظة © {new Date().getFullYear()} متجر iLap</span>
          </div>
          <div className="flex items-center gap-5">
            <span>الدفع عند الاستلام</span>
            <span aria-hidden="true">·</span>
            <span>التوصيل {formatIqd(DELIVERY_FEE_IQD)}</span>
            <span aria-hidden="true">·</span>
            <span>العراق — الدينار العراقي (IQD)</span>
          </div>
        </div>
      </footer>

      {/* Modals & Drawers */}
      <ProductDetailModal
        product={detailProduct}
        categoryLabel={
          detailProduct ? getCategoryLabel(detailProduct.category, storeCategories) : undefined
        }
        onClose={() => setDetailProduct(null)}
        onAddToCart={handleAddToCart}
      />

      <CartDrawer
        isOpen={isCartOpen}
        items={cart}
        appliedCoupon={appliedCoupon}
        onClose={() => setIsCartOpen(false)}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onApplyCoupon={handleApplyCouponCode}
        onRemoveCoupon={handleRemoveCoupon}
        onCheckout={() => {
          setIsCartOpen(false);
          setIsCheckoutOpen(true);
        }}
      />

      <CheckoutModal
        isOpen={isCheckoutOpen}
        user={user}
        items={cart}
        appliedCoupon={appliedCoupon}
        onClose={() => setIsCheckoutOpen(false)}
        onSignIn={handleSignIn}
        onApplyCoupon={handleApplyCouponCode}
        onRemoveCoupon={handleRemoveCoupon}
        onOrderSuccess={handleOrderSuccess}
      />

      <MyOrdersModal
        isOpen={isOrdersOpen}
        user={user}
        orders={customerOrders}
        onClose={() => setIsOrdersOpen(false)}
        onSignIn={handleSignIn}
      />

      <SellerPinModal
        isOpen={isPinOpen}
        expectedPinHash={sellerPinHash}
        onClose={() => setIsPinOpen(false)}
        onSuccess={() => {
          setIsPinOpen(false);
          setIsSellerUnlocked(true);
          showToast('تم فتح لوحة البائع');
        }}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StorefrontApp />
    </ErrorBoundary>
  );
}
