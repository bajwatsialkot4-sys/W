import { DEFAULT_MARKETPLACE_SETTINGS } from '../data/catalog';
import { MarketplaceSettings, Order } from '../types/marketplace';
import { dispatchTemplatedEmail, renderMessageTemplate } from './aiSupportService';

export interface NotificationDispatchResult {
  emailNotificationStatus: string;
  whatsappNotificationStatus: string;
  whatsappShareUrl?: string;
}

export function buildWhatsAppOrderUrl(whatsappNumber: string, order: Order): string | undefined {
  const digits = whatsappNumber.replace(/[^\d]/g, '');
  if (!digits) return undefined;
  const itemLines = order.items
    .map((item) => `- ${item.name} (${item.selectedSize}/${item.selectedColor}) x${item.quantity}`)
    .join('\n');
  const message = [
    `W LORD MARKET — New Order Confirmation`,
    `Order ID: ${order.orderNumber}`,
    `Customer: ${order.customerName}`,
    `Destination: ${order.city || ''}, ${order.country || ''}`,
    `Items:\n${itemLines}`,
    `Total: $${order.total.toFixed(2)} USD`,
    `Status: ${order.orderStatus} / ${order.paymentStatus}`,
  ].join('\n');
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export type OrderNotificationStage =
  | 'orderReceived'
  | 'orderConfirmed'
  | 'awaitingPayment'
  | 'paymentSubmitted'
  | 'paymentReceived'
  | 'paymentRejected'
  | 'orderProcessing'
  | 'orderReadyForShipment'
  | 'orderShipped'
  | 'orderDelivered'
  | 'orderCancelled'
  | 'orderRefunded';

export function buildTemplatedOrderMessage(
  stage: OrderNotificationStage,
  order: Order,
  settings: MarketplaceSettings,
  extraVars?: Record<string, string | number | undefined>
): string {
  const templates = {
    ...DEFAULT_MARKETPLACE_SETTINGS.messageTemplates!,
    ...(settings.messageTemplates || {}),
  };
  const trackingUrl = `https://www.wlordmarket.com/#/track-order?order=${encodeURIComponent(
    order.orderNumber
  )}`;
  const rawTemplate =
    templates[stage] ||
    templates.orderConfirmed ||
    'Order {orderNumber} status update: {orderStatus} / {paymentStatus}.';

  return renderMessageTemplate(rawTemplate, {
    customerName: order.customerName,
    customerEmail: order.customerEmail,
    orderNumber: order.orderNumber,
    total: Number(order.total || 0).toFixed(2),
    orderStatus: order.orderStatus,
    paymentStatus: order.paymentStatus,
    trackingUrl,
    paymentLink: order.paymentLink || 'Pending Admin Invoice Verification',
    paymentReference: order.paymentReference || 'Pending',
    shippingCarrier: order.shippingCarrier || 'International Courier',
    trackingNumber: order.trackingNumber || 'Pending AWB',
    note: extraVars?.note || '',
    ...extraVars,
  });
}

const STAGE_TO_SUBJECT: Record<OrderNotificationStage, string> = {
  orderReceived: 'Order Received',
  orderConfirmed: 'Order Confirmed',
  awaitingPayment: 'Invoice & Payment Instructions Ready',
  paymentSubmitted: 'Payment Reference Received',
  paymentReceived: 'Payment Confirmed',
  paymentRejected: 'Payment Verification Action Required',
  orderProcessing: 'Order In Production / Processing',
  orderReadyForShipment: 'Order Ready for Shipment',
  orderShipped: 'Order Shipped with Tracking',
  orderDelivered: 'Order Delivered',
  orderCancelled: 'Order Cancelled',
  orderRefunded: 'Refund Processed',
};

export async function dispatchOrderLifecycleNotification(
  stage: OrderNotificationStage,
  order: Order,
  supportWhatsapp: string,
  settings?: MarketplaceSettings,
  extraVars?: Record<string, string | number | undefined>
): Promise<NotificationDispatchResult> {
  const envWhatsapp = (import.meta.env.VITE_WHATSAPP_NUMBER as string | undefined) || supportWhatsapp;
  const whatsappShareUrl = buildWhatsAppOrderUrl(envWhatsapp || '', order);

  const resolvedSettings = settings || DEFAULT_MARKETPLACE_SETTINGS;
  const templatedBody = buildTemplatedOrderMessage(stage, order, resolvedSettings, extraVars);
  const subjectLabel = STAGE_TO_SUBJECT[stage] || 'Order Update';

  const serverAttempt = await dispatchTemplatedEmail({
    type: stage,
    toEmail: order.customerEmail,
    customerName: order.customerName,
    orderNumber: order.orderNumber,
    subject: `W LORD MARKET — ${subjectLabel} (${order.orderNumber})`,
    message: templatedBody,
  });

  let emailNotificationStatus = serverAttempt.statusText;

  const clientWebhookUrl = (import.meta.env.VITE_EMAIL_WEBHOOK_URL as string | undefined)?.trim();
  if (!serverAttempt.configured && clientWebhookUrl && clientWebhookUrl.startsWith('http')) {
    try {
      const res = await fetch(clientWebhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: stage,
          orderNumber: order.orderNumber,
          customerName: order.customerName,
          customerEmail: order.customerEmail,
          total: order.total,
          currencyCode: order.currencyCode || 'USD',
          orderStatus: order.orderStatus,
          paymentStatus: order.paymentStatus,
          shippingCarrier: order.shippingCarrier,
          trackingNumber: order.trackingNumber,
          message: templatedBody,
          items: order.items,
        }),
      });
      if (res.ok) {
        emailNotificationStatus = 'Confirmed delivered via configured email webhook';
      } else {
        emailNotificationStatus = `Webhook responded HTTP ${res.status} — delivery not confirmed`;
      }
    } catch {
      emailNotificationStatus = 'Webhook unreachable — order saved safely in Firestore';
    }
  }

  const whatsappNotificationStatus = whatsappShareUrl
    ? 'WhatsApp draft link ready (customer/admin manual send)'
    : 'WhatsApp number not configured in Settings';

  return {
    emailNotificationStatus,
    whatsappNotificationStatus,
    whatsappShareUrl,
  };
}

