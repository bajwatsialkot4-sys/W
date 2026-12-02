import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import { EXPANDED_CATALOG_PRODUCTS } from './src/data/expandedCatalog';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Non-secret Firebase project identifiers used strictly for read-only public REST catalog/settings lookup
let FIREBASE_REST_BASE = '';
try {
  const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    const rawCfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as {
      projectId?: string;
      firestoreDatabaseId?: string;
    };
    if (rawCfg.projectId) {
      const dbId = rawCfg.firestoreDatabaseId || '(default)';
      FIREBASE_REST_BASE = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
        rawCfg.projectId
      )}/databases/${encodeURIComponent(dbId)}/documents`;
    }
  }
} catch {
  FIREBASE_REST_BASE = '';
}

interface ServerCatalogItem {
  id: string;
  name: string;
  price: number;
  salePrice?: number;
  stock: number;
  status?: string;
}

const CORE_SEEDED_PRICE_BOOK: ServerCatalogItem[] = [
  { id: 'wl-fashion-hoodie-55', name: 'Fashion Hoodie', price: 55, stock: 250, status: 'active' },
  { id: 'wl-tracksuit-75', name: 'Pro Tracksuit Set', price: 75, stock: 180, status: 'active' },
  { id: 'wl-basic-tshirt-20', name: 'Basic T-Shirt', price: 20, stock: 600, status: 'active' },
  { id: 'wl-graphic-tshirt-25', name: 'Graphic T-Shirt', price: 25, stock: 480, status: 'active' },
  { id: 'wl-classic-hoodie-45', name: 'Pullover Fleece Hoodie', price: 45, stock: 320, status: 'active' },
  { id: 'wl-sports-jacket-65', name: 'All-Weather Sports Jacket', price: 65, stock: 150, status: 'active' },
  { id: 'wl-leather-jacket-120', name: 'Full-Grain Sialkot Leather Jacket', price: 120, stock: 75, status: 'active' },
  { id: 'wl-bomber-jacket-85', name: 'Varsity & Bomber Flight Jacket', price: 85, stock: 90, status: 'active' },
  { id: 'wl-football-kit-48', name: 'Pro Match Football Jersey & Supporter Kit', price: 48, salePrice: 42, stock: 400, status: 'active' },
  { id: 'wl-basketball-uniform-40', name: 'Elite Sublimated Basketball Uniform', price: 40, stock: 500, status: 'active' },
  { id: 'wl-american-football-35', name: 'Heavy-Duty American Football Jersey', price: 35, stock: 350, status: 'active' },
  { id: 'wl-ice-hockey-42', name: 'Pro Rink Ice Hockey Jersey', price: 42, stock: 220, status: 'active' },
  { id: 'wl-baseball-jersey-35', name: 'Button-Down Pro Baseball Jersey', price: 35, stock: 270, status: 'active' },
  { id: 'wl-embroidered-cap-28', name: '3D Embroidered Structured Cap', price: 28, stock: 420, status: 'active' },
  { id: 'wl-athletic-shorts-30', name: 'Quick-Dry Performance Shorts', price: 30, stock: 390, status: 'active' },
  { id: 'wl-custom-oem-program-95', name: 'Private Label Custom Clothing & OEM Pack', price: 95, stock: 100, status: 'active' },
];

const SERVER_SEEDED_MAP = new Map<string, ServerCatalogItem>();
for (const p of CORE_SEEDED_PRICE_BOOK) {
  SERVER_SEEDED_MAP.set(p.id, p);
}
for (const p of EXPANDED_CATALOG_PRODUCTS) {
  SERVER_SEEDED_MAP.set(p.id, {
    id: p.id,
    name: p.name,
    price: p.price,
    salePrice: p.salePrice,
    stock: p.stock,
    status: p.status,
  });
}

function decodeFirestoreField(field: Record<string, unknown> | undefined): unknown {
  if (!field || typeof field !== 'object') return undefined;
  if ('stringValue' in field) return field.stringValue;
  if ('doubleValue' in field) return Number(field.doubleValue);
  if ('integerValue' in field) return Number(field.integerValue);
  if ('booleanValue' in field) return Boolean(field.booleanValue);
  if ('mapValue' in field && field.mapValue && typeof field.mapValue === 'object') {
    const rawMap = (field.mapValue as { fields?: Record<string, Record<string, unknown>> }).fields || {};
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(rawMap)) {
      out[k] = decodeFirestoreField(v);
    }
    return out;
  }
  return undefined;
}

async function fetchPublicFirestoreDoc(docPath: string): Promise<Record<string, unknown> | null> {
  if (!FIREBASE_REST_BASE) return null;
  try {
    const res = await fetch(`${FIREBASE_REST_BASE}/${docPath}`);
    if (!res.ok) return null;
    const json = (await res.json()) as { fields?: Record<string, Record<string, unknown>> };
    if (!json.fields) return null;
    const decoded: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(json.fields)) {
      decoded[k] = decodeFirestoreField(v);
    }
    return decoded;
  } catch {
    return null;
  }
}

const ALLOWED_GEMINI_MODELS = new Set([
  'gemini-4-hydrogen',
  'gemini-3.1-flash-lite',
  'gemini-4-neon',
  'gemini-4-argon',
]);

// Sliding-window IP rate limiter (30 AI requests per 5 minutes per IP)
const RATE_WINDOW_MS = 5 * 60 * 1000;
const RATE_MAX_REQUESTS = 30;
const rateBuckets = new Map<string, number[]>();

function isRateLimited(ipKey: string): boolean {
  const now = Date.now();
  const prev = rateBuckets.get(ipKey) || [];
  const fresh = prev.filter((ts) => now - ts < RATE_WINDOW_MS);
  if (fresh.length >= RATE_MAX_REQUESTS) {
    rateBuckets.set(ipKey, fresh);
    return true;
  }
  fresh.push(now);
  rateBuckets.set(ipKey, fresh);
  return false;
}

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function isSafeExternalUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host === '0.0.0.0' ||
      host === '169.254.169.254' ||
      host.endsWith('.local') ||
      host.endsWith('.internal')
    ) {
      return false;
    }
    const ipVersion = net.isIP(host);
    if (ipVersion === 4) {
      const parts = host.split('.').map(Number);
      if (
        parts[0] === 10 ||
        parts[0] === 127 ||
        (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) ||
        (parts[0] === 192 && parts[1] === 168) ||
        (parts[0] === 169 && parts[1] === 254)
      ) {
        return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}

interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

interface GroundedProductItem {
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

interface ChatPayload {
  messages: ChatTurn[];
  provider?: string;
  model?: string;
  language?: string;
  customInstructions?: string;
  businessSummary?: {
    supportEmail?: string;
    supportWhatsapp?: string;
    supportAddress?: string;
    freeShippingThreshold?: number;
    standardShippingFee?: number;
    payoneerWorkflowNote?: string;
    totalCatalogCount?: number;
    categoriesSummary?: string;
    activeSellersSummary?: string;
  };
  matchedProducts?: GroundedProductItem[];
  verifiedOrderTracking?: {
    orderNumber: string;
    orderStatus: string;
    paymentStatus: string;
    total: number;
    itemCount?: number;
    destinationSummary?: string;
    updatedAt: string;
  } | null;
}

function buildSystemInstruction(payload: ChatPayload): string {
  const b = payload.businessSummary || {};
  const productsText =
    Array.isArray(payload.matchedProducts) && payload.matchedProducts.length > 0
      ? payload.matchedProducts
          .map(
            (p) =>
              `- [${p.name}](${p.url}) | ID: ${p.id} | Category: ${p.category} | Price: $${p.priceUsd.toFixed(
                2
              )} USD${
                typeof p.salePriceUsd === 'number' && p.salePriceUsd < p.priceUsd
                  ? ` (Sale: $${p.salePriceUsd.toFixed(2)} USD)`
                  : ''
              } | Stock: ${p.stock} | Sizes: ${
                p.sizes.length ? p.sizes.join(', ') : 'Standard'
              } | Colors: ${p.colors.length ? p.colors.join(', ') : 'As pictured'}${
                p.material ? ` | Material: ${p.material}` : ''
              }${p.specifications ? ` | Specs: ${p.specifications}` : ''}${
                p.sellerName ? ` | Seller: ${p.sellerName}` : ''
              }`
          )
          .join('\n')
      : 'No exact product matches were supplied for the current query. Do NOT invent product names or prices—guide the customer to /#/products or ask clarifying keywords, or offer Human Support.';

  const orderBlock = payload.verifiedOrderTracking
    ? `VERIFIED_ORDER_TRACKING (customer verified order number + email hash):
