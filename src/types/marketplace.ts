export type LanguageCode = 'en' | 'ar' | 'fr';

export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'AED' | 'SAR' | 'PKR' | 'CAD' | 'AUD';

export interface LanguageOption {
  code: LanguageCode;
  label: string;
  nativeLabel: string;
  dir: 'ltr' | 'rtl';
}

export interface CurrencyOption {
  code: CurrencyCode;
  symbol: string;
  rate: number;
  label: string;
  enabled: boolean;
}

export type SellerStatus = 'pending' | 'active' | 'suspended' | 'rejected';
export type SellerTier = 'standard' | 'seller' | 'gold';
export type SellerVerificationLevel =
  | 'New Seller'
  | 'Information Submitted'
  | 'Under Review'
  | 'Verified Seller'
  | 'Suspended Seller';

export interface SellerVerificationHistoryEntry {
  level: SellerVerificationLevel;
  status: SellerStatus;
  action: string;
  actorUid?: string;
  actorEmail?: string;
  note?: string;
  changedAt: string;
}

export type OrderStatus =
  | 'New Order'
  | 'Order Received'
  | 'Under Review'
  | 'Confirmed'
  | 'Awaiting Payment'
  | 'Payment Under Review'
  | 'Payment Confirmed'
  | 'Paid'
  | 'Processing'
  | 'Ready for Shipment'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled'
  | 'Refunded';

export type PaymentStatus =
  | 'Awaiting Review'
  | 'Awaiting Payment'
  | 'Payment Submitted'
  | 'Payment Under Review'
  | 'Payment Confirmed'
  | 'Paid'
  | 'Payment Rejected'
  | 'Payment Failed'
  | 'Refunded';

export type PaymentMethodType =
  | 'payoneer_link'
  | 'bank_transfer'
  | 'card_gateway'
  | 'manual_other';

export interface OrderStatusHistoryEntry {
  orderStatus: string;
  paymentStatus?: string;
  changedByUid?: string;
  changedByEmail?: string;
  note?: string;
  changedAt: string;
}

export type ProductApprovalStatus = 'pending' | 'approved' | 'rejected';

export interface Product {
  id: string;
  name: string;
  description?: string;
  image: string;
  images?: string[];
  category: string;
  subcategory?: string;
  price: number;
  salePrice?: number;
  wholesalePrice?: number;
  minOrderQty?: number;
  sizes?: string[];
  colors?: string[];
  material?: string;
  specifications?: string;
  customizationOptions?: string;
  stock: number;
  sku?: string;
  sellerId: string;
  sellerOwnerUid: string;
  sellerName?: string;
  status: 'active' | 'draft' | 'archived';
  approvalStatus?: ProductApprovalStatus;
  featured?: boolean;
  isTrending?: boolean;
  isNewArrival?: boolean;
  isBestSeller?: boolean;
  isGoldSeller?: boolean;
  views?: number;
  rating?: number;
  ratingCount?: number;
  seoTitle?: string;
  seoDescription?: string;
  seoKeywords?: string[];
  seoImageAlt?: string;
  manufacturerBrand?: string;
  tags?: string[];
  createdAt: string;
  updatedAt?: string;
}

export interface CartItem {
  productId: string;
  name: string;
  image: string;
  price: number;
  salePrice?: number;
  selectedSize: string;
  selectedColor: string;
  quantity: number;
  sellerId: string;
  sellerOwnerUid: string;
  sellerName: string;
  category: string;
}

