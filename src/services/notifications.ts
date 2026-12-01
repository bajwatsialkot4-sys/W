import { Order } from '../types/marketplace';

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

export async function dispatchOrderNotifications(
  order: Order,
  supportWhatsapp: string
): Promise<NotificationDispatchResult> {
  const webhookUrl = import.meta.env.VITE_EMAIL_WEBHOOK_URL as string | undefined;
  const envWhatsapp = (import.meta.env.VITE_WHATSAPP_NUMBER as string | undefined) || supportWhatsapp;
  const whatsappShareUrl = buildWhatsAppOrderUrl(envWhatsapp || '', order);

  let emailNotificationStatus = 'Email dispatch not configured (configure VITE_EMAIL_WEBHOOK_URL for live email delivery)';

  if (webhookUrl && webhookUrl.trim().startsWith('http')) {
    try {
      const res = await fetch(webhookUrl.trim(), {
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
          items: order.items,
        }),
      });
      if (res.ok) {
        emailNotificationStatus = 'Sent via configured email webhook';
      } else {
        emailNotificationStatus = `Webhook responded HTTP ${res.status} — review order in Admin Panel`;
      }
    } catch {
      emailNotificationStatus = 'Webhook unreachable — order safely saved in Firestore for Admin review';
    }
  }

  const whatsappNotificationStatus = whatsappShareUrl
    ? 'Ready for direct WhatsApp order dispatch'
    : 'WhatsApp number not configured in Settings';

  return {
    emailNotificationStatus,
    whatsappNotificationStatus,
    whatsappShareUrl,
  };
}
