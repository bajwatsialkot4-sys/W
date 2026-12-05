import {
  collection,
  doc,
  getDoc,
  getDocs,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  BLOG_POSTS,
  CATEGORIES,
  DEFAULT_CURRENCIES,
  DEFAULT_MARKETPLACE_SETTINGS,
  FAQ_ITEMS,
  SEEDED_SELLERS,
} from '../data/catalog';
import {
  AbandonedCart,
  AdminAuditLog,
  AnalyticsEvent,
  BlogPost,
  Coupon,
  CouponRedemption,
  CustomerProfile,
  Inquiry,
  LoyaltyAccount,
  ManufacturingRequest,
  MarketplaceSettings,
  Order,
  OrderTracking,
  PointTransaction,
  Product,
  PromotionCampaign,
  QualityInspection,
  ReferralRecord,
  Review,
  ReviewReport,
  SecurityEvent,
  Seller,
  SellerOrder,
  SellerPayout,
  SellerPrivate,
} from '../types/marketplace';
import {
  isVerifiedAdminEmail,
  sanitizeId,
  sanitizeSafeUrl,
  sha256Hex,
} from './authUtils';
import { auth, db } from './firebase';

export const BACKUP_ARCHIVE_FORMAT = 'wlord-market-db-backup-v1' as const;
export const RESTORE_CONFIRMATION_PHRASE = 'RESTORE W LORD MARKET';

export interface BackupVerificationStatus {
  requiredFilesOk: boolean;
  foldersPreservedOk: boolean;
  importsValid: boolean;
  secretScanClean: boolean;
  buildPassed: boolean;
  verifiedAt: string;
}

export interface BackupVersionEntry {
  backupLabel: string;
  backupNumber: number;
  archiveFile: string;
  createdAt: string;
  projectVersion: string;
  gitCommitId: string;
  databaseBackupDate: string;
  changesIncluded: string;
  buildStatus: string;
  fileCount: number;
  zipSizeBytes: number;
  sha256: string;
  verificationStatus?: BackupVerificationStatus;
}

export interface CategorySnapshot {
  id: string;
  label: string;
  description: string;
}

export interface FaqSnapshot {
  q: string;
  a: string;
}

export interface MarketplaceDatabaseBackup {
  format: typeof BACKUP_ARCHIVE_FORMAT;
  backupName: string;
  createdAt: string;
  exportedBy: string;
  projectVersion: string;
  websiteUrl: string;
  firebaseProjectId: string;
  firestoreDatabaseId: string;
  counts: {
    products: number;
    categories: number;
    sellers: number;
    sellerPrivateContacts: number;
    orders: number;
    orderTracking: number;
    sellerOrders: number;
    sellerPayouts: number;
    customers: number;
    reviews: number;
    inquiries: number;
    analytics: number;
    adminAuditLogs?: number;
    manufacturingRequests?: number;
    qualityInspections?: number;
    reviewReports?: number;
    securityEvents?: number;
    coupons?: number;
    couponRedemptions?: number;
    loyaltyAccounts?: number;
    pointTransactions?: number;
    referrals?: number;
    promotions?: number;
    abandonedCarts?: number;
    blogPosts: number;
    faqItems: number;
  };
  collections: {
    products: Product[];
    categories: CategorySnapshot[];
    sellers: Seller[];
    sellerPrivateContacts: SellerPrivate[];
    orders: Order[];
    orderTracking: OrderTracking[];
    sellerOrders: SellerOrder[];
    sellerPayouts: SellerPayout[];
    customers: CustomerProfile[];
    reviews: Review[];
    inquiries: Inquiry[];
    analytics: AnalyticsEvent[];
    adminAuditLogs?: AdminAuditLog[];
    manufacturingRequests?: ManufacturingRequest[];
    qualityInspections?: QualityInspection[];
    reviewReports?: ReviewReport[];
    securityEvents?: SecurityEvent[];
    coupons?: Coupon[];
    couponRedemptions?: CouponRedemption[];
    loyaltyAccounts?: LoyaltyAccount[];
    pointTransactions?: PointTransaction[];
    referrals?: ReferralRecord[];
    promotions?: PromotionCampaign[];
    abandonedCarts?: AbandonedCart[];
    settings: MarketplaceSettings;
    blogPosts: BlogPost[];
    faqItems: FaqSnapshot[];
  };
  warnings: string[];
}

export interface BackupVerificationReport {
  valid: boolean;
  errors: string[];
  warnings: string[];
  secretFindings: string[];
  parsedArchive: MarketplaceDatabaseBackup | null;
  summary: {
    backupName: string;
    createdAt: string;
    exportedBy: string;
    totalRecords: number;
    productsCount: number;
    sellersCount: number;
    sellerPrivateCount: number;
    ordersCount: number;
    customersCount: number;
    reviewsCount: number;
    inquiriesCount: number;
    analyticsCount: number;
  } | null;
}

