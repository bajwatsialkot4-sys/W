import { CATEGORIES, DEFAULT_MARKETPLACE_SETTINGS } from '../data/catalog';
import { isProductPubliclyVisible } from './commissionUtils';
import {
  MarketplaceSettings,
  OrderTracking,
  Product,
  Seller,
} from '../types/marketplace';

export interface AiServerStatus {
  geminiConfigured: boolean;
  openaiCompatibleConfigured: boolean;
  emailWebhookConfigured: boolean;
}

export interface GroundedProductPayload {
  id: string;
  name: string;
  category: string;
  priceUsd: number;
  salePriceUsd?: number;
  stock: number;
  sizes: string[];
  colors: string[];
  material?: string;
  specifications?: string;
  sellerName?: string;
  url: string;
}

export interface AiChatTurnInput {
  role: 'user' | 'assistant';
  text: string;
}

export interface AiReplyResponse {
  ok: boolean;
  reply?: string;
  providerUsed?: string;
  modelUsed?: string;
  errorCode?: string;
  errorMessage?: string;
}

export async function fetchAiServerStatus(): Promise<AiServerStatus> {
  try {
    const res = await fetch('/api/ai-support/status');
    if (!res.ok) {
      return {
        geminiConfigured: false,
        openaiCompatibleConfigured: false,
        emailWebhookConfigured: false,
      };
    }
    const data = (await res.json()) as Partial<AiServerStatus>;
    return {
      geminiConfigured: Boolean(data.geminiConfigured),
      openaiCompatibleConfigured: Boolean(data.openaiCompatibleConfigured),
      emailWebhookConfigured: Boolean(data.emailWebhookConfigured),
    };
  } catch {
    return {
      geminiConfigured: false,
      openaiCompatibleConfigured: false,
      emailWebhookConfigured: false,
    };
  }
}

export function selectGroundedCatalogProducts(
  userQuery: string,
  searchFn: (queryTerm: string, categoryFilter?: string) => Product[],
  allProducts: Product[],
  sellers?: Seller[]
): Product[] {
  const active = sellers
    ? allProducts.filter((p) => isProductPubliclyVisible(p, sellers))
    : allProducts.filter(
        (p) => p.status === 'active' && p.approvalStatus !== 'pending' && p.approvalStatus !== 'rejected'
      );
  const q = userQuery.trim().toLowerCase();
  const matched = q ? searchFn(q, 'all') : [];

  const chosen = new Map<string, Product>();
  for (const p of matched.slice(0, 10)) {
    chosen.set(p.id, p);
  }

  // If user asks general browsing questions or few direct keyword matches exist, include featured/bestselling samples
  if (chosen.size < 6) {
    for (const p of active) {
      if (chosen.size >= 12) break;
      if (p.featured || p.isBestSeller || p.isTrending) {
        chosen.set(p.id, p);
      }
    }
  }
  if (chosen.size < 10) {
    for (const p of active.slice(0, 12)) {
      if (chosen.size >= 12) break;
      chosen.set(p.id, p);
    }
  }

  return Array.from(chosen.values()).slice(0, 12);
}

export function buildGroundedProductPayloads(items: Product[]): GroundedProductPayload[] {
  return items.map((p) => ({
    id: p.id,
    name: p.name,
    category: p.category,
    priceUsd: p.price,
    ...(typeof p.salePrice === 'number' && p.salePrice > 0 && p.salePrice < p.price
      ? { salePriceUsd: p.salePrice }
      : {}),
    stock: p.stock,
    sizes: p.sizes || [],
    colors: p.colors || [],
    ...(p.material ? { material: p.material } : {}),
    ...(p.specifications ? { specifications: p.specifications } : {}),
    ...(p.sellerName ? { sellerName: p.sellerName } : {}),
    url: `/#/products/${encodeURIComponent(p.id)}`,
  }));
}

export async function requestAiSupportReply(params: {
  messages: AiChatTurnInput[];
  matchedProducts: Product[];
  allProducts: Product[];
  sellers: Seller[];
  settings: MarketplaceSettings;
  verifiedOrderTracking?: OrderTracking | null;
}): Promise<AiReplyResponse> {
  const aiCfg = {
    ...DEFAULT_MARKETPLACE_SETTINGS.aiSupport!,
    ...(params.settings.aiSupport || {}),
  };

  const activeProductsCount = params.allProducts.filter((p) =>
    isProductPubliclyVisible(p, params.sellers)
  ).length;
  const activeSellers = params.sellers
    .filter((s) => s.status === 'active')
    .slice(0, 8)
    .map((s) => `${s.shopName}${s.isGoldSeller ? ' (Gold Seller)' : ''}`)
    .join(', ');

  try {
    const res = await fetch('/api/ai-support/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: params.messages,
        provider: aiCfg.provider,
        model: aiCfg.model,
        language: aiCfg.defaultLanguage || 'en',
        customInstructions: aiCfg.customBusinessInstructions || '',
        businessSummary: {
          supportEmail: params.settings.supportEmail,
          supportWhatsapp: params.settings.supportWhatsapp,
          supportAddress: params.settings.supportAddress,
          freeShippingThreshold: params.settings.freeShippingThreshold,
          standardShippingFee: params.settings.standardShippingFee,
          payoneerWorkflowNote: params.settings.payoneerWorkflowNote,
          totalCatalogCount: activeProductsCount,
          categoriesSummary: CATEGORIES.map((c) => c.label).join(', '),
          activeSellersSummary: activeSellers,
        },
        matchedProducts: buildGroundedProductPayloads(params.matchedProducts),
        verifiedOrderTracking: params.verifiedOrderTracking || null,
      }),
    });

    const data = (await res.json().catch(() => ({}))) as {
      reply?: string;
      providerUsed?: string;
      modelUsed?: string;
      errorCode?: string;
      message?: string;
    };

    if (!res.ok || !data.reply) {
      return {
        ok: false,
        errorCode: data.errorCode || `HTTP_${res.status}`,
        errorMessage:
          data.message ||
          'AI support service is currently unavailable. Use Human Support below to reach our team.',
      };
    }

    return {
      ok: true,
      reply: data.reply,
      providerUsed: data.providerUsed,
      modelUsed: data.modelUsed,
    };
  } catch {
    return {
      ok: false,
      errorCode: 'NETWORK_OFFLINE',
      errorMessage:
        'Could not reach the AI support endpoint. You can continue shopping normally or submit a Human Support enquiry.',
    };
  }
}

export function renderMessageTemplate(
  template: string,
  vars: Record<string, string | number | undefined>
): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_match, key: string) => {
    const val = vars[key];
    return val !== undefined && val !== null && String(val).trim() !== '' ? String(val) : 'N/A';
  });
}

export async function dispatchTemplatedEmail(payload: {
  type: string;
  toEmail: string;
  customerName?: string;
  orderNumber?: string;
  subject: string;
  message: string;
}): Promise<{ delivered: boolean; configured: boolean; statusText: string }> {
  try {
    const res = await fetch('/api/notifications/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as {
      delivered?: boolean;
      configured?: boolean;
      statusText?: string;
    };
    return {
      delivered: Boolean(data.delivered),
      configured: Boolean(data.configured),
      statusText:
        data.statusText ||
        'Notification could not be confirmed delivered — please check webhook configuration.',
    };
  } catch {
    return {
      delivered: false,
      configured: false,
      statusText: 'Server notification endpoint unreachable — delivery not confirmed.',
    };
  }
}
