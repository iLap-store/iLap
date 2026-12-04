import { Coupon, OrderStatus, StoreCategory } from '../types';

export const DELIVERY_FEE_IQD = 5000;

export function resolveAssetUrl(url: string): string {
  if (!url) return url;
  if (url.startsWith('/assets/') || url.startsWith('/src/assets/')) {
    return `.${url}`;
  }
  return url;
}

export function roundToIraqiPrice(amount: number): number {
  const safe = Math.max(0, Math.round(Number.isFinite(amount) ? amount : 0));
  if (safe < 250) return safe;
  const base = Math.floor(safe / 1000) * 1000;
  const rem = safe - base;
  const targets = [0, 500, 750, 1000];
  let best = targets[0];
  let minDiff = Math.abs(rem - best);
  for (const t of targets) {
    const diff = Math.abs(rem - t);
    if (diff < minDiff) {
      minDiff = diff;
      best = t;
    }
  }
  return Math.max(500, base + best);
}

export function getDiscountedPriceIqd(priceIqd: number, discountPercent = 0): number {
  const safePrice = Math.max(0, Math.round(Number.isFinite(priceIqd) ? priceIqd : 0));
  const safeDiscount = Math.min(95, Math.max(0, Math.round(Number.isFinite(discountPercent) ? discountPercent : 0)));
  if (safeDiscount <= 0) return safePrice;
  const raw = (safePrice * (100 - safeDiscount)) / 100;
  return safePrice > 0 ? Math.max(250, roundToIraqiPrice(raw)) : 0;
}

export function applyCouponDiscountIqd(
  subtotalIqd: number,
  coupon: Coupon | null
): { finalSubtotal: number; savings: number; minOrderNotMet: boolean } {
  const safeSubtotal = Math.max(0, Math.round(subtotalIqd));
  if (safeSubtotal <= 0 || !coupon) {
    return { finalSubtotal: safeSubtotal, savings: 0, minOrderNotMet: false };
  }

  const safeMinOrder = Math.max(0, Math.round(coupon.minOrderIqd || 0));
  if (safeMinOrder > 0 && safeSubtotal < safeMinOrder) {
    return { finalSubtotal: safeSubtotal, savings: 0, minOrderNotMet: true };
  }

  if (coupon.discountType === 'fixed') {
    const safeAmount = Math.max(0, Math.round(coupon.discountAmountIqd || 0));
    if (safeAmount <= 0) {
      return { finalSubtotal: safeSubtotal, savings: 0, minOrderNotMet: false };
    }
    const finalSubtotal = Math.max(0, safeSubtotal - safeAmount);
    return {
      finalSubtotal,
      savings: Math.max(0, safeSubtotal - finalSubtotal),
      minOrderNotMet: false,
    };
  }

  const safePct = Math.min(95, Math.max(0, Math.round(coupon.discountPercent || 0)));
  if (safePct <= 0) {
    return { finalSubtotal: safeSubtotal, savings: 0, minOrderNotMet: false };
  }
  const rawFinal = (safeSubtotal * (100 - safePct)) / 100;
  const finalSubtotal = Math.min(safeSubtotal, Math.max(250, roundToIraqiPrice(rawFinal)));
  return {
    finalSubtotal,
    savings: Math.max(0, safeSubtotal - finalSubtotal),
    minOrderNotMet: false,
  };
}

export const DEFAULT_SELLER_PIN = '2014';

export async function hashSellerPin(pin: string): Promise<string> {
  const input = `ilap-seller-pin:${pin.trim()}`;
  const encoder = new TextEncoder();
  const data = encoder.encode(input);
  if (globalThis.crypto?.subtle) {
    const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  throw new Error('المتصفح لا يدعم تشفير الرمز السري');
}

export function formatIqd(amount: number): string {
  const safe = Math.max(0, Math.round(Number.isFinite(amount) ? amount : 0));
  return `${safe.toLocaleString('en-US')} د.ع`;
}

export function formatTimestamp(ts: unknown): string {
  if (!ts) return 'الآن';
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
    const d = (ts as { toDate: () => Date }).toDate();
    return d.toLocaleDateString('ar-IQ', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  return 'الآن';
}

export const DEFAULT_CATEGORIES: StoreCategory[] = [
  { id: 'audio', name: 'الصوتيات', isDefault: true },
  { id: 'accessories', name: 'الإكسسوارات', isDefault: true },
];

export function getCategoryLabel(
  categoryId: string,
  categories: StoreCategory[] = DEFAULT_CATEGORIES
): string {
  const matched = categories.find((c) => c.id === categoryId || c.name === categoryId);
  if (matched) return matched.name;
  if (categoryId === 'audio') return 'الصوتيات';
  if (categoryId === 'accessories') return 'الإكسسوارات';
  return 'قسم عام';
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'قيد المراجعة',
  preparing: 'قيد التجهيز',
  shipped: 'تم الشحن',
  delivered: 'تم التوصيل',
  cancelled: 'ملغي',
};

export const ORDER_STATUS_TONES: Record<OrderStatus, string> = {
  pending: 'text-amber-700 bg-amber-50 border-amber-200 dark:text-amber-300 dark:bg-amber-950/50 dark:border-amber-800/70',
  preparing: 'text-sky-700 bg-sky-50 border-sky-200 dark:text-sky-300 dark:bg-sky-950/50 dark:border-sky-800/70',
  shipped: 'text-indigo-700 bg-indigo-50 border-indigo-200 dark:text-indigo-300 dark:bg-indigo-950/50 dark:border-indigo-800/70',
  delivered: 'text-emerald-700 bg-emerald-50 border-emerald-200 dark:text-emerald-300 dark:bg-emerald-950/50 dark:border-emerald-800/70',
  cancelled: 'text-rose-700 bg-rose-50 border-rose-200 dark:text-rose-300 dark:bg-rose-950/50 dark:border-rose-800/70',
};

export const IRAQI_GOVERNORATES = [
  'بغداد',
  'البصرة',
  'أربيل',
  'النجف',
  'كربلاء',
  'نينوى',
  'السليمانية',
  'كركوك',
  'بابل',
  'الأنبار',
  'ديالى',
  'ذي قار',
  'واسط',
  'ميسان',
  'المثنى',
  'القادسية',
  'صلاح الدين',
  'دهوك',
];

export async function compressImageToDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('يرجى اختيار ملف صورة صالح');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('تعذر قراءة ملف الصورة'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const element = new Image();
    element.onload = () => resolve(element);
    element.onerror = () => reject(new Error('تعذر تحميل الصورة للمعالجة'));
    element.src = dataUrl;
  });

  const maxWidth = 840;
  const scale = img.width > maxWidth ? maxWidth / img.width : 1;
  const targetWidth = Math.max(1, Math.round(img.width * scale));
  const targetHeight = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('المتصفح لا يدعم معالجة الصور');
  }
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  let compressed = canvas.toDataURL('image/jpeg', 0.8);
  if (compressed.length > 320000) {
    compressed = canvas.toDataURL('image/jpeg', 0.6);
  }
  if (compressed.length > 345000) {
    throw new Error('حجم الصورة كبير جداً، يرجى اختيار صورة أصغر');
  }
  return compressed;
}
