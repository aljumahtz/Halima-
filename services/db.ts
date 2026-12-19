import {
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testConnection,
} from './firebase';
import {
  ADMIN_EMAIL,
  DEFAULT_LIPA_NUMBER,
  DEFAULT_SUPPORT_PHONE,
  MOCK_PRODUCTS,
} from '../constants';
import {
  Order,
  OrderTracking,
  Product,
  Review,
  SiteConfig,
  User,
} from '../types';

export const DEFAULT_SITE_CONFIG: SiteConfig = {
  promoBanner:
    'Karibu Aljumahtz! Lipa na M-Pesa, Mixx by Yas, Airtel Money, Halopesa, Lipa Namba & Visa. Same-day Dar delivery!',
  isPromoActive: true,
  deliveryFee: 5000,
  storeName: 'aljumahtz',
  lipaNumber: DEFAULT_LIPA_NUMBER,
  supportPhone: DEFAULT_SUPPORT_PHONE,
};

function formatTimestamp(ts: unknown): string {
  if (ts instanceof Timestamp) {
    return ts.toDate().toISOString();
  }
  if (typeof ts === 'string' && ts) return ts;
  return new Date().toISOString();
}

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128) || 'ITEM';
}

async function checkIsAdmin(fbUser: FirebaseUser): Promise<boolean> {
  if (fbUser.emailVerified && fbUser.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase()) {
    return true;
  }
  try {
    const adminSnap = await getDoc(doc(db, 'admins', fbUser.uid));
    return adminSnap.exists();
  } catch {
    return false;
  }
}

function mapFirebaseUser(
  fbUser: FirebaseUser,
  profile: Partial<User> | null,
  isAdmin: boolean
): User {
  return {
    uid: fbUser.uid,
    name: (profile?.name || fbUser.displayName || 'Customer').slice(0, 100),
    email: (profile?.email || fbUser.email || '').slice(0, 200),
    phone: (profile?.phone || fbUser.phoneNumber || '').slice(0, 30),
    defaultRegion: (profile?.defaultRegion || '').slice(0, 80),
    defaultAddress: (profile?.defaultAddress || '').slice(0, 300),
    isAdmin,
  };
}

const inFlightProfiles = new Map<string, Promise<User>>();

