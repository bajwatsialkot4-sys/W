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

export function buildTemplatedOrderMessage(
  stage:
    | 'orderReceived'
    | 'orderConfirmed'
    | 'awaitingPayment'
    | 'paymentReceived'
    | 'orderProcessing'
    | 'orderShipped'
    | 'orderDelivered',
  order: Order,
  settings: MarketplaceSettings
): string {
  const templates = {
    ...DEFAULT_MARKETPLACE_SETTINGS.messageTemplates!,
    ...(settings.messageTemplates || {}),
  };
  const trackingUrl = `https://www.wlordmarket.com/#/track-order?order=${encodeURIComponent(
    order.orderNumber
  )}`;
  return renderMessageTemplate(templates[stage], {
    customerName: order.customerName,
    customerEmail: order.customerEmail,
    orderNumber: order.orderNumber,
    total: order.total.toFixed(2),
    orderStatus: order.orderStatus,
    paymentStatus: order.paymentStatus,
    trackingUrl,
    paymentLink: order.paymentLink || 'Pending Admin Invoice Verification',
  });
}

export async function dispatchOrderNotifications(
  order: Order,
  supportWhatsapp: string,
  settings?: MarketplaceSettings
): Promise<NotificationDispatchResult> {
  const envWhatsapp = (import.meta.env.VITE_WHATSAPP_NUMBER as string | undefined) || supportWhatsapp;
  const whatsappShareUrl = buildWhatsAppOrderUrl(envWhatsapp || '', order);

  const templatedBody = settings
    ? buildTemplatedOrderMessage('orderReceived', order, settings)
    : `Order ${order.orderNumber} received for $${order.total.toFixed(2)} USD.`;

  // 1) Try server-side webhook relay first (supports server EMAIL_WEBHOOK_URL or VITE_EMAIL_WEBHOOK_URL)
  const serverAttempt = await dispatchTemplatedEmail({
    type: 'order_received',
    toEmail: order.customerEmail,
    customerName: order.customerName,
    orderNumber: order.orderNumber,
    subject: `W LORD MARKET — Order ${order.orderNumber} Received`,
    message: templatedBody,
  });

  let emailNotificationStatus = serverAttempt.statusText;

  // 2) Fallback to public VITE_EMAIL_WEBHOOK_URL if running purely static without server relay
  const clientWebhookUrl = (import.meta.env.VITE_EMAIL_WEBHOOK_URL as string | undefined)?.trim();
  if (!serverAttempt.configured && clientWebhookUrl && clientWebhookUrl.startsWith('http')) {
    try {
      const res = await fetch(clientWebhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'order_created',
          orderNumber: order.orderNumber,
          customerName: order.customerName,
          customerEmail: order.customerEmail,
          total: order.total,
          currencyCode: order.currencyCode || 'USD',
          orderStatus: order.orderStatus,
          paymentStatus: order.paymentStatus,
          message: templatedBody,
          items: order.items,
        }),
      });
      if (res.ok) {
        emailNotificationStatus = 'Confirmed delivered via configured email webhook';
      } else {
        emailNotificationStatus = `Webhook responded HTTP ${res.status} — review order in Admin Panel`;
      }
    } catch {
      emailNotificationStatus = 'Webhook unreachable — order safely saved in Firestore for Admin review';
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
