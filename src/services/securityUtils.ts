import {
  Order,
  Review,
  Seller,
  SellerVerificationLevel,
  TrustCenterPagesConfig,
} from '../types/marketplace';

export const SELLER_VERIFICATION_LEVELS: SellerVerificationLevel[] = [
  'New Seller',
  'Information Submitted',
  'Under Review',
  'Verified Seller',
  'Suspended Seller',
];

export const DEFAULT_TRUST_PAGES: TrustCenterPagesConfig = {
  aboutUsSummary:
    'W LORD MARKET (https://www.wlordmarket.com) is an international clothing, leather outerwear, and team sportswear marketplace operating from Sialkot, Pakistan. Working with founding manufacturing divisions Salman Sports SKT, Salman FKT, and Arslan Sports alongside Admin-reviewed international sellers, we supply retail buyers, sports teams, and wholesale brands worldwide.',
  shippingPolicyText:
    'W LORD MARKET dispatches worldwide from Sialkot, Pakistan to the United States, United Kingdom, European Union, Middle East, Canada, and Australia using tracked express couriers (DHL / FedEx). Orders meeting or exceeding the Free Shipping threshold qualify automatically for free international shipping. Ready-stock garments dispatch within 2–4 business days after payment confirmation; custom teamwear and private-label runs dispatch within 10–14 business days.',
  returnsRefundPolicyText:
    'Standard retail garments arriving with transit damage or manufacturing defects may be reported within 14 days of delivery with clear photographs and your Order ID for remake, replacement, or refund review. Custom team uniforms and private-label runs featuring personalized names, numbers, or brand labels are eligible for remake or refund if defective or mismatched against your approved quotation/tech pack.',
  privacyPolicyText:
    'Customer email addresses, phone numbers, and shipping addresses are protected behind authenticated Cloud Firestore access controls. Sellers receive order fulfillment items and shipping destinations without accessing customer email addresses unless explicitly authorized by an Administrator. Public order tracking uses cryptographic SHA-256 email hashing without exposing account PII.',
  termsConditionsText:
    'By placing an order, submitting a custom manufacturing request, or applying for a seller storefront on W LORD MARKET, you agree to provide accurate contact details, comply with applicable destination import regulations, and adhere to truthful product representation and genuine payment verification procedures.',
  paymentInformationText:
    'W LORD MARKET does not display fake payment confirmations or collect unverified card numbers directly inside checkout forms. Every order undergoes stock & custom specification verification before an official payment invoice link (Payoneer / bank wire / authorized gateway) is dispatched. Customers can submit their transaction reference or receipt screenshot inside My Account for manual Administrator confirmation prior to production or shipment.',
  customerSupportPolicyText:
    'Reach our Sialkot export desk anytime via ukusa2439@gmail.com or WhatsApp +92 305 7390977 for order verification, custom wholesale sizing assistance, Seller Verification inquiries, or dispute/refund reviews.',
  buyerProtectionSummary:
    'Every international order and custom bulk run follows structured checkpoints: Admin inventory/specification review, manual payment verification, verified seller vetting, 10-point QC inspection on bulk manufacturing, and tracked order status updates.',
};

const EMAIL_FORMAT_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const UNSAFE_HTML_REGEX = /<script\b|<iframe\b|javascript:|on[a-z]+\s*=|<|>/i;
const PLACEHOLDER_PAYMENT_REFS = new Set([
  'test',
  'testing',
  'fake',
  'none',
  'null',
  'n/a',
  'na',
  'demo',
  'sample',
  '123',
  '1234',
  '12345',
  '123456',
  '000',
  '0000',
  '00000',
  '000000',
  'asdf',
  'qwerty',
  'xxxx',
  'tbd',
]);

export interface CheckoutRiskAssessment {
  duplicateDetected: boolean;
  validContact: boolean;
  contactError?: string;
  flags: string[];
  score: number;
  flaggedForReview: boolean;
  summary: string;
}

