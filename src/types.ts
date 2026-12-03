export type ProductCategory = string;

export interface StoreCategory {
  id: string;
  name: string;
  isDefault?: boolean;
  ownerId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Product {
  id: string;
  name: string;
  description: string;
  priceIqd: number;
  discountPercent?: number;
  stock: number;
  category: ProductCategory;
  imageUrl: string;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  isPreviewOnly?: boolean;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export type PaymentMethod = 'qi_card' | 'cod';
export type PaymentStatus = 'paid' | 'pending_cod';
export type OrderStatus = 'pending' | 'preparing' | 'shipped' | 'delivered' | 'cancelled';

export interface OrderItem {
  productId: string;
  name: string;
  priceIqd: number;
  quantity: number;
  imageUrl: string;
}

export interface Order {
  id: string;
  userId: string;
  userEmail: string;
  customerName: string;
  phone: string;
  governorate: string;
  address: string;
  notes: string;
  paymentMethod: PaymentMethod;
  qiCardLast4: string;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  items: OrderItem[];
  couponCode?: string;
  couponDiscountPercent?: number;
  couponDiscountIqd?: number;
  deliveryFeeIqd?: number;
  totalIqd: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type CouponDiscountType = 'percent' | 'fixed';

export interface Coupon {
  id: string;
  code: string;
  discountType: CouponDiscountType;
  discountPercent: number;
  discountAmountIqd: number;
  minOrderIqd: number;
  active: boolean;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}
