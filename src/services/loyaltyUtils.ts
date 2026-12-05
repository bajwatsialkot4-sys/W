import {
  CartItem,
  Coupon,
  CouponRedemption,
  CustomerProfile,
  CustomerSegmentKey,
  FirstOrderOfferConfig,
  LoyaltyAccount,
  LoyaltyProgramConfig,
  LoyaltyTier,
  Order,
  PointTransaction,
  PromotionCampaign,
  ReferralConfig,
  ReferralRecord,
  SeasonalTemplateKey,
} from '../types/marketplace';
import { isOrderPaidRevenue } from './commissionUtils';

export const DEFAULT_LOYALTY_CONFIG: LoyaltyProgramConfig = {
  enabled: true,
  pointsPerUsd: 1,
  minOrderUsdToEarn: 20,
  pointsExpiryDays: 365,
  minPointsToRedeem: 50,
  usdValuePerPoint: 0.05, // 100 pts = $5.00 USD
  maxRedeemPercentOfSubtotal: 20,
  maxRedeemUsdPerOrder: 50,
  allowCouponAndPointsStacking: false,
  tiers: [
    {
      tier: 'New Customer',
      minConfirmedOrders: 0,
      minConfirmedSpendUsd: 0,
      pointsMultiplier: 1,
      benefitSummary: 'Earn 1 point per $1 USD on confirmed eligible orders.',
    },
    {
      tier: 'Regular Customer',
      minConfirmedOrders: 2,
      minConfirmedSpendUsd: 100,
      pointsMultiplier: 1.1,
      benefitSummary: '1.1x points earning multiplier & seasonal campaign access.',
    },
    {
      tier: 'Silver Customer',
      minConfirmedOrders: 5,
      minConfirmedSpendUsd: 350,
      pointsMultiplier: 1.25,
      benefitSummary: '1.25x points earning & priority review on bulk samples.',
    },
    {
      tier: 'Gold Customer',
      minConfirmedOrders: 10,
      minConfirmedSpendUsd: 1000,
      pointsMultiplier: 1.5,
      benefitSummary: '1.5x points earning & early seasonal collection previews.',
    },
    {
      tier: 'VIP Customer',
      minConfirmedOrders: 20,
      minConfirmedSpendUsd: 2500,
      pointsMultiplier: 2,
      benefitSummary: '2.0x points earning & dedicated export account support.',
    },
  ],
};

export const DEFAULT_REFERRAL_CONFIG: ReferralConfig = {
  enabled: true,
  referrerRewardPoints: 100, // $5.00 equivalent credit after referee's confirmed order
  newCustomerDiscountPercent: 10,
  newCustomerMaxDiscountUsd: 25,
  minQualifyingOrderUsd: 50,
  expiryDays: 90,
};

export const DEFAULT_FIRST_ORDER_OFFER: FirstOrderOfferConfig = {
  enabled: true,
  headline: 'Welcome Offer: Save 10% on Your First Verified Order Over $50 USD',
  couponCode: 'WELCOME10',
  discountPercent: 10,
  minOrderUsd: 50,
  maxDiscountUsd: 30,
  canStackWithOtherCoupons: false,
};

export const SEASONAL_TEMPLATE_PRESETS: Record<
  SeasonalTemplateKey,
  {
    label: string;
    headline: string;
    bannerText: string;
    discountBadge: string;
    destinationPath: string;
  }
