import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  limit,
} from 'firebase/firestore';
import {
  AdminAuditLog,
  AnalyticsEvent,
  AnalyticsEventType,
  CartItem,
  CurrencyCode,
  CurrencyOption,
  CustomerProfile,
  Inquiry,
  LanguageCode,
  LanguageOption,
  MarketplaceSettings,
  Order,
  OrderStatus,
  OrderTracking,
  PaymentStatus,
  Product,
  ProductApprovalStatus,
  Review,
  Seller,
  SellerOrder,
  SellerPayout,
  SellerPrivate,
  SellerStatus,
  SellerTier,
  SupportConversation,
  SupportMessage,
  SupportTicketStatus,
} from '../types/marketplace';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
} from '../services/firebase';
import {
  createClientUuid,
  isVerifiedAdminEmail,
  sanitizeId,
  sanitizeSafeUrl,
  sanitizeShowName,
  sha256Hex,
} from '../services/authUtils';
import {
  calculateOrderCommissionBreakdown,
  getEffectiveCommissionRate,
  isProductPubliclyVisible,
  SellerFinancialSummary,
  summarizeSellerFinancials,
} from '../services/commissionUtils';
import { dispatchOrderNotifications } from '../services/notifications';
import { captureUtmParams, trackGa4Event } from '../services/marketingUtils';
import {
  DEFAULT_CURRENCIES,
  DEFAULT_MARKETPLACE_SETTINGS,
  SEEDED_PRODUCTS,
  SEEDED_SELLERS,
} from '../data/catalog';
import { LANGUAGES, TRANSLATIONS, TranslationDictionary } from '../data/translations';

const CART_STORAGE_KEY = 'wlord_market_cart_v2';
const CURRENCY_STORAGE_KEY = 'wlord_market_currency';
const LANGUAGE_STORAGE_KEY = 'wlord_market_language';
const WISHLIST_STORAGE_KEY = 'wlord_wishlist_v1';
const RECENTLY_VIEWED_STORAGE_KEY = 'wlord_recently_viewed_v1';

export function normalizeCategorySlug(raw: string): string {
  const s = (raw || '').trim().toLowerCase();
  if (!s) return 'custom';
  if (s.includes('hoodie')) return 'hoodies';
  if (s.includes('t-shirt') || s.includes('tshirt') || s.includes('tee') || s.includes('polo') || s === 'shirt')
    return 'tshirts';
  if (s.includes('tracksuit')) return 'tracksuits';
  if (s.includes('leather') || s.includes('bomber') || s.includes('jacket') || s.includes('coat') || s.includes('puffer'))
    return 'jackets';
  if (s.includes('football') && !s.includes('american')) return 'football';
  if (s.includes('footwear') || s.includes('shoe') || s.includes('sneaker') || s.includes('boot'))
    return 'footwear';
  if (
    s.includes('activewear') ||
    s.includes('sports-bra') ||
    s.includes('sports bra') ||
    s.includes('yoga') ||
    s.includes('legging') ||
    s.includes('jogger') ||
    s.includes('tank') ||
    s.includes('gym') ||
    s === 'shorts'
  )
    return 'activewear';
  if (s.includes('knitwear') || s.includes('sweater') || s.includes('wool') || s.includes('blazer'))
    return 'knitwear';
  if (s.includes('bag') || s.includes('backpack')) return 'bags';
  if (
    s.includes('sport') ||
    s.includes('basketball') ||
    s.includes('hockey') ||
    s.includes('baseball') ||
    s.includes('american') ||
    s.includes('jersey') ||
    s.includes('short') ||
    s.includes('uniform')
  )
    return 'sportswear';
  if (s.includes('cap') || s.includes('hat') || s.includes('headwear')) return 'caps';
  if (s.includes('custom') || s.includes('oem') || s.includes('wholesale')) return 'custom';
  return s;
}

function loadStoredCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadStoredIdList(key: string): string[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export interface CheckoutInput {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  country: string;
  city: string;
  address: string;
  postalCode: string;
}

export interface RegisterSellerInput {
  shopName: string;
  showName: string;
  fullName: string;
  businessType: string;
  country: string;
  city: string;
  description?: string;
  productCategories?: string[];
  websiteUrl?: string;
  businessExperience?: string;
  logoUrl?: string;
  minOrderQtyDefault?: number;
  customManufacturingOffered?: boolean;
  customizationCapabilities?: string;
  whatsapp: string;
  contactNumber: string;
  paymentDetails: string;
  businessDocumentUrl?: string;
  businessDocumentNote?: string;
}

export interface StoreContextValue {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  products: Product[];
  isLoadingProducts: boolean;
  sellers: Seller[];
  orders: Order[];
  sellerOrders: SellerOrder[];
  sellerPayouts: SellerPayout[];
  adminAuditLogs: AdminAuditLog[];
  customers: CustomerProfile[];
  inquiries: Inquiry[];
  supportConversations: SupportConversation[];
  analyticsEvents: AnalyticsEvent[];
  reviews: Review[];
  settings: MarketplaceSettings;
  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  shippingCost: number;
  cartTotal: number;
  wishlist: string[];
  recentlyViewed: string[];
  toggleWishlist: (productId: string) => void;
  isInWishlist: (productId: string) => boolean;
  recordRecentlyViewed: (productId: string) => void;
  currency: CurrencyOption;
  language: LanguageOption;
  t: TranslationDictionary;
  setCurrencyCode: (code: CurrencyCode) => void;
  setLanguageCode: (code: LanguageCode) => void;
  formatPrice: (usdAmount: number) => string;
  addToCart: (product: Product, quantity?: number, size?: string, color?: string) => void;
  updateCartQuantity: (
    productId: string,
    selectedSize: string,
    selectedColor: string,
    quantity: number
  ) => void;
  updateCartOptions: (
    productId: string,
    oldSize: string,
    oldColor: string,
    newSize: string,
    newColor: string
  ) => void;
  removeFromCart: (productId: string, selectedSize: string, selectedColor: string) => void;
  clearCart: () => void;
  searchProducts: (queryTerm: string, categoryFilter?: string) => Product[];
  getCommissionRateForSeller: (sellerId: string) => number;
  getSellerFinancials: (sellerId: string) => SellerFinancialSummary;
  placeOrder: (
    input: CheckoutInput
  ) => Promise<{ order: Order; whatsappShareUrl?: string }>;
  trackOrderByNumberAndEmail: (
    orderNumber: string,
    email: string
  ) => Promise<OrderTracking | null>;
  saveCustomerProfile: (
    profile: Omit<CustomerProfile, 'uid' | 'updatedAt'>
  ) => Promise<CustomerProfile>;
  submitReview: (
    productId: string,
    rating: number,
    comment: string
  ) => Promise<void>;
  submitInquiry: (
    data: Omit<Inquiry, 'id' | 'createdAt'>
  ) => Promise<void>;
  trackAnalyticsEvent: (
    eventType: AnalyticsEventType,
    path: string,
    productIdOrMeta?: string | { productId?: string; orderId?: string; value?: number }
  ) => Promise<void>;
  registerSeller: (payload: RegisterSellerInput) => Promise<Seller>;
  getSellerPrivateContact: (sellerId: string) => Promise<SellerPrivate | null>;
  updateSellerProfile: (
    sellerId: string,
    publicUpdates: Partial<Seller>,
    privateUpdates?: Partial<SellerPrivate>
  ) => Promise<void>;
  touchSellerLastActive: (sellerId: string) => Promise<void>;
  addOrUpdateProduct: (
    payload: Omit<Product, 'id' | 'createdAt'> & { id?: string }
  ) => Promise<Product>;
  approveOrRejectProductAdmin: (
    productId: string,
    approvalStatus: ProductApprovalStatus,
    options?: { featured?: boolean; isGoldSeller?: boolean }
  ) => Promise<void>;
  deleteProduct: (productId: string) => Promise<void>;
  seedCatalogToCloud: () => Promise<number>;
  updateOrderAdmin: (
    orderId: string,
    updates: Partial<Order>
  ) => Promise<void>;
  deleteOrderAdmin: (orderId: string) => Promise<void>;
  updateSellerAdmin: (
    sellerId: string,
    updates: Partial<Seller>
  ) => Promise<void>;
  deleteSellerAdmin: (sellerId: string) => Promise<void>;
  recordSellerPayoutAdmin: (payload: {
    seller: Seller;
    amount: number;
    method: string;
    reference?: string;
    note?: string;
    status?: 'Pending' | 'Paid';
  }) => Promise<void>;
  updateSellerPayoutStatusAdmin: (
    payoutId: string,
    status: 'Pending' | 'Paid' | 'Reversed',
    reference?: string,
    note?: string
  ) => Promise<void>;
  updateSellerOrderStatus: (
    sellerOrderId: string,
    orderStatus: OrderStatus,
    options?: { sellerPreparationConfirmed?: boolean }
  ) => Promise<void>;
  updateSellerOrderFinancialAdmin: (
    sellerOrderId: string,
    refundAdjustment: number
  ) => Promise<void>;
  updateMarketplaceSettings: (
    updates: Partial<MarketplaceSettings>
  ) => Promise<void>;
  saveConsentedSupportMessage: (payload: {
    conversationId?: string;
    channel: 'chat' | 'voice';
    language?: string;
    customerName?: string;
    customerEmail?: string;
    relatedOrderNumber?: string;
    sender: 'customer' | 'assistant' | 'admin';
    senderLabel?: string;
    text: string;
    isVoice?: boolean;
    status?: 'ai_active' | 'pending_human' | 'resolved';
  }) => Promise<{ conversationId: string; messageId: string }>;
  fetchConversationMessages: (conversationId: string) => Promise<SupportMessage[]>;
  updateSupportConversationAdmin: (
    conversationId: string,
    updates: Partial<Pick<SupportConversation, 'status' | 'relatedOrderNumber'>>
  ) => Promise<void>;
  purgeExpiredSupportConversations: () => Promise<number>;
  replyToInquiryAdmin: (
    inquiryId: string,
    payload: { supportStatus: SupportTicketStatus; adminReply: string }
  ) => Promise<void>;
}

const StoreContext = createContext<StoreContextValue | undefined>(undefined);

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [cloudProducts, setCloudProducts] = useState<Product[]>([]);
  const [isLoadingProducts, setIsLoadingProducts] = useState(true);
  const [cloudSellers, setCloudSellers] = useState<Seller[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [sellerOrders, setSellerOrders] = useState<SellerOrder[]>([]);
  const [sellerPayouts, setSellerPayouts] = useState<SellerPayout[]>([]);
  const [adminAuditLogs, setAdminAuditLogs] = useState<AdminAuditLog[]>([]);
  const [customers, setCustomers] = useState<CustomerProfile[]>([]);
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [supportConversations, setSupportConversations] = useState<SupportConversation[]>([]);
  const [analyticsEvents, setAnalyticsEvents] = useState<AnalyticsEvent[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [settings, setSettings] = useState<MarketplaceSettings>(DEFAULT_MARKETPLACE_SETTINGS);

  const [cart, setCart] = useState<CartItem[]>(loadStoredCart);
  const [wishlist, setWishlist] = useState<string[]>(() => loadStoredIdList(WISHLIST_STORAGE_KEY));
  const [recentlyViewed, setRecentlyViewed] = useState<string[]>(() =>
    loadStoredIdList(RECENTLY_VIEWED_STORAGE_KEY)
  );
  const [currencyCode, setCurrencyCodeState] = useState<CurrencyCode>(() => {
    const saved = localStorage.getItem(CURRENCY_STORAGE_KEY) as CurrencyCode | null;
    return saved || 'USD';
  });
  const [languageCode, setLanguageCodeState] = useState<LanguageCode>(() => {
    const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY) as LanguageCode | null;
    return saved && ['en', 'ar', 'fr'].includes(saved) ? saved : 'en';
  });

  const isAdmin = useMemo(
    () => isVerifiedAdminEmail(user?.email, user?.emailVerified),
    [user]
  );

  // Sync RTL & HTML lang attribute
  useEffect(() => {
    const langObj = LANGUAGES.find((l) => l.code === languageCode) || LANGUAGES[0];
    document.documentElement.lang = langObj.code;
    document.documentElement.dir = langObj.dir;
    localStorage.setItem(LANGUAGE_STORAGE_KEY, langObj.code);
  }, [languageCode]);

  useEffect(() => {
    localStorage.setItem(CURRENCY_STORAGE_KEY, currencyCode);
  }, [currencyCode]);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore quota exceeded
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlist));
    } catch {
      // Ignore quota exceeded
    }
  }, [wishlist]);

  useEffect(() => {
    try {
      localStorage.setItem(RECENTLY_VIEWED_STORAGE_KEY, JSON.stringify(recentlyViewed));
    } catch {
      // Ignore quota exceeded
    }
  }, [recentlyViewed]);

  const toggleWishlist = useCallback((productId: string) => {
    if (!productId) return;
    setWishlist((prev) =>
      prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [productId, ...prev].slice(0, 60)
    );
  }, []);

  const isInWishlist = useCallback(
    (productId: string) => wishlist.includes(productId),
    [wishlist]
  );

  const recordRecentlyViewed = useCallback((productId: string) => {
    if (!productId) return;
    setRecentlyViewed((prev) => {
      if (prev[0] === productId) return prev;
      return [productId, ...prev.filter((id) => id !== productId)].slice(0, 12);
    });
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Public listeners: products, sellers, settings, reviews
  useEffect(() => {
    const unsubProducts = onSnapshot(
      collection(db, 'products'),
      (snap) => {
        const list = snap.docs.map((d) => ({ ...d.data(), id: d.id } as Product));
        setCloudProducts(list);
        setIsLoadingProducts(false);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'products', true);
        setIsLoadingProducts(false);
      }
    );

    const unsubSellers = onSnapshot(
      collection(db, 'sellers'),
      (snap) => {
        const list = snap.docs.map((d) => ({ ...d.data(), id: d.id } as Seller));
        setCloudSellers(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'sellers', true);
      }
    );

    const unsubReviews = onSnapshot(
      query(collection(db, 'reviews'), orderBy('createdAt', 'desc'), limit(200)),
      (snap) => {
        const list = snap.docs.map((d) => ({ ...d.data(), id: d.id } as Review));
        setReviews(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'reviews', true);
      }
    );

    const unsubSettings = onSnapshot(
      doc(db, 'settings', 'marketplace'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<MarketplaceSettings>;
          setSettings({
            ...DEFAULT_MARKETPLACE_SETTINGS,
            ...data,
            currencies:
              Array.isArray(data.currencies) && data.currencies.length > 0
                ? data.currencies
                : DEFAULT_CURRENCIES,
            commissionRates: {
              ...DEFAULT_MARKETPLACE_SETTINGS.commissionRates,
              ...(data.commissionRates || {}),
            },
            homepageSections: {
              ...(DEFAULT_MARKETPLACE_SETTINGS.homepageSections!),
              ...(data.homepageSections || {}),
            },
            socialLinks: {
              ...(DEFAULT_MARKETPLACE_SETTINGS.socialLinks!),
              ...(data.socialLinks || {}),
            },
            aiSupport: {
              ...(DEFAULT_MARKETPLACE_SETTINGS.aiSupport!),
              ...(data.aiSupport || {}),
            },
            messageTemplates: {
              ...(DEFAULT_MARKETPLACE_SETTINGS.messageTemplates!),
              ...(data.messageTemplates || {}),
            },
          });
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, 'settings/marketplace', true);
      }
    );

    return () => {
      unsubProducts();
      unsubSellers();
      unsubReviews();
      unsubSettings();
    };
  }, []);

  // Authenticated private listeners (Admin or verified Customer/Seller)
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) {
      setOrders([]);
      setSellerOrders([]);
      setSellerPayouts([]);
      setAdminAuditLogs([]);
      setCustomers([]);
      setInquiries([]);
      setSupportConversations([]);
      setAnalyticsEvents([]);
      return;
    }

    const unsubs: Array<() => void> = [];

    if (isAdmin) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'orders'), orderBy('createdAt', 'desc')),
          (snap) => {
            setOrders(snap.docs.map((d) => ({ ...d.data(), id: d.id } as Order)));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'orders', true)
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'sellerOrders'), orderBy('createdAt', 'desc')),
          (snap) => {
            setSellerOrders(snap.docs.map((d) => ({ ...d.data(), id: d.id } as SellerOrder)));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'sellerOrders', true)
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'sellerPayouts'), orderBy('createdAt', 'desc')),
          (snap) => {
            setSellerPayouts(snap.docs.map((d) => ({ ...d.data(), id: d.id } as SellerPayout)));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'sellerPayouts', true)
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'adminAuditLogs'), orderBy('createdAt', 'desc'), limit(200)),
          (snap) => {
            setAdminAuditLogs(snap.docs.map((d) => ({ ...d.data(), id: d.id } as AdminAuditLog)));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'adminAuditLogs', true)
        )
      );
      unsubs.push(
        onSnapshot(
          collection(db, 'customers'),
          (snap) => {
            setCustomers(snap.docs.map((d) => d.data() as CustomerProfile));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'customers', true)
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'inquiries'), orderBy('createdAt', 'desc'), limit(200)),
          (snap) => {
            setInquiries(snap.docs.map((d) => ({ ...d.data(), id: d.id } as Inquiry)));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'inquiries', true)
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'analytics'), orderBy('createdAt', 'desc'), limit(500)),
          (snap) => {
            setAnalyticsEvents(snap.docs.map((d) => ({ ...d.data(), id: d.id } as AnalyticsEvent)));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'analytics', true)
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'supportConversations'), orderBy('updatedAt', 'desc'), limit(200)),
          (snap) => {
            setSupportConversations(
              snap.docs.map((d) => ({ ...d.data(), id: d.id } as SupportConversation))
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'supportConversations', true)
        )
      );
    } else {
      setAdminAuditLogs([]);
      // Customer's private orders
      unsubs.push(
        onSnapshot(
          query(
            collection(db, 'orders'),
            where('customerUid', '==', user.uid)
          ),
          (snap) => {
            const list = snap.docs.map((d) => ({ ...d.data(), id: d.id } as Order));
            list.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
            setOrders(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'orders', true)
        )
      );
      // Seller's own sellerOrders
      unsubs.push(
        onSnapshot(
          query(
            collection(db, 'sellerOrders'),
            where('sellerOwnerUid', '==', user.uid)
          ),
          (snap) => {
            const list = snap.docs.map((d) => ({ ...d.data(), id: d.id } as SellerOrder));
            list.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
            setSellerOrders(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'sellerOrders', true)
        )
      );
      // Seller's own payouts
      unsubs.push(
        onSnapshot(
          query(
            collection(db, 'sellerPayouts'),
            where('sellerOwnerUid', '==', user.uid)
          ),
          (snap) => {
            const list = snap.docs.map((d) => ({ ...d.data(), id: d.id } as SellerPayout));
            list.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
            setSellerPayouts(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'sellerPayouts', true)
        )
      );
      // Verified customer's own consented support conversations
      unsubs.push(
        onSnapshot(
          query(
            collection(db, 'supportConversations'),
            where('customerUid', '==', user.uid)
          ),
          (snap) => {
            const list = snap.docs.map((d) => ({ ...d.data(), id: d.id } as SupportConversation));
            list.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
            setSupportConversations(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'supportConversations', true)
        )
      );
    }

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authReady, user, isAdmin]);

  // Merged catalog & sellers (cloud documents override seeded baselines)
  const products = useMemo(() => {
    const map = new Map<string, Product>();
    for (const p of SEEDED_PRODUCTS) {
      map.set(p.id, p);
    }
    for (const p of cloudProducts) {
      map.set(p.id, p);
    }
    return Array.from(map.values()).sort(
      (a, b) => Date.parse(b.createdAt || '') - Date.parse(a.createdAt || '')
    );
  }, [cloudProducts]);

  const sellers = useMemo(() => {
    const map = new Map<string, Seller>();
    for (const s of SEEDED_SELLERS) {
      map.set(s.id, s);
    }
    for (const s of cloudSellers) {
      map.set(s.id, s);
    }
    return Array.from(map.values()).sort((a, b) => (a.rank || 99) - (b.rank || 99));
  }, [cloudSellers]);

  const currency = useMemo(() => {
    const activeList = settings.currencies?.filter((c) => c.enabled) || DEFAULT_CURRENCIES;
    return (
      activeList.find((c) => c.code === currencyCode) ||
      activeList.find((c) => c.code === settings.defaultCurrency) ||
      DEFAULT_CURRENCIES[0]
    );
  }, [settings, currencyCode]);

  const language = useMemo(
    () => LANGUAGES.find((l) => l.code === languageCode) || LANGUAGES[0],
    [languageCode]
  );

  const t = TRANSLATIONS[language.code];

  const formatPrice = useCallback(
    (usdAmount: number) => {
      const safe = Number.isFinite(usdAmount) ? usdAmount : 0;
      const converted = safe * (currency.rate || 1);
      const decimals = currency.code === 'PKR' ? 0 : 2;
      return `${currency.symbol}${converted.toLocaleString(undefined, {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })}`;
    },
    [currency]
  );

  const cartCount = useMemo(
    () => cart.reduce((acc, item) => acc + item.quantity, 0),
    [cart]
  );

  const cartSubtotal = useMemo(
    () =>
      cart.reduce((acc, item) => {
        const effective =
          typeof item.salePrice === 'number' && item.salePrice > 0 && item.salePrice < item.price
            ? item.salePrice
            : item.price;
        return acc + effective * item.quantity;
      }, 0),
    [cart]
  );

  const shippingCost = useMemo(() => {
    if (cart.length === 0) return 0;
    return cartSubtotal >= settings.freeShippingThreshold ? 0 : settings.standardShippingFee;
  }, [cart.length, cartSubtotal, settings.freeShippingThreshold, settings.standardShippingFee]);

  const cartTotal = useMemo(() => cartSubtotal + shippingCost, [cartSubtotal, shippingCost]);

  const trackAnalyticsEvent = useCallback(
    async (
      eventType: AnalyticsEventType,
      path: string,
      productIdOrMeta?: string | { productId?: string; orderId?: string; value?: number }
    ) => {
      const id = createClientUuid('evt');
      const meta =
        typeof productIdOrMeta === 'string'
          ? { productId: productIdOrMeta }
          : productIdOrMeta || {};
      const attr = captureUtmParams();
      const evt: AnalyticsEvent = {
        id,
        eventType,
        path: (path || '/').slice(0, 240),
        ...(meta.productId ? { productId: meta.productId.slice(0, 128) } : {}),
        ...(meta.orderId ? { orderId: meta.orderId.slice(0, 128) } : {}),
        ...(attr.utmSource ? { utmSource: attr.utmSource.slice(0, 80) } : {}),
        ...(attr.utmMedium ? { utmMedium: attr.utmMedium.slice(0, 80) } : {}),
        ...(attr.utmCampaign ? { utmCampaign: attr.utmCampaign.slice(0, 100) } : {}),
        ...(attr.referrer ? { referrer: attr.referrer.slice(0, 160) } : {}),
        ...(typeof meta.value === 'number' && Number.isFinite(meta.value) && meta.value >= 0
          ? { value: Number(meta.value.toFixed(2)) }
          : {}),
        createdAt: new Date().toISOString(),
      };

      if (eventType === 'product_view' && meta.productId) {
        trackGa4Event('view_item', {
          currency: 'USD',
          items: [{ item_id: meta.productId }],
        });
      } else if (eventType === 'add_to_cart') {
        trackGa4Event('add_to_cart', {
          currency: 'USD',
          value: meta.value || 0,
          items: meta.productId ? [{ item_id: meta.productId }] : [],
        });
      } else if (eventType === 'checkout_start') {
        trackGa4Event('begin_checkout', {
          currency: 'USD',
          value: meta.value || 0,
        });
      } else if (eventType === 'order_complete') {
        trackGa4Event('purchase', {
          transaction_id: meta.orderId,
          currency: 'USD',
          value: meta.value || 0,
        });
      }

      try {
        await setDoc(doc(db, 'analytics', id), evt);
      } catch {
        // Non-blocking telemetry
      }
    },
    []
  );

  const addToCart = useCallback(
    (product: Product, quantity = 1, size?: string, color?: string) => {
      const qty = Math.max(1, Math.floor(quantity));
      const selectedSize = size || product.sizes?.[0] || 'M';
      const selectedColor = color || product.colors?.[0] || 'Black';
      const effectivePrice =
        typeof product.salePrice === 'number' && product.salePrice > 0 && product.salePrice < product.price
          ? product.salePrice
          : product.price;

      setCart((prev) => {
        const existingIndex = prev.findIndex(
          (i) =>
            i.productId === product.id &&
            i.selectedSize === selectedSize &&
            i.selectedColor === selectedColor
        );
        if (existingIndex > -1) {
          const updated = [...prev];
          updated[existingIndex] = {
            ...updated[existingIndex],
            quantity: updated[existingIndex].quantity + qty,
          };
          return updated;
        }
        return [
          ...prev,
          {
            productId: product.id,
            name: product.name,
            image: product.image,
            price: product.price,
            salePrice: product.salePrice,
            selectedSize,
            selectedColor,
            quantity: qty,
            sellerId: product.sellerId,
            sellerOwnerUid: product.sellerOwnerUid,
            sellerName: product.sellerName || 'W LORD MARKET',
            category: product.category,
          },
        ];
      });

      void trackAnalyticsEvent('add_to_cart', `/products/${product.id}`, {
        productId: product.id,
        value: Number((effectivePrice * qty).toFixed(2)),
      });
    },
    [trackAnalyticsEvent]
  );

  const updateCartQuantity = useCallback(
    (productId: string, selectedSize: string, selectedColor: string, quantity: number) => {
      if (quantity <= 0) {
        setCart((prev) =>
          prev.filter(
            (i) =>
              !(
                i.productId === productId &&
                i.selectedSize === selectedSize &&
                i.selectedColor === selectedColor
              )
          )
        );
        return;
      }
      setCart((prev) =>
        prev.map((i) =>
          i.productId === productId &&
          i.selectedSize === selectedSize &&
          i.selectedColor === selectedColor
            ? { ...i, quantity: Math.floor(quantity) }
            : i
        )
      );
    },
    []
  );

  const updateCartOptions = useCallback(
    (
      productId: string,
      oldSize: string,
      oldColor: string,
      newSize: string,
      newColor: string
    ) => {
      setCart((prev) =>
        prev.map((i) =>
          i.productId === productId &&
          i.selectedSize === oldSize &&
          i.selectedColor === oldColor
            ? { ...i, selectedSize: newSize, selectedColor: newColor }
            : i
        )
      );
    },
    []
  );

  const removeFromCart = useCallback(
    (productId: string, selectedSize: string, selectedColor: string) => {
      setCart((prev) =>
        prev.filter(
          (i) =>
            !(
              i.productId === productId &&
              i.selectedSize === selectedSize &&
              i.selectedColor === selectedColor
            )
        )
      );
    },
    []
  );

  const clearCart = useCallback(() => setCart([]), []);

  const searchProducts = useCallback(
    (queryTerm: string, categoryFilter = 'all') => {
      const cat = categoryFilter.trim().toLowerCase();
      const rawQuery = queryTerm.trim().toLowerCase();

      const activeProducts = products.filter((p) => isProductPubliclyVisible(p, sellers));

      let pool = activeProducts;
      if (cat && cat !== 'all') {
        const normalizedCat = normalizeCategorySlug(cat);
        pool = pool.filter(
          (p) =>
            p.category.toLowerCase() === cat ||
            normalizeCategorySlug(p.category) === normalizedCat ||
            (p.subcategory || '').toLowerCase() === cat
        );
      }

      if (!rawQuery) return pool;

      const tokens = rawQuery
        .replace(/t[\s-_]*shirt(s)?/g, 'tshirt')
        .split(/[\s,]+/)
        .filter(Boolean);

      return pool.filter((p) => {
        const sellerMeta = sellers.find((s) => s.id === p.sellerId);
        const wholesaleHint =
          (p.wholesalePrice && p.wholesalePrice > 0) ||
          (p.minOrderQty && p.minOrderQty > 1) ||
          p.category === 'custom'
            ? 'wholesale bulk moq manufacturer'
            : '';
        const haystack = [
          p.name,
          p.category,
          p.subcategory || '',
          p.description || '',
          p.material || '',
          p.specifications || '',
          p.customizationOptions || '',
          p.sellerName || '',
          sellerMeta?.shopName || '',
          sellerMeta?.businessType || '',
          sellerMeta?.country || '',
          sellerMeta?.city || '',
          wholesaleHint,
          p.sku || '',
          ...(p.tags || []),
        ]
          .join(' ')
          .toLowerCase()
          .replace(/t[\s-_]*shirt(s)?/g, 'tshirt');

        return tokens.every((tok) => {
          if (tok === 'jacket' || tok === 'jackets' || tok === 'puffer' || tok === 'coat') {
            return (
              p.category === 'jackets' ||
              haystack.includes('jacket') ||
              haystack.includes('bomber') ||
              haystack.includes('leather') ||
              haystack.includes('puffer')
            );
          }
          if (tok === 'hoodie' || tok === 'hoodies') {
            return p.category === 'hoodies' || haystack.includes('hoodie');
          }
          if (tok === 'tshirt' || tok === 'tshirts' || tok === 'shirt' || tok === 'tee' || tok === 'polo') {
            return p.category === 'tshirts' || haystack.includes('tshirt') || haystack.includes('shirt') || haystack.includes('polo');
          }
          if (tok === 'tracksuit' || tok === 'tracksuits') {
            return p.category === 'tracksuits' || haystack.includes('tracksuit');
          }
          if (tok === 'shoe' || tok === 'shoes' || tok === 'sneaker' || tok === 'sneakers' || tok === 'boot' || tok === 'boots') {
            return p.category === 'footwear' || haystack.includes('sneaker') || haystack.includes('boot');
          }
          if (tok === 'sweater' || tok === 'sweaters' || tok === 'wool' || tok === 'knitwear' || tok === 'blazer') {
            return p.category === 'knitwear' || haystack.includes(tok);
          }
          if (tok === 'bag' || tok === 'bags' || tok === 'backpack' || tok === 'backpacks') {
            return p.category === 'bags' || haystack.includes('backpack');
          }
          if (tok === 'jogger' || tok === 'joggers' || tok === 'yoga' || tok === 'leggings' || tok === 'tank' || tok === 'bra') {
            return p.category === 'activewear' || haystack.includes(tok);
          }
          if (tok === 'football') {
            return p.category === 'football' || haystack.includes('football');
          }
          if (tok === 'cap' || tok === 'caps') {
            return p.category === 'caps' || haystack.includes('cap');
          }
          return haystack.includes(tok);
        });
      });
    },
    [products, sellers]
  );

  const getCommissionRateForSeller = useCallback(
    (sellerId: string): number => {
      const seller = sellers.find((s) => s.id === sellerId);
      return getEffectiveCommissionRate(seller, settings.commissionRates);
    },
    [sellers, settings.commissionRates]
  );

  const getSellerFinancials = useCallback(
    (sellerId: string): SellerFinancialSummary => {
      return summarizeSellerFinancials(sellerId, sellerOrders, sellerPayouts);
    },
    [sellerOrders, sellerPayouts]
  );

  const placeOrder = useCallback(
    async (input: CheckoutInput) => {
      if (cart.length === 0) {
        throw new Error('Your shopping cart is empty.');
      }
      for (const item of cart) {
        const prod = products.find((p) => p.id === item.productId);
        if (prod) {
          if (prod.stock <= 0) {
            throw new Error(`"${item.name}" is out of stock.`);
          }
          if (item.quantity > prod.stock) {
            throw new Error(`Only ${prod.stock} unit(s) available for "${item.name}".`);
          }
        }
      }
      const orderId = createClientUuid('ord');
      const orderNumber = `WLM-${Date.now().toString(36).toUpperCase().slice(-5)}${Math.random()
        .toString(36)
        .toUpperCase()
        .slice(2, 5)}`;
      const now = new Date().toISOString();

      const itemsPayload = cart.map((item) => ({
        productId: item.productId,
        name: item.name,
        image: item.image,
        unitPrice:
          typeof item.salePrice === 'number' && item.salePrice > 0 && item.salePrice < item.price
            ? item.salePrice
            : item.price,
        quantity: item.quantity,
        selectedSize: item.selectedSize,
        selectedColor: item.selectedColor,
        sellerId: item.sellerId || 'wlord-official',
        sellerOwnerUid: item.sellerOwnerUid || 'wlord-official',
        sellerName: item.sellerName || 'W LORD MARKET Official',
      }));

      const subtotal = Number(cartSubtotal.toFixed(2));
      const shipping = Number(shippingCost.toFixed(2));
      const total = Number((subtotal + shipping).toFixed(2));

      const baseOrder: Order = {
        id: orderId,
        orderNumber,
        customerUid: user && user.emailVerified ? user.uid : '',
        customerName: input.customerName.trim().slice(0, 120),
        customerEmail: input.customerEmail.trim().slice(0, 160),
        customerPhone: input.customerPhone.trim().slice(0, 40),
        country: input.country.trim().slice(0, 80),
        city: input.city.trim().slice(0, 80),
        address: input.address.trim().slice(0, 300),
        postalCode: input.postalCode.trim().slice(0, 32),
        items: itemsPayload,
        subtotal,
        shippingCost: shipping,
        total,
        currencyCode: 'USD',
        orderStatus: 'Order Received',
        paymentStatus: 'Awaiting Review',
        createdAt: now,
        updatedAt: now,
      };

      const notif = await dispatchOrderNotifications(baseOrder, settings.supportWhatsapp, settings);
      const orderDoc: Order = {
        ...baseOrder,
        emailNotificationStatus: notif.emailNotificationStatus.slice(0, 200),
        whatsappNotificationStatus: notif.whatsappNotificationStatus.slice(0, 200),
      };

      const emailHash = await sha256Hex(input.customerEmail);
      const trackingDoc: OrderTracking = {
        orderNumber,
        emailHash,
        orderStatus: 'Order Received',
        paymentStatus: 'Awaiting Review',
        itemCount: itemsPayload.reduce((acc, i) => acc + i.quantity, 0),
        total,
        currencyCode: 'USD',
        destinationSummary: `${input.city.trim()}, ${input.country.trim()}`.slice(0, 160),
        updatedAt: now,
      };

      // Group items per seller to create PII-isolated /sellerOrders splits
      const sellerBuckets = new Map<string, typeof itemsPayload>();
      for (const item of itemsPayload) {
        const key = item.sellerId || 'wlord-official';
        const existing = sellerBuckets.get(key) || [];
        existing.push(item);
        sellerBuckets.set(key, existing);
      }

      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'orders', orderId), orderDoc);
        batch.set(doc(db, 'orderTracking', orderNumber), trackingDoc);

        sellerBuckets.forEach((bucketItems, sellerId) => {
          const splitId = `${orderId}_${sanitizeId(sellerId)}`.slice(0, 120);
          const grossAmount = Number(
            bucketItems
              .reduce((sum, i) => sum + i.unitPrice * i.quantity, 0)
              .toFixed(2)
          );
          const rate = getCommissionRateForSeller(sellerId);
          const breakdown = calculateOrderCommissionBreakdown({
            grossSale: grossAmount,
            commissionRate: rate,
            refundAdjustment: 0,
          });
          const sellerOwnerUid = bucketItems[0]?.sellerOwnerUid || 'wlord-official';

          const sellerOrderDoc: SellerOrder = {
            id: splitId,
            orderId,
            orderNumber,
            sellerId,
            sellerOwnerUid,
            customerName: orderDoc.customerName,
            shippingCountry: orderDoc.country,
            shippingCity: orderDoc.city,
            items: bucketItems,
            grossAmount: breakdown.grossSale,
            commissionRate: breakdown.commissionRate,
            commissionAmount: breakdown.marketplaceCommission,
            refundAdjustment: 0,
            sellerEarnings: breakdown.netSellerEarnings,
            adminEarnings: breakdown.netAdminEarnings,
            orderStatus: 'Order Received',
            paymentStatus: 'Awaiting Review',
            sellerPreparationConfirmed: false,
            createdAt: now,
            updatedAt: now,
          };
          batch.set(doc(db, 'sellerOrders', splitId), sellerOrderDoc);
        });

        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `orders/${orderId}`);
      }

      clearCart();
      void trackAnalyticsEvent('order_complete', '/cart', {
        orderId: orderDoc.orderNumber,
        value: total,
      });
      return { order: orderDoc, whatsappShareUrl: notif.whatsappShareUrl };
    },
    [cart, products, cartSubtotal, shippingCost, user, settings.supportWhatsapp, getCommissionRateForSeller, clearCart, trackAnalyticsEvent]
  );

  const trackOrderByNumberAndEmail = useCallback(
    async (orderNumber: string, email: string): Promise<OrderTracking | null> => {
      const cleanNumber = orderNumber.trim().toUpperCase();
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanNumber || !cleanEmail) return null;

      try {
        const snap = await getDoc(doc(db, 'orderTracking', cleanNumber));
        if (!snap.exists()) return null;
        const data = snap.data() as OrderTracking;
        const hash = await sha256Hex(cleanEmail);
        if (data.emailHash !== hash) {
          return null;
        }
        return data;
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `orderTracking/${cleanNumber}`);
        return null;
      }
    },
    []
  );

  const saveCustomerProfile = useCallback(
    async (profile: Omit<CustomerProfile, 'uid' | 'updatedAt'>): Promise<CustomerProfile> => {
      if (!user || !user.emailVerified) {
        throw new Error('Please sign in with Google first.');
      }
      const payload: CustomerProfile = {
        uid: user.uid,
        fullName: profile.fullName.trim().slice(0, 120),
        email: (profile.email || user.email || '').trim().slice(0, 160),
        phone: (profile.phone || '').trim().slice(0, 40),
        country: (profile.country || '').trim().slice(0, 80),
        city: (profile.city || '').trim().slice(0, 80),
        address: (profile.address || '').trim().slice(0, 300),
        postalCode: (profile.postalCode || '').trim().slice(0, 32),
        preferredLanguage: languageCode,
        preferredCurrency: currencyCode,
        updatedAt: new Date().toISOString(),
      };
      try {
        await setDoc(doc(db, 'customers', user.uid), payload);
        return payload;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `customers/${user.uid}`);
        throw err;
      }
    },
    [user, languageCode, currencyCode]
  );

  const submitReview = useCallback(
    async (productId: string, rating: number, comment: string) => {
      if (!user || !user.emailVerified) {
        throw new Error('Please sign in with Google to submit a review.');
      }
      const id = createClientUuid('rev');
      const hasPurchased = orders.some(
        (o) =>
          o.customerUid === user.uid &&
          o.items.some((i) => i.productId === productId)
      );
      const review: Review = {
        id,
        productId,
        authorUid: user.uid,
        authorName: (user.displayName || user.email?.split('@')[0] || 'Verified Buyer').slice(0, 80),
        rating: Math.min(5, Math.max(1, Math.round(rating))),
        comment: comment.trim().slice(0, 1000),
        verifiedPurchase: hasPurchased,
        createdAt: new Date().toISOString(),
      };
      try {
        await setDoc(doc(db, 'reviews', id), review);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `reviews/${id}`);
      }
    },
    [user, orders]
  );

  const submitInquiry = useCallback(async (data: Omit<Inquiry, 'id' | 'createdAt'>) => {
    const id = createClientUuid('inq');
    const verifiedUid = user && user.emailVerified ? user.uid : '';
    const docData: Inquiry = {
      id,
      type: data.type,
      ...(verifiedUid ? { customerUid: verifiedUid } : {}),
      ...(data.sellerId ? { sellerId: sanitizeId(data.sellerId) } : {}),
      ...(data.sellerName ? { sellerName: data.sellerName.trim().slice(0, 120) } : {}),
      ...(data.targetProductId ? { targetProductId: sanitizeId(data.targetProductId) } : {}),
      email: data.email.trim().slice(0, 160),
      ...(data.name ? { name: data.name.trim().slice(0, 120) } : {}),
      ...(data.country ? { country: data.country.trim().slice(0, 80) } : {}),
      ...(data.productType ? { productType: data.productType.trim().slice(0, 100) } : {}),
      ...(data.quantity ? { quantity: data.quantity.trim().slice(0, 64) } : {}),
      ...(data.sizeRequirements ? { sizeRequirements: data.sizeRequirements.trim().slice(0, 240) } : {}),
      ...(data.customizationDetails
        ? { customizationDetails: data.customizationDetails.trim().slice(0, 500) }
        : {}),
      ...(typeof data.consentMarketing === 'boolean'
        ? { consentMarketing: data.consentMarketing }
        : {}),
      ...(data.subject ? { subject: data.subject.trim().slice(0, 200) } : {}),
      ...(data.message ? { message: data.message.trim().slice(0, 2000) } : {}),
      ...(data.relatedOrderNumber
        ? { relatedOrderNumber: data.relatedOrderNumber.trim().slice(0, 40) }
        : {}),
      ...(data.conversationId ? { conversationId: sanitizeId(data.conversationId) } : {}),
      ...(data.type === 'support' ? { supportStatus: 'open' as SupportTicketStatus } : {}),
      createdAt: new Date().toISOString(),
    };
    try {
      await setDoc(doc(db, 'inquiries', id), docData);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `inquiries/${id}`);
    }
  }, [user]);

  const logAdminAction = useCallback(
    async (payload: Omit<AdminAuditLog, 'id' | 'actorUid' | 'actorEmail' | 'createdAt'>) => {
      if (!isAdmin || !user) return;
      const id = createClientUuid('log');
      const entry: AdminAuditLog = {
        id,
        action: payload.action.trim().slice(0, 120),
        targetType: payload.targetType,
        targetId: payload.targetId.trim().slice(0, 128),
        ...(payload.targetLabel ? { targetLabel: payload.targetLabel.trim().slice(0, 160) } : {}),
        ...(payload.details ? { details: payload.details.trim().slice(0, 1000) } : {}),
        actorUid: user.uid,
        actorEmail: (user.email || 'ukusa2439@gmail.com').slice(0, 160),
        createdAt: new Date().toISOString(),
      };
      try {
        await setDoc(doc(db, 'adminAuditLogs', id), entry);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `adminAuditLogs/${id}`, true);
      }
    },
    [isAdmin, user]
  );

  const registerSeller = useCallback(
    async (payload: RegisterSellerInput): Promise<Seller> => {
      if (!user || !user.emailVerified) {
        throw new Error('Please sign in with Google to register a seller store.');
      }
      const cleanShowName = sanitizeShowName(payload.showName || payload.shopName);
      if (cleanShowName.length < 2) {
        throw new Error('Store handle must contain at least 2 alphanumeric characters.');
      }
      const sellerId = sanitizeId(cleanShowName) || createClientUuid('sel');
      const now = new Date().toISOString();
      const safeWebsite = payload.websiteUrl ? sanitizeSafeUrl(payload.websiteUrl, false) : '';
      const safeLogo = payload.logoUrl ? sanitizeSafeUrl(payload.logoUrl, false) : '';
      const safeDocUrl = payload.businessDocumentUrl
        ? sanitizeSafeUrl(payload.businessDocumentUrl, false)
        : '';

      const publicDoc: Seller = {
        id: sellerId,
        ownerUid: user.uid,
        shopName: payload.shopName.trim().slice(0, 100),
        showName: cleanShowName,
        fullName: payload.fullName.trim().slice(0, 120),
        businessType: payload.businessType.trim().slice(0, 64),
        country: payload.country.trim().slice(0, 80),
        city: payload.city.trim().slice(0, 80),
        ...(payload.description?.trim()
          ? { description: payload.description.trim().slice(0, 2000) }
          : {}),
        ...(Array.isArray(payload.productCategories) && payload.productCategories.length > 0
          ? { productCategories: payload.productCategories.slice(0, 20) }
          : {}),
        ...(safeWebsite ? { websiteUrl: safeWebsite.slice(0, 300) } : {}),
        ...(payload.businessExperience?.trim()
          ? { businessExperience: payload.businessExperience.trim().slice(0, 200) }
          : {}),
        ...(safeLogo ? { logoUrl: safeLogo.slice(0, 1000) } : {}),
        ...(typeof payload.minOrderQtyDefault === 'number' && payload.minOrderQtyDefault >= 1
          ? { minOrderQtyDefault: Math.floor(payload.minOrderQtyDefault) }
          : {}),
        ...(typeof payload.customManufacturingOffered === 'boolean'
          ? { customManufacturingOffered: payload.customManufacturingOffered }
          : {}),
        ...(payload.customizationCapabilities?.trim()
          ? { customizationCapabilities: payload.customizationCapabilities.trim().slice(0, 1000) }
          : {}),
        status: 'pending',
        tier: 'standard',
        isGoldSeller: false,
        rank: 50,
        totalSales: 0,
        totalRevenue: 0,
        allowCustomerEmailView: false,
        lastActiveAt: now,
        createdAt: now,
        updatedAt: now,
      };

      const privateDoc: SellerPrivate = {
        sellerId,
        ownerUid: user.uid,
        email: (user.email || '').slice(0, 160),
        whatsapp: payload.whatsapp.trim().slice(0, 40),
        contactNumber: payload.contactNumber.trim().slice(0, 40),
        paymentDetails: payload.paymentDetails.trim().slice(0, 500),
        ...(safeDocUrl ? { businessDocumentUrl: safeDocUrl.slice(0, 1000) } : {}),
        ...(payload.businessDocumentNote?.trim()
          ? { businessDocumentNote: payload.businessDocumentNote.trim().slice(0, 500) }
          : {}),
        updatedAt: now,
      };

      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'sellers', sellerId), publicDoc);
        batch.set(doc(db, 'sellers', sellerId, 'private', 'contact'), privateDoc);
        await batch.commit();
        return publicDoc;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `sellers/${sellerId}`);
        throw err;
      }
    },
    [user]
  );

  const getSellerPrivateContact = useCallback(async (sellerId: string) => {
    try {
      const snap = await getDoc(doc(db, 'sellers', sellerId, 'private', 'contact'));
      return snap.exists() ? (snap.data() as SellerPrivate) : null;
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `sellers/${sellerId}/private/contact`, true);
      return null;
    }
  }, []);

  const updateSellerProfile = useCallback(
    async (
      sellerId: string,
      publicUpdates: Partial<Seller>,
      privateUpdates?: Partial<SellerPrivate>
    ) => {
      const now = new Date().toISOString();
      const safePublic: Partial<Seller> = { ...publicUpdates };
      if (typeof safePublic.websiteUrl === 'string') {
        safePublic.websiteUrl = safePublic.websiteUrl.trim()
          ? sanitizeSafeUrl(safePublic.websiteUrl, false).slice(0, 300)
          : '';
      }
      if (typeof safePublic.logoUrl === 'string') {
        safePublic.logoUrl = safePublic.logoUrl.trim()
          ? sanitizeSafeUrl(safePublic.logoUrl, false).slice(0, 1000)
          : '';
      }
      // Prevent self-escalation of restricted seller fields
      delete safePublic.status;
      delete safePublic.tier;
      delete safePublic.isGoldSeller;
      delete safePublic.customCommissionRate;
      delete safePublic.allowCustomerEmailView;
      delete safePublic.rank;

      const safePrivate: Partial<SellerPrivate> | undefined = privateUpdates
        ? { ...privateUpdates }
        : undefined;
      if (safePrivate && typeof safePrivate.businessDocumentUrl === 'string') {
        safePrivate.businessDocumentUrl = safePrivate.businessDocumentUrl.trim()
          ? sanitizeSafeUrl(safePrivate.businessDocumentUrl, false).slice(0, 1000)
          : '';
      }

      try {
        if (Object.keys(safePublic).length > 0) {
          await updateDoc(doc(db, 'sellers', sellerId), {
            ...safePublic,
            lastActiveAt: now,
            updatedAt: now,
          });
        }
        if (safePrivate && Object.keys(safePrivate).length > 0) {
          await setDoc(
            doc(db, 'sellers', sellerId, 'private', 'contact'),
            {
              sellerId,
              ownerUid: user?.uid || '',
              email: user?.email || '',
              ...safePrivate,
              updatedAt: now,
            },
            { merge: true }
          );
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `sellers/${sellerId}`);
      }
    },
    [user]
  );

  const touchSellerLastActive = useCallback(async (sellerId: string) => {
    const cleanId = sanitizeId(sellerId);
    if (!cleanId) return;
    const now = new Date().toISOString();
    try {
      await updateDoc(doc(db, 'sellers', cleanId), {
        lastActiveAt: now,
        updatedAt: now,
      });
    } catch {
      // Non-blocking activity touch
    }
  }, []);

  const addOrUpdateProduct = useCallback(
    async (
      payload: Omit<Product, 'id' | 'createdAt'> & { id?: string }
    ): Promise<Product> => {
      const id = payload.id ? sanitizeId(payload.id) : createClientUuid('prod');
      const existing = products.find((p) => p.id === id);
      const now = new Date().toISOString();

      const cleanName = payload.name.trim().slice(0, 160);
      if (cleanName.length < 2) {
        throw new Error('Product name must be at least 2 characters.');
      }

      const imagesClean = (payload.images || [])
        .map((u) => sanitizeSafeUrl(u, true))
        .filter((u) => u.length > 0)
        .slice(0, 40);
      const safePrimary = sanitizeSafeUrl(payload.image, true);
      const mainImage = (safePrimary || imagesClean[0] || '').trim().slice(0, 1000);
      if (!mainImage) {
        throw new Error('Please provide at least one valid https:// or http:// image URL.');
      }

      const policyRequiresReview = settings.productApprovalPolicy !== 'auto_approve_active';
      let resolvedApproval: ProductApprovalStatus;
      if (isAdmin) {
        resolvedApproval = payload.approvalStatus || existing?.approvalStatus || 'approved';
      } else if (existing) {
        resolvedApproval =
          existing.approvalStatus === 'rejected'
            ? 'pending'
            : existing.approvalStatus || (policyRequiresReview ? 'pending' : 'approved');
      } else {
        resolvedApproval = policyRequiresReview ? 'pending' : 'approved';
      }

      const finalProduct: Product = {
        id,
        name: cleanName,
        description: (payload.description || '').trim().slice(0, 4000),
        image: mainImage,
        images: imagesClean.length > 0 ? imagesClean : [mainImage],
        category: normalizeCategorySlug(payload.category),
        subcategory: (payload.subcategory || '').trim().slice(0, 64),
        price: Math.max(0, Number(payload.price) || 0),
        ...(typeof payload.salePrice === 'number' && payload.salePrice > 0
          ? { salePrice: Number(payload.salePrice) }
          : {}),
        ...(typeof payload.wholesalePrice === 'number' && payload.wholesalePrice > 0
          ? { wholesalePrice: Number(payload.wholesalePrice) }
          : {}),
        ...(typeof payload.minOrderQty === 'number' && payload.minOrderQty >= 1
          ? { minOrderQty: Math.floor(payload.minOrderQty) }
          : {}),
        sizes: (payload.sizes || ['S', 'M', 'L', 'XL']).slice(0, 20),
        colors: (payload.colors || ['Black', 'White']).slice(0, 20),
        material: (payload.material || '').trim().slice(0, 240),
        specifications: (payload.specifications || '').trim().slice(0, 2000),
        ...(payload.customizationOptions?.trim()
          ? { customizationOptions: payload.customizationOptions.trim().slice(0, 1000) }
          : {}),
        stock: Math.max(0, Math.floor(Number(payload.stock) || 0)),
        sku: (payload.sku || `WL-${id.slice(-6).toUpperCase()}`).trim().slice(0, 64),
        sellerId: payload.sellerId,
        sellerOwnerUid: payload.sellerOwnerUid,
        sellerName: (payload.sellerName || '').slice(0, 120),
        status: payload.status || 'active',
        approvalStatus: resolvedApproval,
        featured: isAdmin ? Boolean(payload.featured) : existing?.featured || false,
        isTrending: Boolean(payload.isTrending),
        isNewArrival: Boolean(payload.isNewArrival),
        isBestSeller: Boolean(payload.isBestSeller),
        isGoldSeller: isAdmin ? Boolean(payload.isGoldSeller) : existing?.isGoldSeller || false,
        views: existing?.views || payload.views || 0,
        rating: existing?.rating || payload.rating || 5,
        ratingCount: existing?.ratingCount || payload.ratingCount || 0,
        seoTitle: (payload.seoTitle || '').slice(0, 160),
        seoDescription: (payload.seoDescription || '').slice(0, 320),
        tags: (payload.tags || []).slice(0, 20),
        createdAt: existing?.createdAt || now,
        updatedAt: now,
      };

      try {
        await setDoc(doc(db, 'products', id), finalProduct);
        if (!isAdmin && payload.sellerId) {
          void touchSellerLastActive(payload.sellerId);
        }
        return finalProduct;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `products/${id}`);
        throw err;
      }
    },
    [products, isAdmin, settings.productApprovalPolicy, touchSellerLastActive]
  );

  const approveOrRejectProductAdmin = useCallback(
    async (
      productId: string,
      approvalStatus: ProductApprovalStatus,
      options?: { featured?: boolean; isGoldSeller?: boolean }
    ) => {
      if (!isAdmin) throw new Error('Admin privileges required.');
      const cleanId = sanitizeId(productId);
      const target = products.find((p) => p.id === cleanId);
      const now = new Date().toISOString();
      try {
        await updateDoc(doc(db, 'products', cleanId), {
          approvalStatus,
          ...(typeof options?.featured === 'boolean' ? { featured: options.featured } : {}),
          ...(typeof options?.isGoldSeller === 'boolean'
            ? { isGoldSeller: options.isGoldSeller }
            : {}),
          updatedAt: now,
        });
        await logAdminAction({
          action: `product_${approvalStatus}`,
          targetType: 'product',
          targetId: cleanId,
          targetLabel: target?.name || cleanId,
          details: `Product approvalStatus set to ${approvalStatus}`,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `products/${cleanId}`);
      }
    },
    [isAdmin, products, logAdminAction]
  );

  const deleteProduct = useCallback(async (productId: string) => {
    try {
      await deleteDoc(doc(db, 'products', productId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `products/${productId}`);
    }
  }, []);

  const seedCatalogToCloud = useCallback(async () => {
    if (!isAdmin) throw new Error('Only Administrators can seed cloud catalog.');
    try {
      const operations: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
      SEEDED_SELLERS.forEach((s) => {
        operations.push((b) => b.set(doc(db, 'sellers', s.id), s, { merge: true }));
      });
      SEEDED_PRODUCTS.forEach((p) => {
        operations.push((b) => b.set(doc(db, 'products', p.id), p, { merge: true }));
      });
      operations.push((b) =>
        b.set(doc(db, 'settings', 'marketplace'), settings, { merge: true })
      );

      const CHUNK_SIZE = 400;
      for (let i = 0; i < operations.length; i += CHUNK_SIZE) {
        const batch = writeBatch(db);
        const slice = operations.slice(i, i + CHUNK_SIZE);
        slice.forEach((applyOp) => applyOp(batch));
        await batch.commit();
      }
      return SEEDED_PRODUCTS.length;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'products/seed');
      throw err;
    }
  }, [isAdmin, settings]);

  const updateOrderAdmin = useCallback(
    async (orderId: string, updates: Partial<Order>) => {
      if (!isAdmin) throw new Error('Admin privileges required.');
      const now = new Date().toISOString();
      const targetOrder = orders.find((o) => o.id === orderId);
      const safeUpdates: Partial<Order> = { ...updates };
      if (typeof safeUpdates.paymentLink === 'string') {
        const trimmedLink = safeUpdates.paymentLink.trim();
        safeUpdates.paymentLink = trimmedLink ? sanitizeSafeUrl(trimmedLink) : '';
      }
      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'orders', orderId), { ...safeUpdates, updatedAt: now });

        if (targetOrder && (safeUpdates.orderStatus || safeUpdates.paymentStatus)) {
          const trackingRef = doc(db, 'orderTracking', targetOrder.orderNumber);
          const trackingSnap = await getDoc(trackingRef);
          if (trackingSnap.exists()) {
            batch.update(trackingRef, {
              ...(safeUpdates.orderStatus ? { orderStatus: safeUpdates.orderStatus } : {}),
              ...(safeUpdates.paymentStatus ? { paymentStatus: safeUpdates.paymentStatus } : {}),
              updatedAt: now,
            });
          }

          const splits = sellerOrders.filter((so) => so.orderId === orderId);
          for (const so of splits) {
            const splitRef = doc(db, 'sellerOrders', so.id);
            const splitSnap = await getDoc(splitRef);
            if (splitSnap.exists()) {
              batch.update(splitRef, {
                ...(safeUpdates.orderStatus ? { orderStatus: safeUpdates.orderStatus } : {}),
                ...(safeUpdates.paymentStatus ? { paymentStatus: safeUpdates.paymentStatus } : {}),
                updatedAt: now,
              });
            }
          }
        }
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
      }
    },
    [isAdmin, orders, sellerOrders]
  );

  const deleteOrderAdmin = useCallback(
    async (orderId: string) => {
      if (!isAdmin) throw new Error('Admin privileges required.');
      const targetOrder = orders.find((o) => o.id === orderId);
      try {
        const batch = writeBatch(db);
        batch.delete(doc(db, 'orders', orderId));
        if (targetOrder) {
          batch.delete(doc(db, 'orderTracking', targetOrder.orderNumber));
        }
        sellerOrders
          .filter((so) => so.orderId === orderId)
          .forEach((so) => {
            batch.delete(doc(db, 'sellerOrders', so.id));
          });
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `orders/${orderId}`);
      }
    },
    [isAdmin, orders, sellerOrders]
  );

  const updateSellerAdmin = useCallback(
    async (sellerId: string, updates: Partial<Seller>) => {
      if (!isAdmin) throw new Error('Admin privileges required.');
      const target = sellers.find((s) => s.id === sellerId);
      const now = new Date().toISOString();
      try {
        const merged: Seller = {
          ...(target || {
            id: sellerId,
            ownerUid: sellerId,
            shopName: sellerId,
            showName: sellerId,
            status: 'active' as SellerStatus,
            tier: 'standard' as SellerTier,
            isGoldSeller: false,
            createdAt: now,
          }),
          ...updates,
          updatedAt: now,
        };
        await setDoc(doc(db, 'sellers', sellerId), merged, { merge: true });
        await logAdminAction({
          action: updates.status
            ? `seller_status_${updates.status}`
            : updates.tier
            ? `seller_tier_${updates.tier}`
            : 'seller_updated',
          targetType: 'seller',
          targetId: sellerId,
          targetLabel: merged.shopName,
          details: Object.keys(updates).join(', '),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `sellers/${sellerId}`);
      }
    },
    [isAdmin, sellers, logAdminAction]
  );

  const deleteSellerAdmin = useCallback(
    async (sellerId: string) => {
      if (!isAdmin) throw new Error('Admin privileges required.');
      const target = sellers.find((s) => s.id === sellerId);
      try {
        await deleteDoc(doc(db, 'sellers', sellerId));
        await logAdminAction({
          action: 'seller_deleted',
          targetType: 'seller',
          targetId: sellerId,
          targetLabel: target?.shopName || sellerId,
          details: 'Seller storefront removed while preserving historical orders and payouts.',
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `sellers/${sellerId}`);
      }
    },
    [isAdmin, sellers, logAdminAction]
  );

  const recordSellerPayoutAdmin = useCallback(
    async (payload: {
      seller: Seller;
      amount: number;
      method: string;
      reference?: string;
      note?: string;
      status?: 'Pending' | 'Paid';
    }) => {
      if (!isAdmin) throw new Error('Admin privileges required.');
      const id = createClientUuid('pay');
      const now = new Date().toISOString();
      const status = payload.status || 'Paid';
      const payout: SellerPayout = {
        id,
        sellerId: payload.seller.id,
        sellerOwnerUid: payload.seller.ownerUid,
        sellerName: payload.seller.shopName,
        amount: Number(payload.amount),
        method: payload.method.trim().slice(0, 80),
        reference: (payload.reference || '').trim().slice(0, 120),
        status,
        note: (payload.note || '').trim().slice(0, 500),
        createdAt: now,
        updatedAt: now,
      };
      try {
        await setDoc(doc(db, 'sellerPayouts', id), payout);
        await logAdminAction({
          action: `payout_recorded_${status.toLowerCase()}`,
          targetType: 'payout',
          targetId: id,
          targetLabel: payload.seller.shopName,
          details: `$${Number(payload.amount).toFixed(2)} via ${payout.method}`,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `sellerPayouts/${id}`);
      }
    },
    [isAdmin, logAdminAction]
  );

  const updateSellerPayoutStatusAdmin = useCallback(
    async (
      payoutId: string,
      status: 'Pending' | 'Paid' | 'Reversed',
      reference?: string,
      note?: string
    ) => {
      if (!isAdmin) throw new Error('Admin privileges required.');
      const cleanId = sanitizeId(payoutId);
      const target = sellerPayouts.find((p) => p.id === cleanId);
      const now = new Date().toISOString();
      try {
        await updateDoc(doc(db, 'sellerPayouts', cleanId), {
          status,
          ...(typeof reference === 'string' ? { reference: reference.trim().slice(0, 120) } : {}),
          ...(typeof note === 'string' ? { note: note.trim().slice(0, 500) } : {}),
          updatedAt: now,
        });
        await logAdminAction({
          action: `payout_status_${status.toLowerCase()}`,
          targetType: 'payout',
          targetId: cleanId,
          targetLabel: target?.sellerName || cleanId,
          details: `Amount $${Number(target?.amount || 0).toFixed(2)} marked ${status}`,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `sellerPayouts/${cleanId}`);
      }
    },
    [isAdmin, sellerPayouts, logAdminAction]
  );

  const updateSellerOrderStatus = useCallback(
    async (
      sellerOrderId: string,
      orderStatus: OrderStatus,
      options?: { sellerPreparationConfirmed?: boolean }
    ) => {
      const allowedSellerStatuses: OrderStatus[] = [
        'Order Received',
        'Confirmed',
        'Processing',
        'Shipped',
      ];
      const safeStatus =
        isAdmin || allowedSellerStatuses.includes(orderStatus)
          ? orderStatus
          : 'Processing';
      const now = new Date().toISOString();
      try {
        await updateDoc(doc(db, 'sellerOrders', sellerOrderId), {
          orderStatus: safeStatus,
          ...(typeof options?.sellerPreparationConfirmed === 'boolean'
            ? { sellerPreparationConfirmed: options.sellerPreparationConfirmed }
            : {}),
          updatedAt: now,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `sellerOrders/${sellerOrderId}`);
      }
    },
    [isAdmin]
  );

  const updateSellerOrderFinancialAdmin = useCallback(
    async (sellerOrderId: string, refundAdjustment: number) => {
      if (!isAdmin) throw new Error('Admin privileges required.');
      const cleanId = sanitizeId(sellerOrderId);
      const target = sellerOrders.find((so) => so.id === cleanId);
      if (!target) return;
      const breakdown = calculateOrderCommissionBreakdown({
        grossSale: target.grossAmount,
        commissionRate: target.commissionRate,
        refundAdjustment,
      });
      const now = new Date().toISOString();
      try {
        await updateDoc(doc(db, 'sellerOrders', cleanId), {
          refundAdjustment: breakdown.refundAdjustment,
          commissionAmount: breakdown.marketplaceCommission,
          adminEarnings: breakdown.netAdminEarnings,
          sellerEarnings: breakdown.netSellerEarnings,
          updatedAt: now,
        });
        await logAdminAction({
          action: 'seller_order_refund_adjustment',
          targetType: 'order',
          targetId: cleanId,
          targetLabel: target.orderNumber,
          details: `Refund $${breakdown.refundAdjustment.toFixed(2)} applied; net seller $${breakdown.netSellerEarnings.toFixed(2)}`,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `sellerOrders/${cleanId}`);
      }
    },
    [isAdmin, sellerOrders, logAdminAction]
  );

  const updateMarketplaceSettings = useCallback(
    async (updates: Partial<MarketplaceSettings>) => {
      if (!isAdmin) throw new Error('Admin privileges required.');
      const merged: MarketplaceSettings = {
        ...settings,
        ...updates,
        updatedAt: new Date().toISOString(),
      };
      try {
        await setDoc(doc(db, 'settings', 'marketplace'), merged);
        setSettings(merged);
        if (updates.commissionRates || updates.productApprovalPolicy) {
          await logAdminAction({
            action: 'marketplace_settings_updated',
            targetType: 'settings',
            targetId: 'marketplace',
            targetLabel: 'Commission & Seller Policy',
            details: `Rates: ${merged.commissionRates.standard}% / ${merged.commissionRates.seller}% / ${merged.commissionRates.gold}%, Policy: ${merged.productApprovalPolicy || 'admin_review'}`,
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'settings/marketplace');
      }
    },
    [isAdmin, settings, logAdminAction]
  );

  const saveConsentedSupportMessage = useCallback(
    async (payload: {
      conversationId?: string;
      channel: 'chat' | 'voice';
      language?: string;
      customerName?: string;
      customerEmail?: string;
      relatedOrderNumber?: string;
      sender: 'customer' | 'assistant' | 'admin';
      senderLabel?: string;
      text: string;
      isVoice?: boolean;
      status?: 'ai_active' | 'pending_human' | 'resolved';
    }): Promise<{ conversationId: string; messageId: string }> => {
      const now = new Date().toISOString();
      const convId = payload.conversationId ? sanitizeId(payload.conversationId) : createClientUuid('conv');
      const messageId = createClientUuid('msg');
      const verifiedUid = user && user.emailVerified ? user.uid : '';
      const retentionDays = Math.min(
        730,
        Math.max(1, settings.aiSupport?.transcriptRetentionDays || 90)
      );
      const expiresAt = new Date(Date.now() + retentionDays * 86400 * 1000).toISOString();

      const existingConv = supportConversations.find((c) => c.id === convId);
      const msgUid =
        payload.sender === 'admin' && existingConv?.customerUid
          ? existingConv.customerUid
          : verifiedUid;

      try {
        if (!existingConv && !payload.conversationId) {
          const convDoc: SupportConversation = {
            id: convId,
            ...(verifiedUid ? { customerUid: verifiedUid } : {}),
            ...(payload.customerName ? { customerName: payload.customerName.trim().slice(0, 120) } : {}),
            ...(payload.customerEmail ? { customerEmail: payload.customerEmail.trim().slice(0, 160) } : {}),
            ...(payload.relatedOrderNumber
              ? { relatedOrderNumber: payload.relatedOrderNumber.trim().slice(0, 40) }
              : {}),
            language: (payload.language || 'en').slice(0, 16),
            channel: payload.channel,
            status: payload.status || 'ai_active',
            consentGranted: true,
            consentAt: now,
            retentionDays,
            expiresAt,
            lastQuestion:
              payload.sender === 'customer' ? payload.text.trim().slice(0, 300) : undefined,
            messageCount: 1,
            createdAt: now,
            updatedAt: now,
          };
          await setDoc(doc(db, 'supportConversations', convId), convDoc);
        } else if (isAdmin || (verifiedUid && existingConv?.customerUid === verifiedUid)) {
          const nextCount = (existingConv?.messageCount || 0) + 1;
          await updateDoc(doc(db, 'supportConversations', convId), {
            ...(payload.customerName ? { customerName: payload.customerName.trim().slice(0, 120) } : {}),
            ...(payload.customerEmail ? { customerEmail: payload.customerEmail.trim().slice(0, 160) } : {}),
            ...(payload.relatedOrderNumber
              ? { relatedOrderNumber: payload.relatedOrderNumber.trim().slice(0, 40) }
              : {}),
            ...(payload.status ? { status: payload.status } : {}),
            ...(payload.sender === 'customer'
              ? { lastQuestion: payload.text.trim().slice(0, 300) }
              : {}),
            channel: payload.channel,
            messageCount: nextCount,
            updatedAt: now,
          });
        }

        const msgDoc: SupportMessage = {
          id: messageId,
          conversationId: convId,
          ...(msgUid ? { customerUid: msgUid } : {}),
          sender: payload.sender,
          ...(payload.senderLabel ? { senderLabel: payload.senderLabel.trim().slice(0, 80) } : {}),
          text: payload.text.trim().slice(0, 4000),
          ...(typeof payload.isVoice === 'boolean' ? { isVoice: payload.isVoice } : {}),
          createdAt: now,
        };
        await setDoc(doc(db, 'supportConversations', convId, 'messages', messageId), msgDoc);
        return { conversationId: convId, messageId };
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `supportConversations/${convId}`, true);
        return { conversationId: convId, messageId };
      }
    },
    [user, isAdmin, settings.aiSupport, supportConversations]
  );

  const fetchConversationMessages = useCallback(
    async (conversationId: string): Promise<SupportMessage[]> => {
      const cleanId = sanitizeId(conversationId);
      if (!cleanId) return [];
      try {
        const snap = await getDocs(
          query(
            collection(db, 'supportConversations', cleanId, 'messages'),
            orderBy('createdAt', 'asc')
          )
        );
        return snap.docs.map((d) => ({ ...d.data(), id: d.id } as SupportMessage));
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, `supportConversations/${cleanId}/messages`, true);
        return [];
      }
    },
    []
  );

  const updateSupportConversationAdmin = useCallback(
    async (
      conversationId: string,
      updates: Partial<Pick<SupportConversation, 'status' | 'relatedOrderNumber'>>
    ) => {
      if (!isAdmin) throw new Error('Admin privileges required.');
      const cleanId = sanitizeId(conversationId);
      try {
        await updateDoc(doc(db, 'supportConversations', cleanId), {
          ...updates,
          updatedAt: new Date().toISOString(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `supportConversations/${cleanId}`);
      }
    },
    [isAdmin]
  );

  const purgeExpiredSupportConversations = useCallback(async (): Promise<number> => {
    if (!isAdmin) throw new Error('Admin privileges required.');
    const nowMs = Date.now();
    const expired = supportConversations.filter((c) => {
      const exp = Date.parse(c.expiresAt);
      return Number.isFinite(exp) && exp < nowMs;
    });
    let deleted = 0;
    for (const conv of expired) {
      try {
        const msgsSnap = await getDocs(collection(db, 'supportConversations', conv.id, 'messages'));
        const batch = writeBatch(db);
        msgsSnap.docs.forEach((mDoc) => batch.delete(mDoc.ref));
        batch.delete(doc(db, 'supportConversations', conv.id));
        await batch.commit();
        deleted++;
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `supportConversations/${conv.id}`, true);
      }
    }
    return deleted;
  }, [isAdmin, supportConversations]);

  const replyToInquiryAdmin = useCallback(
    async (
      inquiryId: string,
      payload: { supportStatus: SupportTicketStatus; adminReply: string }
    ) => {
      if (!isAdmin) throw new Error('Admin privileges required.');
      const cleanId = sanitizeId(inquiryId);
      const now = new Date().toISOString();
      try {
        await updateDoc(doc(db, 'inquiries', cleanId), {
          supportStatus: payload.supportStatus,
          adminReply: payload.adminReply.trim().slice(0, 2000),
          repliedAt: now,
          repliedBy: (user?.email || 'ukusa2439@gmail.com').slice(0, 160),
          updatedAt: now,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `inquiries/${cleanId}`);
      }
    },
    [isAdmin, user]
  );

  const value: StoreContextValue = {
    user,
    authReady,
    isAdmin,
    products,
    isLoadingProducts,
    sellers,
    orders,
    sellerOrders,
    sellerPayouts,
    adminAuditLogs,
    customers,
    inquiries,
    supportConversations,
    analyticsEvents,
    reviews,
    settings,
    cart,
    cartCount,
    cartSubtotal,
    shippingCost,
    cartTotal,
    wishlist,
    recentlyViewed,
    toggleWishlist,
    isInWishlist,
    recordRecentlyViewed,
    currency,
    language,
    t,
    setCurrencyCode: setCurrencyCodeState,
    setLanguageCode: setLanguageCodeState,
    formatPrice,
    addToCart,
    updateCartQuantity,
    updateCartOptions,
    removeFromCart,
    clearCart,
    searchProducts,
    getCommissionRateForSeller,
    getSellerFinancials,
    placeOrder,
    trackOrderByNumberAndEmail,
    saveCustomerProfile,
    submitReview,
    submitInquiry,
    trackAnalyticsEvent,
    registerSeller,
    getSellerPrivateContact,
    updateSellerProfile,
    touchSellerLastActive,
    addOrUpdateProduct,
    approveOrRejectProductAdmin,
    deleteProduct,
    seedCatalogToCloud,
    updateOrderAdmin,
    deleteOrderAdmin,
    updateSellerAdmin,
    deleteSellerAdmin,
    recordSellerPayoutAdmin,
    updateSellerPayoutStatusAdmin,
    updateSellerOrderStatus,
    updateSellerOrderFinancialAdmin,
    updateMarketplaceSettings,
    saveConsentedSupportMessage,
    fetchConversationMessages,
    updateSupportConversationAdmin,
    purgeExpiredSupportConversations,
    replyToInquiryAdmin,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
};

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useStore must be used inside a StoreProvider');
  }
  return ctx;
}