Order Number: ${payload.verifiedOrderTracking.orderNumber}
Order Status: ${payload.verifiedOrderTracking.orderStatus}
Payment Status: ${payload.verifiedOrderTracking.paymentStatus}
Total USD: $${payload.verifiedOrderTracking.total.toFixed(2)}
Items: ${payload.verifiedOrderTracking.itemCount ?? 'N/A'}
Destination: ${payload.verifiedOrderTracking.destinationSummary || 'N/A'}
Updated At: ${payload.verifiedOrderTracking.updatedAt}`
    : 'No order has been verified in this chat session yet. If the customer asks about an order status, guide them to verify via the Track Order card inside chat or visit /#/track-order with their Order Number and Email.';

  return [
    'You are the official AI Customer Support & Sales Assistant for W LORD MARKET (https://www.wlordmarket.com), an international factory-direct clothing, leatherwear, and sportswear marketplace operating from Sialkot, Pakistan.',
    'Respond in clear, polite, professional English by default.',
    '',
    'STRICT GROUNDING RULES (NEVER VIOLATE):',
    '1. ONLY cite products, IDs, USD prices, sizes, colors, materials, specifications, and stock counts explicitly listed under MATCHED_CATALOG_PRODUCTS below.',
    '2. NEVER invent product listings, prices, discounts, factory certifications, delivery timeframes (never promise exact days), or payment confirmations.',
    '3. Whenever mentioning a catalog product, format a clickable markdown link using its exact URL: [Product Name](/#/products/PRODUCT_ID), and guide buyers who want to purchase to open the product page, choose Size & Color, and add to [Cart & Checkout](/#/cart).',
    '4. You CANNOT mark an order as Paid, Shipped, Delivered, or Completed. Explain that an authorized administrator reviews and updates orders in the Admin Panel.',
    '5. If the requested product specification, custom sizing, or order detail is unavailable in the provided data, state that honestly and invite the customer to click "Human Support" or contact our support desk.',
    '',
    'W LORD MARKET BUSINESS FACTS:',
    `- Headquarters & Manufacturing Network: Small Industrial Estate, Shahabpura Road, Sialkot 51310, Pakistan (founding partners: ${b.activeSellersSummary || 'W LORD MARKET Official, Salman Sports SKT, Salman FKT, Arslan Sports'}).`,
    `- Catalog Overview: ${b.totalCatalogCount || 0} active listings across ${b.categoriesSummary || 'Hoodies, T-Shirts, Tracksuits, Leather Jackets, Football Kits, Team Sportswear, Footwear, Activewear, Knitwear, Bags, Caps, and Custom Apparel'}.`,
    `- Shipping Policy: Orders $${b.freeShippingThreshold ?? 100} USD or more qualify for Free International Shipping; orders under $${b.freeShippingThreshold ?? 100} USD carry a $${b.standardShippingFee ?? 15} USD flat standard international fee (see /#/shipping-policy).`,
    `- Payment Workflow: ${b.payoneerWorkflowNote || 'Orders undergo manual Admin review before Payoneer or direct invoice links are dispatched to verify stock and custom sizing.'}`,
    '- Refund & Return Policy: Unworn, non-customized standard items have a 14-day return window upon review; custom-manufactured or sublimated teamwear orders are customized per customer specification (see /#/refund-policy).',
    '- Wholesale & Custom OEM Manufacturing: Bulk orders, custom branding, embroidery, sublimation kits, and US/UK/EU size grading are quoted via [Wholesale & Custom Hub](/#/wholesale).',
    '- International Size Guide: Available directly on product pages and /#/wholesale covering US, UK, and EU conversions in cm and inches.',
    `- Support Contacts: Email ${b.supportEmail || 'ukusa2439@gmail.com'} | WhatsApp +${b.supportWhatsapp || '923057390977'} | Contact page: /#/contact-us.`,
    payload.customInstructions ? `- Extra Store Admin Guidance: ${payload.customInstructions}` : '',
    '',
    'MATCHED_CATALOG_PRODUCTS:',
    productsText,
    '',
    orderBlock,
  ]
    .filter(Boolean)
    .join('\n');
}