> = {
  new_year: {
    label: 'New Year Sale',
    headline: 'New Year Factory Export Event',
    bannerText: 'Start the year with custom hoodies, tracksuits, and new season teamwear.',
    discountBadge: 'NEW YEAR OFFER',
    destinationPath: '/products',
  },
  summer_collection: {
    label: 'Summer Collection',
    headline: 'Summer Lightweight Kits & Cotton Tees',
    bannerText: 'Breathable match jerseys, 180 GSM tees, and quick-dry athletic shorts.',
    discountBadge: 'SUMMER DROP',
    destinationPath: '/products?category=tshirts',
  },
  winter_collection: {
    label: 'Winter Collection',
    headline: 'Winter Fleece Hoodies & Sialkot Leather Jackets',
    bannerText: 'Heavyweight 400 GSM fleece and full-grain leather outerwear crafted for cold weather.',
    discountBadge: 'WINTER EDIT',
    destinationPath: '/products?category=jackets',
  },
  back_to_school: {
    label: 'Back to School',
    headline: 'Academy & University Teamwear Bundles',
    bannerText: 'Equip school squads and campus clubs with custom uniforms and hoodies.',
    discountBadge: 'ACADEMY PACKS',
    destinationPath: '/custom-manufacturing',
  },
  sports_season: {
    label: 'Sports Season',
    headline: 'League & Club Sportswear Production Open',
    bannerText: 'Sublimated uniforms, warm-up tracksuits, and training gear direct from Sialkot.',
    discountBadge: 'SPORTS SEASON',
    destinationPath: '/custom-sportswear-manufacturer',
  },
  football_events: {
    label: 'Football Events',
    headline: 'Custom Match Jerseys & Supporter Kits',
    bannerText: 'Order breathable club football jerseys and custom team numbers worldwide.',
    discountBadge: 'MATCHDAY',
    destinationPath: '/custom-football-jerseys',
  },
  black_friday: {
    label: 'Black Friday',
    headline: 'Black Friday Verified Catalog Deals',
    bannerText: 'Admin-approved seasonal markdowns and wholesale bundle coupons.',
    discountBadge: 'BLACK FRIDAY',
    destinationPath: '/products?offer=sale',
  },
  cyber_monday: {
    label: 'Cyber Monday',
    headline: 'Cyber Monday Global Export Event',
    bannerText: 'Final online coupon savings across hoodies, leatherwear, and teamwear.',
    discountBadge: 'CYBER MONDAY',
    destinationPath: '/products?offer=sale',
  },
  christmas: {
    label: 'Christmas / Year-End',
    headline: 'Year-End Gift & Apparel Collection',
    bannerText: 'Free shipping over $100 USD + verified winter gifts shipped globally.',
    discountBadge: 'HOLIDAY EDIT',
    destinationPath: '/products',
  },
  custom: {
    label: 'Custom Campaign',
    headline: 'Featured W LORD MARKET Promotion',
    bannerText: 'Explore verified factory-direct apparel & custom sportswear.',
    discountBadge: 'FEATURED',
    destinationPath: '/products',
  },
};

export function generateCustomerReferralCode(uid: string, name?: string): string {
  const prefix = (name || 'WLORD')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 4)
    .padEnd(4, 'W');
  const suffix = (uid || '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(-5)
    .padStart(5, 'X');
  return `WL-${prefix}${suffix}`;
}

export function normalizeCouponCode(raw: string): string {
  return (raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 32);
}

export function resolveLoyaltyTierFromHistory(
  confirmedOrdersCount: number,
  totalQualifyingSpendUsd: number,
  config: LoyaltyProgramConfig = DEFAULT_LOYALTY_CONFIG
): LoyaltyTier {
  const tiers = [...(config.tiers || DEFAULT_LOYALTY_CONFIG.tiers)].sort(
    (a, b) => b.minConfirmedSpendUsd - a.minConfirmedSpendUsd
  );
  for (const rule of tiers) {
    if (
      confirmedOrdersCount >= rule.minConfirmedOrders &&
      totalQualifyingSpendUsd >= rule.minConfirmedSpendUsd
    ) {
      return rule.tier;
    }
  }
  return 'New Customer';
}

export function getTierRule(
  tier: LoyaltyTier,
  config: LoyaltyProgramConfig = DEFAULT_LOYALTY_CONFIG
) {
  return (
    (config.tiers || DEFAULT_LOYALTY_CONFIG.tiers).find((t) => t.tier === tier) ||
    DEFAULT_LOYALTY_CONFIG.tiers[0]
  );
}

