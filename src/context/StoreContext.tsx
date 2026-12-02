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
  CustomManufacturingCategory,
  CustomMeasurementInput,
  CustomerProfile,
  Inquiry,
  LanguageCode,
  LanguageOption,
  ManufacturingActivityEntry,
  ManufacturingAttachment,
  ManufacturingInternalNote,
  ManufacturingQuotation,
  ManufacturingRequest,
  ManufacturingRequestKind,
  ManufacturingRequestStatus,
  ManufacturingTracking,
  MarketplaceSettings,
  Order,
  OrderStatus,
  OrderStatusHistoryEntry,
  OrderTracking,
  PaymentMethodType,
  PaymentStatus,
  Product,
  ProductApprovalStatus,
  ProductionStage,
  QualityInspection,
  QualityInspectionChecklistItem,
  Review,
  SampleOrderStage,
  Seller,
  SellerOrder,
  SellerPayout,
  SellerPrivate,
  SellerStatus,
  SellerTier,
  SupportConversation,
  SupportMessage,
  SupportTicketStatus,
  WholesaleOrderType,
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
  calculateShippingFeeForCountry,
  getEffectiveCommissionRate,
  isProductPubliclyVisible,
  SellerFinancialSummary,
  summarizeSellerFinancials,
} from '../services/commissionUtils';
import {
  dispatchManufacturingNotification,
  dispatchOrderLifecycleNotification,
  dispatchOrderNotifications,
  OrderNotificationStage,
} from '../services/notifications';
import {
  buildUnpaidOrderFromAcceptedQuotation,
  calculateQuotationTotalUsd,
  canAcceptQuotation,
  evaluateQcOverallPassed,
  generateManufacturingRequestNumber,
  toManufacturingTrackingSummary,
} from '../services/manufacturingUtils';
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
  paymentMethod?: PaymentMethodType;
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
  manufacturingRequests: ManufacturingRequest[];
  qualityInspections: QualityInspection[];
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
  getShippingFeeForCountry: (country?: string) => number;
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
    updates: Partial<Order>,
    options?: { note?: string; notifyStage?: OrderNotificationStage }
  ) => Promise<{ emailNotificationStatus?: string; whatsappShareUrl?: string } | void>;
  submitCustomerPaymentProof: (
    orderId: string,
    payload: {
      paymentMethod: PaymentMethodType;
      paymentReference: string;
      paymentProofUrl?: string;
      paymentProofNote?: string;
    }
  ) => Promise<{ emailNotificationStatus: string; whatsappShareUrl?: string }>;
  verifyOrderPaymentAdmin: (
    orderId: string,
    decision: 'confirm' | 'reject',
    note?: string
  ) => Promise<{ emailNotificationStatus?: string; whatsappShareUrl?: string }>;
  updateOrderShippingAdmin: (
    orderId: string,
    payload: {
      shippingCarrier: string;
      trackingNumber: string;
      trackingUrl?: string;
      dispatchedAt?: string;
      shippingNotes?: string;
      shippingExpense?: number;
      orderStatus?: OrderStatus;
      notifyCustomer?: boolean;
    }
  ) => Promise<{ emailNotificationStatus?: string; whatsappShareUrl?: string }>;
  issueOrderRefundAdmin: (
    orderId: string,
    refundAmount: number,
    note?: string
  ) => Promise<{ emailNotificationStatus?: string; whatsappShareUrl?: string }>;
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
  submitManufacturingRequest: (payload: {
    requestKind: ManufacturingRequestKind;
    wholesaleOrderType?: WholesaleOrderType;
    customerName: string;
    businessName?: string;
    customerEmail: string;
    customerPhone?: string;
    productCategory: string;
    productName: string;
    requiredQuantity: number;
    quantityLabel?: string;
    sizeBreakdown: string;
    customMeasurements?: CustomMeasurementInput;
    colorPreferences: string;
    fabricType?: string;
    fabricWeightGsm?: string;
    logoPrintingDetails?: string;
    embroideryDetails?: string;
    packagingDetails?: string;
    targetPricePerPieceUsd?: number;
    deliveryCountry: string;
    requiredDeliveryDate?: string;
    additionalInstructions: string;
    attachments: ManufacturingAttachment[];
    requestSample?: boolean;
  }) => Promise<{ request: ManufacturingRequest; whatsappShareUrl?: string }>;
  trackManufacturingByNumberAndEmail: (
    requestNumber: string,
    email: string
  ) => Promise<ManufacturingTracking | null>;
  assignManufacturerAdmin: (
    requestId: string,
    seller: Seller
  ) => Promise<void>;
  updateManufacturingStatusAdmin: (
    requestId: string,
    status: ManufacturingRequestStatus,
    note?: string
  ) => Promise<void>;
  saveManufacturingQuotation: (
    requestId: string,
    payload: {
      unitPriceUsd: number;
      moq: number;
      sampleCostUsd: number;
      customizationCostUsd: number;
      packagingCostUsd: number;
      shippingEstimateUsd: number;
      productionTimeEstimate: string;
      expiryDate: string;
      termsAndConditions: string;
      note?: string;
    }
  ) => Promise<{ quotation: ManufacturingQuotation; whatsappShareUrl?: string }>;
  respondToQuotationCustomer: (
    requestId: string,
    decision: 'accepted' | 'rejected',
    note?: string
  ) => Promise<{ order?: Order; whatsappShareUrl?: string }>;
  updateSampleOrder: (
    requestId: string,
    payload: {
      stage?: SampleOrderStage;
      samplePriceUsd?: number;
      sampleCarrier?: string;
      sampleTrackingNumber?: string;
      customerFeedback?: string;
    }
  ) => Promise<{ whatsappShareUrl?: string } | void>;
  updateProductionProgress: (
    requestId: string,
    payload: {
      currentStage: ProductionStage;
      estimatedCompletionDate?: string;
      publicUpdateNote?: string;
    }
  ) => Promise<{ whatsappShareUrl?: string } | void>;
  getManufacturingInternalNote: (
    requestId: string
  ) => Promise<ManufacturingInternalNote | null>;
  saveManufacturingInternalNote: (
    requestId: string,
    payload: { internalFactoryNotes: string; costNotes?: string }
  ) => Promise<void>;
  submitQualityInspection: (payload: {
    requestId?: string;
    orderId?: string;
    productId?: string;
    sellerId?: string;
    checklist: QualityInspectionChecklistItem[];
    defectsFound?: string;
    correctiveAction?: string;
    inspectionPhotos: string[];
  }) => Promise<QualityInspection>;
  updateManufacturingCategoriesAdmin: (
    categories: CustomManufacturingCategory[]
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
  const [manufacturingRequests, setManufacturingRequests] = useState<ManufacturingRequest[]>([]);
  const [qualityInspections, setQualityInspections] = useState<QualityInspection[]>([]);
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
            countryShippingRates:
              data.countryShippingRates && typeof data.countryShippingRates === 'object'
                ? data.countryShippingRates
                : DEFAULT_MARKETPLACE_SETTINGS.countryShippingRates,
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
            customManufacturingCategories:
              Array.isArray(data.customManufacturingCategories) &&
              data.customManufacturingCategories.length > 0
                ? data.customManufacturingCategories
                : DEFAULT_MARKETPLACE_SETTINGS.customManufacturingCategories,
          });
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, 'settings/marketplace', true);
      }
    );

    const unsubQc = onSnapshot(
      query(collection(db, 'qualityInspections'), orderBy('inspectedAt', 'desc'), limit(200)),
      (snap) => {
        setQualityInspections(snap.docs.map((d) => ({ ...d.data(), id: d.id } as QualityInspection)));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'qualityInspections', true);
      }
    );

    return () => {
      unsubProducts();
      unsubSellers();
      unsubReviews();
      unsubSettings();
      unsubQc();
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
      setManufacturingRequests([]);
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
      unsubs.push(
        onSnapshot(
          query(collection(db, 'manufacturingRequests'), orderBy('createdAt', 'desc'), limit(300)),
          (snap) => {
            setManufacturingRequests(
              snap.docs.map((d) => ({ ...d.data(), id: d.id } as ManufacturingRequest))
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'manufacturingRequests', true)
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
      // Verified customer & assigned manufacturer manufacturingRequests (merged from 3 scoped queries)
      const scopedBuckets: {
        byUid: ManufacturingRequest[];
        byEmail: ManufacturingRequest[];
        byAssignedSeller: ManufacturingRequest[];
      } = {
        byUid: [],
        byEmail: [],
        byAssignedSeller: [],
      };
      const syncScopedManufacturing = () => {
        const merged = new Map<string, ManufacturingRequest>();
        [...scopedBuckets.byUid, ...scopedBuckets.byEmail, ...scopedBuckets.byAssignedSeller].forEach(
          (req) => merged.set(req.id, req)
        );
        const list = Array.from(merged.values()).sort(
          (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
        );
        setManufacturingRequests(list);
      };

      unsubs.push(
        onSnapshot(
          query(collection(db, 'manufacturingRequests'), where('customerUid', '==', user.uid)),
          (snap) => {
            scopedBuckets.byUid = snap.docs.map(
              (d) => ({ ...d.data(), id: d.id } as ManufacturingRequest)
            );
            syncScopedManufacturing();
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'manufacturingRequests/uid', true)
        )
      );
      if (user.email) {
        unsubs.push(
          onSnapshot(
            query(
              collection(db, 'manufacturingRequests'),
              where('customerEmail', '==', user.email.toLowerCase())
            ),
            (snap) => {
              scopedBuckets.byEmail = snap.docs.map(
                (d) => ({ ...d.data(), id: d.id } as ManufacturingRequest)
              );
              syncScopedManufacturing();
            },
            (err) =>
              handleFirestoreError(err, OperationType.LIST, 'manufacturingRequests/email', true)
          )
        );
      }
      unsubs.push(
        onSnapshot(
          query(
            collection(db, 'manufacturingRequests'),
            where('assignedSellerOwnerUid', '==', user.uid)
          ),
          (snap) => {
            scopedBuckets.byAssignedSeller = snap.docs.map(
              (d) => ({ ...d.data(), id: d.id } as ManufacturingRequest)
            );
            syncScopedManufacturing();
          },
          (err) =>
            handleFirestoreError(err, OperationType.LIST, 'manufacturingRequests/seller', true)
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

  const getShippingFeeForCountry = useCallback(
    (country?: string) => {
      if (cart.length === 0) return 0;
      return calculateShippingFeeForCountry(country, cartSubtotal, settings);
    },
    [cart.length, cartSubtotal, settings]
  );

  const shippingCost = useMemo(() => {
    if (cart.length === 0) return 0;
    return calculateShippingFeeForCountry(undefined, cartSubtotal, settings);
  }, [cart.length, cartSubtotal, settings]);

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

      // Server-side authoritative validation of unit prices, country shipping, and stock
      let validatedPriceMap = new Map<string, number>();
      let subtotal = Number(cartSubtotal.toFixed(2));
      let shipping = calculateShippingFeeForCountry(input.country, subtotal, settings);
      let discount = 0;
      let total = Number((subtotal + shipping - discount).toFixed(2));

      try {
        const validateRes = await fetch('/api/orders/validate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            country: input.country.trim(),
            items: cart.map((i) => ({
              productId: i.productId,
              name: i.name,
              quantity: i.quantity,
              unitPrice:
                typeof i.salePrice === 'number' && i.salePrice > 0 && i.salePrice < i.price
                  ? i.salePrice
                  : i.price,
            })),
          }),
        });

        if (validateRes.status >= 400 && validateRes.status < 500) {
          const errBody = (await validateRes.json().catch(() => ({}))) as { message?: string };
          throw new Error(errBody.message || 'Order validation failed. Please review your cart.');
        }

        if (validateRes.ok) {
          const validated = (await validateRes.json()) as {
            valid?: boolean;
            items?: Array<{ productId: string; unitPrice: number }>;
            subtotal?: number;
            shippingCost?: number;
            discount?: number;
            total?: number;
          };
          if (validated.valid && Array.isArray(validated.items)) {
            validated.items.forEach((vi) => {
              if (vi.productId && typeof vi.unitPrice === 'number') {
                validatedPriceMap.set(vi.productId, vi.unitPrice);
              }
            });
            if (typeof validated.subtotal === 'number') subtotal = validated.subtotal;
            if (typeof validated.shippingCost === 'number') shipping = validated.shippingCost;
            if (typeof validated.discount === 'number') discount = validated.discount;
            if (typeof validated.total === 'number') total = validated.total;
          }
        }
      } catch (err) {
        if (err instanceof Error && !/fetch|network|failed to fetch/i.test(err.message)) {
          throw err;
        }
      }

      const orderId = createClientUuid('ord');
      const orderNumber = `WLM-${Date.now().toString(36).toUpperCase().slice(-5)}${Math.random()
        .toString(36)
        .toUpperCase()
        .slice(2, 5)}`;
      const now = new Date().toISOString();
      const verifiedUid = user && user.emailVerified ? user.uid : '';
      const paymentMethod: PaymentMethodType = input.paymentMethod || 'payoneer_link';

      const itemsPayload = cart.map((item) => {
        const localUnit =
          typeof item.salePrice === 'number' && item.salePrice > 0 && item.salePrice < item.price
            ? item.salePrice
            : item.price;
        const unitPrice = validatedPriceMap.get(item.productId) ?? localUnit;
        return {
          productId: item.productId,
          name: item.name,
          image: item.image,
          unitPrice,
          quantity: item.quantity,
          selectedSize: item.selectedSize,
          selectedColor: item.selectedColor,
          sellerId: item.sellerId || 'wlord-official',
          sellerOwnerUid: item.sellerOwnerUid || 'wlord-official',
          sellerName: item.sellerName || 'W LORD MARKET Official',
        };
      });

      const initialHistory: OrderStatusHistoryEntry[] = [
        {
          orderStatus: 'New Order',
          paymentStatus: 'Awaiting Payment',
          changedByUid: verifiedUid || 'guest',
          changedByEmail: input.customerEmail.trim().slice(0, 160),
          note: `Order placed via checkout (${paymentMethod.replace('_', ' ')})`,
          changedAt: now,
        },
      ];

      const baseOrder: Order = {
        id: orderId,
        orderNumber,
        customerUid: verifiedUid,
        customerName: input.customerName.trim().slice(0, 120),
        customerEmail: input.customerEmail.trim().slice(0, 160),
        customerPhone: input.customerPhone.trim().slice(0, 40),
        country: input.country.trim().slice(0, 80),
        city: input.city.trim().slice(0, 80),
        address: input.address.trim().slice(0, 300),
        postalCode: input.postalCode.trim().slice(0, 32),
        items: itemsPayload,
        subtotal,
        discount,
        shippingCost: shipping,
        total,
        currencyCode: 'USD',
        orderStatus: 'New Order',
        paymentStatus: 'Awaiting Payment',
        paymentMethod,
        statusHistory: initialHistory,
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
        orderStatus: 'New Order',
        paymentStatus: 'Awaiting Payment',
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
            orderStatus: 'New Order',
            paymentStatus: 'Awaiting Payment',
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
    [cart, products, cartSubtotal, settings, user, getCommissionRateForSeller, clearCart, trackAnalyticsEvent]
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
      delete safePublic.manufacturerVerified;
      delete safePublic.verifiedProductionCapacity;
      delete safePublic.manufacturingCertifications;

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
    async (
      orderId: string,
      updates: Partial<Order>,
      options?: { note?: string; notifyStage?: OrderNotificationStage }
    ): Promise<{ emailNotificationStatus?: string; whatsappShareUrl?: string } | void> => {
      if (!isAdmin) throw new Error('Admin privileges required.');
      const now = new Date().toISOString();
      const targetOrder = orders.find((o) => o.id === orderId);
      const safeUpdates: Partial<Order> = { ...updates };

      if (typeof safeUpdates.paymentLink === 'string') {
        const trimmedLink = safeUpdates.paymentLink.trim();
        safeUpdates.paymentLink = trimmedLink ? sanitizeSafeUrl(trimmedLink) : '';
      }
      if (typeof safeUpdates.paymentProofUrl === 'string') {
        const trimmedProof = safeUpdates.paymentProofUrl.trim();
        safeUpdates.paymentProofUrl = trimmedProof ? sanitizeSafeUrl(trimmedProof, true) : '';
      }
      if (typeof safeUpdates.trackingUrl === 'string') {
        const trimmedTrack = safeUpdates.trackingUrl.trim();
        safeUpdates.trackingUrl = trimmedTrack ? sanitizeSafeUrl(trimmedTrack) : '';
      }

      // Append audit statusHistory entry whenever orderStatus or paymentStatus changes
      const nextStatus = safeUpdates.orderStatus || targetOrder?.orderStatus || 'New Order';
      const nextPayment = safeUpdates.paymentStatus || targetOrder?.paymentStatus || 'Awaiting Payment';
      const statusChanged =
        (safeUpdates.orderStatus && safeUpdates.orderStatus !== targetOrder?.orderStatus) ||
        (safeUpdates.paymentStatus && safeUpdates.paymentStatus !== targetOrder?.paymentStatus) ||
        Boolean(options?.note);

      if (targetOrder && statusChanged && !safeUpdates.statusHistory) {
        const prevHistory = Array.isArray(targetOrder.statusHistory)
          ? targetOrder.statusHistory
          : [];
        const entry: OrderStatusHistoryEntry = {
          orderStatus: nextStatus,
          paymentStatus: nextPayment,
          changedByUid: user?.uid || 'admin',
          changedByEmail: user?.email || 'ukusa2439@gmail.com',
          ...(options?.note?.trim() ? { note: options.note.trim().slice(0, 300) } : {}),
          changedAt: now,
        };
        safeUpdates.statusHistory = [...prevHistory, entry].slice(-50);
      }

      let notifResult:
        | { emailNotificationStatus?: string; whatsappShareUrl?: string }
        | undefined;
      if (targetOrder && options?.notifyStage) {
        const mergedForNotif: Order = { ...targetOrder, ...safeUpdates };
        const res = await dispatchOrderLifecycleNotification(
          options.notifyStage,
          mergedForNotif,
          settings.supportWhatsapp,
          settings,
          options.note ? { note: options.note } : undefined
        );
        safeUpdates.emailNotificationStatus = res.emailNotificationStatus.slice(0, 200);
        safeUpdates.whatsappNotificationStatus = res.whatsappNotificationStatus.slice(0, 200);
        notifResult = {
          emailNotificationStatus: res.emailNotificationStatus,
          whatsappShareUrl: res.whatsappShareUrl,
        };
      }

      const trackingFieldsChanged =
        Boolean(safeUpdates.orderStatus) ||
        Boolean(safeUpdates.paymentStatus) ||
        typeof safeUpdates.shippingCarrier === 'string' ||
        typeof safeUpdates.trackingNumber === 'string' ||
        typeof safeUpdates.trackingUrl === 'string' ||
        typeof safeUpdates.dispatchedAt === 'string' ||
        typeof safeUpdates.total === 'number';

      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'orders', orderId), { ...safeUpdates, updatedAt: now });

        if (targetOrder && trackingFieldsChanged) {
          const trackingRef = doc(db, 'orderTracking', targetOrder.orderNumber);
          const trackingSnap = await getDoc(trackingRef);
          if (trackingSnap.exists()) {
            batch.update(trackingRef, {
              ...(safeUpdates.orderStatus ? { orderStatus: safeUpdates.orderStatus } : {}),
              ...(safeUpdates.paymentStatus ? { paymentStatus: safeUpdates.paymentStatus } : {}),
              ...(typeof safeUpdates.total === 'number' ? { total: safeUpdates.total } : {}),
              ...(typeof safeUpdates.shippingCarrier === 'string'
                ? { shippingCarrier: safeUpdates.shippingCarrier }
                : {}),
              ...(typeof safeUpdates.trackingNumber === 'string'
                ? { trackingNumber: safeUpdates.trackingNumber }
                : {}),
              ...(typeof safeUpdates.trackingUrl === 'string'
                ? { trackingUrl: safeUpdates.trackingUrl }
                : {}),
              ...(typeof safeUpdates.dispatchedAt === 'string'
                ? { dispatchedAt: safeUpdates.dispatchedAt }
                : {}),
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
                ...(typeof safeUpdates.shippingCarrier === 'string'
                  ? { shippingCarrier: safeUpdates.shippingCarrier }
                  : {}),
                ...(typeof safeUpdates.trackingNumber === 'string'
                  ? { trackingNumber: safeUpdates.trackingNumber }
                  : {}),
                ...(typeof safeUpdates.dispatchedAt === 'string'
                  ? { dispatchedAt: safeUpdates.dispatchedAt }
                  : {}),
                updatedAt: now,
              });
            }
          }
        }
        await batch.commit();

        if (targetOrder && statusChanged) {
          await logAdminAction({
            action: `order_updated_${sanitizeId(nextStatus)}`,
            targetType: 'order',
            targetId: orderId,
            targetLabel: targetOrder.orderNumber,
            details: `${nextStatus} / ${nextPayment}${options?.note ? ` — ${options.note}` : ''}`,
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
      }
      return notifResult;
    },
    [isAdmin, orders, sellerOrders, user, settings, logAdminAction]
  );

  const submitCustomerPaymentProof = useCallback(
    async (
      orderId: string,
      payload: {
        paymentMethod: PaymentMethodType;
        paymentReference: string;
        paymentProofUrl?: string;
        paymentProofNote?: string;
      }
    ): Promise<{ emailNotificationStatus: string; whatsappShareUrl?: string }> => {
      if (!user || !user.emailVerified) {
        throw new Error('Please sign in with Google to submit payment details.');
      }
      const targetOrder = orders.find((o) => o.id === orderId);
      if (!targetOrder) {
        throw new Error('Order could not be found.');
      }
      if (targetOrder.customerUid !== user.uid && !isAdmin) {
        throw new Error('Only the verified order owner can submit payment confirmation.');
      }

      const reference = payload.paymentReference.trim().slice(0, 160);
      if (reference.length < 3) {
        throw new Error('Please enter a valid payment reference / transaction ID (min 3 characters).');
      }

      const safeProofUrl = payload.paymentProofUrl?.trim()
        ? sanitizeSafeUrl(payload.paymentProofUrl.trim(), true).slice(0, 1000)
        : '';
      if (payload.paymentProofUrl?.trim() && !safeProofUrl) {
        throw new Error('Payment proof URL must be a valid https:// or http:// link.');
      }

      const now = new Date().toISOString();
      const prevHistory = Array.isArray(targetOrder.statusHistory)
        ? targetOrder.statusHistory
        : [];
      const historyEntry: OrderStatusHistoryEntry = {
        orderStatus: 'Payment Under Review',
        paymentStatus: 'Payment Submitted',
        changedByUid: user.uid,
        changedByEmail: (user.email || targetOrder.customerEmail || '').slice(0, 160),
        note: `Customer submitted payment ref "${reference}" via ${payload.paymentMethod.replace('_', ' ')}`,
        changedAt: now,
      };

      const updateFields: Partial<Order> = {
        paymentMethod: payload.paymentMethod,
        paymentReference: reference,
        ...(safeProofUrl ? { paymentProofUrl: safeProofUrl } : {}),
        ...(payload.paymentProofNote?.trim()
          ? { paymentProofNote: payload.paymentProofNote.trim().slice(0, 600) }
          : {}),
        paymentSubmittedAt: now,
        paymentStatus: 'Payment Submitted',
        orderStatus: 'Payment Under Review',
        statusHistory: [...prevHistory, historyEntry].slice(-50),
        updatedAt: now,
      };

      try {
        await updateDoc(doc(db, 'orders', orderId), updateFields);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
      }

      const mergedOrder: Order = { ...targetOrder, ...updateFields };
      const notif = await dispatchOrderLifecycleNotification(
        'paymentSubmitted',
        mergedOrder,
        settings.supportWhatsapp,
        settings
      );

      return {
        emailNotificationStatus: notif.emailNotificationStatus,
        whatsappShareUrl: notif.whatsappShareUrl,
      };
    },
    [user, isAdmin, orders, settings]
  );

  const verifyOrderPaymentAdmin = useCallback(
    async (
      orderId: string,
      decision: 'confirm' | 'reject',
      note?: string
    ): Promise<{ emailNotificationStatus?: string; whatsappShareUrl?: string }> => {
      if (!isAdmin) throw new Error('Admin privileges required.');
      const now = new Date().toISOString();
      if (decision === 'confirm') {
        const res = await updateOrderAdmin(
          orderId,
          {
            paymentStatus: 'Payment Confirmed',
            orderStatus: 'Payment Confirmed',
            paymentVerifiedAt: now,
            paymentVerifiedBy: (user?.email || 'ukusa2439@gmail.com').slice(0, 160),
          },
          {
            note: note?.trim() || 'Admin verified funds received',
            notifyStage: 'paymentReceived',
          }
        );
        return res || {};
      }
      const res = await updateOrderAdmin(
        orderId,
        {
          paymentStatus: 'Payment Rejected',
          orderStatus: 'Awaiting Payment',
        },
        {
          note: note?.trim() || 'Payment reference could not be verified — please re-submit',
          notifyStage: 'paymentRejected',
        }
      );
      return res || {};
    },
    [isAdmin, user, updateOrderAdmin]
  );

  const updateOrderShippingAdmin = useCallback(
    async (
      orderId: string,
      payload: {
        shippingCarrier: string;
        trackingNumber: string;
        trackingUrl?: string;
        dispatchedAt?: string;
        shippingNotes?: string;
        shippingExpense?: number;
        orderStatus?: OrderStatus;
        notifyCustomer?: boolean;
      }
    ): Promise<{ emailNotificationStatus?: string; whatsappShareUrl?: string }> => {
      if (!isAdmin) throw new Error('Admin privileges required.');
      const now = new Date().toISOString();
      const target = orders.find((o) => o.id === orderId);
      const nextStatus: OrderStatus =
        payload.orderStatus || target?.orderStatus || 'Shipped';

      const updates: Partial<Order> = {
        shippingCarrier: payload.shippingCarrier.trim().slice(0, 100),
        trackingNumber: payload.trackingNumber.trim().slice(0, 120),
        ...(typeof payload.trackingUrl === 'string'
          ? { trackingUrl: payload.trackingUrl.trim().slice(0, 500) }
          : {}),
        dispatchedAt: (payload.dispatchedAt || now).trim().slice(0, 64),
        ...(typeof payload.shippingNotes === 'string'
          ? { shippingNotes: payload.shippingNotes.trim().slice(0, 1000) }
          : {}),
        ...(typeof payload.shippingExpense === 'number' &&
        Number.isFinite(payload.shippingExpense) &&
        payload.shippingExpense >= 0
          ? { shippingExpense: Number(payload.shippingExpense.toFixed(2)) }
          : {}),
        orderStatus: nextStatus,
      };

      const stage: OrderNotificationStage | undefined = payload.notifyCustomer
        ? nextStatus === 'Delivered'
          ? 'orderDelivered'
          : nextStatus === 'Ready for Shipment'
          ? 'orderReadyForShipment'
          : 'orderShipped'
        : undefined;

      const res = await updateOrderAdmin(orderId, updates, {
        note: `Shipping updated (${updates.shippingCarrier || 'Courier'} #${updates.trackingNumber || 'N/A'})`,
        notifyStage: stage,
      });
      return res || {};
    },
    [isAdmin, orders, updateOrderAdmin]
  );

  const issueOrderRefundAdmin = useCallback(
    async (
      orderId: string,
      refundAmount: number,
      note?: string
    ): Promise<{ emailNotificationStatus?: string; whatsappShareUrl?: string }> => {
      if (!isAdmin) throw new Error('Admin privileges required.');
      const target = orders.find((o) => o.id === orderId);
      if (!target) throw new Error('Order not found.');
      const safeRefund = Math.min(
        Number(target.total || 0),
        Math.max(0, Number(Number(refundAmount || 0).toFixed(2)))
      );

      const res = await updateOrderAdmin(
        orderId,
        {
          refundAmount: safeRefund,
          orderStatus: 'Refunded',
          paymentStatus: 'Refunded',
        },
        {
          note: note?.trim() || `Refund recorded ($${safeRefund.toFixed(2)} USD)`,
          notifyStage: 'orderRefunded',
        }
      );

      // Zero out / proportionally record refund adjustment on seller order splits
      const splits = sellerOrders.filter((so) => so.orderId === orderId);
      const splitsGrossSum = splits.reduce((acc, s) => acc + Number(s.grossAmount || 0), 0);
      const now = new Date().toISOString();
      for (const so of splits) {
        const splitRefund =
          splitsGrossSum > 0
            ? Number(((Number(so.grossAmount || 0) / splitsGrossSum) * safeRefund).toFixed(2))
            : Number(so.grossAmount || 0);
        const breakdown = calculateOrderCommissionBreakdown({
          grossSale: so.grossAmount,
          commissionRate: so.commissionRate,
          refundAdjustment: Math.min(so.grossAmount, splitRefund),
        });
        try {
          await updateDoc(doc(db, 'sellerOrders', so.id), {
            orderStatus: 'Refunded',
            paymentStatus: 'Refunded',
            refundAdjustment: breakdown.refundAdjustment,
            commissionAmount: breakdown.marketplaceCommission,
            adminEarnings: breakdown.netAdminEarnings,
            sellerEarnings: breakdown.netSellerEarnings,
            updatedAt: now,
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `sellerOrders/${so.id}`, true);
        }
      }

      return res || {};
    },
    [isAdmin, orders, sellerOrders, updateOrderAdmin]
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
        'New Order',
        'Order Received',
        'Confirmed',
        'Processing',
        'Ready for Shipment',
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

  // ================= CUSTOM MANUFACTURING & WHOLESALE METHODS =================

  const submitManufacturingRequest = useCallback(
    async (payload: {
      requestKind: ManufacturingRequestKind;
      wholesaleOrderType?: WholesaleOrderType;
      customerName: string;
      businessName?: string;
      customerEmail: string;
      customerPhone?: string;
      productCategory: string;
      productName: string;
      requiredQuantity: number;
      quantityLabel?: string;
      sizeBreakdown: string;
      customMeasurements?: CustomMeasurementInput;
      colorPreferences: string;
      fabricType?: string;
      fabricWeightGsm?: string;
      logoPrintingDetails?: string;
      embroideryDetails?: string;
      packagingDetails?: string;
      targetPricePerPieceUsd?: number;
      deliveryCountry: string;
      requiredDeliveryDate?: string;
      additionalInstructions: string;
      attachments: ManufacturingAttachment[];
      requestSample?: boolean;
    }): Promise<{ request: ManufacturingRequest; whatsappShareUrl?: string }> => {
      const now = new Date().toISOString();
      const requestNumber = generateManufacturingRequestNumber(payload.requestKind);
      const id = requestNumber; // Allows rule-linked non-PII manufacturingTracking lookup
      const normalizedEmail = payload.customerEmail.trim().toLowerCase().slice(0, 160);
      const emailHash = await sha256Hex(normalizedEmail);
      const verifiedUid = user && user.emailVerified ? user.uid : '';
      const qty = Math.max(1, Math.floor(Number(payload.requiredQuantity) || 1));

      const initialActivity: ManufacturingActivityEntry[] = [
        {
          action: 'Request Submitted',
          actorUid: verifiedUid || 'guest',
          actorName: payload.customerName.trim().slice(0, 120),
          note: `${payload.requestKind.replace('_', ' ')} submitted for ${qty} pcs (${payload.productCategory})`,
          createdAt: now,
        },
      ];

      const requestDoc: ManufacturingRequest = {
        id,
        requestNumber,
        requestKind: payload.requestKind,
        ...(payload.wholesaleOrderType ? { wholesaleOrderType: payload.wholesaleOrderType } : {}),
        ...(verifiedUid ? { customerUid: verifiedUid } : {}),
        customerName: payload.customerName.trim().slice(0, 120),
        ...(payload.businessName?.trim()
          ? { businessName: payload.businessName.trim().slice(0, 160) }
          : {}),
        customerEmail: normalizedEmail,
        emailHash,
        ...(payload.customerPhone?.trim()
          ? { customerPhone: payload.customerPhone.trim().slice(0, 40) }
          : {}),
        productCategory: payload.productCategory.trim().slice(0, 100),
        productName: payload.productName.trim().slice(0, 160),
        requiredQuantity: qty,
        ...(payload.quantityLabel?.trim()
          ? { quantityLabel: payload.quantityLabel.trim().slice(0, 80) }
          : {}),
        sizeBreakdown: (payload.sizeBreakdown || 'Standard assortment').trim().slice(0, 600),
        ...(payload.customMeasurements ? { customMeasurements: payload.customMeasurements } : {}),
        colorPreferences: (payload.colorPreferences || 'To be confirmed').trim().slice(0, 300),
        ...(payload.fabricType?.trim()
          ? { fabricType: payload.fabricType.trim().slice(0, 200) }
          : {}),
        ...(payload.fabricWeightGsm?.trim()
          ? { fabricWeightGsm: payload.fabricWeightGsm.trim().slice(0, 64) }
          : {}),
        ...(payload.logoPrintingDetails?.trim()
          ? { logoPrintingDetails: payload.logoPrintingDetails.trim().slice(0, 500) }
          : {}),
        ...(payload.embroideryDetails?.trim()
          ? { embroideryDetails: payload.embroideryDetails.trim().slice(0, 500) }
          : {}),
        ...(payload.packagingDetails?.trim()
          ? { packagingDetails: payload.packagingDetails.trim().slice(0, 500) }
          : {}),
        ...(typeof payload.targetPricePerPieceUsd === 'number' &&
        Number.isFinite(payload.targetPricePerPieceUsd) &&
        payload.targetPricePerPieceUsd > 0
          ? { targetPricePerPieceUsd: Number(payload.targetPricePerPieceUsd.toFixed(2)) }
          : {}),
        deliveryCountry: payload.deliveryCountry.trim().slice(0, 80),
        ...(payload.requiredDeliveryDate?.trim()
          ? { requiredDeliveryDate: payload.requiredDeliveryDate.trim().slice(0, 64) }
          : {}),
        additionalInstructions: (payload.additionalInstructions || '').trim().slice(0, 2500),
        attachments: (payload.attachments || []).slice(0, 6),
        status: 'Request Received',
        ...(payload.requestSample || payload.requestKind === 'sample_request'
          ? {
              sampleOrder: {
                requested: true,
                stage: 'Sample Requested' as SampleOrderStage,
                updatedAt: now,
              },
            }
          : {}),
        activityHistory: initialActivity,
        createdAt: now,
        updatedAt: now,
      };

      const notif = await dispatchManufacturingNotification({
        stage: 'manufacturingRequestReceived',
        requestNumber,
        customerName: requestDoc.customerName,
        customerEmail: normalizedEmail,
        productName: requestDoc.productName,
        quantity: qty,
        status: requestDoc.status,
        supportWhatsapp: settings.supportWhatsapp,
        settings,
      });

      const finalRequest: ManufacturingRequest = {
        ...requestDoc,
        emailNotificationStatus: notif.emailNotificationStatus.slice(0, 200),
        whatsappNotificationStatus: notif.whatsappNotificationStatus.slice(0, 200),
      };

      const trackingDoc = toManufacturingTrackingSummary(finalRequest);

      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'manufacturingRequests', id), finalRequest);
        batch.set(doc(db, 'manufacturingTracking', requestNumber), trackingDoc);
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `manufacturingRequests/${id}`);
      }

      return { request: finalRequest, whatsappShareUrl: notif.whatsappShareUrl };
    },
    [user, settings]
  );

  const trackManufacturingByNumberAndEmail = useCallback(
    async (requestNumber: string, email: string): Promise<ManufacturingTracking | null> => {
      const cleanNumber = requestNumber.trim().toUpperCase();
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanNumber || !cleanEmail) return null;
      try {
        const snap = await getDoc(doc(db, 'manufacturingTracking', cleanNumber));
        if (!snap.exists()) return null;
        const data = snap.data() as ManufacturingTracking;
        const hash = await sha256Hex(cleanEmail);
        if (data.emailHash !== hash) return null;
        return data;
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `manufacturingTracking/${cleanNumber}`);
        return null;
      }
    },
    []
  );

  const assignManufacturerAdmin = useCallback(
    async (requestId: string, seller: Seller) => {
      if (!isAdmin) throw new Error('Admin privileges required.');
      const target = manufacturingRequests.find((r) => r.id === requestId);
      if (!target) throw new Error('Manufacturing request not found.');
      const now = new Date().toISOString();
      const nextStatus: ManufacturingRequestStatus =
        target.status === 'Request Received' ? 'Under Review' : target.status;

      const activity: ManufacturingActivityEntry = {
        action: `Assigned Manufacturer: ${seller.shopName}`,
        actorUid: user?.uid || 'admin',
        actorName: user?.email || 'ukusa2439@gmail.com',
        createdAt: now,
      };

      const updated: ManufacturingRequest = {
        ...target,
        assignedSellerId: seller.id,
        assignedSellerOwnerUid: seller.ownerUid,
        assignedSellerName: seller.shopName,
        status: nextStatus,
        activityHistory: [...(target.activityHistory || []), activity].slice(-100),
        updatedAt: now,
      };

      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'manufacturingRequests', requestId), {
          assignedSellerId: seller.id,
          assignedSellerOwnerUid: seller.ownerUid,
          assignedSellerName: seller.shopName,
          status: nextStatus,
          activityHistory: updated.activityHistory,
          updatedAt: now,
        });
        batch.set(
          doc(db, 'manufacturingTracking', target.requestNumber),
          toManufacturingTrackingSummary(updated),
          { merge: true }
        );
        await batch.commit();
        await logAdminAction({
          action: 'manufacturer_assigned',
          targetType: 'manufacturing',
          targetId: requestId,
          targetLabel: target.requestNumber,
          details: `Assigned to ${seller.shopName} (${seller.id})`,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `manufacturingRequests/${requestId}`);
      }
    },
    [isAdmin, manufacturingRequests, user, logAdminAction]
  );

  const updateManufacturingStatusAdmin = useCallback(
    async (requestId: string, status: ManufacturingRequestStatus, note?: string) => {
      if (!isAdmin) throw new Error('Admin privileges required.');
      const target = manufacturingRequests.find((r) => r.id === requestId);
      if (!target) throw new Error('Manufacturing request not found.');
      const now = new Date().toISOString();
      const activity: ManufacturingActivityEntry = {
        action: `Status updated to ${status}`,
        actorUid: user?.uid || 'admin',
        actorName: user?.email || 'ukusa2439@gmail.com',
        ...(note?.trim() ? { note: note.trim().slice(0, 300) } : {}),
        createdAt: now,
      };
      const updated: ManufacturingRequest = {
        ...target,
        status,
        activityHistory: [...(target.activityHistory || []), activity].slice(-100),
        updatedAt: now,
      };

      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'manufacturingRequests', requestId), {
          status,
          activityHistory: updated.activityHistory,
          updatedAt: now,
        });
        batch.set(
          doc(db, 'manufacturingTracking', target.requestNumber),
          toManufacturingTrackingSummary(updated),
          { merge: true }
        );
        await batch.commit();
        await logAdminAction({
          action: `manufacturing_status_${sanitizeId(status)}`,
          targetType: 'manufacturing',
          targetId: requestId,
          targetLabel: target.requestNumber,
          details: note || status,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `manufacturingRequests/${requestId}`);
      }
    },
    [isAdmin, manufacturingRequests, user, logAdminAction]
  );

  const saveManufacturingQuotation = useCallback(
    async (
      requestId: string,
      payload: {
        unitPriceUsd: number;
        moq: number;
        sampleCostUsd: number;
        customizationCostUsd: number;
        packagingCostUsd: number;
        shippingEstimateUsd: number;
        productionTimeEstimate: string;
        expiryDate: string;
        termsAndConditions: string;
        note?: string;
      }
    ): Promise<{ quotation: ManufacturingQuotation; whatsappShareUrl?: string }> => {
      if (!user || !user.emailVerified) {
        throw new Error('Authentication required.');
      }
      const target = manufacturingRequests.find((r) => r.id === requestId);
      if (!target) throw new Error('Manufacturing request not found.');
      if (!isAdmin && target.assignedSellerOwnerUid !== user.uid) {
        throw new Error('Only Admin or the assigned manufacturer can prepare quotations.');
      }

      const now = new Date().toISOString();
      const version = (target.quotationHistory?.length || 0) + 1;
      const totalEstimatedUsd = calculateQuotationTotalUsd({
        quantity: target.requiredQuantity,
        unitPriceUsd: payload.unitPriceUsd,
        sampleCostUsd: payload.sampleCostUsd,
        customizationCostUsd: payload.customizationCostUsd,
        packagingCostUsd: payload.packagingCostUsd,
        shippingEstimateUsd: payload.shippingEstimateUsd,
      });

      const quotation: ManufacturingQuotation = {
        version,
        unitPriceUsd: Number(Math.max(0, Number(payload.unitPriceUsd) || 0).toFixed(2)),
        moq: Math.max(1, Math.floor(Number(payload.moq) || 1)),
        sampleCostUsd: Number(Math.max(0, Number(payload.sampleCostUsd) || 0).toFixed(2)),
        customizationCostUsd: Number(
          Math.max(0, Number(payload.customizationCostUsd) || 0).toFixed(2)
        ),
        packagingCostUsd: Number(Math.max(0, Number(payload.packagingCostUsd) || 0).toFixed(2)),
        shippingEstimateUsd: Number(
          Math.max(0, Number(payload.shippingEstimateUsd) || 0).toFixed(2)
        ),
        productionTimeEstimate: payload.productionTimeEstimate.trim().slice(0, 120),
        totalEstimatedUsd,
        expiryDate: payload.expiryDate.trim().slice(0, 32),
        termsAndConditions: payload.termsAndConditions.trim().slice(0, 1500),
        preparedByUid: user.uid,
        preparedByName: (user.displayName || user.email || 'Manufacturer Desk').slice(0, 120),
        preparedAt: now,
        customerDecision: 'pending',
      };

      const history = [...(target.quotationHistory || []), quotation].slice(-20);
      const activity: ManufacturingActivityEntry = {
        action: `Quotation v${version} Issued ($${totalEstimatedUsd.toFixed(2)} USD)`,
        actorUid: user.uid,
        actorName: quotation.preparedByName,
        ...(payload.note?.trim() ? { note: payload.note.trim().slice(0, 300) } : {}),
        createdAt: now,
      };
      const updatedActivity = [...(target.activityHistory || []), activity].slice(-100);
      const updatedTarget: ManufacturingRequest = {
        ...target,
        status: 'Quotation Sent',
        quotation,
        quotationHistory: history,
        activityHistory: updatedActivity,
        updatedAt: now,
      };

      const notif = await dispatchManufacturingNotification({
        stage: 'quotationReady',
        requestNumber: target.requestNumber,
        customerName: target.customerName,
        customerEmail: target.customerEmail,
        productName: target.productName,
        quantity: target.requiredQuantity,
        status: 'Quotation Sent',
        totalUsd: totalEstimatedUsd,
        expiryDate: quotation.expiryDate,
        supportWhatsapp: settings.supportWhatsapp,
        settings,
      });

      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'manufacturingRequests', requestId), {
          status: 'Quotation Sent',
          quotation,
          quotationHistory: history,
          activityHistory: updatedActivity,
          updatedAt: now,
        });
        batch.set(
          doc(db, 'manufacturingTracking', target.requestNumber),
          toManufacturingTrackingSummary(updatedTarget),
          { merge: true }
        );
        await batch.commit();
        if (isAdmin) {
          await logAdminAction({
            action: 'quotation_issued',
            targetType: 'manufacturing',
            targetId: requestId,
            targetLabel: target.requestNumber,
            details: `v${version} — $${totalEstimatedUsd.toFixed(2)} USD`,
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `manufacturingRequests/${requestId}`);
      }

      return { quotation, whatsappShareUrl: notif.whatsappShareUrl };
    },
    [user, isAdmin, manufacturingRequests, settings, logAdminAction]
  );

  const respondToQuotationCustomer = useCallback(
    async (
      requestId: string,
      decision: 'accepted' | 'rejected',
      note?: string
    ): Promise<{ order?: Order; whatsappShareUrl?: string }> => {
      if (!user || !user.emailVerified) {
        throw new Error('Please sign in with Google to accept or reject a quotation.');
      }
      const target = manufacturingRequests.find((r) => r.id === requestId);
      if (!target || !target.quotation) {
        throw new Error('Quotation not found.');
      }
      const isOwningCustomer =
        target.customerUid === user.uid ||
        (user.email && target.customerEmail === user.email.toLowerCase());
      if (!isOwningCustomer && !isAdmin) {
        throw new Error('Only the requesting customer can respond to this quotation.');
      }

      const now = new Date().toISOString();
      const updatedQuote: ManufacturingQuotation = {
        ...target.quotation,
        customerDecision: decision,
        customerDecisionAt: now,
        ...(note?.trim() ? { customerDecisionNote: note.trim().slice(0, 400) } : {}),
      };
      const updatedHistory = (target.quotationHistory || [updatedQuote]).map((q) =>
        q.version === updatedQuote.version ? updatedQuote : q
      );

      if (decision === 'rejected') {
        const activity: ManufacturingActivityEntry = {
          action: `Quotation v${updatedQuote.version} Rejected by Customer`,
          actorUid: user.uid,
          actorName: (user.displayName || user.email || target.customerName).slice(0, 120),
          ...(note?.trim() ? { note: note.trim().slice(0, 300) } : {}),
          createdAt: now,
        };
        const updatedReq: ManufacturingRequest = {
          ...target,
          status: 'Quotation Rejected',
          quotation: updatedQuote,
          quotationHistory: updatedHistory,
          activityHistory: [...(target.activityHistory || []), activity].slice(-100),
          updatedAt: now,
        };
        try {
          const batch = writeBatch(db);
          batch.update(doc(db, 'manufacturingRequests', requestId), {
            status: 'Quotation Rejected',
            quotation: updatedQuote,
            quotationHistory: updatedHistory,
            activityHistory: updatedReq.activityHistory,
            updatedAt: now,
          });
          batch.set(
            doc(db, 'manufacturingTracking', target.requestNumber),
            toManufacturingTrackingSummary(updatedReq),
            { merge: true }
          );
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `manufacturingRequests/${requestId}`);
        }
        return {};
      }

      const acceptCheck = canAcceptQuotation(target.quotation);
      if (!acceptCheck.ok) {
        throw new Error(acceptCheck.reason || 'Quotation cannot be accepted.');
      }

      const assignedSellerId = target.assignedSellerId || 'wlord-official';
      const commissionRate = getCommissionRateForSeller(assignedSellerId);
      const emailHash = target.emailHash || (await sha256Hex(target.customerEmail));
      const { order, tracking, sellerOrder } = buildUnpaidOrderFromAcceptedQuotation({
        request: { ...target, customerUid: target.customerUid || user.uid },
        quotation: updatedQuote,
        commissionRate,
        emailHash,
        actorUid: user.uid,
        actorEmail: user.email || target.customerEmail,
        nowIso: now,
      });

      const notif = await dispatchOrderNotifications(order, settings.supportWhatsapp, settings);
      const finalOrder: Order = {
        ...order,
        emailNotificationStatus: notif.emailNotificationStatus.slice(0, 200),
        whatsappNotificationStatus: notif.whatsappNotificationStatus.slice(0, 200),
      };

      const activity: ManufacturingActivityEntry = {
        action: `Quotation v${updatedQuote.version} Approved & Order ${finalOrder.orderNumber} Created (Awaiting Payment)`,
        actorUid: user.uid,
        actorName: (user.displayName || user.email || target.customerName).slice(0, 120),
        ...(note?.trim() ? { note: note.trim().slice(0, 300) } : {}),
        createdAt: now,
      };
      const updatedReq: ManufacturingRequest = {
        ...target,
        status: 'Order Created',
        quotation: updatedQuote,
        quotationHistory: updatedHistory,
        linkedOrderId: finalOrder.id,
        linkedOrderNumber: finalOrder.orderNumber,
        activityHistory: [...(target.activityHistory || []), activity].slice(-100),
        updatedAt: now,
      };

      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'orders', finalOrder.id), finalOrder);
        batch.set(doc(db, 'orderTracking', finalOrder.orderNumber), tracking);
        batch.set(doc(db, 'sellerOrders', sellerOrder.id), sellerOrder);
        batch.update(doc(db, 'manufacturingRequests', requestId), {
          status: 'Order Created',
          quotation: updatedQuote,
          quotationHistory: updatedHistory,
          linkedOrderId: finalOrder.id,
          linkedOrderNumber: finalOrder.orderNumber,
          activityHistory: updatedReq.activityHistory,
          updatedAt: now,
        });
        batch.set(
          doc(db, 'manufacturingTracking', target.requestNumber),
          toManufacturingTrackingSummary(updatedReq),
          { merge: true }
        );
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `manufacturingRequests/${requestId}`);
      }

      return { order: finalOrder, whatsappShareUrl: notif.whatsappShareUrl };
    },
    [user, isAdmin, manufacturingRequests, getCommissionRateForSeller, settings]
  );

  const updateSampleOrder = useCallback(
    async (
      requestId: string,
      payload: {
        stage?: SampleOrderStage;
        samplePriceUsd?: number;
        sampleCarrier?: string;
        sampleTrackingNumber?: string;
        customerFeedback?: string;
      }
    ): Promise<{ whatsappShareUrl?: string } | void> => {
      if (!user || !user.emailVerified) {
        throw new Error('Authentication required.');
      }
      const target = manufacturingRequests.find((r) => r.id === requestId);
      if (!target) throw new Error('Manufacturing request not found.');

      const isManager = isAdmin || target.assignedSellerOwnerUid === user.uid;
      const isOwningCustomer =
        target.customerUid === user.uid ||
        (user.email && target.customerEmail === user.email.toLowerCase());
      if (!isManager && !isOwningCustomer) {
        throw new Error('Unauthorized to update this sample order.');
      }

      const now = new Date().toISOString();
      const prevSample = target.sampleOrder || {
        requested: true,
        stage: 'Sample Requested' as SampleOrderStage,
      };

      const nextStage: SampleOrderStage = isManager
        ? payload.stage || prevSample.stage
        : payload.customerFeedback
        ? 'Customer Feedback'
        : prevSample.stage === 'Not Requested'
        ? 'Sample Requested'
        : prevSample.stage;

      const updatedSample = {
        ...prevSample,
        requested: true,
        stage: nextStage,
        ...(isManager && typeof payload.samplePriceUsd === 'number'
          ? { samplePriceUsd: Number(Math.max(0, payload.samplePriceUsd).toFixed(2)) }
          : {}),
        ...(isManager && typeof payload.sampleCarrier === 'string'
          ? { sampleCarrier: payload.sampleCarrier.trim().slice(0, 80) }
          : {}),
        ...(isManager && typeof payload.sampleTrackingNumber === 'string'
          ? { sampleTrackingNumber: payload.sampleTrackingNumber.trim().slice(0, 120) }
          : {}),
        ...(typeof payload.customerFeedback === 'string' && payload.customerFeedback.trim()
          ? { customerFeedback: payload.customerFeedback.trim().slice(0, 1000) }
          : {}),
        updatedAt: now,
      };

      const activity: ManufacturingActivityEntry = {
        action: isManager
          ? `Sample Stage: ${nextStage}`
          : `Customer Sample Feedback Submitted`,
        actorUid: user.uid,
        actorName: (user.displayName || user.email || target.customerName).slice(0, 120),
        ...(payload.customerFeedback?.trim()
          ? { note: payload.customerFeedback.trim().slice(0, 300) }
          : {}),
        createdAt: now,
      };

      const updatedReq: ManufacturingRequest = {
        ...target,
        sampleOrder: updatedSample,
        activityHistory: [...(target.activityHistory || []), activity].slice(-100),
        updatedAt: now,
      };

      let whatsappShareUrl: string | undefined;
      if (isManager && payload.stage) {
        const notif = await dispatchManufacturingNotification({
          stage: 'sampleUpdated',
          requestNumber: target.requestNumber,
          customerName: target.customerName,
          customerEmail: target.customerEmail,
          productName: target.productName,
          quantity: target.requiredQuantity,
          status: target.status,
          sampleStage: nextStage,
          supportWhatsapp: settings.supportWhatsapp,
          settings,
        });
        whatsappShareUrl = notif.whatsappShareUrl;
      }

      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'manufacturingRequests', requestId), {
          sampleOrder: updatedSample,
          activityHistory: updatedReq.activityHistory,
          updatedAt: now,
        });
        batch.set(
          doc(db, 'manufacturingTracking', target.requestNumber),
          toManufacturingTrackingSummary(updatedReq),
          { merge: true }
        );
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `manufacturingRequests/${requestId}`);
      }

      return whatsappShareUrl ? { whatsappShareUrl } : undefined;
    },
    [user, isAdmin, manufacturingRequests, settings]
  );

  const updateProductionProgress = useCallback(
    async (
      requestId: string,
      payload: {
        currentStage: ProductionStage;
        estimatedCompletionDate?: string;
        publicUpdateNote?: string;
      }
    ): Promise<{ whatsappShareUrl?: string } | void> => {
      if (!user || !user.emailVerified) throw new Error('Authentication required.');
      const target = manufacturingRequests.find((r) => r.id === requestId);
      if (!target) throw new Error('Manufacturing request not found.');
      if (!isAdmin && target.assignedSellerOwnerUid !== user.uid) {
        throw new Error('Only Admin or the assigned manufacturer can update production stages.');
      }

      const now = new Date().toISOString();
      const stageToStatus: Record<ProductionStage, ManufacturingRequestStatus> = {
        'Order Approved': 'In Production',
        'Materials Preparation': 'In Production',
        Cutting: 'In Production',
        'Printing or Embroidery': 'In Production',
        Stitching: 'In Production',
        'Quality Inspection': 'Quality Inspection',
        Packaging: 'In Production',
        'Ready for Dispatch': 'Ready for Dispatch',
        Shipped: 'Shipped',
      };

      const nextStatus = stageToStatus[payload.currentStage] || 'In Production';
      const updatedProduction = {
        currentStage: payload.currentStage,
        ...(payload.estimatedCompletionDate?.trim()
          ? { estimatedCompletionDate: payload.estimatedCompletionDate.trim().slice(0, 64) }
          : target.production?.estimatedCompletionDate
          ? { estimatedCompletionDate: target.production.estimatedCompletionDate }
          : {}),
        ...(payload.publicUpdateNote?.trim()
          ? { publicUpdateNote: payload.publicUpdateNote.trim().slice(0, 600) }
          : {}),
        startedAt: target.production?.startedAt || now,
        updatedAt: now,
      };

      const activity: ManufacturingActivityEntry = {
        action: `Production Stage: ${payload.currentStage}`,
        actorUid: user.uid,
        actorName: (user.displayName || user.email || 'Factory Team').slice(0, 120),
        ...(payload.publicUpdateNote?.trim()
          ? { note: payload.publicUpdateNote.trim().slice(0, 300) }
          : {}),
        createdAt: now,
      };

      const updatedReq: ManufacturingRequest = {
        ...target,
        status: nextStatus,
        production: updatedProduction,
        activityHistory: [...(target.activityHistory || []), activity].slice(-100),
        updatedAt: now,
      };

      const notif = await dispatchManufacturingNotification({
        stage: 'productionStarted',
        requestNumber: target.requestNumber,
        customerName: target.customerName,
        customerEmail: target.customerEmail,
        productName: target.productName,
        quantity: target.requiredQuantity,
        status: nextStatus,
        productionStage: payload.currentStage,
        estimatedCompletionDate: updatedProduction.estimatedCompletionDate,
        supportWhatsapp: settings.supportWhatsapp,
        settings,
      });

      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'manufacturingRequests', requestId), {
          status: nextStatus,
          production: updatedProduction,
          activityHistory: updatedReq.activityHistory,
          updatedAt: now,
        });
        batch.set(
          doc(db, 'manufacturingTracking', target.requestNumber),
          toManufacturingTrackingSummary(updatedReq),
          { merge: true }
        );
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `manufacturingRequests/${requestId}`);
      }

      return { whatsappShareUrl: notif.whatsappShareUrl };
    },
    [user, isAdmin, manufacturingRequests, settings]
  );

  const getManufacturingInternalNote = useCallback(
    async (requestId: string): Promise<ManufacturingInternalNote | null> => {
      if (!user || !user.emailVerified) return null;
      try {
        const snap = await getDoc(doc(db, 'manufacturingRequests', requestId, 'internal', 'notes'));
        return snap.exists() ? (snap.data() as ManufacturingInternalNote) : null;
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.GET,
          `manufacturingRequests/${requestId}/internal/notes`,
          true
        );
        return null;
      }
    },
    [user]
  );

  const saveManufacturingInternalNote = useCallback(
    async (
      requestId: string,
      payload: { internalFactoryNotes: string; costNotes?: string }
    ) => {
      if (!user || !user.emailVerified) throw new Error('Authentication required.');
      const target = manufacturingRequests.find((r) => r.id === requestId);
      if (!isAdmin && target?.assignedSellerOwnerUid !== user.uid) {
        throw new Error('Only Admin or the assigned manufacturer can edit internal notes.');
      }
      const now = new Date().toISOString();
      const noteDoc: ManufacturingInternalNote = {
        requestId,
        ...(target?.assignedSellerOwnerUid
          ? { assignedSellerOwnerUid: target.assignedSellerOwnerUid }
          : {}),
        internalFactoryNotes: payload.internalFactoryNotes.trim().slice(0, 3000),
        ...(payload.costNotes?.trim() ? { costNotes: payload.costNotes.trim().slice(0, 1000) } : {}),
        updatedByEmail: (user.email || 'staff@wlordmarket.com').slice(0, 160),
        updatedAt: now,
      };
      try {
        await setDoc(doc(db, 'manufacturingRequests', requestId, 'internal', 'notes'), noteDoc);
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.WRITE,
          `manufacturingRequests/${requestId}/internal/notes`
        );
      }
    },
    [user, isAdmin, manufacturingRequests]
  );

  const submitQualityInspection = useCallback(
    async (payload: {
      requestId?: string;
      orderId?: string;
      productId?: string;
      sellerId?: string;
      checklist: QualityInspectionChecklistItem[];
      defectsFound?: string;
      correctiveAction?: string;
      inspectionPhotos: string[];
    }): Promise<QualityInspection> => {
      if (!user || !user.emailVerified) throw new Error('Authentication required.');
      if (!Array.isArray(payload.checklist) || payload.checklist.length !== 10) {
        throw new Error('All 10 Quality Control checklist points are required.');
      }
      const targetReq = payload.requestId
        ? manufacturingRequests.find((r) => r.id === payload.requestId)
        : undefined;

      if (!isAdmin) {
        if (!targetReq || targetReq.assignedSellerOwnerUid !== user.uid) {
          throw new Error(
            'Only Admin or the assigned manufacturer can submit quality control inspections.'
          );
        }
      }

      const id = createClientUuid('qc');
      const now = new Date().toISOString();
      const passedOverall = evaluateQcOverallPassed(payload.checklist);
      const inspectorName = (user.displayName || user.email || 'QC Inspector').slice(0, 120);

      const qcDoc: QualityInspection = {
        id,
        ...(targetReq ? { requestId: targetReq.id, requestNumber: targetReq.requestNumber } : {}),
        ...(payload.orderId ? { orderId: payload.orderId } : {}),
        ...(payload.productId ? { productId: payload.productId } : {}),
        ...(payload.sellerId || targetReq?.assignedSellerId
          ? { sellerId: payload.sellerId || targetReq?.assignedSellerId }
          : {}),
        ...(targetReq?.assignedSellerOwnerUid
          ? { assignedSellerOwnerUid: targetReq.assignedSellerOwnerUid }
          : {}),
        checklist: payload.checklist.map((item) => ({
          key: item.key,
          label: item.label.slice(0, 160),
          status: item.status,
          ...(item.note?.trim() ? { note: item.note.trim().slice(0, 300) } : {}),
        })),
        ...(payload.defectsFound?.trim()
          ? { defectsFound: payload.defectsFound.trim().slice(0, 1500) }
          : {}),
        ...(payload.correctiveAction?.trim()
          ? { correctiveAction: payload.correctiveAction.trim().slice(0, 1500) }
          : {}),
        inspectionPhotos: (payload.inspectionPhotos || []).slice(0, 8),
        passedOverall,
        inspectorUid: user.uid,
        inspectorName,
        inspectedAt: now,
        createdAt: now,
        updatedAt: now,
      };

      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'qualityInspections', id), qcDoc);

        if (targetReq) {
          const summary = {
            latestInspectionId: id,
            passedOverall,
            inspectedAt: now,
            inspectorName,
          };
          const activity: ManufacturingActivityEntry = {
            action: passedOverall
              ? '10-Point Quality Control Passed'
              : '10-Point Quality Control Flagged for Correction',
            actorUid: user.uid,
            actorName: inspectorName,
            ...(payload.defectsFound?.trim()
              ? { note: payload.defectsFound.trim().slice(0, 300) }
              : {}),
            createdAt: now,
          };
          const updatedReq: ManufacturingRequest = {
            ...targetReq,
            status: 'Quality Inspection',
            qualityInspectionSummary: summary,
            activityHistory: [...(targetReq.activityHistory || []), activity].slice(-100),
            updatedAt: now,
          };
          batch.update(doc(db, 'manufacturingRequests', targetReq.id), {
            status: 'Quality Inspection',
            qualityInspectionSummary: summary,
            activityHistory: updatedReq.activityHistory,
            updatedAt: now,
          });
          batch.set(
            doc(db, 'manufacturingTracking', targetReq.requestNumber),
            toManufacturingTrackingSummary(updatedReq),
            { merge: true }
          );

          void dispatchManufacturingNotification({
            stage: 'qcCompleted',
            requestNumber: targetReq.requestNumber,
            customerName: targetReq.customerName,
            customerEmail: targetReq.customerEmail,
            productName: targetReq.productName,
            quantity: targetReq.requiredQuantity,
            status: 'Quality Inspection',
            qcOutcome: passedOverall ? 'Passed (10/10)' : 'Correction Needed',
            supportWhatsapp: settings.supportWhatsapp,
            settings,
          });
        }

        await batch.commit();
        if (isAdmin) {
          await logAdminAction({
            action: passedOverall ? 'qc_inspection_passed' : 'qc_inspection_flagged',
            targetType: 'quality_inspection',
            targetId: id,
            targetLabel: targetReq?.requestNumber || payload.sellerId || id,
            details: `10-point QC inspection: ${passedOverall ? 'PASS' : 'CORRECTION NEEDED'}`,
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `qualityInspections/${id}`);
      }

      return qcDoc;
    },
    [user, isAdmin, manufacturingRequests, settings, logAdminAction]
  );

  const updateManufacturingCategoriesAdmin = useCallback(
    async (categories: CustomManufacturingCategory[]) => {
      if (!isAdmin) throw new Error('Admin privileges required.');
      const sorted = [...categories]
        .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0))
        .map((c, idx) => ({ ...c, displayOrder: idx + 1 }));
      await updateMarketplaceSettings({ customManufacturingCategories: sorted });
      await logAdminAction({
        action: 'manufacturing_categories_updated',
        targetType: 'settings',
        targetId: 'customManufacturingCategories',
        targetLabel: 'Custom Manufacturing Categories',
        details: `${sorted.length} categories saved (${sorted.filter((c) => !c.hidden).length} visible)`,
      });
    },
    [isAdmin, updateMarketplaceSettings, logAdminAction]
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
    manufacturingRequests,
    qualityInspections,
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
    getShippingFeeForCountry,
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
    submitCustomerPaymentProof,
    verifyOrderPaymentAdmin,
    updateOrderShippingAdmin,
    issueOrderRefundAdmin,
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
    submitManufacturingRequest,
    trackManufacturingByNumberAndEmail,
    assignManufacturerAdmin,
    updateManufacturingStatusAdmin,
    saveManufacturingQuotation,
    respondToQuotationCustomer,
    updateSampleOrder,
    updateProductionProgress,
    getManufacturingInternalNote,
    saveManufacturingInternalNote,
    submitQualityInspection,
    updateManufacturingCategoriesAdmin,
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