export interface OrderItemPayload {
  productId: string;
  name: string;
  image: string;
  unitPrice: number;
  quantity: number;
  selectedSize: string;
  selectedColor: string;
  sellerId: string;
  sellerOwnerUid: string;
  sellerName: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerUid?: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  country?: string;
  city?: string;
  address?: string;
  postalCode?: string;
  items: OrderItemPayload[];
  subtotal?: number;
  discount?: number;
  couponCode?: string;
  couponDiscount?: number;
  pointsRedeemed?: number;
  pointsDiscount?: number;
  pointsEarned?: number;
  pointsReversed?: boolean;
  referralCodeUsed?: string;
  firstOrderDiscountApplied?: boolean;
  discountDetails?: string;
  shippingCost?: number;
  shippingExpense?: number;
  refundAmount?: number;
  total: number;
  currencyCode?: string;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod?: PaymentMethodType;
  paymentInstructions?: string;
  paymentLink?: string;
  paymentReference?: string;
  paymentProofUrl?: string;
  paymentProofNote?: string;
  paymentSubmittedAt?: string;
  paymentVerifiedAt?: string;
  paymentVerifiedBy?: string;
  shippingCarrier?: string;
  trackingNumber?: string;
  trackingUrl?: string;
  dispatchedAt?: string;
  shippingNotes?: string;
  statusHistory?: OrderStatusHistoryEntry[];
  fraudFlags?: string[];
  fraudScore?: number;
  flaggedForReview?: boolean;
  internalNotes?: string;
  emailNotificationStatus?: string;
  whatsappNotificationStatus?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface OrderTracking {
  orderNumber: string;
  emailHash: string;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  itemCount?: number;
  total: number;
  currencyCode?: string;
  destinationSummary?: string;
  shippingCarrier?: string;
  trackingNumber?: string;
  trackingUrl?: string;
  dispatchedAt?: string;
  updatedAt: string;
}

export interface Seller {
  id: string;
  ownerUid: string;
  shopName: string;
  showName: string;
  fullName?: string;
  businessType?: string;
  country?: string;
  city?: string;
  description?: string;
  productCategories?: string[];
  websiteUrl?: string;
  businessExperience?: string;
  logoUrl?: string;
  minOrderQtyDefault?: number;
  customManufacturingOffered?: boolean;
  customizationCapabilities?: string;
  status: SellerStatus;
  tier: SellerTier;
  verificationLevel?: SellerVerificationLevel;
  verificationHistory?: SellerVerificationHistoryEntry[];
  verifiedAt?: string;
  verifiedByAdmin?: string;
  suspensionReason?: string;
  isGoldSeller: boolean;
  rank?: number;
  customCommissionRate?: number;
  totalSales?: number;
  totalRevenue?: number;
  allowCustomerEmailView?: boolean;
  manufacturerVerified?: boolean;
  manufacturingSpecialties?: string[];
  verifiedProductionCapacity?: string;
  manufacturingCertifications?: string[];
  lastActiveAt?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface CustomManufacturingCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  minOrderQty: number;
  customizableOptions: string[];
  hidden?: boolean;
  displayOrder: number;
}

export type SizeChartAudience = 'men' | 'women' | 'children' | 'sportswear';

export interface SizeChartMeasurementRow {
  size: 'XS' | 'S' | 'M' | 'L' | 'XL' | 'XXL' | '3XL';
  us: string;
  uk: string;
  eu: string;
  chestIn: string;
  chestCm: string;
  waistIn: string;
  waistCm: string;
  shoulderIn: string;
  shoulderCm: string;
  sleeveIn: string;
  sleeveCm: string;
  lengthIn: string;
  lengthCm: string;
}

export interface CustomMeasurementInput {
  chest?: string;
  waist?: string;
  shoulder?: string;
  sleeve?: string;
  length?: string;
  hip?: string;
  unit: 'in' | 'cm';
  notes?: string;
}

export type ManufacturingRequestKind = 'custom_quote' | 'wholesale_order' | 'sample_request';

export type WholesaleOrderType =
  | 'small_wholesale'
  | 'medium_wholesale'
  | 'large_bulk'
  | 'retailer'
  | 'brand_owner'
  | 'sports_team'
  | 'repeat_order';

export type ManufacturingRequestStatus =
  | 'Request Received'
  | 'Under Review'
  | 'Quotation Sent'
  | 'Customer Approved'
  | 'Quotation Rejected'
  | 'Order Created'
  | 'Payment Review'
  | 'In Production'
  | 'Quality Inspection'
  | 'Ready for Dispatch'
  | 'Shipped'
  | 'Completed'
  | 'Cancelled';

export type SampleOrderStage =
  | 'Not Requested'
  | 'Sample Requested'
  | 'Sample Quoted'
  | 'Sample Approved'
  | 'Sample Dispatched'
  | 'Customer Feedback'
  | 'Final Production Approved';

export type ProductionStage =
  | 'Order Approved'
  | 'Materials Preparation'
  | 'Cutting'
  | 'Printing or Embroidery'
  | 'Stitching'
  | 'Quality Inspection'
  | 'Packaging'
  | 'Ready for Dispatch'
  | 'Shipped';

export interface ManufacturingAttachment {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
  storageMode: 'cloudinary' | 'inline_preview' | 'external_link';
  sha256?: string;
  uploadedAt: string;
}

export interface ManufacturingQuotation {
  version: number;
  unitPriceUsd: number;
  moq: number;
  sampleCostUsd: number;
  customizationCostUsd: number;
  packagingCostUsd: number;
  shippingEstimateUsd: number;
  productionTimeEstimate: string;
  totalEstimatedUsd: number;
  expiryDate: string;
  termsAndConditions: string;
  preparedByUid: string;
  preparedByName: string;
  preparedAt: string;
  customerDecision?: 'pending' | 'accepted' | 'rejected';
  customerDecisionAt?: string;
  customerDecisionNote?: string;
}

export interface SampleOrderTracking {
  requested: boolean;
  stage: SampleOrderStage;
  samplePriceUsd?: number;
  sampleCarrier?: string;
  sampleTrackingNumber?: string;
  customerFeedback?: string;
  updatedAt?: string;
}

export interface ProductionProgress {
  currentStage: ProductionStage;
  estimatedCompletionDate?: string;
  publicUpdateNote?: string;
  startedAt?: string;
  updatedAt?: string;
}

export interface ManufacturingActivityEntry {
  action: string;
  actorUid: string;
  actorName: string;
  note?: string;
  createdAt: string;
}

export interface QualityInspectionChecklistItem {
  key:
    | 'fabric_quality'
    | 'fabric_color'
    | 'size_measurements'
    | 'stitching_quality'
    | 'printing_quality'
    | 'embroidery_quality'
    | 'logo_placement'
    | 'product_finishing'
    | 'quantity_verification'
    | 'packaging_inspection';
  label: string;
  status: 'pass' | 'fail' | 'correction_needed';
  note?: string;
}

export interface QualityInspection {
  id: string;
  requestId?: string;
  requestNumber?: string;
  orderId?: string;
  productId?: string;
  sellerId?: string;
  assignedSellerOwnerUid?: string;
  checklist: QualityInspectionChecklistItem[];
  defectsFound?: string;
  correctiveAction?: string;
  inspectionPhotos: string[];
  passedOverall: boolean;
  inspectorUid: string;
  inspectorName: string;
  inspectedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface ManufacturingRequest {
  id: string;
  requestNumber: string;
  requestKind: ManufacturingRequestKind;
  wholesaleOrderType?: WholesaleOrderType;
  customerUid?: string;
  customerName: string;
  businessName?: string;
  customerEmail: string;
  emailHash?: string;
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
  assignedSellerId?: string;
  assignedSellerOwnerUid?: string;
  assignedSellerName?: string;
  status: ManufacturingRequestStatus;
  quotation?: ManufacturingQuotation;
  quotationHistory?: ManufacturingQuotation[];
  linkedOrderId?: string;
  linkedOrderNumber?: string;
  sampleOrder?: SampleOrderTracking;
  production?: ProductionProgress;
  qualityInspectionSummary?: {
    latestInspectionId: string;
    passedOverall: boolean;
    inspectedAt: string;
    inspectorName: string;
  };
  activityHistory: ManufacturingActivityEntry[];
  emailNotificationStatus?: string;
  whatsappNotificationStatus?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ManufacturingInternalNote {
  requestId: string;
  assignedSellerOwnerUid?: string;
  internalFactoryNotes: string;
  costNotes?: string;
  updatedByEmail: string;
  updatedAt: string;
}

export interface ManufacturingTracking {
  requestNumber: string;
  emailHash: string;
  requestKind: ManufacturingRequestKind;
  productName: string;
  productCategory: string;
  requiredQuantity: number;
  status: ManufacturingRequestStatus;
  assignedSellerName?: string;
  sampleStage?: SampleOrderStage;
  productionStage?: ProductionStage;
  estimatedCompletionDate?: string;
  qcPassed?: boolean;
  qcInspectedAt?: string;
  linkedOrderNumber?: string;
  updatedAt: string;
}

export interface SellerPrivate {
  sellerId: string;
  ownerUid: string;
  email: string;
  whatsapp?: string;
  contactNumber?: string;
  paymentDetails?: string;
  businessDocumentUrl?: string;
  businessDocumentNote?: string;
  updatedAt?: string;
}

export interface SellerOrder {
  id: string;
  orderId: string;
  orderNumber: string;
  sellerId: string;
  sellerOwnerUid: string;
  customerName?: string;
  authorizedCustomerEmail?: string;
  shippingCountry?: string;
  shippingCity?: string;
  items?: OrderItemPayload[];
  grossAmount: number;
  commissionRate: number;
  commissionAmount?: number;
  refundAdjustment?: number;
  sellerEarnings: number;
  adminEarnings: number;
  orderStatus?: string;
  paymentStatus?: string;
  sellerPreparationConfirmed?: boolean;
  shippingCarrier?: string;
  trackingNumber?: string;
  dispatchedAt?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface SellerPayout {
  id: string;
  sellerId: string;
  sellerOwnerUid: string;
  sellerName?: string;
  amount: number;
  method: string;
  reference?: string;
  status: 'Pending' | 'Paid' | 'Reversed';
  note?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface CustomerProfile {
  uid: string;
  fullName: string;
  email: string;
  phone?: string;
  country?: string;
  city?: string;
  address?: string;
  postalCode?: string;
  preferredLanguage?: LanguageCode;
  preferredCurrency?: string;
  updatedAt: string;
}

export type ReviewModerationStatus = 'approved' | 'hidden' | 'flagged';

export interface Review {
  id: string;
  productId: string;
  authorUid: string;
  authorName: string;
  rating: number;
  comment: string;
  orderId?: string;
  reviewKey?: string;
  photos?: string[];
  verifiedPurchase?: boolean;
  moderationStatus?: ReviewModerationStatus;
  moderationNote?: string;
  moderatedAt?: string;
  moderatedBy?: string;
  reportCount?: number;
  createdAt: string;
}

export type ReviewReportReason =
  | 'spam'
  | 'fake_review'
  | 'offensive'
  | 'misleading'
  | 'other';

export interface ReviewReport {
  id: string;
  reviewId: string;
  productId: string;
  reviewAuthorName?: string;
  reviewCommentExcerpt?: string;
  reporterUid?: string;
  reporterEmail?: string;
  reason: ReviewReportReason;
  details?: string;
  status: 'open' | 'reviewed' | 'dismissed';
  adminNote?: string;
  resolvedBy?: string;
  resolvedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type SecurityEventType =
  | 'failed_login'
  | 'unauthorized_access'
  | 'duplicate_order'
  | 'suspicious_order'
  | 'invalid_payment_reference'
  | 'duplicate_payment_reference'
  | 'blocked_file_upload'
  | 'unauthorized_seller_edit'
  | 'review_reported'
  | 'seller_status_changed';

export type SecuritySeverity = 'low' | 'medium' | 'high';

export interface SecurityEvent {
  id: string;
  eventType: SecurityEventType;
  severity: SecuritySeverity;
  summary: string;
  actorUid?: string;
  actorEmail?: string;
  targetType?: string;
  targetId?: string;
  metadataSummary?: string;
  status: 'open' | 'investigating' | 'resolved' | 'dismissed';
  resolvedBy?: string;
  resolvedAt?: string;
  resolutionNote?: string;
  createdAt: string;
}

export interface TrustCenterFaqItem {
  q: string;
  a: string;
}

export interface TrustCenterPagesConfig {
  aboutUsSummary: string;
  shippingPolicyText: string;
  returnsRefundPolicyText: string;
  privacyPolicyText: string;
  termsConditionsText: string;
  paymentInformationText: string;
  customerSupportPolicyText: string;
  buyerProtectionSummary: string;
  faqItems?: TrustCenterFaqItem[];
}

export interface HomepageSectionConfig {
  featured: boolean;
  trending: boolean;
  newArrivals: boolean;
  bestSellers: boolean;
  sportswear: boolean;
  customManufacturing: boolean;
  wholesale: boolean;
  goldSellers: boolean;
  specialOffers: boolean;
  internationalShipping: boolean;
}

export interface SocialLinksConfig {
  facebook: string;
  instagram: string;
  tiktok: string;
  youtube: string;
  pinterest: string;
}

export interface AiSupportConfig {
  enabled: boolean;
  provider: 'gemini' | 'openai_compatible' | 'disabled';
  model: string;
  voiceEnabled: boolean;
  defaultLanguage: 'en';
  welcomeMessage: string;
  customBusinessInstructions: string;
  transcriptRetentionDays: number;
}

export interface MessageTemplatesConfig {
  orderReceived: string;
  orderConfirmed: string;
  awaitingPayment: string;
  paymentSubmitted?: string;
  paymentReceived: string;
  paymentRejected?: string;
  orderProcessing: string;
  orderReadyForShipment?: string;
  orderShipped: string;
  orderDelivered: string;
  orderCancelled?: string;
  orderRefunded?: string;
  supportEnquiryReceived: string;
  manufacturingRequestReceived?: string;
  quotationReady?: string;
  sampleUpdated?: string;
  productionStarted?: string;
  qcCompleted?: string;
}

export interface MarketplaceSettings {
  freeShippingThreshold: number;
  standardShippingFee: number;
  countryShippingRates?: Record<string, number>;
  customManufacturingCategories?: CustomManufacturingCategory[];
  defaultCurrency: CurrencyCode;
  currencies: CurrencyOption[];
  commissionRates: {
    standard: number;
    seller: number;
    gold: number;
  };
  promoBannerText: string;
  promoBannerEnabled?: boolean;
  marketingHeadline?: string;
  campaignBannerText?: string;
  heroHeadline: string;
  supportEmail: string;
  supportWhatsapp: string;
  supportAddress: string;
  analyticsMeasurementId: string;
  googleSearchConsoleVerification?: string;
  seoDefaultTitle?: string;
  seoDefaultDescription?: string;
  homepageSections?: HomepageSectionConfig;
  socialLinks?: SocialLinksConfig;
  aiSupport?: AiSupportConfig;
  messageTemplates?: MessageTemplatesConfig;
  trustPages?: TrustCenterPagesConfig;
  loyaltyConfig?: LoyaltyProgramConfig;
  referralConfig?: ReferralConfig;
  firstOrderOffer?: FirstOrderOfferConfig;
  productApprovalPolicy?: 'admin_review' | 'auto_approve_active';
  payoneerWorkflowNote: string;
  updatedAt?: string;
}

export type SupportTicketStatus = 'open' | 'pending_human' | 'resolved';

export interface Inquiry {
  id: string;
  type: 'contact' | 'newsletter' | 'wholesale' | 'support';
  customerUid?: string;
  sellerId?: string;
  sellerName?: string;
  targetProductId?: string;
  name?: string;
  email: string;
  country?: string;
  productType?: string;
  quantity?: string;
  sizeRequirements?: string;
  customizationDetails?: string;
  consentMarketing?: boolean;
  subject?: string;
  message?: string;
  relatedOrderNumber?: string;
  conversationId?: string;
  supportStatus?: SupportTicketStatus;
  adminReply?: string;
  repliedAt?: string;
  repliedBy?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface AdminAuditLog {
  id: string;
  action: string;
  targetType:
    | 'seller'
    | 'product'
    | 'payout'
    | 'order'
    | 'settings'
    | 'manufacturing'
    | 'quality_inspection'
    | 'review'
    | 'security'
    | 'trust'
    | 'marketing'
    | 'loyalty';
  targetId: string;
  targetLabel?: string;
  details?: string;
  actorUid: string;
  actorEmail: string;
  createdAt: string;
}

export interface SupportConversation {
  id: string;
  customerUid?: string;
  customerName?: string;
  customerEmail?: string;
  relatedOrderNumber?: string;
  language: string;
  channel: 'chat' | 'voice';
  status: 'ai_active' | 'pending_human' | 'resolved';
  consentGranted: boolean;
  consentAt: string;
  retentionDays: number;
  expiresAt: string;
  lastQuestion?: string;
  messageCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface SupportMessage {
  id: string;
  conversationId: string;
  customerUid?: string;
  sender: 'customer' | 'assistant' | 'admin';
  senderLabel?: string;
  text: string;
  isVoice?: boolean;
  createdAt: string;
}

export type AnalyticsEventType =
  | 'page_view'
  | 'product_view'
  | 'add_to_cart'
  | 'checkout_start'
  | 'order_complete';

export interface AnalyticsEvent {
  id: string;
  eventType: AnalyticsEventType;
  productId?: string;
  orderId?: string;
  path: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  referrer?: string;
  value?: number;
  createdAt: string;
}

export interface BlogPost {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  content: string[];
  category: string;
  author: string;
  date: string;
  image: string;
  readTime: string;
}

export type LoyaltyTier =
  | 'New Customer'
  | 'Regular Customer'
  | 'Silver Customer'
  | 'Gold Customer'
  | 'VIP Customer';

export interface LoyaltyTierRule {
  tier: LoyaltyTier;
  minConfirmedOrders: number;
  minConfirmedSpendUsd: number;
  pointsMultiplier: number;
  benefitSummary: string;
}

export interface LoyaltyProgramConfig {
  enabled: boolean;
  pointsPerUsd: number;
  minOrderUsdToEarn: number;
  pointsExpiryDays: number;
  minPointsToRedeem: number;
  usdValuePerPoint: number;
  maxRedeemPercentOfSubtotal: number;
  maxRedeemUsdPerOrder: number;
  allowCouponAndPointsStacking: boolean;
  tiers: LoyaltyTierRule[];
}

export interface LoyaltyAccount {
  uid: string;
  customerEmail: string;
  customerName: string;
  tier: LoyaltyTier;
  availablePoints: number;
  lifetimePointsEarned: number;
  lifetimePointsRedeemed: number;
  lifetimePointsExpired: number;
  confirmedOrdersCount: number;
  totalQualifyingSpend: number;
  referralCode: string;
  referredByCode?: string;
  lastEarnedAt?: string;
  updatedAt: string;
}

export type PointTransactionType = 'earned' | 'redeemed' | 'reversed' | 'expired' | 'bonus_referral';

export interface PointTransaction {
  id: string;
  customerUid: string;
  type: PointTransactionType;
  points: number;
  orderId?: string;
  orderNumber?: string;
  referralId?: string;
  description: string;
  expiresAt?: string;
  createdAt: string;
}

export type CouponDiscountType = 'percentage' | 'fixed' | 'free_shipping';

export interface Coupon {
  id: string; // Uppercase coupon code
  code: string;
  description: string;
  discountType: CouponDiscountType;
  discountValue: number;
  minOrderUsd: number;
  maxDiscountUsd?: number;
  applicableCategories?: string[];
  applicableProductIds?: string[];
  firstOrderOnly?: boolean;
  returningCustomerOnly?: boolean;
  wholesaleOnly?: boolean;
  usageLimitTotal: number;
  usageLimitPerCustomer: number;
  usageCount: number;
  startsAt?: string;
  expiresAt?: string;
  active: boolean;
  stackableWithPoints?: boolean;
  createdByEmail?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CouponRedemption {
  id: string;
  couponCode: string;
  customerUid: string;
  customerEmail: string;
  orderId: string;
  orderNumber: string;
  discountAppliedUsd: number;
  createdAt: string;
}

export interface ReferralConfig {
  enabled: boolean;
  referrerRewardPoints: number;
  newCustomerDiscountPercent: number;
  newCustomerMaxDiscountUsd: number;
  minQualifyingOrderUsd: number;
  expiryDays: number;
}

export interface ReferralRecord {
  id: string;
  referralCode: string;
  referrerUid: string;
  referrerEmail: string;
  referredUid: string;
  referredEmail: string;
  orderId?: string;
  orderNumber?: string;
  qualifyingSpendUsd?: number;
  rewardPointsAwarded: number;
  status: 'pending' | 'approved' | 'rejected';
  rejectionReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface FirstOrderOfferConfig {
  enabled: boolean;
  headline: string;
  couponCode: string;
  discountPercent: number;
  minOrderUsd: number;
  maxDiscountUsd: number;
  canStackWithOtherCoupons: boolean;
}

export type SeasonalTemplateKey =
  | 'new_year'
  | 'summer_collection'
  | 'winter_collection'
  | 'back_to_school'
  | 'sports_season'
  | 'football_events'
  | 'black_friday'
  | 'cyber_monday'
  | 'christmas'
  | 'custom';

export type CustomerSegmentKey =
  | 'all'
  | 'first_time'
  | 'repeat'
  | 'high_value'
  | 'inactive'
  | 'wholesale';

export interface PromotionCampaign {
  id: string;
  title: string;
  templateKey: SeasonalTemplateKey;
  targetSegment: CustomerSegmentKey;
  headline: string;
  bannerText: string;
  imageUrl?: string;
  couponCode?: string;
  discountBadge?: string;
  placement: 'homepage_hero' | 'homepage_strip' | 'category_banner';
  targetCategory?: string;
  destinationPath: string;
  startsAt?: string;
  endsAt?: string;
  enabled: boolean;
  approvedByAdmin: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AbandonedCart {
  uid: string;
  customerEmail: string;
  customerName: string;
  items: CartItem[];
  subtotalUsd: number;
  consentMarketing?: boolean;
  recoveryStatus: 'active_draft' | 'abandoned' | 'draft_prepared' | 'recovered';
  lastRecoveryNote?: string;
  updatedAt: string;
}