export function calculateEarnedPointsForOrder(
  orderSubtotalMinusDiscountsUsd: number,
  currentTier: LoyaltyTier,
  config: LoyaltyProgramConfig = DEFAULT_LOYALTY_CONFIG
): number {
  if (!config.enabled) return 0;
  const eligibleBase = Math.max(0, Number(orderSubtotalMinusDiscountsUsd) || 0);
  if (eligibleBase < (config.minOrderUsdToEarn || 0)) return 0;
  const tierRule = getTierRule(currentTier, config);
  const multiplier = Number(tierRule?.pointsMultiplier || 1);
  return Math.max(0, Math.floor(eligibleBase * (config.pointsPerUsd || 1) * multiplier));
}

export function calculateMaxRedeemablePoints(
  availablePoints: number,
  orderSubtotalAfterCouponUsd: number,
  config: LoyaltyProgramConfig = DEFAULT_LOYALTY_CONFIG
): { maxPoints: number; maxDiscountUsd: number } {
  if (!config.enabled || availablePoints < (config.minPointsToRedeem || 50)) {
    return { maxPoints: 0, maxDiscountUsd: 0 };
  }
  const usdPerPt = Math.max(0.001, Number(config.usdValuePerPoint || 0.05));
  const capByPercent =
    (Math.max(0, orderSubtotalAfterCouponUsd) * (config.maxRedeemPercentOfSubtotal || 20)) / 100;
  const capUsd = Math.min(capByPercent, config.maxRedeemUsdPerOrder || 50);
  const maxPtsByCap = Math.floor(capUsd / usdPerPt);
  const maxPoints = Math.max(0, Math.min(Math.floor(availablePoints), maxPtsByCap));
  const maxDiscountUsd = Number((maxPoints * usdPerPt).toFixed(2));
  return { maxPoints, maxDiscountUsd };
}

export interface CouponEvaluationInput {
  coupon: Coupon | null | undefined;
  items: CartItem[];
  subtotalUsd: number;
  shippingFeeUsd: number;
  customerUid?: string;
  customerEmail?: string;
  customerOrders?: Order[];
  customerRedemptions?: CouponRedemption[];
  isWholesaleOrder?: boolean;
  nowMs?: number;
}

export interface CouponEvaluationResult {
  valid: boolean;
  couponCode?: string;
  discountUsd: number;
  freeShippingApplied: boolean;
  reason?: string;
  discountLabel?: string;
}