export interface BackupRestoreReport {
  restoredAt: string;
  restoredBy: string;
  restoredCounts: {
    products: number;
    sellers: number;
    sellerPrivateContacts: number;
    orders: number;
    orderTracking: number;
    sellerOrders: number;
    sellerPayouts: number;
    customers: number;
    reviews: number;
    inquiries: number;
    analytics: number;
    manufacturingRequests: number;
    qualityInspections: number;
    coupons: number;
    promotions: number;
    loyaltyAccounts: number;
    referrals: number;
    settings: number;
  };
  skippedExistingAppendOnly: number;
  warnings: string[];
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

const SECRET_SCAN_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: 'Private Key PEM Block', regex: /-----BEGIN [A-Z ]*PRIVATE KEY-----/g },
  { label: 'Stripe Live Secret Key', regex: /\bsk_live_[0-9a-zA-Z]{16,}\b/g },
  { label: 'GitHub Personal Access Token', regex: /\bgh[pousr]_[0-9a-zA-Z]{20,}\b/g },
  { label: 'GitLab Personal Access Token', regex: /\bglpat-[0-9a-zA-Z_-]{16,}\b/g },
  { label: 'OpenAI / Generic sk- Key', regex: /\bsk-(?:proj-)?[0-9a-zA-Z_-]{24,}\b/g },
  { label: 'AWS Access Key ID', regex: /\bAKIA[0-9A-Z]{16}\b/g },
];

const PRODUCT_RULE_KEYS = new Set<keyof Product>([
  'id',
  'name',
  'description',
  'image',
  'images',
  'category',
  'subcategory',
  'price',
  'salePrice',
  'wholesalePrice',
  'minOrderQty',
  'sizes',
  'colors',
  'material',
  'specifications',
  'customizationOptions',
  'stock',
  'sku',
  'sellerId',
  'sellerOwnerUid',
  'sellerName',
  'status',
  'approvalStatus',
  'featured',
  'isTrending',
  'isNewArrival',
  'isBestSeller',
  'isGoldSeller',
  'views',
  'rating',
  'ratingCount',
  'seoTitle',
  'seoDescription',
  'seoKeywords',
  'seoImageAlt',
  'manufacturerBrand',
  'tags',
  'createdAt',
  'updatedAt',
]);

const SELLER_RULE_KEYS = new Set<keyof Seller>([
  'id',
  'ownerUid',
  'shopName',
  'showName',
  'fullName',
  'businessType',
  'country',
  'city',
  'description',
  'productCategories',
  'websiteUrl',
  'businessExperience',
  'logoUrl',
  'minOrderQtyDefault',
  'customManufacturingOffered',
  'customizationCapabilities',
  'manufacturerVerified',
  'manufacturingSpecialties',
  'verifiedProductionCapacity',
  'manufacturingCertifications',
  'status',
  'verificationLevel',
  'verificationHistory',
  'verifiedAt',
  'verifiedByAdmin',
  'suspensionReason',
  'tier',
  'isGoldSeller',
  'rank',
  'customCommissionRate',
  'totalSales',
  'totalRevenue',
  'allowCustomerEmailView',
  'lastActiveAt',
  'createdAt',
  'updatedAt',
]);

const SELLER_PRIVATE_RULE_KEYS = new Set<keyof SellerPrivate>([
  'sellerId',
  'ownerUid',
  'email',
  'whatsapp',
  'contactNumber',
  'paymentDetails',
  'businessDocumentUrl',
  'businessDocumentNote',
  'updatedAt',
]);

const ORDER_RULE_KEYS = new Set<keyof Order>([
  'id',
  'orderNumber',
  'customerUid',
  'customerName',
  'customerEmail',
  'customerPhone',
  'country',
  'city',
  'address',
  'postalCode',
  'items',
  'subtotal',
  'shippingCost',
  'discount',
  'couponCode',
  'couponDiscount',
  'pointsRedeemed',
  'pointsDiscount',
  'pointsEarned',
  'pointsReversed',
  'referralCodeUsed',
  'firstOrderDiscountApplied',
  'discountDetails',
  'total',
  'currencyCode',
  'orderStatus',
  'paymentStatus',
  'paymentMethod',
  'paymentReference',
  'paymentProofUrl',
  'paymentProofNote',
  'paymentSubmittedAt',
  'paymentVerifiedAt',
  'paymentVerifiedBy',
  'paymentInstructions',
  'paymentLink',
  'shippingCarrier',
  'trackingNumber',
  'trackingUrl',
  'dispatchedAt',
  'shippingNotes',
  'shippingExpense',
  'refundAmount',
  'statusHistory',
  'fraudScore',
  'fraudFlags',
  'flaggedForReview',
  'internalNotes',
  'emailNotificationStatus',
  'whatsappNotificationStatus',
  'createdAt',
  'updatedAt',
]);

const ORDER_TRACKING_RULE_KEYS = new Set<keyof OrderTracking>([
  'orderNumber',
  'emailHash',
  'orderStatus',
  'paymentStatus',
  'itemCount',
  'total',
  'currencyCode',
  'destinationSummary',
  'shippingCarrier',
  'trackingNumber',
  'trackingUrl',
  'dispatchedAt',
  'updatedAt',
]);

const SELLER_ORDER_RULE_KEYS = new Set<keyof SellerOrder>([
  'id',
  'orderId',
  'orderNumber',
  'sellerId',
  'sellerOwnerUid',
  'customerName',
  'authorizedCustomerEmail',
  'shippingCountry',
  'shippingCity',
  'items',
  'grossAmount',
  'commissionRate',
  'commissionAmount',
  'refundAdjustment',
  'sellerEarnings',
  'adminEarnings',
  'orderStatus',
  'paymentStatus',
  'sellerPreparationConfirmed',
  'createdAt',
  'updatedAt',
]);

const SELLER_PAYOUT_RULE_KEYS = new Set<keyof SellerPayout>([
  'id',
  'sellerId',
  'sellerOwnerUid',
  'sellerName',
  'amount',
  'method',
  'reference',
  'status',
  'note',
  'createdAt',
  'updatedAt',
]);