async function ensureUserProfile(fbUser: FirebaseUser): Promise<User> {
  const existing = inFlightProfiles.get(fbUser.uid);
  if (existing) return existing;

  const task = (async () => {
    const userRef = doc(db, 'users', fbUser.uid);
    const isAdmin = await checkIsAdmin(fbUser);

    const snap = await getDoc(userRef);
    if (snap.exists()) {
      return mapFirebaseUser(fbUser, snap.data() as Partial<User>, isAdmin);
    }

    const baseName = (fbUser.displayName || fbUser.email?.split('@')[0] || 'Customer').slice(0, 100);
    const baseEmail = (fbUser.email || '').slice(0, 200);

    if (fbUser.emailVerified && baseEmail) {
      try {
        await setDoc(userRef, {
          uid: fbUser.uid,
          name: baseName,
          email: baseEmail,
          phone: '',
          defaultRegion: 'Dar es Salaam — Kariakoo / Posta / Ilala',
          defaultAddress: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (writeErr) {
        // If another tab or concurrent listener created the doc first, re-read it instead of failing
        const retrySnap = await getDoc(userRef);
        if (retrySnap.exists()) {
          return mapFirebaseUser(fbUser, retrySnap.data() as Partial<User>, isAdmin);
        }
        throw writeErr;
      }
    }

    return mapFirebaseUser(fbUser, { name: baseName, email: baseEmail }, isAdmin);
  })();

  inFlightProfiles.set(fbUser.uid, task);
  try {
    return await task;
  } finally {
    inFlightProfiles.delete(fbUser.uid);
  }
}

export const dbService = {
  isLocal: false,

  init: async (): Promise<boolean> => {
    const connected = await testConnection();
    dbService.isLocal = !connected;
    return connected;
  },

  subscribeAuth: (callback: (user: User | null) => void) => {
    return onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        callback(null);
        return;
      }
      try {
        const user = await ensureUserProfile(fbUser);
        callback(user);
      } catch (err) {
        console.warn('Profile sync warning:', err);
        const isAdmin = await checkIsAdmin(fbUser);
        callback(mapFirebaseUser(fbUser, null, isAdmin));
      }
    });
  },

  signInWithGoogle: async (): Promise<User> => {
    const cred = await signInWithPopup(auth, googleProvider);
    const fbUser = cred.user;
    try {
      return await ensureUserProfile(fbUser);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${fbUser.uid}`);
    }
  },

  signOutUser: async (): Promise<void> => {
    await signOut(auth);
  },

  updateUserProfile: async (
    uid: string,
    updates: { name: string; phone?: string; defaultRegion?: string; defaultAddress?: string }
  ): Promise<void> => {
    const safeUid = sanitizeId(uid);
    const path = `users/${safeUid}`;
    try {
      await updateDoc(doc(db, 'users', safeUid), {
        name: updates.name.trim().slice(0, 100),
        phone: (updates.phone || '').trim().slice(0, 30),
        defaultRegion: (updates.defaultRegion || '').trim().slice(0, 80),
        defaultAddress: (updates.defaultAddress || '').trim().slice(0, 300),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  // Site Config
  getConfig: async (): Promise<SiteConfig> => {
    const path = 'config/store';
    try {
      const snap = await getDoc(doc(db, 'config', 'store'));
      if (!snap.exists()) return DEFAULT_SITE_CONFIG;
      const d = snap.data();
      return {
        promoBanner: String(d.promoBanner ?? DEFAULT_SITE_CONFIG.promoBanner),
        isPromoActive: Boolean(d.isPromoActive),
        deliveryFee: Number(d.deliveryFee ?? DEFAULT_SITE_CONFIG.deliveryFee),
        storeName: String(d.storeName ?? DEFAULT_SITE_CONFIG.storeName),
        lipaNumber: String(d.lipaNumber ?? DEFAULT_LIPA_NUMBER),
        supportPhone: String(d.supportPhone ?? DEFAULT_SUPPORT_PHONE),
      };
    } catch (error) {
      console.warn('Using default config (Firestore unreadable):', error);
      return DEFAULT_SITE_CONFIG;
    }
  },

  updateConfig: async (config: SiteConfig): Promise<void> => {
    const path = 'config/store';
    try {
      await setDoc(doc(db, 'config', 'store'), {
        promoBanner: config.promoBanner.trim().slice(0, 240),
        isPromoActive: Boolean(config.isPromoActive),
        deliveryFee: Math.max(0, Math.min(500000, Number(config.deliveryFee) || 0)),
        storeName: config.storeName.trim().slice(0, 80) || 'aljumahtz',
        lipaNumber: (config.lipaNumber || DEFAULT_LIPA_NUMBER).trim().slice(0, 40),
        supportPhone: (config.supportPhone || DEFAULT_SUPPORT_PHONE).trim().slice(0, 40),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  // Products
  getProducts: async (): Promise<{ products: Product[]; fromFirestore: boolean }> => {
    const path = 'products';
    try {
      const q = query(collection(db, 'products'), limit(60));
      const snap = await getDocs(q);
      if (snap.empty) {
        return { products: MOCK_PRODUCTS, fromFirestore: false };
      }
      const list: Product[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: String(data.name ?? ''),
          description: String(data.description ?? ''),
          price: Number(data.price ?? 0),
          category: String(data.category ?? 'Smartphones'),
          image: String(data.image ?? ''),
          rating: Number(data.rating ?? 4.5),
          reviews: Number(data.reviews ?? 0),
          stock: Number(data.stock ?? 0),
          brand: data.brand ? String(data.brand) : undefined,
          warranty: data.warranty ? String(data.warranty) : undefined,
          specs: data.specs && typeof data.specs === 'object' ? (data.specs as Record<string, string>) : undefined,
        };
      });
      return { products: list, fromFirestore: true };
    } catch (error) {
      console.warn('Products fetch fallback:', error);
      return { products: MOCK_PRODUCTS, fromFirestore: false };
    }
  },

  saveProduct: async (product: Product): Promise<void> => {
    const safeId = sanitizeId(product.id || `PRD-${Math.random().toString(36).slice(2, 8).toUpperCase()}`);
    const path = `products/${safeId}`;
    const payload: Record<string, unknown> = {
      name: product.name.trim().slice(0, 140),
      description: product.description.trim().slice(0, 2000),
      price: Math.max(0, Math.min(100000000, Math.round(Number(product.price) || 0))),
      category: product.category,
      image: product.image.trim().slice(0, 1000),
      rating: Math.max(0, Math.min(5, Number(product.rating) || 4.5)),
      reviews: Math.max(0, Math.min(1000000, Math.round(Number(product.reviews) || 0))),
      stock: Math.max(0, Math.min(100000, Math.round(Number(product.stock) || 0))),
      updatedAt: serverTimestamp(),
    };
    if (product.brand) payload.brand = product.brand.trim().slice(0, 80);
    if (product.warranty) payload.warranty = product.warranty.trim().slice(0, 120);
    if (product.specs && typeof product.specs === 'object') payload.specs = product.specs;

    try {
      await setDoc(doc(db, 'products', safeId), payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  deleteProduct: async (id: string): Promise<void> => {
    const safeId = sanitizeId(id);
    try {
      await deleteDoc(doc(db, 'products', safeId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `products/${safeId}`);
    }
  },

  seedCatalog: async (): Promise<number> => {
    try {
      const batch = writeBatch(db);
      for (const product of MOCK_PRODUCTS.slice(0, 10)) {
        const safeId = sanitizeId(product.id);
        batch.set(doc(db, 'products', safeId), {
          name: product.name.slice(0, 140),
          description: product.description.slice(0, 2000),
          price: product.price,
          category: product.category,
          image: product.image,
          rating: product.rating,
          reviews: product.reviews,
          stock: product.stock,
          brand: (product.brand || '').slice(0, 80),
          warranty: (product.warranty || '').slice(0, 120),
          specs: product.specs || {},
          updatedAt: serverTimestamp(),
        });
      }
      batch.set(doc(db, 'config', 'store'), {
        ...DEFAULT_SITE_CONFIG,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return MOCK_PRODUCTS.slice(0, 10).length;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'products');
    }
  },

  // Reviews subcollection
  getProductReviews: async (productId: string): Promise<Review[]> => {
    const safePid = sanitizeId(productId);
    const path = `products/${safePid}/reviews`;
    try {
      const q = query(
        collection(db, 'products', safePid, 'reviews'),
        orderBy('createdAt', 'desc'),
        limit(50)
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          userId: String(data.userId ?? ''),
          userName: String(data.userName ?? 'Customer'),
          rating: Number(data.rating ?? 5),
          comment: String(data.comment ?? ''),
          productName: String(data.productName ?? ''),
          date: formatTimestamp(data.createdAt).slice(0, 10),
        };
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  addProductReview: async (
    productId: string,
    productName: string,
    user: User,
    rating: number,
    comment: string
  ): Promise<Review> => {
    const safePid = sanitizeId(productId);
    const reviewId = `REV-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
    const path = `products/${safePid}/reviews/${reviewId}`;
    try {
      await setDoc(doc(db, 'products', safePid, 'reviews', reviewId), {
        userId: user.uid,
        userName: user.name.trim().slice(0, 100),
        rating: Math.max(1, Math.min(5, Math.round(rating))),
        comment: comment.trim().slice(0, 1000),
        productName: productName.trim().slice(0, 140),
        createdAt: serverTimestamp(),
      });
      return {
        id: reviewId,
        userId: user.uid,
        userName: user.name,
        rating,
        comment: comment.trim(),
        productName,
        date: new Date().toISOString().slice(0, 10),
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  getAllReviews: async (): Promise<Array<Review & { productId: string }>> => {
    try {
      const q = query(collectionGroup(db, 'reviews'), limit(50));
      const snap = await getDocs(q);
      return snap.docs.map((d) => {
        const data = d.data();
        const productId = d.ref.parent.parent?.id || '';
        return {
          id: d.id,
          productId,
          userId: String(data.userId ?? ''),
          userName: String(data.userName ?? 'Customer'),
          rating: Number(data.rating ?? 5),
          comment: String(data.comment ?? ''),
          productName: String(data.productName ?? productId),
          date: formatTimestamp(data.createdAt).slice(0, 10),
        };
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'reviews');
    }
  },

  deleteReview: async (productId: string, reviewId: string): Promise<void> => {
    const safePid = sanitizeId(productId);
    const safeRid = sanitizeId(reviewId);
    try {
      await deleteDoc(doc(db, 'products', safePid, 'reviews', safeRid));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `products/${safePid}/reviews/${safeRid}`);
    }
  },

  // Users (Admin only)
  getUsers: async (): Promise<User[]> => {
    try {
      const q = query(collection(db, 'users'), limit(100));
      const snap = await getDocs(q);
      return snap.docs.map((d) => {
        const data = d.data();
        return {
          uid: d.id,
          name: String(data.name ?? 'Customer'),
          email: String(data.email ?? ''),
          phone: String(data.phone ?? ''),
          defaultRegion: String(data.defaultRegion ?? ''),
          defaultAddress: String(data.defaultAddress ?? ''),
        };
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'users');
    }
  },

  // Orders (Private + Atomic public tracking doc)
  createOrder: async (order: Omit<Order, 'id' | 'createdAt' | 'updatedAt'>): Promise<Order> => {
    const orderCode = order.orderCode.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 40);
    const path = `orders/${orderCode}`;

    const safeItems = order.items.slice(0, 50).map((item) => ({
      id: sanitizeId(item.id),
      name: item.name.trim().slice(0, 140),
      price: Math.max(0, Math.round(Number(item.price) || 0)),
      quantity: Math.max(1, Math.min(100, Math.round(Number(item.quantity) || 1))),
      image: item.image.trim().slice(0, 1000),
    }));

    const itemCount = safeItems.reduce((sum, i) => sum + i.quantity, 0);

    const orderPayload: Record<string, unknown> = {
      orderCode,
      userId: order.userId,
      userName: order.userName.trim().slice(0, 100),
      userEmail: order.userEmail.trim().slice(0, 200),
      phone: order.phone.trim().slice(0, 30),
      region: order.region.trim().slice(0, 80),
      address: order.address.trim().slice(0, 300),
      deliveryMethod: order.deliveryMethod,
      deliveryFee: Math.max(0, Math.round(Number(order.deliveryFee) || 0)),
      subtotal: Math.max(0, Math.round(Number(order.subtotal) || 0)),
      vatIncluded: Math.max(0, Math.round(Number(order.vatIncluded) || 0)),
      total: Math.max(0, Math.round(Number(order.total) || 0)),
      items: safeItems,
      paymentMethod: order.paymentMethod,
      paymentProviderLabel: order.paymentProviderLabel.trim().slice(0, 80),
      paymentReference: order.paymentReference.trim().slice(0, 80),
      status: order.status,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (order.paymentAccountHint) {
      orderPayload.paymentAccountHint = order.paymentAccountHint.trim().slice(0, 60);
    }
    if (order.bankName) {
      orderPayload.bankName = order.bankName.trim().slice(0, 60);
    }

    const trackingPayload = {
      orderCode,
      userId: order.userId,
      region: order.region.trim().slice(0, 80),
      deliveryMethod: order.deliveryMethod,
      paymentProviderLabel: order.paymentProviderLabel.trim().slice(0, 80),
      paymentReference: order.paymentReference.trim().slice(0, 80),
      itemCount,
      total: Math.max(0, Math.round(Number(order.total) || 0)),
      status: order.status,
      updatedAt: serverTimestamp(),
    };

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'orders', orderCode), orderPayload);
      batch.set(doc(db, 'orderTracking', orderCode), trackingPayload);
      await batch.commit();

      return {
        ...order,
        id: orderCode,
        orderCode,
        items: safeItems,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  getOrders: async (): Promise<Order[]> => {
    try {
      const q = query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(100));
      const snap = await getDocs(q);
      return snap.docs.map((d) => mapOrderDoc(d.id, d.data()));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'orders');
    }
  },

  getUserOrders: async (uid: string): Promise<Order[]> => {
    const safeUid = sanitizeId(uid);
    try {
      const q = query(
        collection(db, 'orders'),
        where('userId', '==', safeUid),
        limit(50)
      );
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => mapOrderDoc(d.id, d.data()))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'orders');
    }
  },

  trackOrderById: async (orderCode: string): Promise<OrderTracking | null> => {
    const safeId = orderCode.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 40);
    if (!safeId) return null;
    try {
      const snap = await getDoc(doc(db, 'orderTracking', safeId));
      if (!snap.exists()) return null;
      const d = snap.data();
      return {
        orderCode: String(d.orderCode ?? safeId),
        userId: String(d.userId ?? ''),
        region: String(d.region ?? 'Dar es Salaam'),
        deliveryMethod: d.deliveryMethod === 'pickup' ? 'pickup' : 'delivery',
        paymentProviderLabel: String(d.paymentProviderLabel ?? ''),
        paymentReference: String(d.paymentReference ?? ''),
        itemCount: Number(d.itemCount ?? 1),
        total: Number(d.total ?? 0),
        status: (d.status || 'pending') as OrderTracking['status'],
        updatedAt: formatTimestamp(d.updatedAt),
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `orderTracking/${safeId}`);
    }
  },

  updateOrderStatus: async (orderId: string, status: Order['status']): Promise<void> => {
    const safeId = sanitizeId(orderId.toUpperCase());
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'orders', safeId), {
        status,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'orderTracking', safeId), {
        status,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `orders/${safeId}`);
    }
  },

  getStats: async (products: Product[], orders: Order[], users: User[]) => {
    return {
      totalRevenue: orders.reduce((acc, o) => acc + (o.status !== 'pending' ? o.total : 0), 0),
      orderCount: orders.length,
      userCount: users.length,
      lowStockCount: products.filter((p) => p.stock < 6).length,
    };
  },
};