export function evaluateCouponRules(input: CouponEvaluationInput): CouponEvaluationResult {
  const coupon = input.coupon;
  if (!coupon) {
    return {
      valid: false,
      discountUsd: 0,
      freeShippingApplied: false,
      reason: 'Coupon code not found.',
    };
  }

  if (!coupon.active) {
    return {
      valid: false,
      discountUsd: 0,
      freeShippingApplied: false,
      reason: `Coupon ${coupon.code} is currently inactive.`,
    };
  }

  const nowMs = input.nowMs ?? Date.now();
  if (coupon.startsAt) {
    const startMs = Date.parse(coupon.startsAt);
    if (Number.isFinite(startMs) && nowMs < startMs) {
      return {
        valid: false,
        discountUsd: 0,
        freeShippingApplied: false,
        reason: `Coupon ${coupon.code} is not active until ${new Date(startMs).toLocaleDateString()}.`,
      };
    }
  }
  if (coupon.expiresAt) {
    const endMs = Date.parse(coupon.expiresAt);
    if (Number.isFinite(endMs) && nowMs > endMs) {
      return {
        valid: false,
        discountUsd: 0,
        freeShippingApplied: false,
        reason: `Coupon ${coupon.code} has expired.`,
      };
    }
  }

  if (coupon.usageLimitTotal > 0 && (coupon.usageCount || 0) >= coupon.usageLimitTotal) {
    return {
      valid: false,
      discountUsd: 0,
      freeShippingApplied: false,
      reason: `Coupon ${coupon.code} has reached its global redemption limit.`,
    };
  }

  const customerOrders = (input.customerOrders || []).filter((o) => o.orderStatus !== 'Cancelled');
  const paidOrActiveOrders = customerOrders.filter(
    (o) =>
      o.orderStatus !== 'Refunded' &&
      (input.customerUid ? o.customerUid === input.customerUid : true)
  );

  if (coupon.firstOrderOnly && paidOrActiveOrders.length > 0) {
    return {
      valid: false,
      discountUsd: 0,
      freeShippingApplied: false,
      reason: `Coupon ${coupon.code} is valid only on a customer's first order.`,
    };
  }

  if (coupon.returningCustomerOnly) {
    const confirmedCount = paidOrActiveOrders.filter((o) => isOrderPaidRevenue(o)).length;
    if (confirmedCount < 1) {
      return {
        valid: false,
        discountUsd: 0,
        freeShippingApplied: false,
        reason: `Coupon ${coupon.code} is reserved for returning customers with at least one confirmed past order.`,
      };
    }
  }

  if (coupon.wholesaleOnly && !input.isWholesaleOrder) {
    const totalQty = input.items.reduce((acc, i) => acc + (i.quantity || 1), 0);
    if (totalQty < 10) {
      return {
        valid: false,
        discountUsd: 0,
        freeShippingApplied: false,
        reason: `Coupon ${coupon.code} requires a wholesale quantity (10+ pieces).`,
      };
    }
  }

  if (coupon.usageLimitPerCustomer > 0 && input.customerUid) {
    const usedByUser = (input.customerRedemptions || []).filter(
      (r) =>
        r.couponCode.toUpperCase() === coupon.code.toUpperCase() &&
        r.customerUid === input.customerUid
    ).length;
    if (usedByUser >= coupon.usageLimitPerCustomer) {
      return {
        valid: false,
        discountUsd: 0,
        freeShippingApplied: false,
        reason: `You have already used coupon ${coupon.code} the maximum allowed number of times.`,
      };
    }
  }

  // Filter eligible cart subtotal if category or product scoped
  const hasCatScope = Array.isArray(coupon.applicableCategories) && coupon.applicableCategories.length > 0;
  const hasProdScope = Array.isArray(coupon.applicableProductIds) && coupon.applicableProductIds.length > 0;

  let eligibleSubtotal = 0;
  for (const item of input.items) {
    const catOk = !hasCatScope || coupon.applicableCategories!.includes(item.category);
    const prodOk = !hasProdScope || coupon.applicableProductIds!.includes(item.productId);
    if (catOk && prodOk) {
      const unit =
        typeof item.salePrice === 'number' && item.salePrice > 0 && item.salePrice < item.price
          ? item.salePrice
          : item.price;
      eligibleSubtotal += unit * item.quantity;
    }
  }
  eligibleSubtotal = Number(eligibleSubtotal.toFixed(2));

  if ((hasCatScope || hasProdScope) && eligibleSubtotal <= 0) {
    return {
      valid: false,
      discountUsd: 0,
      freeShippingApplied: false,
      reason: `None of the items in your cart qualify for coupon ${coupon.code}.`,
    };
  }

  if (input.subtotalUsd < (coupon.minOrderUsd || 0)) {
    return {
      valid: false,
      discountUsd: 0,
      freeShippingApplied: false,
      reason: `Minimum order of $${Number(coupon.minOrderUsd).toFixed(2)} USD required for ${coupon.code}.`,
    };
  }

  if (coupon.discountType === 'free_shipping') {
    return {
      valid: true,
      couponCode: coupon.code,
      discountUsd: 0,
      freeShippingApplied: true,
      discountLabel: 'Free International Shipping',
    };
  }

  let discountUsd = 0;
  if (coupon.discountType === 'percentage') {
    discountUsd = Number(((eligibleSubtotal * Number(coupon.discountValue || 0)) / 100).toFixed(2));
    if (typeof coupon.maxDiscountUsd === 'number' && coupon.maxDiscountUsd > 0) {
      discountUsd = Math.min(discountUsd, coupon.maxDiscountUsd);
    }
  } else {
    discountUsd = Math.min(eligibleSubtotal, Number(coupon.discountValue || 0));
  }
  discountUsd = Number(Math.max(0, Math.min(input.subtotalUsd, discountUsd)).toFixed(2));

  return {
    valid: true,
    couponCode: coupon.code,
    discountUsd,
    freeShippingApplied: false,
    discountLabel:
      coupon.discountType === 'percentage'
        ? `${coupon.discountValue}% off ($${discountUsd.toFixed(2)})`
        : `$${discountUsd.toFixed(2)} USD off`,
  };
}