const CUSTOMER_RULE_KEYS = new Set<keyof CustomerProfile>([
  'uid',
  'fullName',
  'email',
  'phone',
  'country',
  'city',
  'address',
  'postalCode',
  'preferredLanguage',
  'preferredCurrency',
  'updatedAt',
]);

const REVIEW_RULE_KEYS = new Set<keyof Review>([
  'id',
  'productId',
  'orderId',
  'reviewKey',
  'authorUid',
  'authorName',
  'rating',
  'comment',
  'photos',
  'verifiedPurchase',
  'moderationStatus',
  'moderationNote',
  'moderatedAt',
  'moderatedBy',
  'reportCount',
  'createdAt',
]);

const INQUIRY_RULE_KEYS = new Set<keyof Inquiry>([
  'id',
  'type',
  'customerUid',
  'sellerId',
  'sellerName',
  'targetProductId',
  'name',
  'email',
  'country',
  'productType',
  'quantity',
  'sizeRequirements',
  'customizationDetails',
  'consentMarketing',
  'subject',
  'message',
  'relatedOrderNumber',
  'conversationId',
  'supportStatus',
  'adminReply',
  'repliedAt',
  'repliedBy',
  'createdAt',
  'updatedAt',
]);

const ANALYTICS_RULE_KEYS = new Set<keyof AnalyticsEvent>([
  'id',
  'eventType',
  'productId',
  'orderId',
  'path',
  'utmSource',
  'utmMedium',
  'utmCampaign',
  'referrer',
  'value',
  'createdAt',
]);

function pickAllowedFields<T extends object>(
  source: T,
  allowedKeys: Set<keyof T>
): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const key of allowedKeys) {
    const val = source[key];
    if (val !== undefined) {
      result[String(key)] = val;
    }
  }
  return result;
}

function assertVerifiedAdmin() {
  const currentUser = auth.currentUser;
  if (!currentUser || !isVerifiedAdminEmail(currentUser.email, currentUser.emailVerified)) {
    throw new Error(
      'Administrator authentication required. Sign in with the verified Admin Google account first.'
    );
  }
  return currentUser;
}

export function scanTextForSecrets(text: string): string[] {
  const findings: string[] = [];
  for (const pattern of SECRET_SCAN_PATTERNS) {
    pattern.regex.lastIndex = 0;
    if (pattern.regex.test(text)) {
      findings.push(pattern.label);
    }
  }
  return findings;
}

