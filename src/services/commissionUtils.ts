import {
  MarketplaceSettings,
  Product,
  Seller,
  SellerOrder,
  SellerPayout,
  SellerTier,
} from '../types/marketplace';

export const DEFAULT_COMMISSION_RATES = {
  standard: 3, // Starting / New Seller default
  seller: 4,   // Standard Seller level
  gold: 6,     // Gold Seller (configurable 5%–8%)
} as const;

export const GOLD_COMMISSION_RANGE = {
  min: 5,
  max: 8,
} as const;

export const INACTIVE_SELLER_DAYS_THRESHOLD = 60;

export const SELLER_TIER_LABELS: Record<SellerTier, string> = {
  standard: 'New Seller',
  seller: 'Standard Seller',
  gold: 'Gold Seller',
};

export function getSellerTierLabel(tier: SellerTier): string {
  return SELLER_TIER_LABELS[tier] || 'New Seller';
}

export function clampCommissionRate(rate: number, min = 0, max = 50): number {
  if (!Number.isFinite(rate)) return 0;
  return Number(Math.min(max, Math.max(min, rate)).toFixed(2));
}

export function clampGoldCommissionRate(rate: number): number {
  if (!Number.isFinite(rate)) return DEFAULT_COMMISSION_RATES.gold;
  return Number(
    Math.min(GOLD_COMMISSION_RANGE.max, Math.max(GOLD_COMMISSION_RANGE.min, rate)).toFixed(2)
  );
}

export function getEffectiveCommissionRate(
  seller: Pick<Seller, 'tier' | 'isGoldSeller' | 'customCommissionRate'> | undefined,
  commissionRates: MarketplaceSettings['commissionRates'] = DEFAULT_COMMISSION_RATES
): number {
  if (!seller) return commissionRates.standard ?? DEFAULT_COMMISSION_RATES.standard;
  if (typeof seller.customCommissionRate === 'number' && seller.customCommissionRate >= 0) {
    return clampCommissionRate(seller.customCommissionRate);
  }
  if (seller.isGoldSeller || seller.tier === 'gold') {
    return clampCommissionRate(commissionRates.gold ?? DEFAULT_COMMISSION_RATES.gold);
  }
  if (seller.tier === 'seller') {
    return clampCommissionRate(commissionRates.seller ?? DEFAULT_COMMISSION_RATES.seller);
  }
  return clampCommissionRate(commissionRates.standard ?? DEFAULT_COMMISSION_RATES.standard);
}

export interface OrderCommissionBreakdown {
  grossSale: number;
  commissionRate: number;
  marketplaceCommission: number;
  refundAdjustment: number;
  netSellerEarnings: number;
  netAdminEarnings: number;
}

export function calculateOrderCommissionBreakdown(params: {
  grossSale: number;
  commissionRate: number;
  refundAdjustment?: number;
}): OrderCommissionBreakdown {
  const gross = Number(Math.max(0, Number(params.grossSale) || 0).toFixed(2));
  const rate = clampCommissionRate(params.commissionRate);
  const refund = Number(Math.max(0, Number(params.refundAdjustment) || 0).toFixed(2));
  const netBillableGross = Math.max(0, Number((gross - refund).toFixed(2)));
  const marketplaceCommission = Number(((netBillableGross * rate) / 100).toFixed(2));
  const netSellerEarnings = Math.max(0, Number((netBillableGross - marketplaceCommission).toFixed(2)));
  return {
    grossSale: gross,
    commissionRate: rate,
    marketplaceCommission,
    refundAdjustment: refund,
    netSellerEarnings,
    netAdminEarnings: marketplaceCommission,
  };
}

export interface SellerFinancialSummary {
  grossSales: number;
  adminCommission: number;
  refundAdjustments: number;
  sellerEarnings: number;
  pendingPayouts: number;
  paidOut: number;
  availableBalance: number;
  ordersCount: number;
}

export function summarizeSellerFinancials(
  sellerId: string,
  sellerOrders: SellerOrder[],
  sellerPayouts: SellerPayout[]
): SellerFinancialSummary {
  const matchingOrders = sellerOrders.filter((so) => so.sellerId === sellerId);
  const activeOrders = matchingOrders.filter((so) => so.orderStatus !== 'Cancelled');

  let grossSales = 0;
  let adminCommission = 0;
  let refundAdjustments = 0;
  let sellerEarnings = 0;

  for (const so of activeOrders) {
    const gross = Number(so.grossAmount || 0);
    const refund = Number(so.refundAdjustment || 0);
    grossSales += gross;
    refundAdjustments += refund;

    if (refund > 0) {
      const recalculated = calculateOrderCommissionBreakdown({
        grossSale: gross,
        commissionRate: so.commissionRate,
        refundAdjustment: refund,
      });
      adminCommission += recalculated.netAdminEarnings;
      sellerEarnings += recalculated.netSellerEarnings;
    } else {
      adminCommission += Number(so.adminEarnings ?? so.commissionAmount ?? 0);
      sellerEarnings += Number(so.sellerEarnings || 0);
    }
  }

  // Account for any refunded amounts on Cancelled orders explicitly flagged as refunded
  for (const so of matchingOrders) {
    if (so.orderStatus === 'Cancelled' && (so.refundAdjustment || 0) > 0) {
      refundAdjustments += Number(so.refundAdjustment || 0);
    }
  }

  const paidOut = sellerPayouts
    .filter((p) => p.sellerId === sellerId && p.status === 'Paid')
    .reduce((acc, p) => acc + Number(p.amount || 0), 0);

  const pendingPayouts = sellerPayouts
    .filter((p) => p.sellerId === sellerId && p.status === 'Pending')
    .reduce((acc, p) => acc + Number(p.amount || 0), 0);

  const availableBalance = Math.max(
    0,
    Number((sellerEarnings - paidOut - pendingPayouts).toFixed(2))
  );

  return {
    grossSales: Number(grossSales.toFixed(2)),
    adminCommission: Number(adminCommission.toFixed(2)),
    refundAdjustments: Number(refundAdjustments.toFixed(2)),
    sellerEarnings: Number(sellerEarnings.toFixed(2)),
    pendingPayouts: Number(pendingPayouts.toFixed(2)),
    paidOut: Number(paidOut.toFixed(2)),
    availableBalance,
    ordersCount: activeOrders.length,
  };
}

export function isSellerInactive2Months(
  seller: Pick<Seller, 'lastActiveAt' | 'updatedAt' | 'createdAt'>,
  nowMs: number = Date.now()
): boolean {
  const cutoffMs = nowMs - INACTIVE_SELLER_DAYS_THRESHOLD * 24 * 60 * 60 * 1000;
  const refDate = Date.parse(seller.lastActiveAt || seller.updatedAt || seller.createdAt || '');
  return Number.isFinite(refDate) && refDate < cutoffMs;
}

export function isProductPubliclyVisible(product: Product, sellers: Seller[]): boolean {
  if (product.status !== 'active') return false;
  if (product.approvalStatus === 'pending' || product.approvalStatus === 'rejected') {
    return false;
  }
  const seller = sellers.find((s) => s.id === product.sellerId);
  if (!seller) {
    // Allow seeded/official storefront items only if explicit seller id matches wlord-official
    return product.sellerId === 'wlord-official';
  }
  return seller.status === 'active';
}