export function validateReferralEligibility(input: {
  referralCode: string;
  customerUid?: string;
  customerEmail?: string;
  loyaltyAccounts: LoyaltyAccount[];
  existingReferrals: ReferralRecord[];
  customerOrders: Order[];
  config: ReferralConfig;
}): {
  valid: boolean;
  referrerAccount?: LoyaltyAccount;
  reason?: string;
} {
  if (!input.config.enabled) {
    return { valid: false, reason: 'Referral program is currently disabled.' };
  }
  const cleanCode = (input.referralCode || '').trim().toUpperCase();
  if (!cleanCode) return { valid: false, reason: 'Enter a referral code.' };

  const referrer = input.loyaltyAccounts.find(
    (acc) => acc.referralCode.toUpperCase() === cleanCode
  );
  if (!referrer) {
    return { valid: false, reason: 'Referral code not recognized.' };
  }

  const cleanEmail = (input.customerEmail || '').trim().toLowerCase();
  if (
    (input.customerUid && referrer.uid === input.customerUid) ||
    (cleanEmail && referrer.customerEmail.trim().toLowerCase() === cleanEmail)
  ) {
    return { valid: false, reason: 'Self-referrals are not permitted.' };
  }

  const alreadyReferred = input.existingReferrals.some(
    (r) =>
      (input.customerUid && r.referredUid === input.customerUid) ||
      (cleanEmail && r.referredEmail.trim().toLowerCase() === cleanEmail)
  );
  if (alreadyReferred) {
    return { valid: false, reason: 'A referral reward has already been recorded for this customer.' };
  }

  const priorValidOrders = input.customerOrders.filter(
    (o) =>
      o.orderStatus !== 'Cancelled' &&
      ((input.customerUid && o.customerUid === input.customerUid) ||
        (cleanEmail && (o.customerEmail || '').trim().toLowerCase() === cleanEmail))
  );
  if (priorValidOrders.length > 0) {
    return { valid: false, reason: 'Referral codes are valid only for a referred customer’s first order.' };
  }

  return { valid: true, referrerAccount: referrer };
}

export function isPromotionCurrentlyActive(promo: PromotionCampaign, nowMs: number = Date.now()): boolean {
  if (!promo.enabled || !promo.approvedByAdmin) return false;
  if (promo.startsAt) {
    const startMs = Date.parse(promo.startsAt);
    if (Number.isFinite(startMs) && nowMs < startMs) return false;
  }
  if (promo.endsAt) {
    const endMs = Date.parse(promo.endsAt);
    if (Number.isFinite(endMs) && nowMs > endMs) return false;
  }
  return true;
}

export interface SegmentedCustomerRow {
  uid: string;
  email: string;
  fullName: string;
  country: string;
  ordersCount: number;
  confirmedOrdersCount: number;
  totalSpentUsd: number;
  lastOrderAt?: string;
  segment: CustomerSegmentKey;
  tier: LoyaltyTier;
}