export async function exportFullFirestoreBackup(options: {
  backupName?: string;
  projectVersion?: string;
  currentSettings?: MarketplaceSettings;
} = {}): Promise<MarketplaceDatabaseBackup> {
  const currentUser = assertVerifiedAdmin();
  const warnings: string[] = [];
  const createdAt = new Date().toISOString();

  const [
    productsSnap,
    sellersSnap,
    ordersSnap,
    sellerOrdersSnap,
    sellerPayoutsSnap,
    customersSnap,
    reviewsSnap,
    inquiriesSnap,
    analyticsSnap,
    auditLogsSnap,
    manufacturingSnap,
    qcSnap,
    reviewReportsSnap,
    securityEventsSnap,
    couponsSnap,
    couponRedemptionsSnap,
    loyaltySnap,
    pointTxSnap,
    referralsSnap,
    promotionsSnap,
    abandonedCartsSnap,
    settingsSnap,
  ] = await Promise.all([
    getDocs(collection(db, 'products')),
    getDocs(collection(db, 'sellers')),
    getDocs(collection(db, 'orders')),
    getDocs(collection(db, 'sellerOrders')),
    getDocs(collection(db, 'sellerPayouts')),
    getDocs(collection(db, 'customers')),
    getDocs(collection(db, 'reviews')),
    getDocs(collection(db, 'inquiries')),
    getDocs(collection(db, 'analytics')),
    getDocs(collection(db, 'adminAuditLogs')),
    getDocs(collection(db, 'manufacturingRequests')),
    getDocs(collection(db, 'qualityInspections')),
    getDocs(collection(db, 'reviewReports')),
    getDocs(collection(db, 'securityEvents')),
    getDocs(collection(db, 'coupons')),
    getDocs(collection(db, 'couponRedemptions')),
    getDocs(collection(db, 'loyaltyAccounts')),
    getDocs(collection(db, 'pointTransactions')),
    getDocs(collection(db, 'referrals')),
    getDocs(collection(db, 'promotions')),
    getDocs(collection(db, 'abandonedCarts')),
    getDoc(doc(db, 'settings', 'marketplace')),
  ]);

  const products = productsSnap.docs.map((d) => ({ ...d.data(), id: d.id } as Product));
  const sellers = sellersSnap.docs.map((d) => ({ ...d.data(), id: d.id } as Seller));
  const orders = ordersSnap.docs.map((d) => ({ ...d.data(), id: d.id } as Order));
  const sellerOrders = sellerOrdersSnap.docs.map(
    (d) => ({ ...d.data(), id: d.id } as SellerOrder)
  );
  const sellerPayouts = sellerPayoutsSnap.docs.map(
    (d) => ({ ...d.data(), id: d.id } as SellerPayout)
  );
  const customers = customersSnap.docs.map((d) => ({ ...d.data(), uid: d.id } as CustomerProfile));
  const reviews = reviewsSnap.docs.map((d) => ({ ...d.data(), id: d.id } as Review));
  const inquiries = inquiriesSnap.docs.map((d) => ({ ...d.data(), id: d.id } as Inquiry));
  const analytics = analyticsSnap.docs.map(
    (d) => ({ ...d.data(), id: d.id } as AnalyticsEvent)
  );
  const adminAuditLogs = auditLogsSnap.docs.map(
    (d) => ({ ...d.data(), id: d.id } as AdminAuditLog)
  );
  const manufacturingRequests = manufacturingSnap.docs.map(
    (d) => ({ ...d.data(), id: d.id } as ManufacturingRequest)
  );
  const qualityInspections = qcSnap.docs.map(
    (d) => ({ ...d.data(), id: d.id } as QualityInspection)
  );
  const reviewReports = reviewReportsSnap.docs.map(
    (d) => ({ ...d.data(), id: d.id } as ReviewReport)
  );
  const securityEvents = securityEventsSnap.docs.map(
    (d) => ({ ...d.data(), id: d.id } as SecurityEvent)
  );
  const coupons = couponsSnap.docs.map((d) => ({ ...d.data(), id: d.id, code: d.id } as Coupon));
  const couponRedemptions = couponRedemptionsSnap.docs.map(
    (d) => ({ ...d.data(), id: d.id } as CouponRedemption)
  );
  const loyaltyAccounts = loyaltySnap.docs.map(
    (d) => ({ ...d.data(), uid: d.id } as LoyaltyAccount)
  );
  const pointTransactions = pointTxSnap.docs.map(
    (d) => ({ ...d.data(), id: d.id } as PointTransaction)
  );
  const referrals = referralsSnap.docs.map((d) => ({ ...d.data(), id: d.id } as ReferralRecord));
  const promotions = promotionsSnap.docs.map(
    (d) => ({ ...d.data(), id: d.id } as PromotionCampaign)
  );
  const abandonedCarts = abandonedCartsSnap.docs.map(
    (d) => ({ ...d.data(), uid: d.id } as AbandonedCart)
  );

  const settingsData = settingsSnap.exists()
    ? ({
        ...DEFAULT_MARKETPLACE_SETTINGS,
        ...(settingsSnap.data() as Partial<MarketplaceSettings>),
        currencies:
          Array.isArray((settingsSnap.data() as Partial<MarketplaceSettings>).currencies) &&
          ((settingsSnap.data() as Partial<MarketplaceSettings>).currencies?.length || 0) > 0
            ? ((settingsSnap.data() as Partial<MarketplaceSettings>).currencies as MarketplaceSettings['currencies'])
            : DEFAULT_CURRENCIES,
      } satisfies MarketplaceSettings)
    : options.currentSettings || DEFAULT_MARKETPLACE_SETTINGS;

  if (!settingsSnap.exists()) {
    warnings.push(
      'settings/marketplace document has not been written to Firestore yet; exported active default marketplace settings.'
    );
  }
  if (products.length === 0) {
    warnings.push(
      'Firestore /products collection currently contains 0 live cloud documents (storefront is using local seeded catalog until "Sync Seeded Catalog to Cloud" is run).'
    );
  }

  // Export seller private contact subcollection documents via explicit per-seller getDoc
  const sellerIdsToInspect = Array.from(
    new Set([...sellers.map((s) => s.id), ...SEEDED_SELLERS.map((s) => s.id)])
  ).filter((id) => VALID_ID_REGEX.test(id));

  const sellerPrivateContacts: SellerPrivate[] = [];
  for (const sellerId of sellerIdsToInspect) {
    try {
      const privSnap = await getDoc(doc(db, 'sellers', sellerId, 'private', 'contact'));
      if (privSnap.exists()) {
        sellerPrivateContacts.push(privSnap.data() as SellerPrivate);
      }
    } catch {
      warnings.push(`Could not read sellers/${sellerId}/private/contact during export.`);
    }
  }

  // Export orderTracking documents via exact orderNumber getDoc (rules disable collection list)
  const orderTracking: OrderTracking[] = [];
  for (const order of orders) {
    const orderNum = (order.orderNumber || '').trim();
    if (!orderNum || !VALID_ID_REGEX.test(orderNum)) continue;
    try {
      const trSnap = await getDoc(doc(db, 'orderTracking', orderNum));
      if (trSnap.exists()) {
        orderTracking.push(trSnap.data() as OrderTracking);
      }
    } catch {
      warnings.push(`Could not read orderTracking/${orderNum} during export.`);
    }
  }

  const backupName =
    options.backupName ||
    `W LORD MARKET DB Backup (${createdAt.slice(0, 10)})`;

  return {
    format: BACKUP_ARCHIVE_FORMAT,
    backupName,
    createdAt,
    exportedBy: currentUser.email || 'admin',
    projectVersion: options.projectVersion || '0.0.0',
    websiteUrl: 'https://www.wlordmarket.com',
    firebaseProjectId: firebaseConfig.projectId,
    firestoreDatabaseId: firebaseConfig.firestoreDatabaseId,
    counts: {
      products: products.length,
      categories: CATEGORIES.length,
      sellers: sellers.length,
      sellerPrivateContacts: sellerPrivateContacts.length,
      orders: orders.length,
      orderTracking: orderTracking.length,
      sellerOrders: sellerOrders.length,
      sellerPayouts: sellerPayouts.length,
      customers: customers.length,
      reviews: reviews.length,
      inquiries: inquiries.length,
      analytics: analytics.length,
      adminAuditLogs: adminAuditLogs.length,
      manufacturingRequests: manufacturingRequests.length,
      qualityInspections: qualityInspections.length,
      reviewReports: reviewReports.length,
      securityEvents: securityEvents.length,
      coupons: coupons.length,
      couponRedemptions: couponRedemptions.length,
      loyaltyAccounts: loyaltyAccounts.length,
      pointTransactions: pointTransactions.length,
      referrals: referrals.length,
      promotions: promotions.length,
      abandonedCarts: abandonedCarts.length,
      blogPosts: BLOG_POSTS.length,
      faqItems: FAQ_ITEMS.length,
    },
    collections: {
      products,
      categories: CATEGORIES,
      sellers,
      sellerPrivateContacts,
      orders,
      orderTracking,
      sellerOrders,
      sellerPayouts,
      customers,
      reviews,
      inquiries,
      analytics,
      adminAuditLogs,
      manufacturingRequests,
      qualityInspections,
      reviewReports,
      securityEvents,
      coupons,
      couponRedemptions,
      loyaltyAccounts,
      pointTransactions,
      referrals,
      promotions,
      abandonedCarts,
      settings: settingsData,
      blogPosts: BLOG_POSTS,
      faqItems: FAQ_ITEMS,
    },
    warnings,
  };
}