async function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '256kb' }));

  // Read-only AI & Automation environment readiness check (NEVER exposes secrets)
  app.get('/api/ai-support/status', (_req: Request, res: Response) => {
    const geminiConfigured = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim());
    const openaiCompatibleConfigured = Boolean(
      process.env.AI_PROVIDER_API_KEY &&
        process.env.AI_PROVIDER_API_KEY.trim() &&
        process.env.AI_PROVIDER_BASE_URL &&
        isSafeExternalUrl(process.env.AI_PROVIDER_BASE_URL.trim())
    );
    const webhookUrl = (process.env.EMAIL_WEBHOOK_URL || process.env.VITE_EMAIL_WEBHOOK_URL || '').trim();
    const emailWebhookConfigured = Boolean(webhookUrl && isSafeExternalUrl(webhookUrl));

    res.json({
      geminiConfigured,
      openaiCompatibleConfigured,
      emailWebhookConfigured,
    });
  });

  // Server-side grounded AI customer support & product sales chat endpoint
  app.post('/api/ai-support/chat', async (req: Request, res: Response) => {
    const ip = getClientIp(req);
    if (isRateLimited(ip)) {
      res.status(429).json({
        errorCode: 'RATE_LIMITED',
        message: 'Too many chat requests in a short window. Please wait a moment or use Human Support.',
      });
      return;
    }

    const body = req.body as Partial<ChatPayload> | undefined;
    if (!body || !Array.isArray(body.messages) || body.messages.length === 0) {
      res.status(400).json({
        errorCode: 'INVALID_REQUEST',
        message: 'A non-empty messages array is required.',
      });
      return;
    }

    const sanitizedMessages: ChatTurn[] = body.messages
      .slice(-16)
      .filter(
        (m): m is ChatTurn =>
          Boolean(m) &&
          (m.role === 'user' || m.role === 'assistant') &&
          typeof m.text === 'string' &&
          m.text.trim().length > 0
      )
      .map((m) => ({
        role: m.role,
        text: m.text.trim().slice(0, 2000),
      }));

    if (sanitizedMessages.length === 0) {
      res.status(400).json({
        errorCode: 'INVALID_REQUEST',
        message: 'No valid message content supplied.',
      });
      return;
    }

    const provider = typeof body.provider === 'string' ? body.provider : 'gemini';
    if (provider === 'disabled') {
      res.status(503).json({
        errorCode: 'AI_DISABLED',
        message: 'Automated AI chat is currently disabled by the store administrator. Please use Human Support.',
      });
      return;
    }

    const payload: ChatPayload = {
      messages: sanitizedMessages,
      provider,
      model: typeof body.model === 'string' ? body.model.trim() : 'gemini-4-hydrogen',
      language: typeof body.language === 'string' ? body.language.trim() : 'en',
      customInstructions:
        typeof body.customInstructions === 'string' ? body.customInstructions.trim().slice(0, 600) : '',
      businessSummary: body.businessSummary || {},
      matchedProducts: Array.isArray(body.matchedProducts) ? body.matchedProducts.slice(0, 15) : [],
      verifiedOrderTracking: body.verifiedOrderTracking || null,
    };

    const systemInstruction = buildSystemInstruction(payload);

    if (provider === 'openai_compatible') {
      const apiKey = (process.env.AI_PROVIDER_API_KEY || '').trim();
      const baseUrl = (process.env.AI_PROVIDER_BASE_URL || '').trim().replace(/\/+$/, '');
      if (!apiKey || !baseUrl || !isSafeExternalUrl(baseUrl)) {
        res.status(503).json({
          errorCode: 'AI_NOT_CONFIGURED',
          message:
            'OpenAI-compatible AI provider credentials (AI_PROVIDER_BASE_URL / AI_PROVIDER_API_KEY) are not configured on the server.',
        });
        return;
      }

      const targetModel = payload.model || 'gpt-4o-mini';
      try {
        const upstreamRes = await fetch(`${baseUrl}/chat/completions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model: targetModel,
            messages: [
              { role: 'system', content: systemInstruction },
              ...sanitizedMessages.map((m) => ({ role: m.role, content: m.text })),
            ],
          }),
        });

        if (!upstreamRes.ok) {
          const errText = await upstreamRes.text().catch(() => '');
          res.status(upstreamRes.status).json({
            errorCode: 'PROVIDER_ERROR',
            message: `Configured AI provider returned HTTP ${upstreamRes.status}. ${errText.slice(0, 200)}`.trim(),
          });
          return;
        }

        const data = (await upstreamRes.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const reply = data?.choices?.[0]?.message?.content?.trim();
        if (!reply) {
          res.status(502).json({
            errorCode: 'EMPTY_RESPONSE',
            message: 'The AI provider returned an empty response. Please try again or contact Human Support.',
          });
          return;
        }

        res.json({
          reply,
          providerUsed: 'openai_compatible',
          modelUsed: targetModel,
        });
        return;
      } catch (err) {
        res.status(502).json({
          errorCode: 'NETWORK_ERROR',
          message: err instanceof Error ? err.message : 'Unable to reach external AI provider.',
        });
        return;
      }
    }

    // Default: Server-side Google Gemini via @google/genai
    const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
    if (!geminiKey) {
      res.status(503).json({
        errorCode: 'AI_NOT_CONFIGURED',
        message:
          'AI assistant credentials (GEMINI_API_KEY) are not configured on the server yet. Please use Human Support or WhatsApp while the catalog remains open.',
      });
      return;
    }

    const requestedModel = payload.model && ALLOWED_GEMINI_MODELS.has(payload.model)
      ? payload.model
      : 'gemini-4-hydrogen';

    try {
      const ai = new GoogleGenAI({
        apiKey: geminiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const contents = sanitizedMessages.map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.text }],
      }));

      const response = await ai.models.generateContent({
        model: requestedModel,
        contents,
        config: {
          systemInstruction,
        },
      });

      const reply = (response.text || '').trim();
      if (!reply) {
        res.status(502).json({
          errorCode: 'EMPTY_RESPONSE',
          message: 'Gemini returned an empty reply. Please try again or reach out via Human Support.',
        });
        return;
      }

      res.json({
        reply,
        providerUsed: 'gemini',
        modelUsed: requestedModel,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const isQuota = msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED');
      const isKeyErr =
        msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID');
      res.status(isQuota ? 429 : isKeyErr ? 403 : 502).json({
        errorCode: isQuota ? 'RESOURCE_EXHAUSTED' : isKeyErr ? 'API_KEY_ERROR' : 'GEMINI_ERROR',
        message: isQuota
          ? 'AI usage quota exceeded or model billing tier required. Please check API billing or switch to Human Support.'
          : isKeyErr
            ? 'Server Gemini API key was rejected or lacks permission. Please verify Settings > Secrets.'
            : 'Unable to reach Gemini AI service right now. Please try again or submit a Human Support request.',
      });
    }
  });

  // Server-side notification webhook relay (honestly reports delivery confirmation)
  app.post('/api/notifications/send', async (req: Request, res: Response) => {
    const ip = getClientIp(req);
    if (isRateLimited(ip)) {
      res.status(429).json({
        delivered: false,
        configured: true,
        statusText: 'Notification rate limit reached.',
      });
      return;
    }

    const body = req.body as {
      type?: string;
      toEmail?: string;
      customerName?: string;
      orderNumber?: string;
      subject?: string;
      message?: string;
    };

    if (!body || typeof body.message !== 'string' || !body.message.trim()) {
      res.status(400).json({
        delivered: false,
        configured: false,
        statusText: 'Invalid notification payload.',
      });
      return;
    }

    const webhookUrl = (process.env.EMAIL_WEBHOOK_URL || process.env.VITE_EMAIL_WEBHOOK_URL || '').trim();
    if (!webhookUrl || !isSafeExternalUrl(webhookUrl)) {
      res.json({
        delivered: false,
        configured: false,
        statusText:
          'Email webhook not configured on server (configure EMAIL_WEBHOOK_URL to send live automated emails).',
      });
      return;
    }

    try {
      const upstream = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: 'wlordmarket-automation',
          type: (body.type || 'support_notification').slice(0, 64),
          toEmail: (body.toEmail || '').slice(0, 160),
          customerName: (body.customerName || '').slice(0, 120),
          orderNumber: (body.orderNumber || '').slice(0, 40),
          subject: (body.subject || 'W LORD MARKET Notification').slice(0, 200),
          message: body.message.slice(0, 2500),
          sentAt: new Date().toISOString(),
        }),
      });

      if (upstream.ok) {
        res.json({
          delivered: true,
          configured: true,
          statusText: 'Confirmed delivered via configured server email webhook.',
        });
        return;
      }

      res.json({
        delivered: false,
        configured: true,
        statusText: `Configured email webhook responded HTTP ${upstream.status} — delivery not confirmed.`,
      });
    } catch {
      res.json({
        delivered: false,
        configured: true,
        statusText: 'Configured email webhook could not be reached — delivery not confirmed.',
      });
    }
  });

  // Server-side authoritative order price, shipping threshold, country shipping rate & stock validation
  app.post('/api/orders/validate', async (req: Request, res: Response) => {
    const ip = getClientIp(req);
    if (isRateLimited(ip)) {
      res.status(429).json({ valid: false, message: 'Too many validation requests. Wait a moment.' });
      return;
    }

    const body = req.body as {
      country?: string;
      discountAmount?: number;
      items?: Array<{ productId?: string; quantity?: number; unitPrice?: number; name?: string }>;
    };

    if (!body || !Array.isArray(body.items) || body.items.length === 0 || body.items.length > 50) {
      res.status(400).json({ valid: false, message: 'Order must contain 1 to 50 valid items.' });
      return;
    }

    const settingsDoc = await fetchPublicFirestoreDoc('settings/marketplace');
    const freeShippingThreshold =
      typeof settingsDoc?.freeShippingThreshold === 'number' && settingsDoc.freeShippingThreshold >= 0
        ? settingsDoc.freeShippingThreshold
        : 100;
    const standardShippingFee =
      typeof settingsDoc?.standardShippingFee === 'number' && settingsDoc.standardShippingFee >= 0
        ? settingsDoc.standardShippingFee
        : 15;
    const DEFAULT_SERVER_COUNTRY_RATES: Record<string, number> = {
      Pakistan: 6,
      UAE: 14,
      UK: 16,
      US: 18,
      Germany: 16,
      Canada: 18,
    };
    const countryRates =
      settingsDoc?.countryShippingRates && typeof settingsDoc.countryShippingRates === 'object'
        ? (settingsDoc.countryShippingRates as Record<string, number>)
        : DEFAULT_SERVER_COUNTRY_RATES;

    let subtotal = 0;
    const validatedItems: Array<{
      productId: string;
      name: string;
      quantity: number;
      unitPrice: number;
      lineTotal: number;
    }> = [];

    for (const rawItem of body.items) {
      const productId = typeof rawItem.productId === 'string' ? rawItem.productId.trim() : '';
      const qty = Math.floor(Number(rawItem.quantity));
      if (!productId || !/^[a-zA-Z0-9_-]{1,128}$/.test(productId)) {
        res.status(400).json({ valid: false, message: 'Invalid product ID in cart.' });
        return;
      }
      if (!Number.isFinite(qty) || qty < 1 || qty > 10000) {
        res.status(400).json({ valid: false, message: `Invalid quantity for product ${productId}.` });
        return;
      }

      const liveDoc = await fetchPublicFirestoreDoc(`products/${encodeURIComponent(productId)}`);
      const fallback = SERVER_SEEDED_MAP.get(productId);
      const catalogSource: ServerCatalogItem | null = liveDoc
        ? {
            id: productId,
            name: String(liveDoc.name || fallback?.name || rawItem.name || productId),
            price: Number(liveDoc.price),
            salePrice: typeof liveDoc.salePrice === 'number' ? liveDoc.salePrice : undefined,
            stock: Number(liveDoc.stock ?? 0),
            status: typeof liveDoc.status === 'string' ? liveDoc.status : 'active',
          }
        : fallback || null;

      if (!catalogSource || !Number.isFinite(catalogSource.price) || catalogSource.price <= 0) {
        res.status(400).json({
          valid: false,
          message: `Product "${rawItem.name || productId}" could not be verified in catalog.`,
        });
        return;
      }

      if (catalogSource.status && catalogSource.status !== 'active') {
        res.status(400).json({
          valid: false,
          message: `"${catalogSource.name}" is currently unavailable for purchase.`,
        });
        return;
      }

      if (catalogSource.stock <= 0 || qty > catalogSource.stock) {
        res.status(400).json({
          valid: false,
          message: `Only ${Math.max(0, catalogSource.stock)} unit(s) available for "${catalogSource.name}".`,
        });
        return;
      }

      const authoritativeUnit =
        typeof catalogSource.salePrice === 'number' &&
        catalogSource.salePrice > 0 &&
        catalogSource.salePrice < catalogSource.price
          ? Number(catalogSource.salePrice.toFixed(2))
          : Number(catalogSource.price.toFixed(2));

      const lineTotal = Number((authoritativeUnit * qty).toFixed(2));
      subtotal = Number((subtotal + lineTotal).toFixed(2));
      validatedItems.push({
        productId,
        name: catalogSource.name,
        quantity: qty,
        unitPrice: authoritativeUnit,
        lineTotal,
      });
    }

    const discount = 0; // Server ignores arbitrary client-submitted discount until coupon table is enabled
    const discountedSubtotal = Math.max(0, Number((subtotal - discount).toFixed(2)));

    let shippingCost = 0;
    if (discountedSubtotal > 0 && discountedSubtotal < freeShippingThreshold) {
      const cleanCountry = (body.country || '').trim().toLowerCase();
      let matchedCountryFee: number | null = null;
      if (cleanCountry) {
        for (const [k, v] of Object.entries(countryRates)) {
          if (k.trim().toLowerCase() === cleanCountry && Number.isFinite(Number(v)) && Number(v) >= 0) {
            matchedCountryFee = Number(Number(v).toFixed(2));
            break;
          }
        }
      }
      shippingCost = matchedCountryFee !== null ? matchedCountryFee : Number(standardShippingFee.toFixed(2));
    }

    const total = Number((discountedSubtotal + shippingCost).toFixed(2));

    res.json({
      valid: true,
      currencyCode: 'USD',
      freeShippingThreshold,
      items: validatedItems,
      subtotal,
      discount,
      shippingCost,
      total,
      verifiedAt: new Date().toISOString(),
    });
  });

  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`W LORD MARKET full-stack server running on http://0.0.0.0:${PORT}`);
  });
}

createApp();
