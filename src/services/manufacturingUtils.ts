import {
  ManufacturingQuotation,
  ManufacturingRequest,
  ManufacturingRequestStatus,
  ManufacturingTracking,
  Order,
  OrderTracking,
  ProductionStage,
  QualityInspectionChecklistItem,
  SampleOrderStage,
  SellerOrder,
  WholesaleOrderType,
} from '../types/marketplace';
import { createClientUuid } from './authUtils';
import { calculateOrderCommissionBreakdown } from './commissionUtils';

export const MANUFACTURING_STATUS_LIST: ManufacturingRequestStatus[] = [
  'Request Received',
  'Under Review',
  'Quotation Sent',
  'Customer Approved',
  'Quotation Rejected',
  'Order Created',
  'Payment Review',
  'In Production',
  'Quality Inspection',
  'Ready for Dispatch',
  'Shipped',
  'Completed',
  'Cancelled',
];

export const PRODUCTION_STAGES: ProductionStage[] = [
  'Order Approved',
  'Materials Preparation',
  'Cutting',
  'Printing or Embroidery',
  'Stitching',
  'Quality Inspection',
  'Packaging',
  'Ready for Dispatch',
  'Shipped',
];

export const SAMPLE_STAGES: SampleOrderStage[] = [
  'Not Requested',
  'Sample Requested',
  'Sample Quoted',
  'Sample Approved',
  'Sample Dispatched',
  'Customer Feedback',
  'Final Production Approved',
];

export const WHOLESALE_ORDER_TYPES: Array<{
  id: WholesaleOrderType;
  label: string;
  moqHint: string;
  description: string;
}> = [
  {
    id: 'small_wholesale',
    label: 'Small Wholesale',
    moqHint: '20 – 100 pcs',
    description: 'Starter boutique runs, test drops, or capsule collections with custom branding.',
  },
  {
    id: 'medium_wholesale',
    label: 'Medium Wholesale',
    moqHint: '100 – 500 pcs',
    description: 'Growing streetwear labels and regional sports distributors scaling across multiple colorways.',
  },
  {
    id: 'large_bulk',
    label: 'Large Bulk Production',
    moqHint: '500 – 10,000+ pcs',
    description: 'High-volume factory line allocation with tiered unit pricing and container/air freight consolidation.',
  },
  {
    id: 'retailer',
    label: 'Retailer Stock',
    moqHint: '30 – 500 pcs',
    description: 'Storefront-ready packaged apparel with retail hangtags, barcodes, and size-run assortment.',
  },
  {
    id: 'brand_owner',
    label: 'Private Label Brand Owner',
    moqHint: '50 – 2,000+ pcs',
    description: 'Full OEM cut-and-sew production using client tech packs, Pantone shades, and woven neck labels.',
  },
  {
    id: 'sports_team',
    label: 'Sports Club / Academy',
    moqHint: '15 – 1,000 pcs',
    description: 'Football jerseys, basketball kits, training tracksuits, and coach jackets with player numbers.',
  },
  {
    id: 'repeat_order',
    label: 'Repeat Production Order',
    moqHint: 'Any verified MOQ',
    description: 'Re-order from previously approved W LORD MARKET tech packs, size grading, and fabric specs.',
  },
];

export const QC_CHECKLIST_POINTS: Array<{
  key: QualityInspectionChecklistItem['key'];
  label: string;
}> = [
  { key: 'fabric_quality', label: 'Fabric quality (GSM, handfeel, zero pilling/holes)' },
  { key: 'fabric_color', label: 'Fabric color & Pantone shade consistency' },
  { key: 'size_measurements', label: 'Size & measurement tolerance check' },
  { key: 'stitching_quality', label: 'Stitching tension, seam strength & coverstitch' },
  { key: 'printing_quality', label: 'Printing / sublimation clarity & wash durability' },
  { key: 'embroidery_quality', label: 'Embroidery stitch density & clean backing' },
  { key: 'logo_placement', label: 'Logo, crest & woven label placement accuracy' },
  { key: 'product_finishing', label: 'Loose thread trimming, pressing & hardware finish' },
  { key: 'quantity_verification', label: 'Quantity verification across size/color breakdown' },
  { key: 'packaging_inspection', label: 'Polybag, folding, hangtag & export carton packaging' },
];

export function createDefaultQcChecklist(): QualityInspectionChecklistItem[] {
  return QC_CHECKLIST_POINTS.map((p) => ({
    key: p.key,
    label: p.label,
    status: 'pass',
    note: '',
  }));
}

export function evaluateQcOverallPassed(
  checklist: QualityInspectionChecklistItem[]
): boolean {
  if (!Array.isArray(checklist) || checklist.length !== 10) return false;
  return checklist.every((item) => item.status === 'pass');
}

