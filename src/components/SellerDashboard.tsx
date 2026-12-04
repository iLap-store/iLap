import React, { useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  PackageCheck,
  ShoppingCart,
  AlertCircle,
  Upload,
  X,
  Check,
  Minus,
  LogIn,
  ArrowRight,
  Sparkles,
  CreditCard,
  Banknote,
  Phone,
  MapPin,
  Loader2,
  Tag,
  KeyRound,
  Layers,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { ADMIN_EMAIL, db, handleFirestoreError, OperationType } from '../firebase';
import {
  Coupon,
  CouponDiscountType,
  Order,
  OrderStatus,
  Product,
  ProductCategory,
  StoreCategory,
} from '../types';
import {
  compressImageToDataUrl,
  formatIqd,
  formatTimestamp,
  getCategoryLabel,
  getDiscountedPriceIqd,
  hashSellerPin,
  ORDER_STATUS_LABELS,
  ORDER_STATUS_TONES,
  resolveAssetUrl,
} from '../utils/format';
import { INITIAL_CATALOG_PRODUCTS, PRESET_PRODUCT_IMAGES } from '../data/initialCatalog';

interface SellerDashboardProps {
  user: User | null;
  isStoreAdmin: boolean;
  products: Product[];
  orders: Order[];
  coupons: Coupon[];
  categories: StoreCategory[];
  onSignIn: () => Promise<void>;
  onExitSeller: () => void;
  onPinChanged?: () => void;
}

export const SellerDashboard: React.FC<SellerDashboardProps> = ({
  user,
  isStoreAdmin,
  products,
  orders,
  coupons,
  categories,
  onSignIn,
  onExitSeller,
  onPinChanged,
}) => {
  const [activeTab, setActiveTab] = useState<'inventory' | 'orders' | 'coupons' | 'categories'>('inventory');
  const [orderFilter, setOrderFilter] = useState<'all' | OrderStatus>('all');
  const [searchTerm, setSearchTerm] = useState('');

  // Seller Secret PIN Change Modal State
  const [isPinModalOpen, setIsPinModalOpen] = useState(false);
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinError, setPinError] = useState('');
  const [pinSaving, setPinSaving] = useState(false);

  // Coupons Form State
  const [newCouponCode, setNewCouponCode] = useState('');
  const [newCouponType, setNewCouponType] = useState<CouponDiscountType>('fixed');
  const [newCouponAmountIqd, setNewCouponAmountIqd] = useState('5000');
  const [newCouponDiscount, setNewCouponDiscount] = useState('10');
  const [newCouponMinOrderIqd, setNewCouponMinOrderIqd] = useState('0');
  const [couponError, setCouponError] = useState('');
  const [couponSaving, setCouponSaving] = useState(false);
  const [confirmDeleteCouponId, setConfirmDeleteCouponId] = useState<string | null>(null);

  // Categories Management State
  const [newCategoryName, setNewCategoryName] = useState('');
  const [categoryError, setCategoryError] = useState('');
  const [categorySaving, setCategorySaving] = useState(false);
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [editingCategoryName, setEditingCategoryName] = useState('');
  const [confirmDeleteCategoryId, setConfirmDeleteCategoryId] = useState<string | null>(null);

  // Quick-add Category inside Product Modal
  const [quickCatOpen, setQuickCatOpen] = useState(false);
  const [quickCatName, setQuickCatName] = useState('');
  const [quickCatError, setQuickCatError] = useState('');
  const [quickCatSaving, setQuickCatSaving] = useState(false);

  // Product Form Modal State
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<ProductCategory>(categories[0]?.id || 'accessories');
  const [priceIqd, setPriceIqd] = useState('');
  const [discountPercent, setDiscountPercent] = useState('0');
  const [stock, setStock] = useState('5');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState(PRESET_PRODUCT_IMAGES[0].url);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);

  // Inline quick price/discount edit & delete confirmation
  const [editingPriceId, setEditingPriceId] = useState<string | null>(null);
  const [inlinePriceValue, setInlinePriceValue] = useState('');
  const [editingDiscountId, setEditingDiscountId] = useState<string | null>(null);
  const [inlineDiscountValue, setInlineDiscountValue] = useState('0');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmDeleteOrderId, setConfirmDeleteOrderId] = useState<string | null>(null);
  const [confirmClearDelivered, setConfirmClearDelivered] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const openAddForm = () => {
    setEditingProduct(null);
    setName('');
    setCategory(categories[0]?.id || 'accessories');
    setPriceIqd('');
    setDiscountPercent('0');
    setStock('5');
    setDescription('');
    setImageUrl(PRESET_PRODUCT_IMAGES[0].url);
    setFormError('');
    setQuickCatOpen(false);
    setQuickCatName('');
    setQuickCatError('');
    setIsFormOpen(true);
  };

  const openEditForm = (product: Product) => {
    setEditingProduct(product);
    setName(product.name);
    setCategory(product.category);
    setPriceIqd(String(product.priceIqd));
    setDiscountPercent(String(product.discountPercent || 0));
    setStock(String(product.stock));
    setDescription(product.description);
    setImageUrl(product.imageUrl);
    setFormError('');
    setQuickCatOpen(false);
    setQuickCatName('');
    setQuickCatError('');
    setIsFormOpen(true);
  };

  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError('');
    setUploadingImg(true);
    try {
      const compressed = await compressImageToDataUrl(file);
      setImageUrl(compressed);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'تعذر معالجة الصورة');
    } finally {
      setUploadingImg(false);
    }
  };

  const handleSeedCatalog = async () => {
    if (!user || !isStoreAdmin) return;
    setSeeding(true);
    try {
      const batch = writeBatch(db);
      for (const item of INITIAL_CATALOG_PRODUCTS) {
        const ref = doc(db, 'products', item.id);
        batch.set(ref, {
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
    } finally {
      setSeeding(false);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!user || !isStoreAdmin) {
      setFormError('يجب تسجيل الدخول بحساب مالك المتجر لحفظ التغييرات.');
      return;
    }

    const cleanName = name.trim();
    const cleanDesc = description.trim();
    const numericPrice = Math.round(Number(priceIqd));
    const numericDiscount = Math.round(Number(discountPercent || 0));
    const numericStock = Math.round(Number(stock));
    const cleanImage = imageUrl.trim();

    if (cleanName.length < 2 || cleanName.length > 120) {
      setFormError('اسم المنتج يجب أن يكون بين حرفين و 120 حرفاً.');
      return;
    }
    if (cleanDesc.length < 2 || cleanDesc.length > 1500) {
      setFormError('يرجى كتابة وصف واضح للمنتج (2 - 1500 حرف).');
      return;
    }
    if (!Number.isFinite(numericPrice) || numericPrice < 1000 || numericPrice > 500000000) {
      setFormError('السعر بالدينار العراقي يجب أن يكون بين 1,000 و 500,000,000 د.ع.');
      return;
    }
    if (!Number.isFinite(numericDiscount) || numericDiscount < 0 || numericDiscount > 95) {
      setFormError('نسبة التخفيض يجب أن تكون بين 0% و 95%.');
      return;
    }
    if (!Number.isFinite(numericStock) || numericStock < 0 || numericStock > 100000) {
      setFormError('كمية المخزون يجب أن تكون رقماً صحيحاً (0 أو أكثر).');
      return;
    }
    if (!cleanImage || cleanImage.length > 350000) {
      setFormError('يرجى إضافة صورة صالحة للمنتج.');
      return;
    }

    setSaving(true);
    try {
      if (editingProduct && !editingProduct.isPreviewOnly) {
        await updateDoc(doc(db, 'products', editingProduct.id), {
          name: cleanName,
          description: cleanDesc,
          priceIqd: numericPrice,
          discountPercent: numericDiscount,
          stock: numericStock,
          category,
          imageUrl: cleanImage,
          updatedAt: serverTimestamp(),
        });
      } else {
        await addDoc(collection(db, 'products'), {
          name: cleanName,
          description: cleanDesc,
          priceIqd: numericPrice,
          discountPercent: numericDiscount,
          stock: numericStock,
          category,
          imageUrl: cleanImage,
          ownerId: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setIsFormOpen(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'products');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStock = async (product: Product, delta: number) => {
    if (!isStoreAdmin || product.isPreviewOnly) return;
    const nextStock = Math.max(0, Math.min(100000, product.stock + delta));
    try {
      await updateDoc(doc(db, 'products', product.id), {
        stock: nextStock,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `products/${product.id}`);
    }
  };

  const handleSaveInlinePrice = async (product: Product) => {
    if (!isStoreAdmin || product.isPreviewOnly) return;
    const nextPrice = Math.round(Number(inlinePriceValue));
    if (!Number.isFinite(nextPrice) || nextPrice < 1000 || nextPrice > 500000000) {
      setEditingPriceId(null);
      return;
    }
    try {
      await updateDoc(doc(db, 'products', product.id), {
        priceIqd: nextPrice,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `products/${product.id}`);
    } finally {
      setEditingPriceId(null);
    }
  };

  const handleSaveInlineDiscount = async (product: Product) => {
    if (!isStoreAdmin || product.isPreviewOnly) return;
    const nextDiscount = Math.round(Number(inlineDiscountValue));
    if (!Number.isFinite(nextDiscount) || nextDiscount < 0 || nextDiscount > 95) {
      setEditingDiscountId(null);
      return;
    }
    try {
      await updateDoc(doc(db, 'products', product.id), {
        discountPercent: nextDiscount,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `products/${product.id}`);
    } finally {
      setEditingDiscountId(null);
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    if (!isStoreAdmin) return;
    try {
      await deleteDoc(doc(db, 'products', productId));
      setConfirmDeleteId(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `products/${productId}`);
    }
  };

  const handleUpdateOrderStatus = async (orderId: string, status: OrderStatus) => {
    if (!isStoreAdmin) return;
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        status,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
    }
  };

  const handleToggleCodPaid = async (order: Order) => {
    if (!isStoreAdmin || order.paymentMethod !== 'cod') return;
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        paymentStatus: order.paymentStatus === 'paid' ? 'pending_cod' : 'paid',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    if (!isStoreAdmin) return;
    try {
      await deleteDoc(doc(db, 'orders', orderId));
      setConfirmDeleteOrderId(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `orders/${orderId}`);
    }
  };

  const handleClearDeliveredOrders = async () => {
    if (!isStoreAdmin) return;
    const deliveredOrders = orders.filter((o) => o.status === 'delivered');
    if (deliveredOrders.length === 0) return;
    try {
      const batch = writeBatch(db);
      for (const order of deliveredOrders) {
        batch.delete(doc(db, 'orders', order.id));
      }
      await batch.commit();
      setConfirmClearDelivered(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'orders');
    }
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setCouponError('');

    if (!user || !isStoreAdmin) {
      setCouponError('يجب تسجيل الدخول بحساب مالك المتجر لإضافة أكواد الخصم.');
      return;
    }

    const cleanCode = newCouponCode.trim().toUpperCase();
    const numericPercent = Math.round(Number(newCouponDiscount));
    const numericAmountIqd = Math.round(Number(newCouponAmountIqd));
    const numericMinOrderIqd = Math.round(Number(newCouponMinOrderIqd || 0));

    if (!/^[A-Z0-9_-]{2,32}$/.test(cleanCode)) {
      setCouponError('كود الخصم يجب أن يحتوي على أحرف إنجليزية وأرقام فقط (2 إلى 32 رمزاً).');
      return;
    }
    if (
      newCouponType === 'percent' &&
      (!Number.isFinite(numericPercent) || numericPercent < 1 || numericPercent > 95)
    ) {
      setCouponError('نسبة الخصم يجب أن تكون بين 1% و 95%.');
      return;
    }
    if (
      newCouponType === 'fixed' &&
      (!Number.isFinite(numericAmountIqd) || numericAmountIqd < 250 || numericAmountIqd > 50000000)
    ) {
      setCouponError('مبلغ الخصم يجب أن يكون بين 250 و 50,000,000 د.ع.');
      return;
    }
    if (
      !Number.isFinite(numericMinOrderIqd) ||
      numericMinOrderIqd < 0 ||
      numericMinOrderIqd > 500000000
    ) {
      setCouponError('الحد الأدنى للطلب يجب أن يكون صفراً أو مبلغاً صحيحاً بالدينار العراقي.');
      return;
    }
    if (coupons.some((c) => c.id === cleanCode || c.code === cleanCode)) {
      setCouponError('هذا الكود موجود مسبقاً، يرجى اختيار رمز آخر.');
      return;
    }

    setCouponSaving(true);
    try {
      await setDoc(doc(db, 'coupons', cleanCode), {
        code: cleanCode,
        discountType: newCouponType,
        discountPercent: newCouponType === 'percent' ? numericPercent : 0,
        discountAmountIqd: newCouponType === 'fixed' ? numericAmountIqd : 0,
        minOrderIqd: numericMinOrderIqd,
        active: true,
        ownerId: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setNewCouponCode('');
      setNewCouponAmountIqd('5000');
      setNewCouponDiscount('10');
      setNewCouponMinOrderIqd('0');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `coupons/${cleanCode}`);
    } finally {
      setCouponSaving(false);
    }
  };

  const handleSaveNewPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError('');

    if (!user || !isStoreAdmin) {
      setPinError('يجب تسجيل الدخول بحساب مالك المتجر لتغيير الكود السري.');
      return;
    }
    if (!/^[0-9]{4}$/.test(newPin)) {
      setPinError('الكود السري يجب أن يتكون من 4 أرقام إنجليزية فقط (مثال: 2025).');
      return;
    }
    if (newPin !== confirmPin) {
      setPinError('تأكيد الكود السري غير متطابق.');
      return;
    }

    setPinSaving(true);
    try {
      const pinHash = await hashSellerPin(newPin);
      await setDoc(doc(db, 'settings', 'security'), {
        pinHash,
        updatedAt: serverTimestamp(),
      });
      setNewPin('');
      setConfirmPin('');
      setIsPinModalOpen(false);
      onPinChanged?.();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'settings/security');
    } finally {
      setPinSaving(false);
    }
  };

  const handleToggleCouponActive = async (coupon: Coupon) => {
    if (!isStoreAdmin) return;
    try {
      await updateDoc(doc(db, 'coupons', coupon.id), {
        active: !coupon.active,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `coupons/${coupon.id}`);
    }
  };

  const handleDeleteCoupon = async (couponId: string) => {
    if (!isStoreAdmin) return;
    try {
      await deleteDoc(doc(db, 'coupons', couponId));
      setConfirmDeleteCouponId(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `coupons/${couponId}`);
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setCategoryError('');

    if (!user || !isStoreAdmin) {
      setCategoryError('يجب تسجيل الدخول بحساب مالك المتجر لإضافة خانة جديدة.');
      return;
    }

    const cleanName = newCategoryName.trim();
    if (cleanName.length < 1 || cleanName.length > 60) {
      setCategoryError('اسم الخانة يجب أن يكون بين حرف واحد و 60 حرفاً.');
      return;
    }
    if (categories.some((c) => c.name.trim().toLowerCase() === cleanName.toLowerCase())) {
      setCategoryError('هذه الخانة موجودة مسبقاً.');
      return;
    }

    setCategorySaving(true);
    try {
      await addDoc(collection(db, 'categories'), {
        name: cleanName,
        ownerId: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setNewCategoryName('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'categories');
    } finally {
      setCategorySaving(false);
    }
  };

  const handleQuickCreateCategory = async () => {
    setQuickCatError('');
    if (!user || !isStoreAdmin) {
      setQuickCatError('يجب تسجيل الدخول بحساب مالك المتجر.');
      return;
    }

    const cleanName = quickCatName.trim();
    if (cleanName.length < 1 || cleanName.length > 60) {
      setQuickCatError('أدخل اسماً من حرف إلى 60 حرفاً.');
      return;
    }
    if (categories.some((c) => c.name.trim().toLowerCase() === cleanName.toLowerCase())) {
      setQuickCatError('هذه الخانة موجودة مسبقاً.');
      return;
    }

    setQuickCatSaving(true);
    try {
      const created = await addDoc(collection(db, 'categories'), {
        name: cleanName,
        ownerId: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setCategory(created.id);
      setQuickCatName('');
      setQuickCatOpen(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'categories');
    } finally {
      setQuickCatSaving(false);
    }
  };

  const handleUpdateCategory = async (catId: string) => {
    if (!isStoreAdmin) return;
    const cleanName = editingCategoryName.trim();
    if (cleanName.length < 1 || cleanName.length > 60) {
      setCategoryError('اسم الخانة يجب أن يكون بين حرف واحد و 60 حرفاً.');
      return;
    }
    if (
      categories.some(
        (c) => c.id !== catId && c.name.trim().toLowerCase() === cleanName.toLowerCase()
      )
    ) {
      setCategoryError('يوجد قسم آخر بنفس الاسم.');
      return;
    }
    setCategoryError('');
    try {
      await updateDoc(doc(db, 'categories', catId), {
        name: cleanName,
        updatedAt: serverTimestamp(),
      });
      setEditingCategoryId(null);
      setEditingCategoryName('');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `categories/${catId}`);
    }
  };

  const handleDeleteCategory = async (catId: string) => {
    if (!isStoreAdmin) return;
    try {
      await deleteDoc(doc(db, 'categories', catId));
      setConfirmDeleteCategoryId(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `categories/${catId}`);
    }
  };

  // KPIs
  const liveProducts = products.filter((p) => !p.isPreviewOnly);
  const totalUnits = liveProducts.reduce((sum, p) => sum + p.stock, 0);
  const lowStockCount = liveProducts.filter((p) => p.stock <= 3).length;
  const activeOrdersCount = orders.filter(
    (o) => o.status === 'pending' || o.status === 'preparing'
  ).length;
  const totalRevenueIqd = orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((sum, o) => sum + o.totalIqd, 0);

  const filteredProducts = products.filter(
    (p) =>
      p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.description.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredOrders =
    orderFilter === 'all' ? orders : orders.filter((o) => o.status === orderFilter);

  return (
    <section className="mx-auto max-w-7xl px-4 sm:px-6 py-8 space-y-6">
      {/* Seller Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 glass-surface p-5 sm:p-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
            <span>لوحة البائع</span>
            <span aria-hidden="true">·</span>
            <span>إدارة المتجر والمخزون بالدينار العراقي</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100">
            مركز إدارة متجر iLap
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={!isStoreAdmin}
            onClick={() => {
              setNewPin('');
              setConfirmPin('');
              setPinError('');
              setIsPinModalOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 transition-colors min-h-[42px] cursor-pointer"
          >
            <KeyRound className="h-4 w-4 text-[#0057A3] dark:text-sky-400" />
            <span>تغيير الكود السري</span>
          </button>
          <button
            type="button"
            onClick={onExitSeller}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors min-h-[42px] cursor-pointer"
          >
            <ArrowRight className="h-4 w-4" />
            <span>معاينة المتجر</span>
          </button>
          <button
            type="button"
            disabled={!isStoreAdmin}
            onClick={openAddForm}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0057A3] dark:bg-sky-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#004685] dark:hover:bg-sky-500 disabled:opacity-50 transition-colors min-h-[42px] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>إضافة منتج جديد</span>
          </button>
        </div>
      </div>

      {/* Admin Verification Notice if not signed in as owner */}
      {!isStoreAdmin && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/85 dark:bg-amber-950/50 backdrop-blur-md p-5">
          <div className="flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-bold text-amber-950 dark:text-amber-200">
                {user
                  ? 'الحساب الحالي ليس حساب مالك المتجر'
                  : 'مطلوب تسجيل الدخول بحساب مالك المتجر'}
              </h2>
              <p className="text-xs text-amber-800 dark:text-amber-300/90 mt-1 leading-relaxed">
                {user
                  ? `أنت مسجل حالياً بالبريد (${user.email}). لحماية المخزون والطلبات، يلزم تسجيل الدخول ببريد المالك (${ADMIN_EMAIL}) لتفعيل الإضافة والتعديل والحذف.`
                  : `تم فتح بوابة البائع بنجاح. سجّل الدخول بحساب Google المصرّح (${ADMIN_EMAIL}) لإدارة المنتجات والطلبات وحفظها في قاعدة البيانات.`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void onSignIn()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 dark:bg-sky-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-sky-500 shrink-0 min-h-[42px] cursor-pointer"
          >
            <LogIn className="h-4 w-4" />
            <span>تسجيل الدخول بحساب البائع</span>
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 p-5">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">إجمالي المنتجات</span>
          <div className="mt-2 font-mono-num text-2xl font-extrabold text-slate-900 dark:text-slate-100">
            {liveProducts.length}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 p-5">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">المخزون الكلي</span>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono-num text-2xl font-extrabold text-slate-900 dark:text-slate-100">
              {totalUnits}
            </span>
            {lowStockCount > 0 && (
              <span className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                ({lowStockCount} منخفض)
              </span>
            )}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 p-5">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">طلبات قيد المتابعة</span>
          <div className="mt-2 font-mono-num text-2xl font-extrabold text-[#0057A3] dark:text-sky-400">
            {activeOrdersCount}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 p-5">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">إجمالي المبيعات</span>
          <div className="mt-2 font-mono-num text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100">
            {formatIqd(totalRevenueIqd)}
          </div>
        </div>
      </div>

      {/* Tabs + Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 p-1 self-start max-w-full overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('inventory')}
            className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'inventory'
                ? 'bg-[#0057A3] dark:bg-sky-600 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <PackageCheck className="h-4 w-4" />
            <span>المنتجات والمخزون ({products.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('orders')}
            className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'orders'
                ? 'bg-[#0057A3] dark:bg-sky-600 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <ShoppingCart className="h-4 w-4" />
            <span>الطلبات ({orders.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('coupons')}
            className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'coupons'
                ? 'bg-[#0057A3] dark:bg-sky-600 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Tag className="h-4 w-4" />
            <span>أكواد الخصم ({coupons.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('categories')}
            className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'categories'
                ? 'bg-[#0057A3] dark:bg-sky-600 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Layers className="h-4 w-4" />
            <span>الأقسام ({categories.length})</span>
          </button>
        </div>

        {activeTab === 'inventory' && (
          <div className="flex items-center gap-2.5">
            {isStoreAdmin && liveProducts.length === 0 && (
              <button
                type="button"
                disabled={seeding}
                onClick={() => void handleSeedCatalog()}
                className="inline-flex items-center gap-2 rounded-xl border border-[#0057A3]/30 dark:border-sky-500/35 bg-[#0057A3]/10 dark:bg-sky-500/15 px-4 py-2 text-xs font-bold text-[#0057A3] dark:text-sky-300 hover:bg-[#0057A3]/15 transition-colors cursor-pointer"
              >
                <Sparkles className="h-4 w-4" />
                <span>{seeding ? 'جاري التحميل...' : 'تفعيل المنتجات الافتراضية'}</span>
              </button>
            )}
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="بحث في المنتجات..."
              className="w-full sm:w-64 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/85 dark:bg-slate-900/90 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#0057A3] dark:focus:border-sky-400 focus:outline-none"
            />
          </div>
        )}
      </div>

      {/* INVENTORY TAB */}
      {activeTab === 'inventory' && (
        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/85 dark:bg-slate-900/85 backdrop-blur-md overflow-hidden">
          {filteredProducts.length === 0 ? (
            <div className="p-12 text-center">
              <p className="text-base font-bold text-slate-900 dark:text-slate-100">لا توجد منتجات مطابقة</p>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                أضف منتجاً جديداً أو قم بتفعيل المنتجات الافتراضية للبدء.
              </p>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-right border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-xs font-semibold text-slate-500 dark:text-slate-400">
                      <th className="py-3.5 px-5">المنتج</th>
                      <th className="py-3.5 px-4">القسم</th>
                      <th className="py-3.5 px-4">السعر (د.ع)</th>
                      <th className="py-3.5 px-4">التخفيض (%)</th>
                      <th className="py-3.5 px-4">المخزون</th>
                      <th className="py-3.5 px-5 text-left">إجراءات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                    {filteredProducts.map((product) => (
                      <tr key={product.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors">
                        <td className="py-3.5 px-5">
                          <div className="flex items-center gap-3.5">
                            <img
                              src={resolveAssetUrl(product.imageUrl)}
                              alt={product.name}
                              referrerPolicy="no-referrer"
                              className="h-12 w-14 rounded-xl object-cover bg-slate-100 dark:bg-slate-800 shrink-0"
                            />
                            <div className="min-w-0 max-w-xs">
                              <div className="font-bold text-slate-900 dark:text-slate-100 truncate">
                                {product.name}
                              </div>
                              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                {product.description}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {getCategoryLabel(product.category, categories)}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {editingPriceId === product.id ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                min={1000}
                                step={1000}
                                value={inlinePriceValue}
                                onChange={(e) => setInlinePriceValue(e.target.value)}
                                className="font-mono-num w-32 rounded-lg border border-[#0057A3] dark:border-sky-400 bg-white dark:bg-slate-800 px-2.5 py-1 text-xs font-bold text-slate-900 dark:text-slate-100 focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => void handleSaveInlinePrice(product)}
                                aria-label="حفظ السعر"
                                className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-600 text-white cursor-pointer"
                              >
                                <Check className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingPriceId(null)}
                                aria-label="إلغاء"
                                className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-200 cursor-pointer"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={!isStoreAdmin || product.isPreviewOnly}
                              onClick={() => {
                                setEditingPriceId(product.id);
                                setInlinePriceValue(String(product.priceIqd));
                              }}
                              title="انقر لتعديل السعر مباشرة"
                              className="text-right font-mono-num font-bold text-slate-900 dark:text-slate-100 hover:text-[#0057A3] dark:hover:text-sky-400 disabled:hover:text-slate-900 dark:disabled:hover:text-slate-100 transition-colors cursor-pointer"
                            >
                              {(product.discountPercent || 0) > 0 ? (
                                <div>
                                  <span className="block text-[#0057A3] dark:text-sky-400">
                                    {formatIqd(getDiscountedPriceIqd(product.priceIqd, product.discountPercent))}
                                  </span>
                                  <span className="block text-[11px] text-slate-400 line-through font-normal">
                                    {formatIqd(product.priceIqd)}
                                  </span>
                                </div>
                              ) : (
                                formatIqd(product.priceIqd)
                              )}
                            </button>
                          )}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {editingDiscountId === product.id ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                min={0}
                                max={95}
                                step={1}
                                value={inlineDiscountValue}
                                onChange={(e) => setInlineDiscountValue(e.target.value)}
                                className="font-mono-num w-16 rounded-lg border border-[#0057A3] dark:border-sky-400 bg-white dark:bg-slate-800 px-2 py-1 text-xs font-bold text-slate-900 dark:text-slate-100 focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => void handleSaveInlineDiscount(product)}
                                aria-label="حفظ التخفيض"
                                className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-600 text-white cursor-pointer"
                              >
                                <Check className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingDiscountId(null)}
                                aria-label="إلغاء"
                                className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-200 cursor-pointer"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={!isStoreAdmin || product.isPreviewOnly}
                              onClick={() => {
                                setEditingDiscountId(product.id);
                                setInlineDiscountValue(String(product.discountPercent || 0));
                              }}
                              title="انقر لتحديد نسبة التخفيض"
                              className={`font-mono-num text-xs font-bold transition-colors cursor-pointer ${
                                (product.discountPercent || 0) > 0
                                  ? 'text-rose-600 dark:text-rose-400 hover:underline'
                                  : 'text-slate-400 dark:text-slate-500 hover:text-[#0057A3] dark:hover:text-sky-400'
                              }`}
                            >
                              {(product.discountPercent || 0) > 0
                                ? `-${product.discountPercent}%`
                                : 'تحديد خصم'}
                            </button>
                          )}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-1.5 py-1">
                            <button
                              type="button"
                              disabled={!isStoreAdmin || product.isPreviewOnly || product.stock <= 0}
                              onClick={() => void handleQuickStock(product, -1)}
                              aria-label="تقليل المخزون"
                              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span
                              className={`font-mono-num w-8 text-center text-xs font-bold ${
                                product.stock <= 3
                                  ? 'text-amber-700 dark:text-amber-400'
                                  : 'text-slate-900 dark:text-slate-100'
                              }`}
                            >
                              {product.stock}
                            </span>
                            <button
                              type="button"
                              disabled={!isStoreAdmin || product.isPreviewOnly}
                              onClick={() => void handleQuickStock(product, 1)}
                              aria-label="زيادة المخزون"
                              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                        <td className="py-3.5 px-5 text-left whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={!isStoreAdmin}
                              onClick={() => openEditForm(product)}
                              aria-label="تعديل المنتج"
                              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-[#0057A3] dark:hover:text-sky-400 hover:border-[#0057A3]/40 disabled:opacity-40 cursor-pointer"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>

                            {!product.isPreviewOnly &&
                              (confirmDeleteId === product.id ? (
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => void handleDeleteProduct(product.id)}
                                    className="rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
                                  >
                                    تأكيد
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="rounded-lg bg-slate-100 dark:bg-slate-800 px-2 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                                  >
                                    إلغاء
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  disabled={!isStoreAdmin}
                                  onClick={() => setConfirmDeleteId(product.id)}
                                  aria-label="حذف المنتج"
                                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-200 disabled:opacity-40 cursor-pointer"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              ))}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Stacked Cards */}
              <div className="md:hidden divide-y divide-slate-200/70 dark:divide-slate-800">
                {filteredProducts.map((product) => (
                  <div key={product.id} className="p-4 space-y-3">
                    <div className="flex gap-3">
                      <img
                        src={resolveAssetUrl(product.imageUrl)}
                        alt={product.name}
                        referrerPolicy="no-referrer"
                        className="h-16 w-20 rounded-xl object-cover bg-slate-100 dark:bg-slate-800 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          {getCategoryLabel(product.category, categories)}
                        </span>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 line-clamp-1">
                          {product.name}
                        </h3>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2">
                          <span className="font-mono-num text-sm font-extrabold text-[#0057A3] dark:text-sky-400">
                            {formatIqd(getDiscountedPriceIqd(product.priceIqd, product.discountPercent))}
                          </span>
                          {(product.discountPercent || 0) > 0 && (
                            <>
                              <span className="font-mono-num text-xs text-slate-400 line-through">
                                {formatIqd(product.priceIqd)}
                              </span>
                              <span className="font-mono-num text-xs font-bold text-rose-600 dark:text-rose-400">
                                (-{product.discountPercent}%)
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2">
                      <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1">
                        <button
                          type="button"
                          disabled={!isStoreAdmin || product.isPreviewOnly || product.stock <= 0}
                          onClick={() => void handleQuickStock(product, -1)}
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 cursor-pointer"
                        >
                          <Minus className="h-4 w-4" />
                        </button>
                        <span className="font-mono-num text-xs font-bold text-slate-900 dark:text-slate-100">
                          مخزون: {product.stock}
                        </span>
                        <button
                          type="button"
                          disabled={!isStoreAdmin || product.isPreviewOnly}
                          onClick={() => void handleQuickStock(product, 1)}
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 cursor-pointer"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={!isStoreAdmin}
                          onClick={() => openEditForm(product)}
                          className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        {!product.isPreviewOnly && (
                          <button
                            type="button"
                            disabled={!isStoreAdmin}
                            onClick={() => {
                              if (confirmDeleteId === product.id) {
                                void handleDeleteProduct(product.id);
                              } else {
                                setConfirmDeleteId(product.id);
                              }
                            }}
                            className={`flex h-10 items-center justify-center rounded-xl border px-3 text-xs font-semibold cursor-pointer ${
                              confirmDeleteId === product.id
                                ? 'border-rose-600 bg-rose-600 text-white'
                                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {confirmDeleteId === product.id ? 'تأكيد' : <Trash2 className="h-4 w-4" />}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* ORDERS TAB */}
      {activeTab === 'orders' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['all', 'pending', 'preparing', 'shipped', 'delivered', 'cancelled'] as const).map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setOrderFilter(st)}
                    className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                      orderFilter === st
                        ? 'bg-slate-900 dark:bg-sky-600 text-white'
                        : 'bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {st === 'all' ? 'كل الطلبات' : ORDER_STATUS_LABELS[st]}
                  </button>
                )
              )}
            </div>

            {isStoreAdmin && orders.some((o) => o.status === 'delivered') && (
              confirmClearDelivered ? (
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleClearDeliveredOrders()}
                    className="rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
                  >
                    تأكيد حذف الكل
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearDelivered(false)}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                  >
                    إلغاء
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClearDelivered(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-800/70 bg-rose-50/80 dark:bg-rose-950/40 px-3.5 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/70 transition-colors cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>حذف الطلبات الموصلة</span>
                </button>
              )
            )}
          </div>

          {filteredOrders.length === 0 ? (
            <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/85 dark:bg-slate-900/85 p-12 text-center">
              <ShoppingCart className="mx-auto mb-3 h-10 w-10 text-slate-300 dark:text-slate-600" />
              <p className="text-base font-bold text-slate-900 dark:text-slate-100">لا توجد طلبات في هذا القسم</p>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                ستظهر طلبات العملاء بنظام الدفع عند الاستلام هنا مباشرة.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredOrders.map((order) => (
                <div
                  key={order.id}
                  className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/85 dark:bg-slate-900/85 backdrop-blur-md p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono-num text-sm font-bold text-slate-900 dark:text-slate-100">
                        #{order.id.slice(0, 8).toUpperCase()}
                      </span>
                      <span className="text-slate-300 dark:text-slate-700">·</span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {formatTimestamp(order.createdAt)}
                      </span>
                      <span
                        className={`rounded-lg border px-2.5 py-0.5 text-xs font-semibold ${ORDER_STATUS_TONES[order.status]}`}
                      >
                        {ORDER_STATUS_LABELS[order.status]}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        disabled={!isStoreAdmin}
                        value={order.status}
                        onChange={(e) =>
                          void handleUpdateOrderStatus(order.id, e.target.value as OrderStatus)
                        }
                        className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 focus:border-[#0057A3] dark:focus:border-sky-400 focus:outline-none cursor-pointer"
                      >
                        {(Object.keys(ORDER_STATUS_LABELS) as OrderStatus[]).map((statusKey) => (
                          <option key={statusKey} value={statusKey}>
                            {ORDER_STATUS_LABELS[statusKey]}
                          </option>
                        ))}
                      </select>

                      {order.status === 'delivered' && isStoreAdmin && (
                        confirmDeleteOrderId === order.id ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => void handleDeleteOrder(order.id)}
                              className="rounded-xl bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
                            >
                              تأكيد الحذف
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteOrderId(null)}
                              className="rounded-xl bg-slate-100 dark:bg-slate-800 px-2.5 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                            >
                              إلغاء
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteOrderId(order.id)}
                            aria-label="حذف الطلب الموصّل"
                            title="حذف الطلب"
                            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-200 dark:hover:border-rose-800 transition-colors cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                    <div className="space-y-1.5">
                      <div className="font-bold text-slate-900 dark:text-slate-100">{order.customerName}</div>
                      <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                        <Phone className="h-3.5 w-3.5 text-[#0057A3] dark:text-sky-400" />
                        <a
                          href={`tel:${order.phone}`}
                          dir="ltr"
                          className="font-mono-num hover:underline"
                        >
                          {order.phone}
                        </a>
                      </div>
                      <div className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300">
                        <MapPin className="h-3.5 w-3.5 text-[#0057A3] dark:text-sky-400 shrink-0 mt-0.5" />
                        <span>
                          {order.governorate} — {order.address}
                        </span>
                      </div>
                      {order.notes && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 pt-1">ملاحظة: {order.notes}</p>
                      )}
                    </div>

                    <div className="space-y-2 border-t md:border-t-0 md:border-r border-slate-100 dark:border-slate-800 pt-3 md:pt-0 md:pr-4">
                      {order.items.map((item, idx) => (
                        <div key={`${item.productId}-${idx}`} className="flex justify-between text-xs">
                          <span className="text-slate-700 dark:text-slate-300">
                            {item.name} × <span className="font-mono-num">{item.quantity}</span>
                          </span>
                          <span className="font-mono-num font-semibold text-slate-900 dark:text-slate-100">
                            {formatIqd(item.priceIqd * item.quantity)}
                          </span>
                        </div>
                      ))}

                      {order.couponCode && (order.couponDiscountIqd || 0) > 0 && (
                        <div className="flex justify-between text-xs text-emerald-700 dark:text-emerald-400">
                          <span>
                            كود الخصم ({order.couponCode}
                            {order.couponDiscountPercent ? ` -${order.couponDiscountPercent}%` : ''})
                          </span>
                          <span className="font-mono-num font-semibold">
                            -{formatIqd(order.couponDiscountIqd || 0)}
                          </span>
                        </div>
                      )}

                      {typeof order.deliveryFeeIqd === 'number' && order.deliveryFeeIqd > 0 && (
                        <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400">
                          <span>سعر التوصيل</span>
                          <span className="font-mono-num font-semibold">
                            {formatIqd(order.deliveryFeeIqd)}
                          </span>
                        </div>
                      )}

                      <div className="flex items-center justify-between border-t border-slate-100 dark:border-slate-800 pt-2.5">
                        <div className="flex items-center gap-2 text-xs">
                          {order.paymentMethod === 'qi_card' ? (
                            <span className="inline-flex items-center gap-1.5 font-semibold text-[#0057A3] dark:text-sky-400">
                              <CreditCard className="h-3.5 w-3.5" />
                              Qi Card (**** {order.qiCardLast4}) · مدفوع
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={!isStoreAdmin}
                              onClick={() => void handleToggleCodPaid(order)}
                              className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300 hover:text-[#0057A3] dark:hover:text-sky-400 cursor-pointer"
                            >
                              <Banknote className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                              <span>
                                عند الاستلام ·{' '}
                                {order.paymentStatus === 'paid' ? 'تم التحصيل' : 'بانتظار التحصيل'}
                              </span>
                            </button>
                          )}
                        </div>
                        <span className="font-mono-num text-base font-extrabold text-slate-900 dark:text-slate-100">
                          {formatIqd(order.totalIqd)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* COUPONS TAB */}
      {activeTab === 'coupons' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Create Coupon Form */}
          <form
            onSubmit={(e) => void handleCreateCoupon(e)}
            className="lg:col-span-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/85 dark:bg-slate-900/85 backdrop-blur-md p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0057A3]/10 dark:bg-sky-500/15 text-[#0057A3] dark:text-sky-400">
                <Tag className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  إضافة كود خصم جديد
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  يمكن للزبائن استخدامه في السلة وعند إتمام الطلب.
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                رمز الكود
              </label>
              <input
                type="text"
                dir="ltr"
                required
                disabled={!isStoreAdmin}
                value={newCouponCode}
                onChange={(e) => {
                  setNewCouponCode(e.target.value.toUpperCase());
                  if (couponError) setCouponError('');
                }}
                placeholder="مثال: ILAP15 أو VIP2025"
                className="font-mono-num w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/90 px-3.5 py-2.5 text-sm font-bold text-slate-900 dark:text-slate-100 text-right placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#0057A3] dark:focus:border-sky-400 focus:outline-none disabled:opacity-60"
              />
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                أحرف إنجليزية وأرقام أو علامات (- و _) بدون مسافات.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                نوع وقيمة الخصم (اختر إحدى الخانتين)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Fixed Amount Option */}
                <div
                  onClick={() => {
                    setNewCouponType('fixed');
                    if (couponError) setCouponError('');
                  }}
                  className={`rounded-xl border p-3 transition-colors cursor-pointer ${
                    newCouponType === 'fixed'
                      ? 'border-[#0057A3] dark:border-sky-400 bg-[#0057A3]/5 dark:bg-sky-500/10'
                      : 'border-slate-200 dark:border-slate-700 bg-white/60 dark:bg-slate-800/40 opacity-65 hover:opacity-90'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      مبلغ ثابت (د.ع)
                    </span>
                    <input
                      type="radio"
                      name="couponDiscountType"
                      checked={newCouponType === 'fixed'}
                      onChange={() => setNewCouponType('fixed')}
                      aria-label="خصم مبلغ ثابت بالدينار العراقي"
                      className="accent-[#0057A3] dark:accent-sky-400 cursor-pointer"
                    />
                  </div>
                  <input
                    type="number"
                    required={newCouponType === 'fixed'}
                    min={newCouponType === 'fixed' ? 250 : undefined}
                    max={newCouponType === 'fixed' ? 50000000 : undefined}
                    step={newCouponType === 'fixed' ? 250 : 'any'}
                    disabled={!isStoreAdmin}
                    value={newCouponAmountIqd}
                    onFocus={() => setNewCouponType('fixed')}
                    onChange={(e) => {
                      setNewCouponType('fixed');
                      setNewCouponAmountIqd(e.target.value);
                      if (couponError) setCouponError('');
                    }}
                    placeholder="مثال: 1500"
                    className="font-mono-num w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-bold text-slate-900 dark:text-slate-100 focus:border-[#0057A3] dark:focus:border-sky-400 focus:outline-none disabled:opacity-60"
                  />
                </div>

                {/* Percentage Option */}
                <div
                  onClick={() => {
                    setNewCouponType('percent');
                    if (couponError) setCouponError('');
                  }}
                  className={`rounded-xl border p-3 transition-colors cursor-pointer ${
                    newCouponType === 'percent'
                      ? 'border-[#0057A3] dark:border-sky-400 bg-[#0057A3]/5 dark:bg-sky-500/10'
                      : 'border-slate-200 dark:border-slate-700 bg-white/60 dark:bg-slate-800/40 opacity-65 hover:opacity-90'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      نسبة مئوية (%)
                    </span>
                    <input
                      type="radio"
                      name="couponDiscountType"
                      checked={newCouponType === 'percent'}
                      onChange={() => setNewCouponType('percent')}
                      aria-label="خصم نسبة مئوية"
                      className="accent-[#0057A3] dark:accent-sky-400 cursor-pointer"
                    />
                  </div>
                  <input
                    type="number"
                    required={newCouponType === 'percent'}
                    min={newCouponType === 'percent' ? 1 : undefined}
                    max={newCouponType === 'percent' ? 95 : undefined}
                    step={newCouponType === 'percent' ? 1 : 'any'}
                    disabled={!isStoreAdmin}
                    value={newCouponDiscount}
                    onFocus={() => setNewCouponType('percent')}
                    onChange={(e) => {
                      setNewCouponType('percent');
                      setNewCouponDiscount(e.target.value);
                      if (couponError) setCouponError('');
                    }}
                    placeholder="مثال: 15"
                    className="font-mono-num w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-bold text-slate-900 dark:text-slate-100 focus:border-[#0057A3] dark:focus:border-sky-400 focus:outline-none disabled:opacity-60"
                  />
                </div>
              </div>
              <p className="mt-2 text-[11px] font-semibold text-[#0057A3] dark:text-sky-400">
                المفعّل حالياً:{' '}
                {newCouponType === 'fixed'
                  ? `خصم مبلغ ${formatIqd(Number(newCouponAmountIqd) || 0)}`
                  : `خصم بنسبة ${Math.min(95, Math.max(0, Math.round(Number(newCouponDiscount) || 0)))}%`}
                {Number(newCouponMinOrderIqd) > 0
                  ? ` · لطلبات ${formatIqd(Number(newCouponMinOrderIqd))} فأكثر`
                  : ''}
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                الحد الأدنى للطلب (د.ع) — اختياري
              </label>
              <input
                type="number"
                min={0}
                max={500000000}
                step={1000}
                disabled={!isStoreAdmin}
                value={newCouponMinOrderIqd}
                onChange={(e) => {
                  setNewCouponMinOrderIqd(e.target.value);
                  if (couponError) setCouponError('');
                }}
                placeholder="مثال: 50000"
                className="font-mono-num w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/90 px-3.5 py-2.5 text-sm font-bold text-slate-900 dark:text-slate-100 focus:border-[#0057A3] dark:focus:border-sky-400 focus:outline-none disabled:opacity-60"
              />
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                اتركه 0 ليعمل الكود على أي طلب، أو اكتب مثلاً 50000 لشرط الطلب من 50 ألف د.ع فأكثر.
              </p>
            </div>

            {couponError && (
              <div className="rounded-xl border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/60 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300">
                {couponError}
              </div>
            )}

            <button
              type="submit"
              disabled={!isStoreAdmin || couponSaving}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0057A3] dark:bg-sky-600 px-5 py-3 text-xs font-bold text-white hover:bg-[#004685] dark:hover:bg-sky-500 disabled:opacity-50 transition-colors min-h-[44px] cursor-pointer"
            >
              {couponSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              <span>إنشاء كود الخصم</span>
            </button>
          </form>

          {/* Coupons List */}
          <div className="lg:col-span-7 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/85 dark:bg-slate-900/85 backdrop-blur-md overflow-hidden">
            <div className="border-b border-slate-200/80 dark:border-slate-800 px-5 py-4 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                أكواد الخصم المسجلة
              </h3>
              <span className="font-mono-num text-xs font-semibold text-slate-500 dark:text-slate-400">
                {coupons.length} كود
              </span>
            </div>

            {coupons.length === 0 ? (
              <div className="p-10 text-center">
                <Tag className="mx-auto mb-3 h-9 w-9 text-slate-300 dark:text-slate-600" />
                <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  لا توجد أكواد خصم بعد
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  أضف أول كود خصم من النموذج الجانبي ليتمكن الزبائن من استخدامه.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {coupons.map((coupon) => (
                  <div
                    key={coupon.id}
                    className="p-4 sm:px-5 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <span className="font-mono-num rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-sm font-extrabold tracking-wide text-slate-900 dark:text-slate-100">
                        {coupon.code}
                      </span>
                      <div>
                        <div className="font-mono-num text-sm font-bold text-[#0057A3] dark:text-sky-400">
                          {coupon.discountType === 'fixed'
                            ? `خصم ${formatIqd(coupon.discountAmountIqd)}`
                            : `خصم ${coupon.discountPercent}%`}
                        </div>
                        <div className="text-[11px] font-semibold flex flex-wrap items-center gap-2">
                          {coupon.active ? (
                            <span className="text-emerald-600 dark:text-emerald-400">مفعل ومتاح للزبائن</span>
                          ) : (
                            <span className="text-slate-400 dark:text-slate-500">متوقف مؤقتاً</span>
                          )}
                          {coupon.minOrderIqd > 0 && (
                            <span className="font-mono-num text-slate-500 dark:text-slate-400">
                              · الحد الأدنى: {formatIqd(coupon.minOrderIqd)}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={!isStoreAdmin}
                        onClick={() => void handleToggleCouponActive(coupon)}
                        className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-40 ${
                          coupon.active
                            ? 'border-amber-200 dark:border-amber-800/70 bg-amber-50/80 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 hover:bg-amber-100'
                            : 'border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100'
                        }`}
                      >
                        {coupon.active ? 'إيقاف' : 'تفعيل'}
                      </button>

                      {confirmDeleteCouponId === coupon.id ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => void handleDeleteCoupon(coupon.id)}
                            className="rounded-xl bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
                          >
                            تأكيد
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteCouponId(null)}
                            className="rounded-xl bg-slate-100 dark:bg-slate-800 px-2.5 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                          >
                            إلغاء
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={!isStoreAdmin}
                          onClick={() => setConfirmDeleteCouponId(coupon.id)}
                          aria-label="حذف كود الخصم"
                          className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-200 disabled:opacity-40 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* CATEGORIES TAB */}
      {activeTab === 'categories' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Create New Category Form */}
          <form
            onSubmit={(e) => void handleCreateCategory(e)}
            className="lg:col-span-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/85 dark:bg-slate-900/85 backdrop-blur-md p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0057A3]/10 dark:bg-sky-500/15 text-[#0057A3] dark:text-sky-400">
                <Layers className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  إضافة خانة / قسم جديد
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  سمِّ الخانة بالاسم الذي تريده لتظهر فوراً في واجهة المتجر.
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                اسم الخانة الجديدة
              </label>
              <input
                type="text"
                required
                maxLength={60}
                disabled={!isStoreAdmin}
                value={newCategoryName}
                onChange={(e) => {
                  setNewCategoryName(e.target.value);
                  if (categoryError) setCategoryError('');
                }}
                placeholder="مثال: لابتوبات، شاشات، ماوسات، قطع غيار..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/90 px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#0057A3] dark:focus:border-sky-400 focus:outline-none disabled:opacity-60"
              />
            </div>

            {categoryError && (
              <div className="rounded-xl border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/60 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300">
                {categoryError}
              </div>
            )}

            <button
              type="submit"
              disabled={!isStoreAdmin || categorySaving}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0057A3] dark:bg-sky-600 px-5 py-3 text-xs font-bold text-white hover:bg-[#004685] dark:hover:bg-sky-500 disabled:opacity-50 transition-colors min-h-[44px] cursor-pointer"
            >
              {categorySaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              <span>إضافة الخانة</span>
            </button>
          </form>

          {/* Categories List */}
          <div className="lg:col-span-7 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/85 dark:bg-slate-900/85 backdrop-blur-md overflow-hidden">
            <div className="border-b border-slate-200/80 dark:border-slate-800 px-5 py-4 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                أقسام المتجر الحالية
              </h3>
              <span className="font-mono-num text-xs font-semibold text-slate-500 dark:text-slate-400">
                {categories.length} أقسام
              </span>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {categories.map((cat) => {
                const countInCat = products.filter((p) => p.category === cat.id).length;
                const isEditingThis = editingCategoryId === cat.id;

                return (
                  <div
                    key={cat.id}
                    className="p-4 sm:px-5 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      {isEditingThis ? (
                        <div className="flex items-center gap-2 flex-1 max-w-xs">
                          <input
                            type="text"
                            maxLength={60}
                            value={editingCategoryName}
                            onChange={(e) => setEditingCategoryName(e.target.value)}
                            className="w-full rounded-lg border border-[#0057A3] dark:border-sky-400 bg-white dark:bg-slate-800 px-3 py-1.5 text-sm font-bold text-slate-900 dark:text-slate-100 focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => void handleUpdateCategory(cat.id)}
                            aria-label="حفظ الاسم"
                            className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white shrink-0 cursor-pointer"
                          >
                            <Check className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCategoryId(null);
                              setEditingCategoryName('');
                            }}
                            aria-label="إلغاء"
                            className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-200 shrink-0 cursor-pointer"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      ) : (
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                              {cat.name}
                            </span>
                            {cat.isDefault && (
                              <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                                · قسم أساسي
                              </span>
                            )}
                          </div>
                          <div className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
                            {countInCat} منتج
                          </div>
                        </div>
                      )}
                    </div>

                    {!cat.isDefault && !isEditingThis && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={!isStoreAdmin}
                          onClick={() => {
                            setEditingCategoryId(cat.id);
                            setEditingCategoryName(cat.name);
                            setCategoryError('');
                          }}
                          aria-label="تعديل اسم الخانة"
                          className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-[#0057A3] dark:hover:text-sky-400 hover:border-[#0057A3]/40 disabled:opacity-40 cursor-pointer"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>

                        {confirmDeleteCategoryId === cat.id ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => void handleDeleteCategory(cat.id)}
                              className="rounded-xl bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
                            >
                              تأكيد
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteCategoryId(null)}
                              className="rounded-xl bg-slate-100 dark:bg-slate-800 px-2.5 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                            >
                              إلغاء
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={!isStoreAdmin}
                            onClick={() => setConfirmDeleteCategoryId(cat.id)}
                            aria-label="حذف الخانة"
                            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-200 disabled:opacity-40 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ADD / EDIT PRODUCT MODAL */}
      {isFormOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 dark:bg-black/75 backdrop-blur-md p-4 overflow-y-auto"
          onClick={() => setIsFormOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label={editingProduct ? 'تعديل المنتج' : 'إضافة منتج جديد'}
        >
          <div
            className="my-auto w-full max-w-xl rounded-3xl border border-white/60 dark:border-slate-700/70 glass-modal shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800 px-6 py-4">
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                {editingProduct ? 'تعديل بيانات المنتج' : 'إضافة منتج جديد للمتجر'}
              </h2>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                aria-label="إغلاق"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={handleSaveProduct}
              className="p-6 space-y-4 max-h-[82vh] overflow-y-auto"
            >
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  اسم المنتج
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="مثال: iLap Pro 16 — Core i7"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/90 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#0057A3] dark:focus:border-sky-400 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                      القسم / الخانة
                    </label>
                    <button
                      type="button"
                      disabled={!isStoreAdmin}
                      onClick={() => {
                        setQuickCatOpen((prev) => !prev);
                        setQuickCatError('');
                      }}
                      className="text-[11px] font-bold text-[#0057A3] dark:text-sky-400 hover:underline disabled:opacity-50 cursor-pointer"
                    >
                      {quickCatOpen ? 'إلغاء' : '+ خانة جديدة'}
                    </button>
                  </div>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ProductCategory)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/90 px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-[#0057A3] dark:focus:border-sky-400 focus:outline-none"
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                    {category && !categories.some((c) => c.id === category) && (
                      <option value={category}>{getCategoryLabel(category, categories)}</option>
                    )}
                  </select>

                  {quickCatOpen && (
                    <div className="mt-2 space-y-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/90 dark:bg-slate-800/70 p-2.5">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          maxLength={60}
                          value={quickCatName}
                          onChange={(e) => {
                            setQuickCatName(e.target.value);
                            if (quickCatError) setQuickCatError('');
                          }}
                          placeholder="اسم الخانة الجديدة..."
                          className="w-full rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-[#0057A3] dark:focus:border-sky-400 focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={quickCatSaving}
                          onClick={() => void handleQuickCreateCategory()}
                          className="rounded-lg bg-[#0057A3] dark:bg-sky-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-[#004685] dark:hover:bg-sky-500 disabled:opacity-50 shrink-0 cursor-pointer"
                        >
                          {quickCatSaving ? '...' : 'حفظ'}
                        </button>
                      </div>
                      {quickCatError && (
                        <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                          {quickCatError}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    الكمية بالمخزون
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                    className="font-mono-num w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/90 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-[#0057A3] dark:focus:border-sky-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    السعر (دينار عراقي)
                  </label>
                  <input
                    type="number"
                    required
                    min={1000}
                    step={500}
                    value={priceIqd}
                    onChange={(e) => setPriceIqd(e.target.value)}
                    placeholder="1250000"
                    className="font-mono-num w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/90 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-[#0057A3] dark:focus:border-sky-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    نسبة التخفيض (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={95}
                    step={1}
                    value={discountPercent}
                    onChange={(e) => setDiscountPercent(e.target.value)}
                    placeholder="0"
                    className="font-mono-num w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/90 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-[#0057A3] dark:focus:border-sky-400 focus:outline-none"
                  />
                </div>
              </div>

              {Number(priceIqd) >= 1000 && (
                <div className="flex flex-wrap items-center gap-3 text-xs text-[#0057A3] dark:text-sky-400 font-semibold">
                  <span>
                    السعر النهائي:{' '}
                    <span className="font-mono-num">
                      {formatIqd(
                        getDiscountedPriceIqd(Number(priceIqd), Number(discountPercent || 0))
                      )}
                    </span>
                  </span>
                  {Number(discountPercent || 0) > 0 && (
                    <span className="text-rose-600 dark:text-rose-400">
                      (تخفيض {Math.min(95, Math.max(0, Math.round(Number(discountPercent))))}%)
                    </span>
                  )}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  وصف المنتج والمواصفات
                </label>
                <textarea
                  rows={3}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="اكتب مواصفات المعالج، الذاكرة، الشاشة، والضمان..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/90 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#0057A3] dark:focus:border-sky-400 focus:outline-none resize-none"
                />
              </div>

              {/* Image Upload / Preset / URL */}
              <div className="space-y-3 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/75 dark:bg-slate-900/75 p-4">
                <div className="flex items-center justify-between gap-3">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    صورة المنتج
                  </label>
                  <label className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-sky-500 cursor-pointer">
                    {uploadingImg ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Upload className="h-3.5 w-3.5" />
                    )}
                    <span>رفع صورة من الجهاز</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => void handleImageFileChange(e)}
                      className="sr-only"
                    />
                  </label>
                </div>

                <div className="flex items-center gap-3">
                  <img
                    src={resolveAssetUrl(imageUrl)}
                    alt="معاينة المنتج"
                    referrerPolicy="no-referrer"
                    className="h-16 w-20 rounded-xl object-cover bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shrink-0"
                  />
                  <input
                    type="text"
                    dir="ltr"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="أو الصق رابط الصورة..."
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/90 px-3 py-2 text-xs text-slate-700 dark:text-slate-200 focus:border-[#0057A3] dark:focus:border-sky-400 focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {PRESET_PRODUCT_IMAGES.map((preset) => (
                    <button
                      key={preset.url}
                      type="button"
                      onClick={() => setImageUrl(preset.url)}
                      title={preset.label}
                      className={`relative h-11 w-14 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer ${
                        resolveAssetUrl(imageUrl) === resolveAssetUrl(preset.url)
                          ? 'border-[#0057A3] dark:border-sky-400'
                          : 'border-transparent opacity-75 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={resolveAssetUrl(preset.url)}
                        alt={preset.label}
                        className="h-full w-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              </div>

              {formError && (
                <div className="rounded-xl border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/60 px-4 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300">
                  {formError}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#0057A3] dark:bg-sky-600 px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#004685] dark:hover:bg-sky-500 disabled:opacity-60 cursor-pointer"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{editingProduct ? 'حفظ التعديلات' : 'إضافة للمتجر'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CHANGE SELLER PIN MODAL */}
      {isPinModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 dark:bg-black/75 backdrop-blur-md p-4"
          onClick={() => setIsPinModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="تغيير الكود السري لبوابة البائع"
        >
          <div
            className="w-full max-w-md rounded-3xl border border-white/60 dark:border-slate-700/70 glass-modal shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800 px-6 py-4">
              <div className="flex items-center gap-2.5">
                <KeyRound className="h-5 w-5 text-[#0057A3] dark:text-sky-400" />
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  تغيير الكود السري لبوابة البائع
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsPinModalOpen(false)}
                aria-label="إغلاق"
                className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSaveNewPin(e)} className="p-6 space-y-4">
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                أدخل رمزاً سرياً جديداً مكوناً من 4 أرقام للدخول إلى لوحة البائع بدلاً من الرمز الحالي.
              </p>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  الكود السري الجديد (4 أرقام)
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  dir="ltr"
                  required
                  maxLength={4}
                  value={newPin}
                  onChange={(e) => {
                    setNewPin(e.target.value.replace(/[^0-9]/g, '').slice(0, 4));
                    if (pinError) setPinError('');
                  }}
                  placeholder="••••"
                  className="font-mono-num w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/90 px-4 py-3 text-center text-lg font-extrabold tracking-[0.4em] text-slate-900 dark:text-slate-100 focus:border-[#0057A3] dark:focus:border-sky-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  تأكيد الكود السري الجديد
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  dir="ltr"
                  required
                  maxLength={4}
                  value={confirmPin}
                  onChange={(e) => {
                    setConfirmPin(e.target.value.replace(/[^0-9]/g, '').slice(0, 4));
                    if (pinError) setPinError('');
                  }}
                  placeholder="••••"
                  className="font-mono-num w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/90 px-4 py-3 text-center text-lg font-extrabold tracking-[0.4em] text-slate-900 dark:text-slate-100 focus:border-[#0057A3] dark:focus:border-sky-400 focus:outline-none"
                />
              </div>

              {pinError && (
                <div className="rounded-xl border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/60 px-4 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300">
                  {pinError}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsPinModalOpen(false)}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={pinSaving}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#0057A3] dark:bg-sky-600 px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#004685] dark:hover:bg-sky-500 disabled:opacity-60 cursor-pointer"
                >
                  {pinSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>حفظ الكود الجديد</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};
