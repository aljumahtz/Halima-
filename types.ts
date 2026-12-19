export type Language = 'en' | 'sw';

export interface Review {
  id: string;
  userId?: string;
  userName: string;
  rating: number;
  comment: string;
  productName?: string;
  date: string;
}

export interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  category: string;
  image: string;
  rating: number;
  reviews: number;
  stock: number;
  brand?: string;
  warranty?: string;
  reviewList?: Review[];
  specs?: { [key: string]: string };
}

export interface CartItem extends Product {
  quantity: number;
}

export interface ChatMessage {
  role: 'user' | 'model';
  content: string;
}

export interface User {
  uid: string;
  name: string;
  email: string;
  phone?: string;
  defaultRegion?: string;
  defaultAddress?: string;
  isAdmin?: boolean;
}

export enum Category {
  SMARTPHONES = 'Smartphones',
  TABLETS = 'Tablets',
  ACCESSORIES = 'Accessories',
  LAPTOPS = 'Laptops',
  WEARABLES = 'Wearables'
}

export type PaymentMethod =
  | 'mpesa'
  | 'tigopesa'
  | 'airtelmoney'
  | 'halopesa'
  | 'azampesa'
  | 'selcompesa'
  | 'bank'
  | 'card';

export interface PaymentProviderInfo {
  id: PaymentMethod;
  label: string;
  shortLabel: string;
  subtitle: string;
  ussd?: string;
  category: 'mobile' | 'lipa' | 'bank' | 'card';
  accentClass: string;
  badgeText: string;
  prefixes?: string[];
  placeholder?: string;
  paybill?: string;
}

export interface DeliveryZone {
  id: string;
  label: string;
  fee: number;
  eta: string;
  courier: string;
}

export interface OrderItemSnapshot {
  id: string;
  name: string;
  price: number;
  quantity: number;
  image: string;
}

export interface Order {
  id: string;
  orderCode: string;
  userId: string;
  userName: string;
  userEmail: string;
  phone: string;
  region: string;
  address: string;
  deliveryMethod: 'delivery' | 'pickup';
  deliveryFee: number;
  subtotal: number;
  vatIncluded: number;
  total: number;
  items: OrderItemSnapshot[];
  paymentMethod: PaymentMethod;
  paymentProviderLabel: string;
  paymentReference: string;
  paymentAccountHint?: string;
  bankName?: string;
  status: 'pending' | 'paid' | 'shipped' | 'delivered';
  createdAt: string;
  updatedAt?: string;
}

export interface OrderTracking {
  orderCode: string;
  userId: string;
  region: string;
  deliveryMethod: 'delivery' | 'pickup';
  paymentProviderLabel: string;
  paymentReference: string;
  itemCount: number;
  total: number;
  status: 'pending' | 'paid' | 'shipped' | 'delivered';
  updatedAt: string;
}

export interface SiteConfig {
  promoBanner: string;
  isPromoActive: boolean;
  deliveryFee: number;
  storeName: string;
  lipaNumber?: string;
  supportPhone?: string;
}

export type NotificationType = 'success' | 'info' | 'warning' | 'promotion';

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  type: NotificationType;
  timestamp: number;
}