export function calculateQuotationTotalUsd(params: {
  quantity: number;
  unitPriceUsd: number;
  sampleCostUsd?: number;
  customizationCostUsd?: number;
  packagingCostUsd?: number;
  shippingEstimateUsd?: number;
}): number {
  const qty = Math.max(1, Number(params.quantity) || 1);
  const unit = Math.max(0, Number(params.unitPriceUsd) || 0);
  const sample = Math.max(0, Number(params.sampleCostUsd) || 0);
  const custom = Math.max(0, Number(params.customizationCostUsd) || 0);
  const packaging = Math.max(0, Number(params.packagingCostUsd) || 0);
  const shipping = Math.max(0, Number(params.shippingEstimateUsd) || 0);
  return Number((qty * unit + sample + custom + packaging + shipping).toFixed(2));
}

export function generateManufacturingRequestNumber(kind: ManufacturingRequest['requestKind']): string {
  const tag = kind === 'wholesale_order' ? 'WHL' : kind === 'sample_request' ? 'SMP' : 'MFG';
  const ts = Date.now().toString(36).toUpperCase().slice(-5);
  const rand = Math.random().toString(36).toUpperCase().slice(2, 5);
  return `WLM-${tag}-${ts}${rand}`;
}

export function toManufacturingTrackingSummary(
  req: ManufacturingRequest
): ManufacturingTracking {
  return {
    requestNumber: req.requestNumber,
    emailHash: req.emailHash || '',
    requestKind: req.requestKind,
    productName: req.productName,
    productCategory: req.productCategory,
    requiredQuantity: req.requiredQuantity,
    status: req.status,
    ...(req.assignedSellerName ? { assignedSellerName: req.assignedSellerName } : {}),
    ...(req.sampleOrder?.stage ? { sampleStage: req.sampleOrder.stage } : {}),
    ...(req.production?.currentStage ? { productionStage: req.production.currentStage } : {}),
    ...(req.production?.estimatedCompletionDate
      ? { estimatedCompletionDate: req.production.estimatedCompletionDate }
      : {}),
    ...(req.qualityInspectionSummary
      ? {
          qcPassed: req.qualityInspectionSummary.passedOverall,
          qcInspectedAt: req.qualityInspectionSummary.inspectedAt,
        }
      : {}),
    ...(req.linkedOrderNumber ? { linkedOrderNumber: req.linkedOrderNumber } : {}),
    updatedAt: req.updatedAt,
  };
}

export function canAcceptQuotation(quotation?: ManufacturingQuotation, nowMs = Date.now()): {
  ok: boolean;
  reason?: string;
} {
  if (!quotation) return { ok: false, reason: 'No quotation is available yet.' };
  if (quotation.customerDecision === 'accepted') {
    return { ok: false, reason: 'This quotation has already been accepted.' };
  }
  const expMs = Date.parse(`${quotation.expiryDate}T23:59:59.999Z`);
  if (Number.isFinite(expMs) && expMs < nowMs) {
    return { ok: false, reason: `Quotation expired on ${quotation.expiryDate}. Request an updated quote.` };
  }
  return { ok: true };
}

