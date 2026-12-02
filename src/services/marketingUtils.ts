import { Product, Seller } from '../types/marketplace';
import { sanitizeSafeUrl } from './authUtils';
import { isProductPubliclyVisible } from './commissionUtils';

const UTM_SESSION_KEY = 'wlord_utm_attribution_v1';

export interface UtmAttribution {
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  referrer: string;
}

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

export function captureUtmParams(): UtmAttribution {
  let stored: UtmAttribution = {
    utmSource: '',
    utmMedium: '',
    utmCampaign: '',
    referrer: '',
  };

  try {
    const raw = sessionStorage.getItem(UTM_SESSION_KEY);
    if (raw) {
      stored = { ...stored, ...(JSON.parse(raw) as Partial<UtmAttribution>) };
    }
  } catch {
    // Ignore storage read errors
  }

  try {
    const search = window.location.search || window.location.hash.split('?')[1] || '';
    const params = new URLSearchParams(search);
    const src = (params.get('utm_source') || params.get('ref') || '').trim().slice(0, 80);
    const med = (params.get('utm_medium') || '').trim().slice(0, 80);
    const cmp = (params.get('utm_campaign') || '').trim().slice(0, 100);

    let refHost = '';
    if (document.referrer) {
      try {
        const parsed = new URL(document.referrer);
        if (parsed.hostname && parsed.hostname !== window.location.hostname) {
          refHost = parsed.hostname.slice(0, 160);
        }
      } catch {
        // Ignore malformed referrer
      }
    }

    const updated: UtmAttribution = {
      utmSource: src || stored.utmSource,
      utmMedium: med || stored.utmMedium,
      utmCampaign: cmp || stored.utmCampaign,
      referrer: refHost || stored.referrer || (src ? src : 'direct'),
    };

    sessionStorage.setItem(UTM_SESSION_KEY, JSON.stringify(updated));
    return updated;
  } catch {
    return stored;
  }
}

export function syncAnalyticsScript(rawMeasurementId?: string) {
  const id = (rawMeasurementId || '').trim();
  if (!/^G-[A-Z0-9]{6,16}$/i.test(id)) return;

  const existing = document.getElementById('wlord-ga4-script');
  if (!existing) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag(...args: unknown[]) {
      window.dataLayer?.push(args);
    };
    window.gtag('js', new Date());
    window.gtag('config', id, { anonymize_ip: true });

    const script = document.createElement('script');
    script.id = 'wlord-ga4-script';
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
    document.head.appendChild(script);
  }
}

export function syncGoogleVerificationMeta(rawToken?: string) {
  const token = (rawToken || '').trim().slice(0, 128);
  let meta = document.querySelector('meta[name="google-site-verification"]');
  if (!token) {
    if (meta) meta.remove();
    return;
  }
  if (!meta) {
    meta = document.createElement('meta');
    meta.setAttribute('name', 'google-site-verification');
    document.head.appendChild(meta);
  }
  meta.setAttribute('content', token);
}

export function trackGa4Event(eventName: string, params: Record<string, unknown> = {}) {
  try {
    if (typeof window.gtag === 'function') {
      window.gtag('event', eventName, params);
    }
  } catch {
    // Non-blocking analytics
  }
}

export const INTERNATIONAL_DESTINATIONS = [
  'United States',
  'United Kingdom',
  'Germany',
  'France',
  'Italy',
  'Spain',
  'Netherlands',
  'Belgium',
  'Sweden',
  'Canada',
  'United Arab Emirates',
  'Saudi Arabia',
  'Australia',
  'Pakistan',
];

