import {
  MarketplaceSettings,
  Order,
  OrderStatus,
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

export const CANONICAL_ORDER_STATUSES: OrderStatus[] = [
  'New Order',
  'Awaiting Payment',
  'Payment Under Review',
  'Payment Confirmed',
  'Processing',
  'Ready for Shipment',
  'Shipped',
  'Delivered',
  'Cancelled',
  'Refunded',
];

export const ORDER_TIMELINE_STEPS: OrderStatus[] = [
  'New Order',
  'Awaiting Payment',
  'Payment Under Review',
  'Payment Confirmed',
  'Processing',
  'Ready for Shipment',
  'Shipped',
  'Delivered',
];

export const ADMIN_ORDER_STATUS_OPTIONS: OrderStatus[] = [
  'New Order',
  'Awaiting Payment',
  'Payment Under Review',
  'Payment Confirmed',
  'Processing',
  'Ready for Shipment',
  'Shipped',
  'Delivered',
  'Cancelled',
  'Refunded',
  // Legacy statuses preserved for existing DB records
  'Order Received',
  'Under Review',
  'Confirmed',
  'Paid',
];

export function normalizeOrderStatusForTimeline(status?: string): OrderStatus {
  switch (status) {
    case 'Order Received':
    case 'New Order':
      return 'New Order';
    case 'Under Review':
    case 'Confirmed':
    case 'Awaiting Payment':
      return 'Awaiting Payment';
    case 'Payment Under Review':
      return 'Payment Under Review';
    case 'Paid':
    case 'Payment Confirmed':
      return 'Payment Confirmed';
    case 'Processing':
      return 'Processing';
    case 'Ready for Shipment':
      return 'Ready for Shipment';
    case 'Shipped':
      return 'Shipped';
    case 'Delivered':
      return 'Delivered';
    case 'Cancelled':
      return 'Cancelled';
    case 'Refunded':
      return 'Refunded';
    default:
      return 'New Order';
  }
}

export function isOrderPaidRevenue(
  order: Pick<Order, 'orderStatus' | 'paymentStatus'>
): boolean {
  if (
    order.orderStatus === 'Cancelled' ||
    order.orderStatus === 'Refunded' ||
    order.paymentStatus === 'Refunded' ||
    order.paymentStatus === 'Payment Failed' ||
    order.paymentStatus === 'Payment Rejected'
  ) {
    return false;
  }
  return (
    order.paymentStatus === 'Paid' ||
    order.paymentStatus === 'Payment Confirmed' ||
    order.orderStatus === 'Payment Confirmed' ||
    order.orderStatus === 'Paid'
  );
}

export function isOrderPendingPayment(
  order: Pick<Order, 'orderStatus' | 'paymentStatus'>
): boolean {
  if (
    order.orderStatus === 'Cancelled' ||
    order.orderStatus === 'Refunded' ||
    isOrderPaidRevenue(order)
  ) {
    return false;
  }
  return (
    order.orderStatus === 'New Order' ||
    order.orderStatus === 'Order Received' ||
    order.orderStatus === 'Under Review' ||
    order.orderStatus === 'Confirmed' ||
    order.orderStatus === 'Awaiting Payment' ||
    order.orderStatus === 'Payment Under Review' ||
    order.paymentStatus === 'Awaiting Review' ||
    order.paymentStatus === 'Awaiting Payment' ||
    order.paymentStatus === 'Payment Submitted' ||
    order.paymentStatus === 'Payment Under Review'
  );
}

export function calculateShippingFeeForCountry(
  country: string | undefined,
  subtotal: number,
  settings: Pick<
    MarketplaceSettings,
    'freeShippingThreshold' | 'standardShippingFee' | 'countryShippingRates'
  >
): number {
  const safeSubtotal = Number(subtotal) || 0;
  if (safeSubtotal <= 0) return 0;
  const threshold = Number(settings.freeShippingThreshold ?? 100);
  if (safeSubtotal >= threshold) return 0;

  const cleanCountry = (country || '').trim().toLowerCase();
  if (cleanCountry && settings.countryShippingRates) {
    for (const [key, fee] of Object.entries(settings.countryShippingRates)) {
      if (key.trim().toLowerCase() === cleanCountry && Number.isFinite(fee) && fee >= 0) {
        return Number(Number(fee).toFixed(2));
      }
    }
  }
  const fallback = Number(settings.standardShippingFee ?? 15);
  return Number(Math.max(0, fallback).toFixed(2));
}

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
  const activeOrders = matchingOrders.filter(
    (so) => so.orderStatus !== 'Cancelled' && so.orderStatus !== 'Refunded'
  );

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

  for (const so of matchingOrders) {
    if (
      (so.orderStatus === 'Cancelled' || so.orderStatus === 'Refunded') &&
      (so.refundAdjustment || 0) > 0
    ) {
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

export interface AdminFinancialFilter {
  dateFrom?: string;
  dateTo?: string;
  sellerId?: string;
  country?: string;
  orderStatus?: string;
}

export interface AdminFinancialReport {
  filteredOrders: Order[];
  totalOrders: number;
  totalSalesGross: number;
  paidOrdersCount: number;
  paidSalesTotal: number;
  unpaidOrdersCount: number;
  pendingPaymentsCount: number;
  pendingPaymentsTotal: number;
  refundedOrdersCount: number;
  refundsTotal: number;
  marketplaceCommissionEarned: number;
  sellerNetEarningsTotal: number;
  sellerPaidOutTotal: number;
  sellerBalancesDueTotal: number;
  shippingChargedTotal: number;
  shippingExpensesTotal: number;
  netRevenue: number;
}

export function calculateAdminFinancialReport(
  orders: Order[],
  sellerOrders: SellerOrder[],
  sellerPayouts: SellerPayout[],
  filters: AdminFinancialFilter = {}
): AdminFinancialReport {
  const fromMs = filters.dateFrom ? Date.parse(`${filters.dateFrom}T00:00:00.000Z`) : NaN;
  const toMs = filters.dateTo ? Date.parse(`${filters.dateTo}T23:59:59.999Z`) : NaN;
  const sellerFilter = (filters.sellerId || '').trim();
  const countryFilter = (filters.country || '').trim().toLowerCase();
  const statusFilter = (filters.orderStatus || '').trim();

  const filteredOrders = orders.filter((o) => {
    const createdMs = Date.parse(o.createdAt || '');
    if (Number.isFinite(fromMs) && (!Number.isFinite(createdMs) || createdMs < fromMs)) {
      return false;
    }
    if (Number.isFinite(toMs) && (!Number.isFinite(createdMs) || createdMs > toMs)) {
      return false;
    }
    if (countryFilter && (o.country || '').trim().toLowerCase() !== countryFilter) {
      return false;
    }
    if (statusFilter) {
      const normalized = normalizeOrderStatusForTimeline(o.orderStatus);
      if (o.orderStatus !== statusFilter && normalized !== statusFilter) {
        return false;
      }
    }
    if (sellerFilter) {
      const hasSellerItem = o.items.some((i) => i.sellerId === sellerFilter);
      const hasSellerSplit = sellerOrders.some(
        (so) => so.orderId === o.id && so.sellerId === sellerFilter
      );
      if (!hasSellerItem && !hasSellerSplit) return false;
    }
    return true;
  });

  const filteredOrderIds = new Set(filteredOrders.map((o) => o.id));
  const orderMap = new Map(filteredOrders.map((o) => [o.id, o]));

  let totalSalesGross = 0;
  let paidOrdersCount = 0;
  let paidSalesTotal = 0;
  let unpaidOrdersCount = 0;
  let pendingPaymentsCount = 0;
  let pendingPaymentsTotal = 0;
  let refundedOrdersCount = 0;
  let refundsTotal = 0;
  let shippingChargedTotal = 0;
  let shippingExpensesTotal = 0;

  for (const o of filteredOrders) {
    const total = Number(o.total || 0);
    const isCancelled = o.orderStatus === 'Cancelled';
    const isRefunded =
      o.orderStatus === 'Refunded' ||
      o.paymentStatus === 'Refunded' ||
      (o.refundAmount || 0) > 0;

    if (!isCancelled) {
      totalSalesGross += total;
      shippingChargedTotal += Number(o.shippingCost || 0);
      shippingExpensesTotal += Number(o.shippingExpense || 0);
    }

    if (isOrderPaidRevenue(o)) {
      paidOrdersCount += 1;
      paidSalesTotal += total;
    } else if (!isCancelled && !isRefunded) {
      unpaidOrdersCount += 1;
      if (isOrderPendingPayment(o)) {
        pendingPaymentsCount += 1;
        pendingPaymentsTotal += total;
      }
    }

    if (isRefunded) {
      refundedOrdersCount += 1;
      refundsTotal += Number(
        typeof o.refundAmount === 'number' && o.refundAmount > 0 ? o.refundAmount : total
      );
    }
  }

  let marketplaceCommissionEarned = 0;
  let sellerNetEarningsTotal = 0;

  for (const so of sellerOrders) {
    if (!filteredOrderIds.has(so.orderId)) continue;
    if (sellerFilter && so.sellerId !== sellerFilter) continue;
    const parent = orderMap.get(so.orderId);
    if (!parent) continue;

    // Only recognize marketplace commission & payable seller earnings once payment is confirmed/paid
    if (isOrderPaidRevenue(parent)) {
      const refund = Number(so.refundAdjustment || 0);
      if (refund > 0) {
        const recalculated = calculateOrderCommissionBreakdown({
          grossSale: Number(so.grossAmount || 0),
          commissionRate: Number(so.commissionRate || 0),
          refundAdjustment: refund,
        });
        marketplaceCommissionEarned += recalculated.netAdminEarnings;
        sellerNetEarningsTotal += recalculated.netSellerEarnings;
      } else {
        marketplaceCommissionEarned += Number(so.adminEarnings ?? so.commissionAmount ?? 0);
        sellerNetEarningsTotal += Number(so.sellerEarnings || 0);
      }
    }
  }

  const relevantPayouts = sellerPayouts.filter((p) =>
    sellerFilter ? p.sellerId === sellerFilter : true
  );
  const sellerPaidOutTotal = relevantPayouts
    .filter((p) => p.status === 'Paid')
    .reduce((acc, p) => acc + Number(p.amount || 0), 0);
  const sellerPendingPayoutsTotal = relevantPayouts
    .filter((p) => p.status === 'Pending')
    .reduce((acc, p) => acc + Number(p.amount || 0), 0);
  const sellerBalancesDueTotal = Math.max(
    0,
    Number((sellerNetEarningsTotal - sellerPaidOutTotal - sellerPendingPayoutsTotal).toFixed(2))
  );

  // Net Revenue = Verified Paid Sales - Refunds - Payable Seller Net Earnings - Shipping Expenses
  const netRevenue = Number(
    (paidSalesTotal - refundsTotal - sellerNetEarningsTotal - shippingExpensesTotal).toFixed(2)
  );

  return {
    filteredOrders,
    totalOrders: filteredOrders.length,
    totalSalesGross: Number(totalSalesGross.toFixed(2)),
    paidOrdersCount,
    paidSalesTotal: Number(paidSalesTotal.toFixed(2)),
    unpaidOrdersCount,
    pendingPaymentsCount,
    pendingPaymentsTotal: Number(pendingPaymentsTotal.toFixed(2)),
    refundedOrdersCount,
    refundsTotal: Number(refundsTotal.toFixed(2)),
    marketplaceCommissionEarned: Number(marketplaceCommissionEarned.toFixed(2)),
    sellerNetEarningsTotal: Number(sellerNetEarningsTotal.toFixed(2)),
    sellerPaidOutTotal: Number(sellerPaidOutTotal.toFixed(2)),
    sellerBalancesDueTotal,
    shippingChargedTotal: Number(shippingChargedTotal.toFixed(2)),
    shippingExpensesTotal: Number(shippingExpensesTotal.toFixed(2)),
    netRevenue,
  };
}

function escapeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function generateFinancialCsv(
  orders: Order[],
  sellerOrders: SellerOrder[]
): string {
  const headers = [
    'Order Number',
    'Order Date',
    'Customer Name',
    'Country',
    'City',
    'Sellers',
    'Order Status',
    'Payment Status',
    'Payment Method',
    'Payment Reference',
    'Subtotal USD',
    'Discount USD',
    'Shipping Charged USD',
    'Shipping Expense USD',
    'Order Total USD',
    'Refund USD',
    'Marketplace Commission USD',
    'Seller Net Earnings USD',
    'Carrier',
    'Tracking Number',
  ];

  const rows = orders.map((o) => {
    const splits = sellerOrders.filter((so) => so.orderId === o.id);
    const sellerNames = Array.from(new Set(o.items.map((i) => i.sellerName || i.sellerId))).join('; ');
    const paid = isOrderPaidRevenue(o);
    const commUsd = paid
      ? splits.reduce((acc, s) => acc + Number(s.adminEarnings ?? s.commissionAmount ?? 0), 0)
      : 0;
    const sellerNetUsd = paid
      ? splits.reduce((acc, s) => acc + Number(s.sellerEarnings || 0), 0)
      : 0;
    const refundUsd =
      o.orderStatus === 'Refunded' || o.paymentStatus === 'Refunded' || (o.refundAmount || 0) > 0
        ? Number(o.refundAmount || o.total || 0)
        : 0;

    return [
      o.orderNumber,
      o.createdAt,
      o.customerName,
      o.country || '',
      o.city || '',
      sellerNames,
      o.orderStatus,
      o.paymentStatus,
      o.paymentMethod || '',
      o.paymentReference || '',
      Number(o.subtotal ?? o.total).toFixed(2),
      Number(o.discount || 0).toFixed(2),
      Number(o.shippingCost || 0).toFixed(2),
      Number(o.shippingExpense || 0).toFixed(2),
      Number(o.total || 0).toFixed(2),
      refundUsd.toFixed(2),
      commUsd.toFixed(2),
      sellerNetUsd.toFixed(2),
      o.shippingCarrier || '',
      o.trackingNumber || '',
    ].map(escapeCsvCell).join(',');
  });

  return [headers.map(escapeCsvCell).join(','), ...rows].join('\r\n');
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
