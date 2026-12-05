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
  DocumentData,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  QueryDocumentSnapshot,
  setDoc,
  startAfter,
  updateDoc,
  where,
  writeBatch,
  limit,
} from 'firebase/firestore';
import {
  AbandonedCart,
  AdminAuditLog,
  AnalyticsEvent,
  AnalyticsEventType,
  CartItem,
  Coupon,
  CouponRedemption,
  CurrencyCode,
  CurrencyOption,
  CustomManufacturingCategory,
  CustomMeasurementInput,
  CustomerProfile,
  Inquiry,
  LanguageCode,
  LanguageOption,
  LoyaltyAccount,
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
  PointTransaction,
  Product,
  ProductApprovalStatus,
  ProductionStage,
  PromotionCampaign,
  QualityInspection,
  QualityInspectionChecklistItem,
  ReferralRecord,
  Review,
  ReviewModerationStatus,
  ReviewReport,
  ReviewReportReason,
  SampleOrderStage,
  SecurityEvent,
  SecurityEventType,
  SecuritySeverity,
  Seller,
  SellerOrder,
  SellerPayout,
  SellerPrivate,
  SellerStatus,
  SellerTier,
  SellerVerificationHistoryEntry,
  SellerVerificationLevel,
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
  assessCheckoutOrderRisk,
  DEFAULT_TRUST_PAGES,
  findEligibleOrderForProductReview,
  sanitizeSellerSelfUpdate,
  validatePaymentReferenceSubmission,
} from '../services/securityUtils';
import {
  calculateEarnedPointsForOrder,
  calculateMaxRedeemablePoints,
  DEFAULT_FIRST_ORDER_OFFER,
  DEFAULT_LOYALTY_CONFIG,
  DEFAULT_REFERRAL_CONFIG,
  evaluateCouponRules,
  generateCustomerReferralCode,
  normalizeCouponCode,
  resolveLoyaltyTierFromHistory,
} from '../services/loyaltyUtils';
import { expandSearchTokens } from '../services/seoPerformanceUtils';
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
  couponCode?: string;
  pointsToRedeem?: number;
  referralCode?: string;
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
  reviewReports: ReviewReport[];
  securityEvents: SecurityEvent[];
  coupons: Coupon[];
  couponRedemptions: CouponRedemption[];
  loyaltyAccount: LoyaltyAccount | null;
  loyaltyAccounts: LoyaltyAccount[];
  pointTransactions: PointTransaction[];
  referrals: ReferralRecord[];
  promotions: PromotionCampaign[];
  abandonedCarts: AbandonedCart[];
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
  fetchProductsPage: (options?: {
    pageSize?: number;
    cursor?: QueryDocumentSnapshot<DocumentData> | null;
    category?: string;
  }) => Promise<{
    items: Product[];
    lastDoc: QueryDocumentSnapshot<DocumentData> | null;
    hasMore: boolean;
  }>;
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
    comment: string,
    photos?: string[]
  ) => Promise<void>;
  reportReview: (
    reviewId: string,
    reason: ReviewReportReason,
    details?: string
  ) => Promise<void>;
  moderateReviewAdmin: (
    reviewId: string,
    moderationStatus: ReviewModerationStatus,
    note?: string
  ) => Promise<void>;
  resolveReviewReportAdmin: (
    reportId: string,
    status: 'reviewed' | 'dismissed',
    adminNote?: string
  ) => Promise<void>;
  logSecurityEvent: (payload: {
    eventType: SecurityEventType;
    severity: SecuritySeverity;
    summary: string;
    targetType?: string;
    targetId?: string;
    metadataSummary?: string;
  }) => Promise<void>;
  resolveSecurityEventAdmin: (
    eventId: string,
    status: SecurityEvent['status'],
    resolutionNote?: string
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
    updates: Partial<Seller>,
    options?: { verificationNote?: string }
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
  ensureLoyaltyAccount: () => Promise<LoyaltyAccount | null>;
  validateCouponCode: (
    code: string,
    options?: { isWholesale?: boolean; shippingCountry?: string }
  ) => Promise<{
    valid: boolean;
    coupon?: Coupon;
    discountUsd: number;
    freeShippingApplied: boolean;
    reason?: string;
    discountLabel?: string;
  }>;
  validateReferralCode: (
    code: string
  ) => Promise<{ valid: boolean; referrerUid?: string; reason?: string }>;
  buyAgainFromOrder: (order: Order) => { addedCount: number; skippedNames: string[] };
  saveCouponAdmin: (
    coupon: Omit<Coupon, 'createdAt' | 'updatedAt' | 'usageCount'> & { usageCount?: number }
  ) => Promise<void>;
  deleteCouponAdmin: (couponId: string) => Promise<void>;
  savePromotionAdmin: (
    promo: Omit<PromotionCampaign, 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  deletePromotionAdmin: (promoId: string) => Promise<void>;
  approveOrRejectReferralAdmin: (
    referralId: string,
    decision: 'approved' | 'rejected',
    reason?: string
  ) => Promise<void>;
  updateAbandonedCartAdmin: (
    uid: string,
    recoveryStatus: AbandonedCart['recoveryStatus'],
    note?: string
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
  const [reviewReports, setReviewReports] = useState<ReviewReport[]>([]);
  const [securityEvents, setSecurityEvents] = useState<SecurityEvent[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [couponRedemptions, setCouponRedemptions] = useState<CouponRedemption[]>([]);
  const [loyaltyAccount, setLoyaltyAccount] = useState<LoyaltyAccount | null>(null);
  const [loyaltyAccounts, setLoyaltyAccounts] = useState<LoyaltyAccount[]>([]);
  const [pointTransactions, setPointTransactions] = useState<PointTransaction[]>([]);
  const [referrals, setReferrals] = useState<ReferralRecord[]>([]);
  const [promotions, setPromotions] = useState<PromotionCampaign[]>([]);
  const [abandonedCarts, setAbandonedCarts] = useState<AbandonedCart[]>([]);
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
            trustPages: {
              ...DEFAULT_TRUST_PAGES,
              ...(data.trustPages || {}),
            },
            loyaltyConfig: {
              ...DEFAULT_LOYALTY_CONFIG,
              ...(data.loyaltyConfig || {}),
              tiers:
                Array.isArray(data.loyaltyConfig?.tiers) && data.loyaltyConfig.tiers.length > 0
                  ? data.loyaltyConfig.tiers
                  : DEFAULT_LOYALTY_CONFIG.tiers,
            },
            referralConfig: {
              ...DEFAULT_REFERRAL_CONFIG,
              ...(data.referralConfig || {}),
            },
            firstOrderOffer: {
              ...DEFAULT_FIRST_ORDER_OFFER,
              ...(data.firstOrderOffer || {}),
            },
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

    const unsubPromos = onSnapshot(
      collection(db, 'promotions'),
      (snap) => {
        const list = snap.docs.map((d) => ({ ...d.data(), id: d.id } as PromotionCampaign));
        list.sort((a, b) => Date.parse(b.createdAt || '') - Date.parse(a.createdAt || ''));
        setPromotions(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'promotions', true);
      }
    );

    return () => {
      unsubProducts();
      unsubSellers();
      unsubReviews();
      unsubSettings();
      unsubQc();
      unsubPromos();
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
      setReviewReports([]);
      setSecurityEvents([]);
      setCoupons([]);
      setCouponRedemptions([]);
      setLoyaltyAccount(null);
      setLoyaltyAccounts([]);
      setPointTransactions([]);
      setReferrals([]);
      setAbandonedCarts([]);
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
      unsubs.push(
        onSnapshot(
          query(collection(db, 'reviewReports'), orderBy('createdAt', 'desc'), limit(200)),
          (snap) => {
            setReviewReports(snap.docs.map((d) => ({ ...d.data(), id: d.id } as ReviewReport)));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'reviewReports', true)
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'securityEvents'), orderBy('createdAt', 'desc'), limit(300)),
          (snap) => {
            setSecurityEvents(snap.docs.map((d) => ({ ...d.data(), id: d.id } as SecurityEvent)));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'securityEvents', true)
        )
      );
      unsubs.push(
        onSnapshot(
          collection(db, 'coupons'),
          (snap) => {
            const list = snap.docs.map((d) => ({ ...d.data(), id: d.id } as Coupon));
            list.sort((a, b) => Date.parse(b.createdAt || '') - Date.parse(a.createdAt || ''));
            setCoupons(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'coupons', true)
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'couponRedemptions'), orderBy('createdAt', 'desc'), limit(500)),
          (snap) => {
            setCouponRedemptions(
              snap.docs.map((d) => ({ ...d.data(), id: d.id } as CouponRedemption))
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'couponRedemptions', true)
        )
      );
      unsubs.push(
        onSnapshot(
          collection(db, 'loyaltyAccounts'),
          (snap) => {
            setLoyaltyAccounts(
              snap.docs.map((d) => ({ ...d.data(), uid: d.id } as LoyaltyAccount))
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'loyaltyAccounts', true)
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'pointTransactions'), orderBy('createdAt', 'desc'), limit(500)),
          (snap) => {
            setPointTransactions(
              snap.docs.map((d) => ({ ...d.data(), id: d.id } as PointTransaction))
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'pointTransactions', true)
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'referrals'), orderBy('createdAt', 'desc'), limit(300)),
          (snap) => {
            setReferrals(snap.docs.map((d) => ({ ...d.data(), id: d.id } as ReferralRecord)));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'referrals', true)
        )
      );
      unsubs.push(
        onSnapshot(
          collection(db, 'abandonedCarts'),
          (snap) => {
            const list = snap.docs.map((d) => ({ ...d.data(), uid: d.id } as AbandonedCart));
            list.sort((a, b) => Date.parse(b.updatedAt || '') - Date.parse(a.updatedAt || ''));
            setAbandonedCarts(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'abandonedCarts', true)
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
      // Customer's own loyalty wallet, redemptions, point ledger, and scoped referrals
      unsubs.push(
        onSnapshot(
          doc(db, 'loyaltyAccounts', user.uid),
          (snap) => {
            setLoyaltyAccount(snap.exists() ? (snap.data() as LoyaltyAccount) : null);
          },
          (err) => handleFirestoreError(err, OperationType.GET, `loyaltyAccounts/${user.uid}`, true)
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'pointTransactions'), where('customerUid', '==', user.uid)),
          (snap) => {
            const list = snap.docs.map((d) => ({ ...d.data(), id: d.id } as PointTransaction));
            list.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
            setPointTransactions(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'pointTransactions/uid', true)
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'couponRedemptions'), where('customerUid', '==', user.uid)),
          (snap) => {
            setCouponRedemptions(
              snap.docs.map((d) => ({ ...d.data(), id: d.id } as CouponRedemption))
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'couponRedemptions/uid', true)
        )
      );
      const refBuckets: { asReferrer: ReferralRecord[]; asReferred: ReferralRecord[] } = {
        asReferrer: [],
        asReferred: [],
      };
      const syncRefs = () => {
        const merged = new Map<string, ReferralRecord>();
        [...refBuckets.asReferrer, ...refBuckets.asReferred].forEach((r) => merged.set(r.id, r));
        setReferrals(
          Array.from(merged.values()).sort(
            (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
          )
        );
      };
      unsubs.push(
        onSnapshot(
          query(collection(db, 'referrals'), where('referrerUid', '==', user.uid)),
          (snap) => {
            refBuckets.asReferrer = snap.docs.map(
              (d) => ({ ...d.data(), id: d.id } as ReferralRecord)
            );
            syncRefs();
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'referrals/referrer', true)
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'referrals'), where('referredUid', '==', user.uid)),
          (snap) => {
            refBuckets.asReferred = snap.docs.map(
              (d) => ({ ...d.data(), id: d.id } as ReferralRecord)
            );
            syncRefs();
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'referrals/referred', true)
        )
      );
    }

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authReady, user, isAdmin]);

  // Also subscribe to admin user's own loyalty account if they browse My Account
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified || !isAdmin) return;
    const unsub = onSnapshot(
      doc(db, 'loyaltyAccounts', user.uid),
      (snap) => {
        setLoyaltyAccount(snap.exists() ? (snap.data() as LoyaltyAccount) : null);
      },
      (err) => handleFirestoreError(err, OperationType.GET, `loyaltyAccounts/${user.uid}`, true)
    );
    return () => unsub();
  }, [authReady, user, isAdmin]);

  // Sync signed-in buyer's cart to /abandonedCarts/{uid} for cart recovery & cross-device clarity
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified || cart.length === 0) return;
    const timer = window.setTimeout(() => {
      const subtotalUsd = Number(
        cart
          .reduce((acc, item) => {
            const eff =
              typeof item.salePrice === 'number' && item.salePrice > 0 && item.salePrice < item.price
                ? item.salePrice
                : item.price;
            return acc + eff * item.quantity;
          }, 0)
          .toFixed(2)
      );
      const draft: AbandonedCart = {
        uid: user.uid,
        customerEmail: (user.email || '').slice(0, 160),
        customerName: (user.displayName || user.email?.split('@')[0] || 'Customer').slice(0, 120),
        items: cart.slice(0, 25),
        subtotalUsd,
        recoveryStatus: 'active_draft',
        updatedAt: new Date().toISOString(),
      };
      setDoc(doc(db, 'abandonedCarts', user.uid), draft, { merge: true }).catch(() => {
        // Non-blocking cart recovery sync
      });
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [authReady, user, cart]);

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

      const normalizedTokens = rawQuery
        .replace(/t[\s-_]*shirt(s)?/g, 'tshirt')
        .split(/[\s,]+/)
        .filter(Boolean);
      const expandedTerms = expandSearchTokens(rawQuery);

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
          p.manufacturerBrand || '',
          p.seoImageAlt || '',
          sellerMeta?.shopName || '',
          sellerMeta?.businessType || '',
          sellerMeta?.country || '',
          sellerMeta?.city || '',
          wholesaleHint,
          p.sku || '',
          ...(p.tags || []),
          ...(p.seoKeywords || []),
        ]
          .join(' ')
          .toLowerCase()
          .replace(/t[\s-_]*shirt(s)?/g, 'tshirt');

        const directMatch = normalizedTokens.every((tok) => haystack.includes(tok));
        if (directMatch) return true;

        // Check synonym group expansion for each user query token
        return normalizedTokens.every((tok) => {
          if (haystack.includes(tok)) return true;
          const relatedSynonyms = expandSearchTokens(tok);
          return (
            relatedSynonyms.some((syn) => haystack.includes(syn) || p.category.toLowerCase().includes(syn)) ||
            expandedTerms.some((syn) => syn === tok && haystack.includes(syn))
          );
        });
      });
    },
    [products, sellers]
  );

  const fetchProductsPage = useCallback(
    async (options?: {
      pageSize?: number;
      cursor?: QueryDocumentSnapshot<DocumentData> | null;
      category?: string;
    }): Promise<{
      items: Product[];
      lastDoc: QueryDocumentSnapshot<DocumentData> | null;
      hasMore: boolean;
    }> => {
      const pageSize = Math.min(60, Math.max(4, options?.pageSize || 24));
      try {
        const constraints = [
          ...(options?.category && options.category !== 'all'
            ? [where('category', '==', normalizeCategorySlug(options.category))]
            : []),
          where('status', '==', 'active'),
          orderBy('createdAt', 'desc'),
          ...(options?.cursor ? [startAfter(options.cursor)] : []),
          limit(pageSize + 1),
        ];
        const snap = await getDocs(query(collection(db, 'products'), ...constraints));
        const hasMore = snap.docs.length > pageSize;
        const sliceDocs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;
        const items = sliceDocs
          .map((d) => ({ ...d.data(), id: d.id } as Product))
          .filter((p) => isProductPubliclyVisible(p, sellers));
        return {
          items,
          lastDoc: sliceDocs.length > 0 ? sliceDocs[sliceDocs.length - 1] : null,
          hasMore,
        };
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'products/page', true);
        return { items: [], lastDoc: null, hasMore: false };
      }
    },
    [sellers]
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

  const logSecurityEvent = useCallback(
    async (payload: {
      eventType: SecurityEventType;
      severity: SecuritySeverity;
      summary: string;
      targetType?: string;
      targetId?: string;
      metadataSummary?: string;
    }) => {
      const id = createClientUuid('sec');
      const evt: SecurityEvent = {
        id,
        eventType: payload.eventType,
        severity: payload.severity,
        summary: payload.summary.trim().slice(0, 300),
        ...(user?.uid ? { actorUid: user.uid } : {}),
        ...(user?.email ? { actorEmail: user.email.slice(0, 160) } : {}),
        ...(payload.targetType ? { targetType: payload.targetType.slice(0, 64) } : {}),
        ...(payload.targetId ? { targetId: payload.targetId.slice(0, 128) } : {}),
        ...(payload.metadataSummary
          ? { metadataSummary: payload.metadataSummary.slice(0, 400) }
          : {}),
        status: 'open',
        createdAt: new Date().toISOString(),
      };
      try {
        await setDoc(doc(db, 'securityEvents', id), evt);
      } catch {
        // Non-blocking security logging
      }
    },
    [user]
  );

  const resolveSecurityEventAdmin = useCallback(
    async (
      eventId: string,
      status: SecurityEvent['status'],
      resolutionNote?: string
    ) => {
      if (!isAdmin) throw new Error('Admin privileges required.');
      const cleanId = sanitizeId(eventId);
      const now = new Date().toISOString();
      try {
        await updateDoc(doc(db, 'securityEvents', cleanId), {
          status,
          resolvedBy: (user?.email || 'ukusa2439@gmail.com').slice(0, 160),
          resolvedAt: now,
          ...(resolutionNote?.trim()
            ? { resolutionNote: resolutionNote.trim().slice(0, 500) }
            : {}),
        });
        await setDoc(doc(db, 'adminAuditLogs', createClientUuid('log')), {
          id: createClientUuid('log'),
          action: `security_event_${status}`,
          targetType: 'security',
          targetId: cleanId,
          targetLabel: cleanId,
          details: resolutionNote || `Security event marked ${status}`,
          actorUid: user?.uid || 'admin',
          actorEmail: (user?.email || 'ukusa2439@gmail.com').slice(0, 160),
          createdAt: now,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `securityEvents/${cleanId}`);
      }
    },
    [isAdmin, user]
  );

  const ensureLoyaltyAccount = useCallback(async (): Promise<LoyaltyAccount | null> => {
    if (!user || !user.emailVerified) return null;
    if (loyaltyAccount) return loyaltyAccount;
    const now = new Date().toISOString();
    const referralCode = generateCustomerReferralCode(
      user.uid,
      user.displayName || user.email?.split('@')[0]
    );
    const fresh: LoyaltyAccount = {
      uid: user.uid,
      customerEmail: (user.email || '').trim().toLowerCase().slice(0, 160),
      customerName: (user.displayName || user.email?.split('@')[0] || 'Customer').slice(0, 120),
      tier: 'New Customer',
      availablePoints: 0,
      lifetimePointsEarned: 0,
      lifetimePointsRedeemed: 0,
      lifetimePointsExpired: 0,
      confirmedOrdersCount: 0,
      totalQualifyingSpend: 0,
      referralCode,
      updatedAt: now,
    };
    try {
      const existing = await getDoc(doc(db, 'loyaltyAccounts', user.uid));
      if (existing.exists()) {
        return existing.data() as LoyaltyAccount;
      }
      const batch = writeBatch(db);
      batch.set(doc(db, 'loyaltyAccounts', user.uid), fresh);
      batch.set(doc(db, 'referralCodes', referralCode), {
        code: referralCode,
        referrerUid: user.uid,
        active: true,
        createdAt: now,
      });
      await batch.commit();
      setLoyaltyAccount(fresh);
      return fresh;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `loyaltyAccounts/${user.uid}`, true);
      return null;
    }
  }, [user, loyaltyAccount]);

  const validateCouponCode = useCallback(
    async (
      rawCode: string,
      options?: { isWholesale?: boolean; shippingCountry?: string }
    ) => {
      const code = normalizeCouponCode(rawCode);
      if (!code) {
        return {
          valid: false,
          discountUsd: 0,
          freeShippingApplied: false,
          reason: 'Please enter a coupon code.',
        };
      }
      const subtotalUsd = Number(cartSubtotal.toFixed(2));
      const shippingUsd = calculateShippingFeeForCountry(
        options?.shippingCountry,
        subtotalUsd,
        settings
      );

      // Prefer exact Firestore coupon doc lookup
      let couponDoc: Coupon | null = null;
      try {
        const snap = await getDoc(doc(db, 'coupons', code));
        if (snap.exists()) {
          couponDoc = { ...snap.data(), id: snap.id } as Coupon;
        }
      } catch {
        // Fallback to API below
      }

      if (couponDoc) {
        const evalRes = evaluateCouponRules({
          coupon: couponDoc,
          items: cart,
          subtotalUsd,
          shippingFeeUsd: shippingUsd,
          customerUid: user?.emailVerified ? user.uid : undefined,
          customerEmail: user?.email || undefined,
          customerOrders: orders,
          customerRedemptions: couponRedemptions,
          isWholesaleOrder: options?.isWholesale,
        });
        if (!evalRes.valid) {
          return {
            valid: false,
            discountUsd: 0,
            freeShippingApplied: false,
            reason: evalRes.reason,
          };
        }
        return {
          valid: true,
          coupon: couponDoc,
          discountUsd: evalRes.discountUsd,
          freeShippingApplied: evalRes.freeShippingApplied,
          discountLabel: evalRes.discountLabel,
        };
      }

      // Secondary check via backend /api/coupons/validate
      try {
        const res = await fetch('/api/coupons/validate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            code,
            subtotalUsd,
            shippingFeeUsd: shippingUsd,
            items: cart.map((i) => ({
              productId: i.productId,
              category: i.category,
              quantity: i.quantity,
              unitPrice:
                typeof i.salePrice === 'number' && i.salePrice > 0 && i.salePrice < i.price
                  ? i.salePrice
                  : i.price,
            })),
            isWholesaleOrder: Boolean(options?.isWholesale),
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          valid?: boolean;
          discountUsd?: number;
          freeShippingApplied?: boolean;
          reason?: string;
          discountLabel?: string;
        };
        if (res.ok && data.valid) {
          return {
            valid: true,
            discountUsd: Number(data.discountUsd || 0),
            freeShippingApplied: Boolean(data.freeShippingApplied),
            discountLabel: data.discountLabel,
          };
        }
        return {
          valid: false,
          discountUsd: 0,
          freeShippingApplied: false,
          reason: data.reason || `Coupon "${code}" is invalid or expired.`,
        };
      } catch {
        return {
          valid: false,
          discountUsd: 0,
          freeShippingApplied: false,
          reason: `Coupon "${code}" could not be found.`,
        };
      }
    },
    [cart, cartSubtotal, settings, user, orders, couponRedemptions]
  );

  const validateReferralCode = useCallback(
    async (
      rawCode: string
    ): Promise<{ valid: boolean; referrerUid?: string; reason?: string }> => {
      const refCfg = settings.referralConfig || DEFAULT_REFERRAL_CONFIG;
      if (!refCfg.enabled) {
        return { valid: false, reason: 'Referral program is currently disabled.' };
      }
      const code = (rawCode || '').trim().toUpperCase().slice(0, 32);
      if (!code || code.length < 4) {
        return { valid: false, reason: 'Enter a valid referral code.' };
      }
      if (!user || !user.emailVerified) {
        return { valid: false, reason: 'Please sign in with Google to apply a referral code.' };
      }
      if (orders.some((o) => o.orderStatus !== 'Cancelled' && o.customerUid === user.uid)) {
        return { valid: false, reason: 'Referral codes apply only to a customer’s first order.' };
      }
      if (referrals.some((r) => r.referredUid === user.uid)) {
        return { valid: false, reason: 'A referral code has already been applied to your account.' };
      }

      try {
        const snap = await getDoc(doc(db, 'referralCodes', code));
        if (!snap.exists()) {
          return { valid: false, reason: 'Referral code not found.' };
        }
        const data = snap.data() as { code: string; referrerUid: string; active: boolean };
        if (!data.active) {
          return { valid: false, reason: 'This referral code is inactive.' };
        }
        if (data.referrerUid === user.uid) {
          return { valid: false, reason: 'Self-referrals are not permitted.' };
        }
        return { valid: true, referrerUid: data.referrerUid };
      } catch {
        return { valid: false, reason: 'Unable to validate referral code right now.' };
      }
    },
    [settings.referralConfig, user, orders, referrals]
  );

  const buyAgainFromOrder = useCallback(
    (order: Order): { addedCount: number; skippedNames: string[] } => {
      let addedCount = 0;
      const skippedNames: string[] = [];
      for (const item of order.items || []) {
        const currentProduct = products.find((p) => p.id === item.productId);
        if (!currentProduct || !isProductPubliclyVisible(currentProduct, sellers) || currentProduct.stock <= 0) {
          skippedNames.push(item.name);
          continue;
        }
        const safeQty = Math.min(currentProduct.stock, Math.max(1, item.quantity || 1));
        addToCart(currentProduct, safeQty, item.selectedSize, item.selectedColor);
        addedCount++;
      }
      return { addedCount, skippedNames };
    },
    [products, sellers, addToCart]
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

      let validatedPriceMap = new Map<string, number>();
      let subtotal = Number(cartSubtotal.toFixed(2));
      let shipping = calculateShippingFeeForCountry(input.country, subtotal, settings);
      let couponCodeApplied = '';
      let couponDiscount = 0;
      let pointsRedeemed = 0;
      let pointsDiscount = 0;
      let discount = 0;
      let total = Number((subtotal + shipping).toFixed(2));

      // Local verification of optional coupon & loyalty points before server check
      const loyaltyCfg = settings.loyaltyConfig || DEFAULT_LOYALTY_CONFIG;
      let appliedCouponObj: Coupon | undefined;
      if (input.couponCode?.trim()) {
        const couponCheck = await validateCouponCode(input.couponCode, {
          shippingCountry: input.country,
        });
        if (!couponCheck.valid) {
          throw new Error(couponCheck.reason || 'Invalid coupon code.');
        }
        couponCodeApplied = couponCheck.coupon?.code || normalizeCouponCode(input.couponCode);
        appliedCouponObj = couponCheck.coupon;
        couponDiscount = couponCheck.discountUsd;
        if (couponCheck.freeShippingApplied) {
          shipping = 0;
        }
      }

      if (input.pointsToRedeem && input.pointsToRedeem > 0) {
        if (!user || !user.emailVerified) {
          throw new Error('Please sign in with Google to redeem loyalty points.');
        }
        if (!loyaltyCfg.enabled) {
          throw new Error('Loyalty point redemption is currently disabled.');
        }
        if (
          couponCodeApplied &&
          !loyaltyCfg.allowCouponAndPointsStacking &&
          !appliedCouponObj?.stackableWithPoints
        ) {
          throw new Error('Reward points cannot be combined with this coupon code.');
        }
        const avail = loyaltyAccount?.availablePoints || 0;
        const cap = calculateMaxRedeemablePoints(
          avail,
          Math.max(0, subtotal - couponDiscount),
          loyaltyCfg
        );
        if (input.pointsToRedeem < (loyaltyCfg.minPointsToRedeem || 50)) {
          throw new Error(`Minimum ${loyaltyCfg.minPointsToRedeem || 50} points required to redeem.`);
        }
        pointsRedeemed = Math.min(Math.floor(input.pointsToRedeem), cap.maxPoints);
        pointsDiscount = Number((pointsRedeemed * (loyaltyCfg.usdValuePerPoint || 0.05)).toFixed(2));
      }

      // Check optional referral code
      let validReferrerUid: string | undefined;
      let cleanReferralUsed = '';
      if (input.referralCode?.trim()) {
        const refCheck = await validateReferralCode(input.referralCode);
        if (!refCheck.valid) {
          throw new Error(refCheck.reason || 'Referral code is not eligible.');
        }
        validReferrerUid = refCheck.referrerUid;
        cleanReferralUsed = input.referralCode.trim().toUpperCase().slice(0, 32);
      }

      discount = Number((couponDiscount + pointsDiscount).toFixed(2));
      total = Number(Math.max(0, subtotal + shipping - discount).toFixed(2));

      try {
        const validateRes = await fetch('/api/orders/validate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            country: input.country.trim(),
            couponCode: couponCodeApplied || undefined,
            pointsDiscountUsd: pointsDiscount,
            items: cart.map((i) => ({
              productId: i.productId,
              name: i.name,
              category: i.category,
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

      // Prompt 9: Fraud, contact integrity & duplicate order submission guard
      const risk = assessCheckoutOrderRisk({
        customerName: input.customerName,
        customerEmail: input.customerEmail,
        customerPhone: input.customerPhone,
        address: input.address,
        city: input.city,
        country: input.country,
        items: itemsPayload,
        subtotal,
        shippingCost: shipping,
        discount,
        total,
        existingOrders: orders,
      });

      if (!risk.validContact) {
        void logSecurityEvent({
          eventType: 'suspicious_order',
          severity: 'medium',
          summary: `Checkout blocked due to invalid contact format: ${risk.summary}`,
          targetType: 'checkout',
          metadataSummary: input.customerEmail,
        });
        throw new Error(risk.contactError || 'Please check your shipping contact information.');
      }

      if (risk.duplicateDetected) {
        void logSecurityEvent({
          eventType: 'duplicate_order',
          severity: 'medium',
          summary: `Blocked rapid duplicate checkout attempt for ${input.customerEmail}`,
          targetType: 'checkout',
          metadataSummary: risk.summary,
        });
        throw new Error(
          'A matching order from your email was just placed within the last 2 minutes. Please check My Account or Order Tracking instead of submitting twice.'
        );
      }

      if (risk.flaggedForReview) {
        void logSecurityEvent({
          eventType: 'suspicious_order',
          severity: risk.score >= 45 ? 'high' : 'low',
          summary: `Order flagged for Admin review (Score ${risk.score}): ${risk.summary}`,
          targetType: 'checkout',
          metadataSummary: `Subtotal $${subtotal.toFixed(2)} / Total $${total.toFixed(2)}`,
        });
      }

      const orderId = createClientUuid('ord');
      const orderNumber = `WLM-${Date.now().toString(36).toUpperCase().slice(-5)}${Math.random()
        .toString(36)
        .toUpperCase()
        .slice(2, 5)}`;
      const now = new Date().toISOString();
      const verifiedUid = user && user.emailVerified ? user.uid : '';
      const paymentMethod: PaymentMethodType = input.paymentMethod || 'payoneer_link';

      const discountNotes: string[] = [];
      if (couponCodeApplied) {
        discountNotes.push(
          `Coupon ${couponCodeApplied}${couponDiscount > 0 ? ` (-$${couponDiscount.toFixed(2)})` : ' (Free Shipping)'}`
        );
      }
      if (pointsRedeemed > 0 && pointsDiscount > 0) {
        discountNotes.push(`${pointsRedeemed} loyalty points (-$${pointsDiscount.toFixed(2)})`);
      }

      const initialHistory: OrderStatusHistoryEntry[] = [
        {
          orderStatus: 'New Order',
          paymentStatus: 'Awaiting Payment',
          changedByUid: verifiedUid || 'guest',
          changedByEmail: input.customerEmail.trim().slice(0, 160),
          note: `Order placed via checkout (${paymentMethod.replace('_', ' ')})${
            discountNotes.length ? ` · Discounts: ${discountNotes.join(', ')}` : ''
          }`,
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
        ...(couponCodeApplied ? { couponCode: couponCodeApplied, couponDiscount } : {}),
        ...(pointsRedeemed > 0 ? { pointsRedeemed, pointsDiscount } : {}),
        ...(cleanReferralUsed ? { referralCodeUsed: cleanReferralUsed } : {}),
        ...(discountNotes.length > 0 ? { discountDetails: discountNotes.join('; ').slice(0, 300) } : {}),
        shippingCost: shipping,
        total,
        currencyCode: 'USD',
        orderStatus: 'New Order',
        paymentStatus: 'Awaiting Payment',
        paymentMethod,
        statusHistory: initialHistory,
        ...(risk.flaggedForReview
          ? {
              fraudFlags: risk.flags,
              fraudScore: risk.score,
              flaggedForReview: true,
            }
          : {}),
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

        // Record signed-in coupon redemption, redeemed loyalty points, pending referral, & cart recovery
        if (verifiedUid && couponCodeApplied) {
          const redId = createClientUuid('red');
          const redDoc: CouponRedemption = {
            id: redId,
            couponCode: couponCodeApplied,
            customerUid: verifiedUid,
            customerEmail: orderDoc.customerEmail,
            orderId,
            orderNumber,
            discountAppliedUsd: couponDiscount,
            createdAt: now,
          };
          batch.set(doc(db, 'couponRedemptions', redId), redDoc);
          if (isAdmin && appliedCouponObj) {
            batch.update(doc(db, 'coupons', appliedCouponObj.id), {
              usageCount: (appliedCouponObj.usageCount || 0) + 1,
              updatedAt: now,
            });
          }
        }

        if (verifiedUid && pointsRedeemed > 0 && loyaltyAccount) {
          const txId = createClientUuid('pts');
          const ptTx: PointTransaction = {
            id: txId,
            customerUid: verifiedUid,
            type: 'redeemed',
            points: -pointsRedeemed,
            orderId,
            orderNumber,
            description: `Redeemed ${pointsRedeemed} points on order ${orderNumber} (-$${pointsDiscount.toFixed(2)} USD)`,
            createdAt: now,
          };
          batch.set(doc(db, 'pointTransactions', txId), ptTx);
          batch.update(doc(db, 'loyaltyAccounts', verifiedUid), {
            availablePoints: Math.max(0, loyaltyAccount.availablePoints - pointsRedeemed),
            lifetimePointsRedeemed: (loyaltyAccount.lifetimePointsRedeemed || 0) + pointsRedeemed,
            updatedAt: now,
          });
        }

        if (verifiedUid && validReferrerUid && cleanReferralUsed) {
          const refId = `ref_${sanitizeId(verifiedUid)}`.slice(0, 120);
          const refDoc: ReferralRecord = {
            id: refId,
            referralCode: cleanReferralUsed,
            referrerUid: validReferrerUid,
            referrerEmail: '',
            referredUid: verifiedUid,
            referredEmail: orderDoc.customerEmail.toLowerCase(),
            orderId,
            orderNumber,
            qualifyingSpendUsd: subtotal,
            rewardPointsAwarded: (settings.referralConfig || DEFAULT_REFERRAL_CONFIG).referrerRewardPoints,
            status: 'pending',
            createdAt: now,
            updatedAt: now,
          };
          batch.set(doc(db, 'referrals', refId), refDoc);
        }

        if (verifiedUid) {
          batch.set(
            doc(db, 'abandonedCarts', verifiedUid),
            {
              uid: verifiedUid,
              customerEmail: orderDoc.customerEmail,
              customerName: orderDoc.customerName,
              items: [],
              subtotalUsd: 0,
              recoveryStatus: 'recovered',
              lastRecoveryNote: `Converted to order ${orderNumber}`,
              updatedAt: now,
            },
            { merge: true }
          );
        }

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
    [
      cart,
      products,
      cartSubtotal,
      settings,
      user,
      orders,
      loyaltyAccount,
      isAdmin,
      validateCouponCode,
      validateReferralCode,
      logSecurityEvent,
      getCommissionRateForSeller,
      clearCart,
      trackAnalyticsEvent,
    ]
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
    async (productId: string, rating: number, comment: string, photos?: string[]) => {
      if (!user || !user.emailVerified) {
        throw new Error('Please sign in with Google to submit a review.');
      }
      const eligibleOrder = findEligibleOrderForProductReview(
        productId,
        user.uid,
        user.email || undefined,
        orders
      );
      if (!eligibleOrder) {
        void logSecurityEvent({
          eventType: 'unauthorized_access',
          severity: 'low',
          summary: `Unverified buyer attempted review submission on product ${productId}`,
          targetType: 'product',
          targetId: productId,
        });
        throw new Error(
          'Only customers with a verified order containing this product can submit a review.'
        );
      }
      const cleanPid = sanitizeId(productId);
      const id = `rev_${cleanPid}_${sanitizeId(user.uid)}`.slice(0, 120);
      const existingReview = reviews.find(
        (r) => r.id === id || (r.productId === cleanPid && r.authorUid === user.uid)
      );
      if (existingReview) {
        throw new Error('You have already submitted a verified buyer review for this product.');
      }

      const safePhotos = (photos || [])
        .map((u) => sanitizeSafeUrl(u, true))
        .filter(Boolean)
        .slice(0, 4);

      const review: Review = {
        id,
        productId: cleanPid,
        authorUid: user.uid,
        authorName: (user.displayName || user.email?.split('@')[0] || 'Verified Buyer').slice(0, 80),
        rating: Math.min(5, Math.max(1, Math.round(rating))),
        comment: comment.trim().slice(0, 1000),
        orderId: eligibleOrder.id,
        reviewKey: `${cleanPid}_${user.uid}`,
        ...(safePhotos.length > 0 ? { photos: safePhotos } : {}),
        verifiedPurchase: true,
        moderationStatus: 'approved',
        createdAt: new Date().toISOString(),
      };
      try {
        await setDoc(doc(db, 'reviews', id), review);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `reviews/${id}`);
      }
    },
    [user, orders, reviews, logSecurityEvent]
  );

  const reportReview = useCallback(
    async (reviewId: string, reason: ReviewReportReason, details?: string) => {
      const target = reviews.find((r) => r.id === reviewId);
      if (!target) throw new Error('Review could not be found.');
      const now = new Date().toISOString();
      const id = createClientUuid('rep');
      const reportDoc: ReviewReport = {
        id,
        reviewId: target.id,
        productId: target.productId,
        reviewAuthorName: target.authorName,
        reviewCommentExcerpt: target.comment.slice(0, 160),
        ...(user?.uid ? { reporterUid: user.uid } : {}),
        ...(user?.email ? { reporterEmail: user.email.slice(0, 160) } : {}),
        reason,
        ...(details?.trim() ? { details: details.trim().slice(0, 600) } : {}),
        status: 'open',
        createdAt: now,
        updatedAt: now,
      };
      try {
        await setDoc(doc(db, 'reviewReports', id), reportDoc);
        void logSecurityEvent({
          eventType: 'review_reported',
          severity: 'low',
          summary: `Review ${target.id} reported (${reason}) on product ${target.productId}`,
          targetType: 'review',
          targetId: target.id,
          metadataSummary: reportDoc.reviewCommentExcerpt,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `reviewReports/${id}`);
      }
    },
    [reviews, user, logSecurityEvent]
  );

  const moderateReviewAdmin = useCallback(
    async (reviewId: string, moderationStatus: ReviewModerationStatus, note?: string) => {
      if (!isAdmin) throw new Error('Admin privileges required.');
      const cleanId = sanitizeId(reviewId);
      const now = new Date().toISOString();
      try {
        await updateDoc(doc(db, 'reviews', cleanId), {
          moderationStatus,
          ...(note?.trim() ? { moderationNote: note.trim().slice(0, 400) } : {}),
          moderatedAt: now,
          moderatedBy: (user?.email || 'ukusa2439@gmail.com').slice(0, 160),
        });
        await setDoc(doc(db, 'adminAuditLogs', createClientUuid('log')), {
          id: createClientUuid('log'),
          action: `review_${moderationStatus}`,
          targetType: 'review',
          targetId: cleanId,
          targetLabel: cleanId,
          details: note || `Moderation status set to ${moderationStatus}`,
          actorUid: user?.uid || 'admin',
          actorEmail: (user?.email || 'ukusa2439@gmail.com').slice(0, 160),
          createdAt: now,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `reviews/${cleanId}`);
      }
    },
    [isAdmin, user]
  );

  const resolveReviewReportAdmin = useCallback(
    async (
      reportId: string,
      status: 'reviewed' | 'dismissed',
      adminNote?: string
    ) => {
      if (!isAdmin) throw new Error('Admin privileges required.');
      const cleanId = sanitizeId(reportId);
      const now = new Date().toISOString();
      try {
        await updateDoc(doc(db, 'reviewReports', cleanId), {
          status,
          ...(adminNote?.trim() ? { adminNote: adminNote.trim().slice(0, 400) } : {}),
          resolvedBy: (user?.email || 'ukusa2439@gmail.com').slice(0, 160),
          resolvedAt: now,
          updatedAt: now,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `reviewReports/${cleanId}`);
      }
    },
    [isAdmin, user]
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

      const initialVerificationEntry: SellerVerificationHistoryEntry = {
        level: 'Information Submitted',
        status: 'pending',
        action: 'Seller registration submitted for Administrator vetting',
        actorUid: user.uid,
        actorEmail: (user.email || '').slice(0, 160),
        changedAt: now,
      };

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
        verificationLevel: 'Information Submitted',
        verificationHistory: [initialVerificationEntry],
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
      const { safeUpdates: safePublic, attemptedRestrictedFields } = sanitizeSellerSelfUpdate(publicUpdates);
      if (attemptedRestrictedFields.length > 0 && !isAdmin) {
        void logSecurityEvent({
          eventType: 'unauthorized_seller_edit',
          severity: 'high',
          summary: `Blocked restricted seller self-update fields: ${attemptedRestrictedFields.join(', ')}`,
          targetType: 'seller',
          targetId: sellerId,
        });
      }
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
    [user, isAdmin, logSecurityEvent]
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
        ...(Array.isArray(payload.seoKeywords) && payload.seoKeywords.length > 0
          ? { seoKeywords: payload.seoKeywords.slice(0, 20) }
          : {}),
        ...(payload.seoImageAlt?.trim()
          ? { seoImageAlt: payload.seoImageAlt.trim().slice(0, 240) }
          : {}),
        ...(payload.manufacturerBrand?.trim()
          ? { manufacturerBrand: payload.manufacturerBrand.trim().slice(0, 120) }
          : {}),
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

        if (
          targetOrder &&
          (nextStatus === 'Cancelled' || nextStatus === 'Refunded') &&
          targetOrder.customerUid &&
          typeof targetOrder.pointsEarned === 'number' &&
          targetOrder.pointsEarned > 0 &&
          !targetOrder.pointsReversed
        ) {
          try {
            const accSnap = await getDoc(doc(db, 'loyaltyAccounts', targetOrder.customerUid));
            if (accSnap.exists()) {
              const acc = accSnap.data() as LoyaltyAccount;
              const revPts = Math.abs(targetOrder.pointsEarned);
              const revTxId = `pts_rev_${sanitizeId(targetOrder.id)}`.slice(0, 120);
              const revBatch = writeBatch(db);
              revBatch.set(doc(db, 'pointTransactions', revTxId), {
                id: revTxId,
                customerUid: targetOrder.customerUid,
                type: 'reversed',
                points: -revPts,
                orderId: targetOrder.id,
                orderNumber: targetOrder.orderNumber,
                description: `Reversed ${revPts} points due to ${nextStatus.toLowerCase()} on order ${targetOrder.orderNumber}`,
                createdAt: now,
              });
              revBatch.update(doc(db, 'loyaltyAccounts', targetOrder.customerUid), {
                availablePoints: Math.max(0, (acc.availablePoints || 0) - revPts),
                updatedAt: now,
              });
              revBatch.update(doc(db, 'orders', targetOrder.id), {
                pointsReversed: true,
                updatedAt: now,
              });
              await revBatch.commit();
            }
          } catch (revErr) {
            handleFirestoreError(revErr, OperationType.WRITE, `pointTransactions/rev_${targetOrder.id}`, true);
          }
        }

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

      // Prompt 9: Validate & deduplicate submitted payment reference
      const refCheck = validatePaymentReferenceSubmission({
        reference: payload.paymentReference,
        orderId,
        existingOrders: orders,
      });
      if (!refCheck.valid) {
        void logSecurityEvent({
          eventType: refCheck.duplicateReference
            ? 'duplicate_payment_reference'
            : 'invalid_payment_reference',
          severity: refCheck.duplicateReference ? 'high' : 'medium',
          summary: `${refCheck.reason || 'Invalid payment reference'} (Order ${targetOrder.orderNumber})`,
          targetType: 'order',
          targetId: orderId,
          metadataSummary: payload.paymentReference.trim().slice(0, 80),
        });
        throw new Error(refCheck.reason || 'Please enter a valid, unique transaction reference.');
      }

      const reference = payload.paymentReference.trim().slice(0, 160);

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
    [user, isAdmin, orders, settings, logSecurityEvent]
  );

  const verifyOrderPaymentAdmin = useCallback(
    async (
      orderId: string,
      decision: 'confirm' | 'reject',
      note?: string
    ): Promise<{ emailNotificationStatus?: string; whatsappShareUrl?: string }> => {
      if (!isAdmin) throw new Error('Admin privileges required.');
      const now = new Date().toISOString();
      const targetOrder = orders.find((o) => o.id === orderId);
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

        // Prompt 11: Award Loyalty Points & Tier Upgrade ONLY on Admin payment confirmation (never double-award)
        if (targetOrder && targetOrder.customerUid && !targetOrder.pointsEarned) {
          const loyaltyCfg = settings.loyaltyConfig || DEFAULT_LOYALTY_CONFIG;
          if (loyaltyCfg.enabled) {
            const custOrdersConfirmed = orders.filter(
              (o) =>
                (o.customerUid === targetOrder.customerUid ||
                  o.id === targetOrder.id) &&
                o.orderStatus !== 'Cancelled' &&
                o.orderStatus !== 'Refunded' &&
                (o.id === targetOrder.id ||
                  o.paymentStatus === 'Payment Confirmed' ||
                  o.paymentStatus === 'Paid')
            );
            const totalQualifyingSpend = Number(
              custOrdersConfirmed
                .reduce((acc, o) => acc + Number(o.total || 0), 0)
                .toFixed(2)
            );
            const existingAccSnap = await getDoc(
              doc(db, 'loyaltyAccounts', targetOrder.customerUid)
            );
            const existingAcc = existingAccSnap.exists()
              ? (existingAccSnap.data() as LoyaltyAccount)
              : null;
            const currentTier = existingAcc?.tier || 'New Customer';
            const eligibleSpend = Math.max(
              0,
              Number(targetOrder.subtotal || targetOrder.total || 0) -
                Number(targetOrder.discount || 0)
            );
            const earnedPoints = calculateEarnedPointsForOrder(
              eligibleSpend,
              currentTier,
              loyaltyCfg
            );
            const nextTier = resolveLoyaltyTierFromHistory(
              custOrdersConfirmed.length,
              totalQualifyingSpend,
              loyaltyCfg
            );
            const expiresAt = new Date(
              Date.now() + (loyaltyCfg.pointsExpiryDays || 365) * 86400 * 1000
            ).toISOString();
            const referralCode =
              existingAcc?.referralCode ||
              generateCustomerReferralCode(
                targetOrder.customerUid,
                targetOrder.customerName
              );

            const batch = writeBatch(db);
            const nextWallet: LoyaltyAccount = {
              uid: targetOrder.customerUid,
              customerEmail: targetOrder.customerEmail.toLowerCase().slice(0, 160),
              customerName: targetOrder.customerName.slice(0, 120),
              tier: nextTier,
              availablePoints: (existingAcc?.availablePoints || 0) + earnedPoints,
              lifetimePointsEarned: (existingAcc?.lifetimePointsEarned || 0) + earnedPoints,
              lifetimePointsRedeemed: existingAcc?.lifetimePointsRedeemed || 0,
              lifetimePointsExpired: existingAcc?.lifetimePointsExpired || 0,
              confirmedOrdersCount: custOrdersConfirmed.length,
              totalQualifyingSpend,
              referralCode,
              ...(targetOrder.referralCodeUsed && !existingAcc?.referredByCode
                ? { referredByCode: targetOrder.referralCodeUsed }
                : existingAcc?.referredByCode
                ? { referredByCode: existingAcc.referredByCode }
                : {}),
              lastEarnedAt: now,
              updatedAt: now,
            };
            batch.set(doc(db, 'loyaltyAccounts', targetOrder.customerUid), nextWallet, {
              merge: true,
            });
            if (!existingAcc) {
              batch.set(
                doc(db, 'referralCodes', referralCode),
                {
                  code: referralCode,
                  referrerUid: targetOrder.customerUid,
                  active: true,
                  createdAt: now,
                },
                { merge: true }
              );
            }
            if (earnedPoints > 0) {
              const txId = `pts_earn_${sanitizeId(targetOrder.id)}`.slice(0, 120);
              const ptTx: PointTransaction = {
                id: txId,
                customerUid: targetOrder.customerUid,
                type: 'earned',
                points: earnedPoints,
                orderId: targetOrder.id,
                orderNumber: targetOrder.orderNumber,
                description: `Earned ${earnedPoints} points for confirmed order ${targetOrder.orderNumber}`,
                expiresAt,
                createdAt: now,
              };
              batch.set(doc(db, 'pointTransactions', txId), ptTx);
              batch.update(doc(db, 'orders', targetOrder.id), {
                pointsEarned: earnedPoints,
                updatedAt: now,
              });
            }
            await batch.commit();
          }
        }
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
    [isAdmin, user, orders, settings.loyaltyConfig, updateOrderAdmin]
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
    async (
      sellerId: string,
      updates: Partial<Seller>,
      options?: { verificationNote?: string }
    ) => {
      if (!isAdmin) throw new Error('Admin privileges required.');
      const target = sellers.find((s) => s.id === sellerId);
      const now = new Date().toISOString();
      try {
        const nextStatus: SellerStatus = updates.status || target?.status || 'pending';
        let nextLevel: SellerVerificationLevel | undefined = updates.verificationLevel;
        if (!nextLevel) {
          if (updates.status === 'suspended' || updates.status === 'rejected') {
            nextLevel = 'Suspended Seller';
          } else if (updates.status === 'active' && !target?.verificationLevel) {
            nextLevel = 'Under Review';
          } else {
            nextLevel = target?.verificationLevel || 'New Seller';
          }
        }

        const prevVerHistory = Array.isArray(target?.verificationHistory)
          ? target.verificationHistory
          : [];
        const levelChanged =
          nextLevel !== target?.verificationLevel ||
          nextStatus !== target?.status ||
          Boolean(options?.verificationNote);
        const verEntry: SellerVerificationHistoryEntry | null = levelChanged
          ? {
              level: nextLevel,
              status: nextStatus,
              action: `Verification updated to ${nextLevel} (${nextStatus})`,
              actorUid: user?.uid || 'admin',
              actorEmail: (user?.email || 'ukusa2439@gmail.com').slice(0, 160),
              ...(options?.verificationNote?.trim()
                ? { note: options.verificationNote.trim().slice(0, 300) }
                : {}),
              changedAt: now,
            }
          : null;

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
          verificationLevel: nextLevel,
          ...(verEntry
            ? { verificationHistory: [...prevVerHistory, verEntry].slice(-30) }
            : {}),
          ...(nextLevel === 'Verified Seller' && !target?.verifiedAt
            ? {
                verifiedAt: now,
                verifiedByAdmin: (user?.email || 'ukusa2439@gmail.com').slice(0, 160),
              }
            : {}),
          updatedAt: now,
        };
        await setDoc(doc(db, 'sellers', sellerId), merged, { merge: true });
        await logAdminAction({
          action: updates.verificationLevel
            ? `seller_verification_${sanitizeId(updates.verificationLevel)}`
            : updates.status
            ? `seller_status_${updates.status}`
            : updates.tier
            ? `seller_tier_${updates.tier}`
            : 'seller_updated',
          targetType: 'seller',
          targetId: sellerId,
          targetLabel: merged.shopName,
          details:
            options?.verificationNote ||
            Object.keys(updates).join(', '),
        });
        if (updates.status === 'suspended' || updates.status === 'rejected' || updates.verificationLevel === 'Suspended Seller') {
          void logSecurityEvent({
            eventType: 'seller_status_changed',
            severity: 'medium',
            summary: `Seller "${merged.shopName}" status changed to ${nextStatus} / ${nextLevel}`,
            targetType: 'seller',
            targetId: sellerId,
            metadataSummary: options?.verificationNote || updates.suspensionReason,
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `sellers/${sellerId}`);
      }
    },
    [isAdmin, sellers, user, logAdminAction, logSecurityEvent]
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

  // ================= PROMPT 11: COUPONS, PROMOTIONS, REFERRALS & RECOVERY ADMIN =================

  const saveCouponAdmin = useCallback(
    async (
      payload: Omit<Coupon, 'createdAt' | 'updatedAt' | 'usageCount'> & { usageCount?: number }
    ) => {
      if (!isAdmin) throw new Error('Admin privileges required.');
      const code = normalizeCouponCode(payload.code || payload.id);
      if (code.length < 3) {
        throw new Error('Coupon code must contain at least 3 alphanumeric characters.');
      }
      const now = new Date().toISOString();
      const existing = coupons.find((c) => c.id === code);
      const couponDoc: Coupon = {
        ...payload,
        id: code,
        code,
        usageCount: existing?.usageCount ?? payload.usageCount ?? 0,
        createdByEmail: existing?.createdByEmail || (user?.email || 'ukusa2439@gmail.com').slice(0, 160),
        createdAt: existing?.createdAt || now,
        updatedAt: now,
      };
      try {
        await setDoc(doc(db, 'coupons', code), couponDoc);
        await logAdminAction({
          action: existing ? 'coupon_updated' : 'coupon_created',
          targetType: 'marketing',
          targetId: code,
          targetLabel: code,
          details: `${couponDoc.discountType} (${couponDoc.discountValue}) · Active: ${couponDoc.active}`,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `coupons/${code}`);
      }
    },
    [isAdmin, coupons, user, logAdminAction]
  );

  const deleteCouponAdmin = useCallback(
    async (couponId: string) => {
      if (!isAdmin) throw new Error('Admin privileges required.');
      const cleanId = normalizeCouponCode(couponId);
      try {
        await deleteDoc(doc(db, 'coupons', cleanId));
        await logAdminAction({
          action: 'coupon_deleted',
          targetType: 'marketing',
          targetId: cleanId,
          targetLabel: cleanId,
          details: 'Coupon deleted by Administrator',
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `coupons/${cleanId}`);
      }
    },
    [isAdmin, logAdminAction]
  );

  const savePromotionAdmin = useCallback(
    async (payload: Omit<PromotionCampaign, 'createdAt' | 'updatedAt'>) => {
      if (!isAdmin) throw new Error('Admin privileges required.');
      const id = sanitizeId(payload.id) || createClientUuid('promo');
      const existing = promotions.find((p) => p.id === id);
      const now = new Date().toISOString();
      const promoDoc: PromotionCampaign = {
        ...payload,
        id,
        title: payload.title.trim().slice(0, 120),
        headline: payload.headline.trim().slice(0, 160),
        bannerText: payload.bannerText.trim().slice(0, 400),
        destinationPath: (payload.destinationPath || '/products').trim().slice(0, 200),
        createdAt: existing?.createdAt || now,
        updatedAt: now,
      };
      try {
        await setDoc(doc(db, 'promotions', id), promoDoc);
        await logAdminAction({
          action: existing ? 'promotion_updated' : 'promotion_created',
          targetType: 'marketing',
          targetId: id,
          targetLabel: promoDoc.title,
          details: `Approved: ${promoDoc.approvedByAdmin} · Enabled: ${promoDoc.enabled}`,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `promotions/${id}`);
      }
    },
    [isAdmin, promotions, logAdminAction]
  );

  const deletePromotionAdmin = useCallback(
    async (promoId: string) => {
      if (!isAdmin) throw new Error('Admin privileges required.');
      const cleanId = sanitizeId(promoId);
      try {
        await deleteDoc(doc(db, 'promotions', cleanId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `promotions/${cleanId}`);
      }
    },
    [isAdmin]
  );

  const approveOrRejectReferralAdmin = useCallback(
    async (referralId: string, decision: 'approved' | 'rejected', reason?: string) => {
      if (!isAdmin) throw new Error('Admin privileges required.');
      const target = referrals.find((r) => r.id === referralId);
      if (!target) throw new Error('Referral record not found.');
      if (target.status === decision) return;
      if (target.referrerUid === target.referredUid) {
        throw new Error('Self-referrals are blocked.');
      }
      const now = new Date().toISOString();
      if (decision === 'approved') {
        const qualifyingOrder = target.orderId
          ? orders.find((o) => o.id === target.orderId)
          : undefined;
        if (
          qualifyingOrder &&
          qualifyingOrder.paymentStatus !== 'Payment Confirmed' &&
          qualifyingOrder.paymentStatus !== 'Paid'
        ) {
          throw new Error(
            'Referral reward can only be approved after the referred customer’s order payment is confirmed.'
          );
        }
        const refAccSnap = await getDoc(doc(db, 'loyaltyAccounts', target.referrerUid));
        const refAcc = refAccSnap.exists() ? (refAccSnap.data() as LoyaltyAccount) : null;
        const pts = Math.max(0, Number(target.rewardPointsAwarded || 100));
        const batch = writeBatch(db);
        batch.update(doc(db, 'referrals', referralId), {
          status: 'approved',
          updatedAt: now,
        });
        if (pts > 0) {
          const txId = `pts_ref_${sanitizeId(referralId)}`.slice(0, 120);
          batch.set(doc(db, 'pointTransactions', txId), {
            id: txId,
            customerUid: target.referrerUid,
            type: 'bonus_referral',
            points: pts,
            referralId,
            orderId: target.orderId,
            orderNumber: target.orderNumber,
            description: `Referral reward (+${pts} pts) for inviting ${target.referredEmail}`,
            createdAt: now,
          });
          batch.set(
            doc(db, 'loyaltyAccounts', target.referrerUid),
            {
              uid: target.referrerUid,
              customerEmail: (refAcc?.customerEmail || target.referrerEmail || '').slice(0, 160),
              customerName: refAcc?.customerName || 'Referrer',
              tier: refAcc?.tier || 'New Customer',
              availablePoints: (refAcc?.availablePoints || 0) + pts,
              lifetimePointsEarned: (refAcc?.lifetimePointsEarned || 0) + pts,
              lifetimePointsRedeemed: refAcc?.lifetimePointsRedeemed || 0,
              lifetimePointsExpired: refAcc?.lifetimePointsExpired || 0,
              confirmedOrdersCount: refAcc?.confirmedOrdersCount || 0,
              totalQualifyingSpend: refAcc?.totalQualifyingSpend || 0,
              referralCode: target.referralCode,
              lastEarnedAt: now,
              updatedAt: now,
            },
            { merge: true }
          );
        }
        await batch.commit();
      } else {
        await updateDoc(doc(db, 'referrals', referralId), {
          status: 'rejected',
          ...(reason?.trim() ? { rejectionReason: reason.trim().slice(0, 300) } : {}),
          updatedAt: now,
        });
      }
      await logAdminAction({
        action: `referral_${decision}`,
        targetType: 'loyalty',
        targetId: referralId,
        targetLabel: target.referralCode,
        details: reason || `Referral ${decision}`,
      });
    },
    [isAdmin, referrals, orders, logAdminAction]
  );

  const updateAbandonedCartAdmin = useCallback(
    async (uid: string, recoveryStatus: AbandonedCart['recoveryStatus'], note?: string) => {
      if (!isAdmin) throw new Error('Admin privileges required.');
      const cleanUid = sanitizeId(uid);
      try {
        await updateDoc(doc(db, 'abandonedCarts', cleanUid), {
          recoveryStatus,
          ...(note?.trim() ? { lastRecoveryNote: note.trim().slice(0, 300) } : {}),
          updatedAt: new Date().toISOString(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `abandonedCarts/${cleanUid}`);
      }
    },
    [isAdmin]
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
    reviewReports,
    securityEvents,
    coupons,
    couponRedemptions,
    loyaltyAccount,
    loyaltyAccounts,
    pointTransactions,
    referrals,
    promotions,
    abandonedCarts,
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
    fetchProductsPage,
    getShippingFeeForCountry,
    getCommissionRateForSeller,
    getSellerFinancials,
    placeOrder,
    trackOrderByNumberAndEmail,
    saveCustomerProfile,
    submitReview,
    reportReview,
    moderateReviewAdmin,
    resolveReviewReportAdmin,
    logSecurityEvent,
    resolveSecurityEventAdmin,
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
    ensureLoyaltyAccount,
    validateCouponCode,
    validateReferralCode,
    buyAgainFromOrder,
    saveCouponAdmin,
    deleteCouponAdmin,
    savePromotionAdmin,
    deletePromotionAdmin,
    approveOrRejectReferralAdmin,
    updateAbandonedCartAdmin,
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