export const APPAREL_SIZE_CHART = [
  { size: 'XS', us: 'XS (34)', uk: 'XS (34)', eu: '44', chestIn: '34–36"', chestCm: '86–91 cm', lengthCm: '66 cm' },
  { size: 'S', us: 'S (36)', uk: 'S (36)', eu: '46', chestIn: '36–38"', chestCm: '91–97 cm', lengthCm: '69 cm' },
  { size: 'M', us: 'M (38–40)', uk: 'M (38–40)', eu: '48–50', chestIn: '38–41"', chestCm: '97–104 cm', lengthCm: '71 cm' },
  { size: 'L', us: 'L (42)', uk: 'L (42)', eu: '52', chestIn: '41–44"', chestCm: '104–112 cm', lengthCm: '74 cm' },
  { size: 'XL', us: 'XL (44–46)', uk: 'XL (44–46)', eu: '54–56', chestIn: '44–47"', chestCm: '112–119 cm', lengthCm: '76 cm' },
  { size: '2XL', us: '2XL (48)', uk: '2XL (48)', eu: '58', chestIn: '48–50"', chestCm: '122–127 cm', lengthCm: '79 cm' },
  { size: '3XL', us: '3XL (50)', uk: '3XL (50)', eu: '60', chestIn: '51–53"', chestCm: '130–135 cm', lengthCm: '81 cm' },
];

export const FOOTWEAR_SIZE_CHART = [
  { us: 'US 7', uk: 'UK 6', eu: 'EU 40', cm: '25.0 cm' },
  { us: 'US 8', uk: 'UK 7', eu: 'EU 41', cm: '26.0 cm' },
  { us: 'US 9', uk: 'UK 8', eu: 'EU 42', cm: '27.0 cm' },
  { us: 'US 10', uk: 'UK 9', eu: 'EU 43', cm: '28.0 cm' },
  { us: 'US 11', uk: 'UK 10', eu: 'EU 44', cm: '29.0 cm' },
  { us: 'US 12', uk: 'UK 11', eu: 'EU 45', cm: '30.0 cm' },
  { us: 'US 13', uk: 'UK 12', eu: 'EU 46', cm: '30.5 cm' },
];

function escapeXml(raw: string): string {
  return (raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildGoogleMerchantXmlFeed(products: Product[], sellers?: Seller[]): string {
  const active = sellers
    ? products.filter((p) => isProductPubliclyVisible(p, sellers))
    : products.filter((p) => p.status === 'active' && p.approvalStatus !== 'pending' && p.approvalStatus !== 'rejected');
  const itemsXml = active
    .map((p) => {
      const effectivePrice =
        typeof p.salePrice === 'number' && p.salePrice > 0 && p.salePrice < p.price
          ? p.salePrice
          : p.price;
      const safeImg = sanitizeSafeUrl(p.image, false) || `https://www.wlordmarket.com${p.image.startsWith('/') ? p.image : `/${p.image}`}`;
      const productUrl = `https://www.wlordmarket.com/#/products/${encodeURIComponent(p.id)}`;
      return `    <item>
      <g:id>${escapeXml(p.sku || p.id)}</g:id>
      <g:title>${escapeXml(p.name)}</g:title>
      <g:description>${escapeXml(p.description || `${p.name} crafted in Sialkot, Pakistan.`)}</g:description>
      <g:link>${escapeXml(productUrl)}</g:link>
      <g:image_link>${escapeXml(safeImg)}</g:image_link>
      <g:condition>new</g:condition>
      <g:availability>${p.stock > 0 ? 'in_stock' : 'out_of_stock'}</g:availability>
      <g:price>${effectivePrice.toFixed(2)} USD</g:price>
      <g:brand>${escapeXml(p.sellerName || 'W LORD MARKET')}</g:brand>
      <g:product_type>${escapeXml(p.category)}</g:product_type>
      <g:google_product_category>Apparel &amp; Accessories</g:google_product_category>
    </item>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss xmlns:g="http://base.google.com/ns/1.0" version="2.0">
  <channel>
    <title>W LORD MARKET International Product Feed</title>
    <link>https://www.wlordmarket.com</link>
    <description>Factory-direct clothing, leatherwear, and custom sportswear from Sialkot, Pakistan.</description>
${itemsXml}
  </channel>
</rss>`;
}