function mapOrderDoc(id: string, d: Record<string, any>): Order {
  return {
    id,
    orderCode: String(d.orderCode ?? id),
    userId: String(d.userId ?? ''),
    userName: String(d.userName ?? ''),
    userEmail: String(d.userEmail ?? ''),
    phone: String(d.phone ?? ''),
    region: String(d.region ?? 'Dar es Salaam'),
    address: String(d.address ?? ''),
    deliveryMethod: d.deliveryMethod === 'pickup' ? 'pickup' : 'delivery',
    deliveryFee: Number(d.deliveryFee ?? 0),
    subtotal: Number(d.subtotal ?? 0),
    vatIncluded: Number(d.vatIncluded ?? 0),
    total: Number(d.total ?? 0),
    items: Array.isArray(d.items) ? d.items : [],
    paymentMethod: d.paymentMethod || 'mpesa',
    paymentProviderLabel: String(d.paymentProviderLabel ?? d.paymentMethod ?? ''),
    paymentReference: String(d.paymentReference ?? ''),
    paymentAccountHint: d.paymentAccountHint ? String(d.paymentAccountHint) : undefined,
    bankName: d.bankName ? String(d.bankName) : undefined,
    status: (d.status || 'pending') as Order['status'],
    createdAt: formatTimestamp(d.createdAt),
    updatedAt: formatTimestamp(d.updatedAt),
  };
}