export function buildUnpaidOrderFromAcceptedQuotation(params: {
  request: ManufacturingRequest;
  quotation: ManufacturingQuotation;
  commissionRate: number;
  emailHash: string;
  actorUid?: string;
  actorEmail?: string;
  nowIso?: string;
}): {
  order: Order;
  tracking: OrderTracking;
  sellerOrder: SellerOrder;
} {
  const { request, quotation, commissionRate, emailHash } = params;
  const now = params.nowIso || new Date().toISOString();
  const orderId = createClientUuid('ord');
  const orderNumber = `WLM-${Date.now().toString(36).toUpperCase().slice(-5)}${Math.random()
    .toString(36)
    .toUpperCase()
    .slice(2, 5)}`;

  const qty = Math.max(1, Number(request.requiredQuantity) || 1);
  const unitPrice = Number(quotation.unitPriceUsd || 0);
  const goodsSubtotal = Number(
    (
      qty * unitPrice +
      Number(quotation.customizationCostUsd || 0) +
      Number(quotation.packagingCostUsd || 0) +
      Number(quotation.sampleCostUsd || 0)
    ).toFixed(2)
  );
  const shippingCost = Number(quotation.shippingEstimateUsd || 0);
  const total = Number((goodsSubtotal + shippingCost).toFixed(2));

  const sellerId = request.assignedSellerId || 'wlord-official';
  const sellerOwnerUid = request.assignedSellerOwnerUid || 'wlord-official';
  const sellerName = request.assignedSellerName || 'W LORD MARKET Official';

  const order: Order = {
    id: orderId,
    orderNumber,
    customerUid: request.customerUid || params.actorUid || '',
    customerName: request.customerName.slice(0, 120),
    customerEmail: request.customerEmail.toLowerCase().slice(0, 160),
    ...(request.customerPhone ? { customerPhone: request.customerPhone.slice(0, 40) } : {}),
    country: request.deliveryCountry.slice(0, 80),
    items: [
      {
        productId: request.id,
        name: `${request.productName} (Quote ${request.requestNumber} v${quotation.version})`.slice(
          0,
          160
        ),
        image:
          request.attachments.find((a) => a.mimeType.startsWith('image/'))?.url ||
          'https://res.cloudinary.com/kyjntlkg/image/upload/v1795928357/file_000000004c4082308cacdb15f0698c0e_1.jpg',
        unitPrice: Number((goodsSubtotal / qty).toFixed(2)),
        quantity: qty,
        selectedSize: (request.sizeBreakdown || 'Custom Spec').slice(0, 60),
        selectedColor: (request.colorPreferences || 'Custom').slice(0, 60),
        sellerId,
        sellerOwnerUid,
        sellerName,
      },
    ],
    subtotal: goodsSubtotal,
    discount: 0,
    shippingCost,
    total,
    currencyCode: 'USD',
    // Strict invariant: Customer approval creates an UNPAID formal order awaiting manual payment verification
    orderStatus: 'New Order',
    paymentStatus: 'Awaiting Payment',
    paymentMethod: 'payoneer_link',
    statusHistory: [
      {
        orderStatus: 'New Order',
        paymentStatus: 'Awaiting Payment',
        changedByUid: params.actorUid || request.customerUid || 'customer',
        changedByEmail: (params.actorEmail || request.customerEmail).slice(0, 160),
        note: `Created from approved manufacturing quotation ${request.requestNumber} (v${quotation.version})`,
        changedAt: now,
      },
    ],
    createdAt: now,
    updatedAt: now,
  };

  const tracking: OrderTracking = {
    orderNumber,
    emailHash,
    orderStatus: 'New Order',
    paymentStatus: 'Awaiting Payment',
    itemCount: qty,
    total,
    currencyCode: 'USD',
    destinationSummary: request.deliveryCountry.slice(0, 160),
    updatedAt: now,
  };

  const splitBreakdown = calculateOrderCommissionBreakdown({
    grossSale: goodsSubtotal,
    commissionRate,
    refundAdjustment: 0,
  });

  const sellerOrder: SellerOrder = {
    id: createClientUuid('sord'),
    orderId,
    orderNumber,
    sellerId,
    sellerOwnerUid,
    customerName: request.customerName.slice(0, 120),
    shippingCountry: request.deliveryCountry.slice(0, 80),
    items: order.items,
    grossAmount: splitBreakdown.grossSale,
    commissionRate: splitBreakdown.commissionRate,
    commissionAmount: splitBreakdown.marketplaceCommission,
    refundAdjustment: 0,
    sellerEarnings: splitBreakdown.netSellerEarnings,
    adminEarnings: splitBreakdown.netAdminEarnings,
    orderStatus: 'New Order',
    paymentStatus: 'Awaiting Payment',
    sellerPreparationConfirmed: false,
    createdAt: now,
    updatedAt: now,
  };

  return { order, tracking, sellerOrder };
}

function escapeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function generateManufacturingCsv(requests: ManufacturingRequest[]): string {
  const headers = [
    'Request Number',
    'Request Kind',
    'Wholesale Order Type',
    'Status',
    'Customer Name',
    'Business Name',
    'Customer Email',
    'Phone / WhatsApp',
    'Category',
    'Product Name',
    'Quantity',
    'Sizes',
    'Colors',
    'Fabric / GSM',
    'Delivery Country',
    'Assigned Manufacturer',
    'Quoted Total USD',
    'Sample Stage',
    'Production Stage',
    'QC Passed',
    'Linked Order Number',
    'Created At',
  ];

  const rows = requests.map((r) =>
    [
      r.requestNumber,
      r.requestKind,
      r.wholesaleOrderType || '',
      r.status,
      r.customerName,
      r.businessName || '',
      r.customerEmail,
      r.customerPhone || '',
      r.productCategory,
      r.productName,
      r.requiredQuantity,
      r.sizeBreakdown,
      r.colorPreferences,
      [r.fabricType, r.fabricWeightGsm].filter(Boolean).join(' / '),
      r.deliveryCountry,
      r.assignedSellerName || '',
      r.quotation ? Number(r.quotation.totalEstimatedUsd || 0).toFixed(2) : '',
      r.sampleOrder?.stage || '',
      r.production?.currentStage || '',
      r.qualityInspectionSummary ? (r.qualityInspectionSummary.passedOverall ? 'Yes' : 'No') : '',
      r.linkedOrderNumber || '',
      r.createdAt,
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  return [headers.map(escapeCsvCell).join(','), ...rows].join('\r\n');
}