export function segmentCustomersFromRealHistory(
  customers: CustomerProfile[],
  orders: Order[],
  loyaltyAccounts: LoyaltyAccount[],
  nowMs: number = Date.now()
): SegmentedCustomerRow[] {
  const inactiveCutoffMs = nowMs - 60 * 24 * 60 * 60 * 1000;
  const rows: SegmentedCustomerRow[] = [];

  for (const c of customers) {
    const custOrders = orders.filter(
      (o) =>
        o.orderStatus !== 'Cancelled' &&
        (o.customerUid === c.uid ||
          (c.email && o.customerEmail.trim().toLowerCase() === c.email.trim().toLowerCase()))
    );
    const confirmed = custOrders.filter((o) => isOrderPaidRevenue(o));
    const totalSpentUsd = Number(
      confirmed.reduce((acc, o) => acc + Number(o.total || 0), 0).toFixed(2)
    );
    const sortedDates = custOrders
      .map((o) => Date.parse(o.createdAt))
      .filter((ms) => Number.isFinite(ms))
      .sort((a, b) => b - a);
    const lastOrderMs = sortedDates[0];
    const hasBulkOrder = custOrders.some(
      (o) => o.items.reduce((acc, i) => acc + (i.quantity || 1), 0) >= 20
    );

    let segment: CustomerSegmentKey = 'first_time';
    if (hasBulkOrder) {
      segment = 'wholesale';
    } else if (totalSpentUsd >= 500) {
      segment = 'high_value';
    } else if (lastOrderMs && lastOrderMs < inactiveCutoffMs) {
      segment = 'inactive';
    } else if (confirmed.length >= 2 || custOrders.length >= 2) {
      segment = 'repeat';
    }

    const loyalty = loyaltyAccounts.find((l) => l.uid === c.uid);
    rows.push({
      uid: c.uid,
      email: c.email,
      fullName: c.fullName || 'Customer',
      country: c.country || 'International',
      ordersCount: custOrders.length,
      confirmedOrdersCount: confirmed.length,
      totalSpentUsd,
      lastOrderAt: lastOrderMs ? new Date(lastOrderMs).toISOString() : undefined,
      segment,
      tier:
        loyalty?.tier ||
        resolveLoyaltyTierFromHistory(confirmed.length, totalSpentUsd),
    });
  }

  return rows;
}

export interface MarketingAnalyticsReport {
  totalCustomers: number;
  newCustomersCount: number;
  repeatCustomersCount: number;
  repeatPurchaseRatePercent: number;
  completedOrdersCount: number;
  couponOrdersCount: number;
  totalCouponDiscountUsd: number;
  approvedReferralsCount: number;
  pendingReferralsCount: number;
  pointsIssuedTotal: number;
  pointsRedeemedTotal: number;
  pointsReversedTotal: number;
}