export function assessCheckoutOrderRisk(input: {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  address: string;
  city: string;
  country: string;
  items: Array<{ productId: string; quantity: number; unitPrice: number }>;
  subtotal: number;
  shippingCost: number;
  discount: number;
  total: number;
  existingOrders: Order[];
  nowMs?: number;
}): CheckoutRiskAssessment {
  const flags: string[] = [];
  let score = 0;

  const cleanEmail = (input.customerEmail || '').trim().toLowerCase();
  const phoneDigits = (input.customerPhone || '').replace(/\D/g, '');
  const cleanAddress = (input.address || '').trim();
  const cleanName = (input.customerName || '').trim();

  let validContact = true;
  let contactError: string | undefined;

  if (cleanName.length < 2 || UNSAFE_HTML_REGEX.test(cleanName)) {
    validContact = false;
    contactError = 'Please enter a valid recipient name.';
    flags.push('INVALID_RECIPIENT_NAME');
    score += 30;
  } else if (!EMAIL_FORMAT_REGEX.test(cleanEmail)) {
    validContact = false;
    contactError = 'Please enter a valid email address.';
    flags.push('INVALID_EMAIL_FORMAT');
    score += 30;
  } else if (phoneDigits.length < 6) {
    validContact = false;
    contactError = 'Please enter a valid phone / WhatsApp number (at least 6 digits).';
    flags.push('INVALID_PHONE_FORMAT');
    score += 20;
  } else if (cleanAddress.length < 5 || UNSAFE_HTML_REGEX.test(cleanAddress)) {
    validContact = false;
    contactError = 'Please provide a complete delivery street address.';
    flags.push('INVALID_ADDRESS');
    score += 20;
  }

  // Check rapid duplicate submission within 2 minutes for same customer + identical items
  const nowMs = input.nowMs ?? Date.now();
  const incomingSignature = input.items
    .map((i) => `${i.productId}:${i.quantity}`)
    .sort()
    .join('|');

  const duplicateDetected = input.existingOrders.some((ord) => {
    if ((ord.customerEmail || '').trim().toLowerCase() !== cleanEmail) return false;
    if (ord.orderStatus === 'Cancelled') return false;
    const createdMs = Date.parse(ord.createdAt);
    if (!Number.isFinite(createdMs) || nowMs - createdMs > 120_000 || nowMs - createdMs < 0) {
      return false;
    }
    const existingSignature = (ord.items || [])
      .map((i) => `${i.productId}:${i.quantity}`)
      .sort()
      .join('|');
    return existingSignature === incomingSignature;
  });

  if (duplicateDetected) {
    flags.push('RAPID_DUPLICATE_ORDER');
    score += 45;
  }

  // Unusual quantities or very high order total
  const totalQty = input.items.reduce((acc, i) => acc + Math.max(0, Number(i.quantity) || 0), 0);
  const maxSingleQty = input.items.reduce((max, i) => Math.max(max, Number(i.quantity) || 0), 0);
  if (maxSingleQty >= 50 || totalQty >= 100) {
    flags.push(`UNUSUAL_RETAIL_QUANTITY(${totalQty})`);
    score += 25;
  }
  if (input.total >= 5000) {
    flags.push(`HIGH_VALUE_ORDER($${input.total.toFixed(2)})`);
    score += 20;
  }

  // Verify numeric integrity between subtotal, shipping, discount, and final total
  const expectedTotal = Number(
    Math.max(0, input.subtotal + input.shippingCost - input.discount).toFixed(2)
  );
  if (Math.abs(expectedTotal - Number(input.total || 0)) > 0.05) {
    flags.push(`TOTAL_MISMATCH(expected=${expectedTotal},got=${input.total})`);
    score += 40;
  }

  const flaggedForReview = score >= 25 || flags.length > 0;
  return {
    duplicateDetected,
    validContact,
    contactError,
    flags,
    score: Math.min(100, score),
    flaggedForReview,
    summary: flags.length > 0 ? flags.join(', ') : 'No anomalies detected',
  };
}

