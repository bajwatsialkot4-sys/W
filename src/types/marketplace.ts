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

export type OrderStatus =
  | 'Order Received'
  | 'Under Review'
  | 'Confirmed'
  | 'Awaiting Payment'
  | 'Paid'
  | 'Processing'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled';

export type PaymentStatus =
  | 'Awaiting Review'
  | 'Awaiting Payment'
  | 'Payment Submitted'
  | 'Paid'
  | 'Payment Failed'
  | 'Refunded';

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
  shippingCost?: number;
  total: number;
  currencyCode?: string;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentInstructions?: string;
  paymentLink?: string;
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
  isGoldSeller: boolean;
  rank?: number;
  customCommissionRate?: number;
  totalSales?: number;
  totalRevenue?: number;
  allowCustomerEmailView?: boolean;
  lastActiveAt?: string;
  createdAt: string;
  updatedAt?: string;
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

export interface Review {
  id: string;
  productId: string;
  authorUid: string;
  authorName: string;
  rating: number;
  comment: string;
  verifiedPurchase?: boolean;
  createdAt: string;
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
  paymentReceived: string;
  orderProcessing: string;
  orderShipped: string;
  orderDelivered: string;
  supportEnquiryReceived: string;
}

export interface MarketplaceSettings {
  freeShippingThreshold: number;
  standardShippingFee: number;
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
  targetType: 'seller' | 'product' | 'payout' | 'order' | 'settings';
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