export function verifyBackupArchive(rawJson: string): BackupVerificationReport {
  const errors: string[] = [];
  const warnings: string[] = [];
  const secretFindings = scanTextForSecrets(rawJson);

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      valid: false,
      errors: ['Selected file is not valid JSON.'],
      warnings: [],
      secretFindings,
      parsedArchive: null,
      summary: null,
    };
  }

  if (!parsed || typeof parsed !== 'object') {
    return {
      valid: false,
      errors: ['Backup root must be a JSON object.'],
      warnings: [],
      secretFindings,
      parsedArchive: null,
      summary: null,
    };
  }

  const archive = parsed as Partial<MarketplaceDatabaseBackup>;
  if (archive.format !== BACKUP_ARCHIVE_FORMAT) {
    errors.push(
      `Unsupported backup format "${String(archive.format || 'missing')}". Expected "${BACKUP_ARCHIVE_FORMAT}".`
    );
  }
  if (!archive.createdAt || Number.isNaN(Date.parse(archive.createdAt))) {
    errors.push('Missing or invalid backup creation timestamp.');
  }
  if (!archive.collections || typeof archive.collections !== 'object') {
    errors.push('Missing "collections" payload inside backup file.');
    return {
      valid: false,
      errors,
      warnings,
      secretFindings,
      parsedArchive: null,
      summary: null,
    };
  }

  const cols = archive.collections;
  const requiredArrays: Array<keyof MarketplaceDatabaseBackup['collections']> = [
    'products',
    'sellers',
    'orders',
    'sellerOrders',
    'sellerPayouts',
    'customers',
    'reviews',
    'inquiries',
  ];

  for (const key of requiredArrays) {
    if (!Array.isArray(cols[key])) {
      errors.push(`Collection "${String(key)}" is missing or not an array.`);
    }
  }

  if (!cols.settings || typeof cols.settings !== 'object') {
    errors.push('Collection "settings" is missing or invalid.');
  }

  if (secretFindings.length > 0) {
    errors.push(
      `Security scan flagged sensitive credential patterns: ${secretFindings.join(', ')}.`
    );
  }

  // Schema checks on products, sellers, and orders
  const products = Array.isArray(cols.products) ? cols.products : [];
  let unsafeImageCount = 0;
  let invalidProductCount = 0;
  for (const p of products) {
    if (!p || !VALID_ID_REGEX.test(String(p.id || '')) || typeof p.name !== 'string' || p.name.trim().length < 2) {
      invalidProductCount++;
    }
    if (typeof p?.price !== 'number' || p.price < 0 || p.price > 100000) {
      invalidProductCount++;
    }
    if (p?.image && !sanitizeSafeUrl(p.image, true)) {
      unsafeImageCount++;
    }
  }
  if (invalidProductCount > 0) {
    errors.push(`${invalidProductCount} product record(s) failed ID, name, or price validation.`);
  }
  if (unsafeImageCount > 0) {
    errors.push(`${unsafeImageCount} product record(s) contain unsafe or invalid image URLs.`);
  }

  const sellers = Array.isArray(cols.sellers) ? cols.sellers : [];
  let invalidSellerCount = 0;
  for (const s of sellers) {
    if (!s || !VALID_ID_REGEX.test(String(s.id || '')) || !s.shopName || !s.showName) {
      invalidSellerCount++;
    }
  }
  if (invalidSellerCount > 0) {
    errors.push(`${invalidSellerCount} seller record(s) failed validation.`);
  }

  const orders = Array.isArray(cols.orders) ? cols.orders : [];
  let invalidOrderCount = 0;
  let unsafePaymentLinkCount = 0;
  for (const o of orders) {
    if (!o || !VALID_ID_REGEX.test(String(o.id || '')) || !o.orderNumber || !o.customerEmail) {
      invalidOrderCount++;
    }
    if (o?.paymentLink && !sanitizeSafeUrl(o.paymentLink, false)) {
      unsafePaymentLinkCount++;
    }
  }
  if (invalidOrderCount > 0) {
    errors.push(`${invalidOrderCount} order record(s) failed validation.`);
  }
  if (unsafePaymentLinkCount > 0) {
    errors.push(`${unsafePaymentLinkCount} order record(s) contain an invalid payment link URL.`);
  }

  if (archive.firestoreDatabaseId && archive.firestoreDatabaseId !== firebaseConfig.firestoreDatabaseId) {
    warnings.push(
      `Backup came from Firestore database "${archive.firestoreDatabaseId}", while current app points to "${firebaseConfig.firestoreDatabaseId}".`
    );
  }
  if (Array.isArray(archive.warnings) && archive.warnings.length > 0) {
    warnings.push(...archive.warnings);
  }

  const sellerPrivate = Array.isArray(cols.sellerPrivateContacts)
    ? cols.sellerPrivateContacts
    : [];
  const customers = Array.isArray(cols.customers) ? cols.customers : [];
  const reviews = Array.isArray(cols.reviews) ? cols.reviews : [];
  const inquiries = Array.isArray(cols.inquiries) ? cols.inquiries : [];
  const analytics = Array.isArray(cols.analytics) ? cols.analytics : [];

  const totalRecords =
    products.length +
    sellers.length +
    sellerPrivate.length +
    orders.length +
    (Array.isArray(cols.sellerOrders) ? cols.sellerOrders.length : 0) +
    (Array.isArray(cols.sellerPayouts) ? cols.sellerPayouts.length : 0) +
    customers.length +
    reviews.length +
    inquiries.length +
    analytics.length +
    (Array.isArray(cols.manufacturingRequests) ? cols.manufacturingRequests.length : 0) +
    (Array.isArray(cols.qualityInspections) ? cols.qualityInspections.length : 0) +
    (Array.isArray(cols.coupons) ? cols.coupons.length : 0) +
    (Array.isArray(cols.promotions) ? cols.promotions.length : 0) +
    (Array.isArray(cols.loyaltyAccounts) ? cols.loyaltyAccounts.length : 0) +
    (Array.isArray(cols.referrals) ? cols.referrals.length : 0) +
    1;

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    secretFindings,
    parsedArchive: errors.length === 0 ? (archive as MarketplaceDatabaseBackup) : null,
    summary: {
      backupName: archive.backupName || 'Unnamed W LORD MARKET Backup',
      createdAt: archive.createdAt || '',
      exportedBy: archive.exportedBy || 'unknown',
      totalRecords,
      productsCount: products.length,
      sellersCount: sellers.length,
      sellerPrivateCount: sellerPrivate.length,
      ordersCount: orders.length,
      customersCount: customers.length,
      reviewsCount: reviews.length,
      inquiriesCount: inquiries.length,
      analyticsCount: analytics.length,
    },
  };
}