export async function dispatchOrderNotifications(
  order: Order,
  supportWhatsapp: string,
  settings?: MarketplaceSettings
): Promise<NotificationDispatchResult> {
  return dispatchOrderLifecycleNotification('orderReceived', order, supportWhatsapp, settings);
}

export type ManufacturingNotificationStage =
  | 'manufacturingRequestReceived'
  | 'quotationReady'
  | 'sampleUpdated'
  | 'productionStarted'
  | 'qcCompleted';

const MFG_STAGE_SUBJECTS: Record<ManufacturingNotificationStage, string> = {
  manufacturingRequestReceived: 'Custom Manufacturing Request Received',
  quotationReady: 'Manufacturing Quotation Ready for Approval',
  sampleUpdated: 'Sample Order Update',
  productionStarted: 'Bulk Production Stage Update',
  qcCompleted: '10-Point Quality Inspection Update',
};

export function buildWhatsAppManufacturingUrl(
  whatsappNumber: string,
  params: {
    requestNumber: string;
    customerName: string;
    productName: string;
    quantity: number;
    status: string;
    totalUsd?: number;
  }
): string | undefined {
  const digits = whatsappNumber.replace(/[^\d]/g, '');
  if (!digits) return undefined;
  const lines = [
    `W LORD MARKET — Manufacturing & Wholesale Desk`,
    `Request ID: ${params.requestNumber}`,
    `Customer: ${params.customerName}`,
    `Product: ${params.productName} (Qty: ${params.quantity})`,
    `Status: ${params.status}`,
    ...(typeof params.totalUsd === 'number' && params.totalUsd > 0
      ? [`Quoted Total: $${params.totalUsd.toFixed(2)} USD`]
      : []),
  ];
  return `https://wa.me/${digits}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export async function dispatchManufacturingNotification(params: {
  stage: ManufacturingNotificationStage;
  requestNumber: string;
  customerName: string;
  customerEmail: string;
  productName: string;
  quantity: number;
  status: string;
  totalUsd?: number;
  expiryDate?: string;
  sampleStage?: string;
  productionStage?: string;
  estimatedCompletionDate?: string;
  qcOutcome?: string;
  supportWhatsapp: string;
  settings?: MarketplaceSettings;
}): Promise<NotificationDispatchResult> {
  const resolvedSettings = params.settings || DEFAULT_MARKETPLACE_SETTINGS;
  const templates = {
    ...DEFAULT_MARKETPLACE_SETTINGS.messageTemplates!,
    ...(resolvedSettings.messageTemplates || {}),
  };
  const trackingUrl = `https://www.wlordmarket.com/#/track-order?order=${encodeURIComponent(
    params.requestNumber
  )}`;
  const rawTemplate =
    templates[params.stage] ||
    templates.manufacturingRequestReceived ||
    'Manufacturing request {requestNumber} update: {status}.';

  const body = renderMessageTemplate(rawTemplate, {
    customerName: params.customerName,
    customerEmail: params.customerEmail,
    requestNumber: params.requestNumber,
    productName: params.productName,
    quantity: params.quantity,
    status: params.status,
    total: typeof params.totalUsd === 'number' ? params.totalUsd.toFixed(2) : 'Pending Quote',
    expiryDate: params.expiryDate || 'N/A',
    sampleStage: params.sampleStage || params.status,
    productionStage: params.productionStage || params.status,
    estimatedCompletionDate: params.estimatedCompletionDate || 'Pending schedule',
    qcOutcome: params.qcOutcome || 'Completed',
    trackingUrl,
  });

  const subject = `W LORD MARKET — ${MFG_STAGE_SUBJECTS[params.stage]} (${params.requestNumber})`;
  const serverAttempt = await dispatchTemplatedEmail({
    type: params.stage,
    toEmail: params.customerEmail,
    customerName: params.customerName,
    orderNumber: params.requestNumber,
    subject,
    message: body,
  });

  const envWhatsapp = (import.meta.env.VITE_WHATSAPP_NUMBER as string | undefined) || params.supportWhatsapp;
  const whatsappShareUrl = buildWhatsAppManufacturingUrl(envWhatsapp || '', {
    requestNumber: params.requestNumber,
    customerName: params.customerName,
    productName: params.productName,
    quantity: params.quantity,
    status: params.status,
    totalUsd: params.totalUsd,
  });

  return {
    emailNotificationStatus: serverAttempt.statusText,
    whatsappNotificationStatus: whatsappShareUrl
      ? 'WhatsApp draft link ready (customer/admin manual send)'
      : 'WhatsApp number not configured in Settings',
    whatsappShareUrl,
  };
}