export interface PaymentReferenceCheckResult {
  valid: boolean;
  duplicateReference: boolean;
  reason?: string;
}

export function validatePaymentReferenceSubmission(input: {
  reference: string;
  orderId: string;
  existingOrders: Order[];
}): PaymentReferenceCheckResult {
  const trimmed = (input.reference || '').trim();
  const normalized = trimmed.toLowerCase().replace(/\s+/g, '');

  if (trimmed.length < 4 || trimmed.length > 160) {
    return {
      valid: false,
      duplicateReference: false,
      reason: 'Payment reference must be between 4 and 160 characters.',
    };
  }

  if (UNSAFE_HTML_REGEX.test(trimmed)) {
    return {
      valid: false,
      duplicateReference: false,
      reason: 'Payment reference contains disallowed HTML or script characters.',
    };
  }

  if (PLACEHOLDER_PAYMENT_REFS.has(normalized) || /^(.)\1{3,}$/.test(normalized)) {
    return {
      valid: false,
      duplicateReference: false,
      reason:
        'Please enter your real Payoneer, bank wire, or transaction reference ID rather than a placeholder value.',
    };
  }

  if (!/^[a-zA-Z0-9\-_/.:#\s]+$/.test(trimmed)) {
    return {
      valid: false,
      duplicateReference: false,
      reason: 'Payment reference may only contain letters, numbers, spaces, and standard ID symbols (- _ / . : #).',
    };
  }

  const duplicateOrder = input.existingOrders.find(
    (o) =>
      o.id !== input.orderId &&
      typeof o.paymentReference === 'string' &&
      o.paymentReference.trim().length > 0 &&
      o.paymentReference.trim().toLowerCase() === trimmed.toLowerCase() &&
      o.paymentStatus !== 'Payment Rejected'
  );

  if (duplicateOrder) {
    return {
      valid: false,
      duplicateReference: true,
      reason: `This transaction reference has already been submitted on another order (${duplicateOrder.orderNumber}). Please enter the unique reference for this transfer.`,
    };
  }

  return { valid: true, duplicateReference: false };
}

export const RESTRICTED_SELLER_SELF_FIELDS: ReadonlyArray<keyof Seller> = [
  'status',
  'tier',
  'isGoldSeller',
  'customCommissionRate',
  'allowCustomerEmailView',
  'rank',
  'verificationLevel',
  'verificationHistory',
  'verifiedAt',
  'verifiedByAdmin',
  'suspensionReason',
  'manufacturerVerified',
  'verifiedProductionCapacity',
  'manufacturingCertifications',
  'totalSales',
  'totalRevenue',
];

export function sanitizeSellerSelfUpdate(updates: Partial<Seller>): {
  safeUpdates: Partial<Seller>;
  attemptedRestrictedFields: string[];
} {
  const safeUpdates: Partial<Seller> = { ...updates };
  const attemptedRestrictedFields: string[] = [];

  for (const field of RESTRICTED_SELLER_SELF_FIELDS) {
    if (field in safeUpdates && safeUpdates[field] !== undefined) {
      attemptedRestrictedFields.push(String(field));
      delete safeUpdates[field];
    }
  }

  return { safeUpdates, attemptedRestrictedFields };
}

export function resolveSellerVerificationLevel(seller?: Partial<Seller> | null): SellerVerificationLevel {
  if (!seller) return 'New Seller';
  if (seller.status === 'suspended' || seller.status === 'rejected') {
    return 'Suspended Seller';
  }
  if (seller.verificationLevel) {
    return seller.verificationLevel;
  }
  // Never auto-grant Verified Seller to newly registered unapproved accounts
  if (seller.status === 'pending') {
    return 'Information Submitted';
  }
  return 'Under Review';
}

export function isSellerVerifiedPublicly(seller?: Partial<Seller> | null): boolean {
  if (!seller) return false;
  return seller.status === 'active' && seller.verificationLevel === 'Verified Seller';
}

export function findEligibleOrderForProductReview(
  productId: string,
  userUid: string | undefined,
  userEmail: string | undefined,
  orders: Order[]
): Order | undefined {
  if (!productId || !userUid) return undefined;
  const cleanEmail = (userEmail || '').trim().toLowerCase();

  return orders.find((o) => {
    const ownsOrder =
      o.customerUid === userUid ||
      (cleanEmail && (o.customerEmail || '').trim().toLowerCase() === cleanEmail);
    if (!ownsOrder) return false;
    if (o.orderStatus === 'Cancelled' || o.orderStatus === 'Refunded') return false;
    if (o.paymentStatus === 'Payment Rejected' || o.paymentStatus === 'Payment Failed') {
      return false;
    }
    const containsProduct = (o.items || []).some((item) => item.productId === productId);
    if (!containsProduct) return false;

    const confirmedOrProgressed =
      [
        'Confirmed',
        'Payment Confirmed',
        'Paid',
        'Processing',
        'Ready for Shipment',
        'Shipped',
        'Delivered',
      ].includes(o.orderStatus) ||
      ['Payment Confirmed', 'Paid', 'Payment Submitted', 'Payment Under Review'].includes(
        o.paymentStatus
      );

    return confirmedOrProgressed;
  });
}

export function hasCustomerAlreadyReviewedProduct(
  productId: string,
  userUid: string | undefined,
  reviews: Review[]
): boolean {
  if (!productId || !userUid) return false;
  return reviews.some((r) => r.productId === productId && r.authorUid === userUid);
}

export function computeProductReviewStats(productReviews: Review[]): {
  visibleReviews: Review[];
  averageRating: number | null;
  count: number;
} {
  const visibleReviews = productReviews.filter(
    (r) => !r.moderationStatus || r.moderationStatus === 'approved'
  );
  if (visibleReviews.length === 0) {
    return { visibleReviews: [], averageRating: null, count: 0 };
  }
  const sum = visibleReviews.reduce((acc, r) => acc + Number(r.rating || 0), 0);
  return {
    visibleReviews,
    averageRating: Number((sum / visibleReviews.length).toFixed(1)),
    count: visibleReviews.length,
  };
}

export interface BackupResponsibilityRow {
  category: string;
  mode: 'Automatic (Platform / Browser)' | 'Manual Admin Action Required' | 'External Cloud Upgrade (Optional)';
  description: string;
}

export const BACKUP_RESPONSIBILITY_MATRIX: BackupResponsibilityRow[] = [
  {
    category: 'Live Firestore Database Snapshot (.json)',
    mode: 'Manual Admin Action Required',
    description:
      'Use "Export Full Live Firestore Database (.json)" inside Admin → Backup before major promotions, seller updates, or deployments. Automated scheduled exports are not active unless Cloud Scheduler is configured on a Blaze Firebase project.',
  },
  {
    category: 'Source Code & Hosting Repository',
    mode: 'Automatic (Platform / Browser)',
    description:
      'Git commits and npm run backup source ZIP snapshots preserve application code, security rules, and schemas cleanly outside the browser.',
  },
  {
    category: 'Browser Session & Cart Drafts',
    mode: 'Automatic (Platform / Browser)',
    description:
      'Cart, wishlist, currency, and language preferences persist locally in your device browser while signed-in orders, quotes, and reviews sync to Cloud Firestore.',
  },
  {
    category: 'Scheduled Daily Cloud Backups',
    mode: 'External Cloud Upgrade (Optional)',
    description:
      'Firebase Starter/Spark projects do not run automated Firestore scheduled exports. Upgrading to Firebase Blaze enables native daily gcloud/Firestore exports to a Cloud Storage bucket if required later.',
  },
];