async function commitOperationsInChunks(
  operations: Array<(batch: ReturnType<typeof writeBatch>) => void>
) {
  const CHUNK_SIZE = 400;
  for (let i = 0; i < operations.length; i += CHUNK_SIZE) {
    const batch = writeBatch(db);
    const slice = operations.slice(i, i + CHUNK_SIZE);
    slice.forEach((applyOp) => applyOp(batch));
    await batch.commit();
  }
}

export async function restoreBackupToFirestore(
  archive: MarketplaceDatabaseBackup,
  options: {
    confirmationPhrase: string;
    includeAnalytics?: boolean;
  }
): Promise<BackupRestoreReport> {
  const currentUser = assertVerifiedAdmin();

  if (options.confirmationPhrase.trim() !== RESTORE_CONFIRMATION_PHRASE) {
    throw new Error(
      `Restore aborted: confirmation phrase must match "${RESTORE_CONFIRMATION_PHRASE}".`
    );
  }

  const warnings: string[] = [];
  const operations: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
  const counts: BackupRestoreReport['restoredCounts'] = {
    products: 0,
    sellers: 0,
    sellerPrivateContacts: 0,
    orders: 0,
    orderTracking: 0,
    sellerOrders: 0,
    sellerPayouts: 0,
    customers: 0,
    reviews: 0,
    inquiries: 0,
    analytics: 0,
    manufacturingRequests: 0,
    qualityInspections: 0,
    coupons: 0,
    promotions: 0,
    loyaltyAccounts: 0,
    referrals: 0,
    settings: 0,
  };

  // 1. Products (merge non-destructively)
  for (const prod of archive.collections.products || []) {
    const id = sanitizeId(prod.id);
    if (!id || !VALID_ID_REGEX.test(id)) continue;
    const payload = pickAllowedFields(
      {
        ...prod,
        id,
        image: sanitizeSafeUrl(prod.image, true) || prod.image,
        images: (prod.images || []).map((u) => sanitizeSafeUrl(u, true)).filter(Boolean),
      },
      PRODUCT_RULE_KEYS
    );
    operations.push((b) => b.set(doc(db, 'products', id), payload, { merge: true }));
    counts.products++;
  }

  // 2. Sellers
  for (const seller of archive.collections.sellers || []) {
    const id = sanitizeId(seller.id);
    if (!id || !VALID_ID_REGEX.test(id)) continue;
    const payload = pickAllowedFields({ ...seller, id }, SELLER_RULE_KEYS);
    operations.push((b) => b.set(doc(db, 'sellers', id), payload, { merge: true }));
    counts.sellers++;
  }

  // 3. Seller private contacts
  for (const priv of archive.collections.sellerPrivateContacts || []) {
    const sellerId = sanitizeId(priv.sellerId);
    if (!sellerId || !VALID_ID_REGEX.test(sellerId)) continue;
    const payload = pickAllowedFields({ ...priv, sellerId }, SELLER_PRIVATE_RULE_KEYS);
    operations.push((b) =>
      b.set(doc(db, 'sellers', sellerId, 'private', 'contact'), payload, { merge: true })
    );
    counts.sellerPrivateContacts++;
  }

  // 4. Orders + OrderTracking
  const trackingMap = new Map<string, OrderTracking>();
  for (const tr of archive.collections.orderTracking || []) {
    if (tr.orderNumber && VALID_ID_REGEX.test(tr.orderNumber)) {
      trackingMap.set(tr.orderNumber, tr);
    }
  }

  for (const order of archive.collections.orders || []) {
    const id = sanitizeId(order.id);
    if (!id || !VALID_ID_REGEX.test(id)) continue;
    const cleanPaymentLink = order.paymentLink ? sanitizeSafeUrl(order.paymentLink) : undefined;
    const sanitizedOrder: Order = {
      ...order,
      id,
      ...(cleanPaymentLink ? { paymentLink: cleanPaymentLink } : {}),
    };
    if (!cleanPaymentLink && 'paymentLink' in sanitizedOrder) {
      delete sanitizedOrder.paymentLink;
    }
    const payload = pickAllowedFields(sanitizedOrder, ORDER_RULE_KEYS);
    operations.push((b) => b.set(doc(db, 'orders', id), payload, { merge: true }));
    counts.orders++;

    if (order.orderNumber && VALID_ID_REGEX.test(order.orderNumber) && !trackingMap.has(order.orderNumber)) {
      const emailHash = await sha256Hex(order.customerEmail || '');
      trackingMap.set(order.orderNumber, {
        orderNumber: order.orderNumber,
        emailHash,
        orderStatus: order.orderStatus,
        paymentStatus: order.paymentStatus,
        itemCount: Array.isArray(order.items)
          ? order.items.reduce((acc, item) => acc + (item.quantity || 1), 0)
          : 1,
        total: order.total,
        currencyCode: order.currencyCode || 'USD',
        destinationSummary: `${order.city || ''}${order.city && order.country ? ', ' : ''}${order.country || ''}`.slice(0, 160),
        updatedAt: order.updatedAt || order.createdAt,
      });
    }
  }

  trackingMap.forEach((tr, orderNumber) => {
    const payload = pickAllowedFields(tr, ORDER_TRACKING_RULE_KEYS);
    operations.push((b) =>
      b.set(doc(db, 'orderTracking', orderNumber), payload, { merge: true })
    );
    counts.orderTracking++;
  });

  // 5. Seller Orders & Payouts
  for (const so of archive.collections.sellerOrders || []) {
    const id = sanitizeId(so.id);
    if (!id || !VALID_ID_REGEX.test(id)) continue;
    const payload = pickAllowedFields({ ...so, id }, SELLER_ORDER_RULE_KEYS);
    operations.push((b) => b.set(doc(db, 'sellerOrders', id), payload, { merge: true }));
    counts.sellerOrders++;
  }

  for (const pay of archive.collections.sellerPayouts || []) {
    const id = sanitizeId(pay.id);
    if (!id || !VALID_ID_REGEX.test(id)) continue;
    const payload = pickAllowedFields({ ...pay, id }, SELLER_PAYOUT_RULE_KEYS);
    operations.push((b) => b.set(doc(db, 'sellerPayouts', id), payload, { merge: true }));
    counts.sellerPayouts++;
  }

  // 6. Customers & Reviews
  for (const customer of archive.collections.customers || []) {
    const uid = sanitizeId(customer.uid);
    if (!uid || !VALID_ID_REGEX.test(uid)) continue;
    const payload = pickAllowedFields({ ...customer, uid }, CUSTOMER_RULE_KEYS);
    operations.push((b) => b.set(doc(db, 'customers', uid), payload, { merge: true }));
    counts.customers++;
  }

  for (const review of archive.collections.reviews || []) {
    const id = sanitizeId(review.id);
    if (!id || !VALID_ID_REGEX.test(id)) continue;
    const payload = pickAllowedFields({ ...review, id }, REVIEW_RULE_KEYS);
    operations.push((b) => b.set(doc(db, 'reviews', id), payload, { merge: true }));
    counts.reviews++;
  }

  // 7. Marketplace Settings
  if (archive.collections.settings) {
    const mergedSettings: MarketplaceSettings = {
      ...DEFAULT_MARKETPLACE_SETTINGS,
      ...archive.collections.settings,
      updatedAt: new Date().toISOString(),
    };
    operations.push((b) =>
      b.set(doc(db, 'settings', 'marketplace'), mergedSettings, { merge: true })
    );
    counts.settings = 1;
  }

  // 8. Prompt 8/11 collections (non-destructive merge)
  for (const mfg of archive.collections.manufacturingRequests || []) {
    const id = sanitizeId(mfg.id);
    if (!id || !VALID_ID_REGEX.test(id)) continue;
    operations.push((b) => b.set(doc(db, 'manufacturingRequests', id), { ...mfg, id }, { merge: true }));
    counts.manufacturingRequests++;
  }

  for (const qc of archive.collections.qualityInspections || []) {
    const id = sanitizeId(qc.id);
    if (!id || !VALID_ID_REGEX.test(id)) continue;
    operations.push((b) => b.set(doc(db, 'qualityInspections', id), { ...qc, id }, { merge: true }));
    counts.qualityInspections++;
  }

  for (const coupon of archive.collections.coupons || []) {
    const code = sanitizeId(coupon.id || coupon.code);
    if (!code || !VALID_ID_REGEX.test(code)) continue;
    operations.push((b) => b.set(doc(db, 'coupons', code), { ...coupon, id: code, code }, { merge: true }));
    counts.coupons++;
  }

  for (const promo of archive.collections.promotions || []) {
    const id = sanitizeId(promo.id);
    if (!id || !VALID_ID_REGEX.test(id)) continue;
    operations.push((b) => b.set(doc(db, 'promotions', id), { ...promo, id }, { merge: true }));
    counts.promotions++;
  }

  for (const loyalty of archive.collections.loyaltyAccounts || []) {
    const uid = sanitizeId(loyalty.uid);
    if (!uid || !VALID_ID_REGEX.test(uid)) continue;
    operations.push((b) => b.set(doc(db, 'loyaltyAccounts', uid), { ...loyalty, uid }, { merge: true }));
    if (loyalty.referralCode && VALID_ID_REGEX.test(loyalty.referralCode)) {
      operations.push((b) =>
        b.set(
          doc(db, 'referralCodes', loyalty.referralCode),
          {
            code: loyalty.referralCode,
            referrerUid: uid,
            active: true,
            createdAt: loyalty.updatedAt || new Date().toISOString(),
          },
          { merge: true }
        )
      );
    }
    counts.loyaltyAccounts++;
  }

  for (const refRec of archive.collections.referrals || []) {
    const id = sanitizeId(refRec.id);
    if (!id || !VALID_ID_REGEX.test(id)) continue;
    operations.push((b) => b.set(doc(db, 'referrals', id), { ...refRec, id }, { merge: true }));
    counts.referrals++;
  }

  // 9. Append-only collections (inquiries + optional analytics):
  // firestore.rules enforces `allow update: if false`, so only create missing IDs.
  let skippedExistingAppendOnly = 0;

  for (const inq of archive.collections.inquiries || []) {
    const id = sanitizeId(inq.id);
    if (!id || !VALID_ID_REGEX.test(id)) continue;
    const existingSnap = await getDoc(doc(db, 'inquiries', id));
    if (existingSnap.exists()) {
      skippedExistingAppendOnly++;
      continue;
    }
    const payload = pickAllowedFields({ ...inq, id }, INQUIRY_RULE_KEYS);
    operations.push((b) => b.set(doc(db, 'inquiries', id), payload));
    counts.inquiries++;
  }

  if (options.includeAnalytics) {
    for (const evt of archive.collections.analytics || []) {
      const id = sanitizeId(evt.id);
      if (!id || !VALID_ID_REGEX.test(id)) continue;
      const existingSnap = await getDoc(doc(db, 'analytics', id));
      if (existingSnap.exists()) {
        skippedExistingAppendOnly++;
        continue;
      }
      const payload = pickAllowedFields({ ...evt, id }, ANALYTICS_RULE_KEYS);
      operations.push((b) => b.set(doc(db, 'analytics', id), payload));
      counts.analytics++;
    }
  }

  await commitOperationsInChunks(operations);

  if (skippedExistingAppendOnly > 0) {
    warnings.push(
      `Skipped ${skippedExistingAppendOnly} existing append-only inquiry/analytics record(s) already present in Firestore.`
    );
  }

  return {
    restoredAt: new Date().toISOString(),
    restoredBy: currentUser.email || 'admin',
    restoredCounts: counts,
    skippedExistingAppendOnly,
    warnings,
  };
}