export function computeRealMarketingAnalytics(params: {
  customers: CustomerProfile[];
  orders: Order[];
  referrals: ReferralRecord[];
  pointTransactions: PointTransaction[];
  dateFrom?: string;
  dateTo?: string;
}): MarketingAnalyticsReport {
  const fromMs = params.dateFrom ? Date.parse(`${params.dateFrom}T00:00:00.000Z`) : NaN;
  const toMs = params.dateTo ? Date.parse(`${params.dateTo}T23:59:59.999Z`) : NaN;

  const filteredOrders = params.orders.filter((o) => {
    const ms = Date.parse(o.createdAt);
    if (Number.isFinite(fromMs) && (!Number.isFinite(ms) || ms < fromMs)) return false;
    if (Number.isFinite(toMs) && (!Number.isFinite(ms) || ms > toMs)) return false;
    return o.orderStatus !== 'Cancelled';
  });

  const ordersByBuyer = new Map<string, number>();
  for (const o of filteredOrders) {
    const key = (o.customerUid || o.customerEmail || '').trim().toLowerCase();
    if (!key) continue;
    ordersByBuyer.set(key, (ordersByBuyer.get(key) || 0) + 1);
  }

  let newCustomersCount = 0;
  let repeatCustomersCount = 0;
  for (const count of ordersByBuyer.values()) {
    if (count >= 2) repeatCustomersCount++;
    else newCustomersCount++;
  }

  const totalBuyers = ordersByBuyer.size;
  const repeatPurchaseRatePercent =
    totalBuyers > 0 ? Number(((repeatCustomersCount / totalBuyers) * 100).toFixed(1)) : 0;

  const completedOrdersCount = filteredOrders.filter((o) => isOrderPaidRevenue(o)).length;
  const couponOrders = filteredOrders.filter((o) => Boolean(o.couponCode));
  const totalCouponDiscountUsd = Number(
    couponOrders.reduce((acc, o) => acc + Number(o.couponDiscount || o.discount || 0), 0).toFixed(2)
  );

  const approvedReferralsCount = params.referrals.filter((r) => r.status === 'approved').length;
  const pendingReferralsCount = params.referrals.filter((r) => r.status === 'pending').length;

  const pointsIssuedTotal = params.pointTransactions
    .filter((t) => t.type === 'earned' || t.type === 'bonus_referral')
    .reduce((acc, t) => acc + Math.max(0, Number(t.points || 0)), 0);
  const pointsRedeemedTotal = params.pointTransactions
    .filter((t) => t.type === 'redeemed')
    .reduce((acc, t) => acc + Math.abs(Number(t.points || 0)), 0);
  const pointsReversedTotal = params.pointTransactions
    .filter((t) => t.type === 'reversed')
    .reduce((acc, t) => acc + Math.abs(Number(t.points || 0)), 0);

  return {
    totalCustomers: Math.max(params.customers.length, totalBuyers),
    newCustomersCount,
    repeatCustomersCount,
    repeatPurchaseRatePercent,
    completedOrdersCount,
    couponOrdersCount: couponOrders.length,
    totalCouponDiscountUsd,
    approvedReferralsCount,
    pendingReferralsCount,
    pointsIssuedTotal,
    pointsRedeemedTotal,
    pointsReversedTotal,
  };
}

export function generateMarketingReportCsv(
  coupons: Coupon[],
  analytics: MarketingAnalyticsReport
): string {
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [
    ['Metric', 'Value'].map(esc).join(','),
    ['Total Customers', analytics.totalCustomers].map(esc).join(','),
    ['First-Time Buyers (Period)', analytics.newCustomersCount].map(esc).join(','),
    ['Repeat Buyers (Period)', analytics.repeatCustomersCount].map(esc).join(','),
    ['Repeat Purchase Rate (%)', analytics.repeatPurchaseRatePercent].map(esc).join(','),
    ['Confirmed / Completed Orders', analytics.completedOrdersCount].map(esc).join(','),
    ['Orders With Coupon', analytics.couponOrdersCount].map(esc).join(','),
    ['Total Coupon Discount USD', analytics.totalCouponDiscountUsd.toFixed(2)].map(esc).join(','),
    ['Approved Referrals', analytics.approvedReferralsCount].map(esc).join(','),
    ['Pending Referrals', analytics.pendingReferralsCount].map(esc).join(','),
    ['Loyalty Points Issued', analytics.pointsIssuedTotal].map(esc).join(','),
    ['Loyalty Points Redeemed', analytics.pointsRedeemedTotal].map(esc).join(','),
    ['Loyalty Points Reversed', analytics.pointsReversedTotal].map(esc).join(','),
    '',
    ['Coupon Code', 'Type', 'Value', 'Min Order USD', 'Usage Count', 'Usage Limit', 'Active'].map(esc).join(','),
    ...coupons.map((c) =>
      [c.code, c.discountType, c.discountValue, c.minOrderUsd, c.usageCount, c.usageLimitTotal, c.active]
        .map(esc)
        .join(',')
    ),
  ];
  return lines.join('\r\n');
}