export function triggerJsonDownload(filename: string, data: unknown) {
  const json = typeof data === 'string' ? data : JSON.stringify(data, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function triggerTextDownload(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function generateSafeEnvChecklistTemplate(settings: MarketplaceSettings): string {
  return `# W LORD MARKET — Safe Environment & Secret Checklist
# Generated: ${new Date().toISOString()}
# IMPORTANT: NEVER commit filled-in API keys, private tokens, or .env files to public GitHub!
# Store filled values ONLY in Cloudflare Pages / Vercel Encrypted Environment Variables & an offline password manager.

## 1. Environment Variable Names (.env / Cloudflare Pages / Vercel)
GEMINI_API_KEY="REPLACE_WITH_PRIVATE_GEMINI_API_KEY_IF_USED"
APP_URL="https://www.wlordmarket.com"
VITE_EMAIL_WEBHOOK_URL="REPLACE_WITH_FORMSPREE_OR_WEBHOOK_URL"
VITE_WHATSAPP_NUMBER="${settings.supportWhatsapp || '923057390977'}"
VITE_GA_MEASUREMENT_ID="${settings.analyticsMeasurementId || ''}"

## 2. Firebase Project Identifiers (Client Config in firebase-applet-config.json)
FIREBASE_PROJECT_ID="${firebaseConfig.projectId}"
FIREBASE_AUTH_DOMAIN="${firebaseConfig.authDomain}"
FIRESTORE_DATABASE_ID="${firebaseConfig.firestoreDatabaseId}"
FIREBASE_STORAGE_BUCKET="${firebaseConfig.storageBucket}"
FIREBASE_APP_ID="${firebaseConfig.appId}"
ADMIN_AUTHORIZED_EMAIL="ukusa2439@gmail.com"

## 3. Business & Operations Backup Record
SUPPORT_EMAIL="${settings.supportEmail}"
SUPPORT_WHATSAPP="${settings.supportWhatsapp}"
FREE_SHIPPING_THRESHOLD_USD="${settings.freeShippingThreshold}"
STANDARD_SHIPPING_FEE_USD="${settings.standardShippingFee}"
DEFAULT_CURRENCY="${settings.defaultCurrency}"
`;
}
