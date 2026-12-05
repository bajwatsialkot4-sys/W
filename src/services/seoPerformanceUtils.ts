import { Product, Seller } from '../types/marketplace';
import { isProductPubliclyVisible } from './commissionUtils';
import { sanitizeSafeUrl } from './authUtils';

export const BASE_SITE_URL = 'https://www.wlordmarket.com';

export interface SeoLandingDefinition {
  slug: string;
  path: string;
  title: string;
  h1: string;
  metaDescription: string;
  keywords: string;
  eyebrow: string;
  intro: string;
  highlights: string[];
  categoryFilters: string[];
  ctaPrimaryLabel: string;
  ctaPrimaryLink: string;
  ctaSecondaryLabel: string;
  ctaSecondaryLink: string;
}

export const SEO_LANDING_PAGES: SeoLandingDefinition[] = [
  {
    slug: 'wholesale-clothing-manufacturer',
    path: '/wholesale-clothing-manufacturer',
    title: 'Wholesale Clothing Manufacturer Pakistan — Direct Apparel Export | W LORD MARKET',
    h1: 'Wholesale Clothing Manufacturer in Sialkot, Pakistan',
    metaDescription:
      'Partner directly with W LORD MARKET and verified Sialkot wholesale clothing manufacturers for private-label hoodies, tees, tracksuits, and bulk apparel exports worldwide.',
    keywords:
      'Wholesale Clothing Manufacturer, Clothing Manufacturer Pakistan, Bulk Apparel Supplier, Private Label Streetwear, Sialkot Garment Factory',
    eyebrow: 'Factory-Direct Apparel Export · Sialkot, Pakistan',
    intro:
      'W LORD MARKET connects international clothing brands, retail boutiques, and wholesalers directly with manufacturing workshops in Sialkot, Pakistan—including Salman Sports SKT, Salman FKT, and Arslan Sports—with transparent USD quotes and worldwide DHL/FedEx shipping.',
    highlights: [
      'Cut-and-sew production for heavyweight fleece, combed cotton tees, and leather outerwear',
      '10-point Quality Inspection checklists documented prior to international dispatch',
      'US, UK, and European size grading from XS to 3XL with sample prototyping available',
      'Direct order tracking, secure Payoneer/wire verification, and zero hidden middleman markups',
    ],
    categoryFilters: ['hoodies', 'tshirts', 'tracksuits', 'jackets', 'custom'],
    ctaPrimaryLabel: 'Request Wholesale Quote',
    ctaPrimaryLink: '/wholesale-orders',
    ctaSecondaryLabel: 'Browse Wholesale Catalog',
    ctaSecondaryLink: '/products?wholesale=1',
  },
  {
    slug: 'custom-sportswear-manufacturer',
    path: '/custom-sportswear-manufacturer',
    title: 'Custom Sportswear Manufacturer — Team Uniforms & Sublimated Kits | W LORD MARKET',
    h1: 'Custom Sportswear Manufacturer & Export Supplier',
    metaDescription:
      'Source custom sportswear, breathable training kits, basketball uniforms, and teamwear directly from Sialkot manufacturers at W LORD MARKET with global delivery.',
    keywords:
      'Custom Sportswear Manufacturer, Sportswear Supplier Pakistan, Team Uniform Manufacturer, Sublimated Sportswear Wholesale',
    eyebrow: 'Sialkot Athletic Production Network',
    intro:
      'From regional clubs to international sports leagues, W LORD MARKET produces moisture-wicking athletic apparel, sublimated match uniforms, and training gear backed by clear fabric weight specs and Admin-verified quotations.',
    highlights: [
      'Full dye-sublimation, screen printing, heat-press vinyl, and 3D embroidery options',
      'Breathable interlock polyester, micro-mesh, and four-way stretch performance fabrics',
      'Custom player numbering, club crests, and private neck-tag branding',
      'Worldwide shipping to the USA, UK, Europe, Canada, UAE, and Australia',
    ],
    categoryFilters: ['sportswear', 'football', 'basketball', 'activewear', 'tracksuits'],
    ctaPrimaryLabel: 'Start Custom Sportswear Quote',
    ctaPrimaryLink: '/custom-manufacturing',
    ctaSecondaryLabel: 'View Sportswear Catalog',
    ctaSecondaryLink: '/products?category=sportswear',
  },
  {
    slug: 'custom-football-jerseys',
    path: '/custom-football-jerseys',
    title: 'Custom Football Jerseys & Match Kits Manufacturer | W LORD MARKET',
    h1: 'Custom Football Jerseys & Club Match Kits',
    metaDescription:
      'Order custom football jerseys, goalkeeper kits, and breathable supporter shirts directly from Sialkot sportswear workshops on W LORD MARKET.',
    keywords:
      'Custom Football Jerseys, Football Kit Manufacturer, Soccer Uniform Supplier, Sublimated Soccer Jerseys Bulk',
    eyebrow: 'Match-Grade Football Apparel · Sialkot',
    intro:
      'Outfit your football club, academy, or supporter shop with custom-designed jerseys featuring laser-cut ventilation panels, vibrant fade-resistant sublimation, and optional custom shorts & socks packs.',
    highlights: [
      'Zero peeling or cracking with full-dye sublimation graphics and crest embroidery',
      'Lightweight 140–165 GSM athletic polyester designed for match comfort',
      'Pre-production sample approval workflow and live production stage tracking',
      'Available in retail supporter packs and team bulk runs',
    ],
    categoryFilters: ['football', 'sportswear'],
    ctaPrimaryLabel: 'Design Custom Football Kit',
    ctaPrimaryLink: '/custom-manufacturing',
    ctaSecondaryLabel: 'Shop Football Kits',
    ctaSecondaryLink: '/products?category=football',
  },
  {
    slug: 'wholesale-hoodies',
    path: '/wholesale-hoodies',
    title: 'Wholesale Hoodies & Heavyweight Fleece Manufacturer | W LORD MARKET',
    h1: 'Wholesale Hoodies & Heavyweight Streetwear Fleece',
    metaDescription:
      'Buy wholesale pullover hoodies, zip fleece, and private-label heavyweight streetwear hoodies from verified Sialkot factories in USD pricing.',
    keywords:
      'Wholesale Hoodies, Custom Hoodies Manufacturer, Heavyweight Fleece Hoodies Bulk, Private Label Hoodies Pakistan',
    eyebrow: 'Streetwear & Cut-and-Sew Fleece',
    intro:
      'Shop ready-to-ship fleece hoodies or commission custom 320–450 GSM French terry and brushed cotton-poly hoodies with puff print, chenille patches, or clean minimalist private labels.',
    highlights: [
      'Retail orders and wholesale carton pricing clearly priced in USD',
      'Custom drawstrings, ribbed cuffs, woven hem tags, and oversized boxy fits',
      'Orders over $100 qualify automatically for Free International Shipping',
      'Direct factory communication via W LORD MARKET Admin-protected workflows',
    ],
    categoryFilters: ['hoodies', 'custom'],
    ctaPrimaryLabel: 'Shop Ready & Wholesale Hoodies',
    ctaPrimaryLink: '/products?category=hoodies',
    ctaSecondaryLabel: 'Request Custom Hoodie Quote',
    ctaSecondaryLink: '/custom-manufacturing',
  },
  {
    slug: 'custom-t-shirts',
    path: '/custom-t-shirts',
    title: 'Custom T-Shirts & Graphic Tees Wholesale Manufacturer | W LORD MARKET',
    h1: 'Custom T-Shirts & Graphic Streetwear Manufacturing',
    metaDescription:
      'Source 100% cotton custom t-shirts, oversized streetwear tees, and screen-printed athletic shirts directly from W LORD MARKET Sialkot manufacturers.',
    keywords:
      'Custom T-Shirts Manufacturer, Wholesale Graphic Tees, Cotton T-Shirt Factory Pakistan, Private Label T-Shirts',
    eyebrow: 'Combed Cotton & Jersey Knit Production',
    intro:
      'Whether launching an independent clothing drop or stocking retail shelves, order 180–260 GSM combed cotton and athletic jersey t-shirts with crisp screen prints, DTF graphics, or custom neck labels.',
    highlights: [
      'Pre-shrunk ring-spun cotton jersey and breathable poly-cotton blends',
      'US, UK, and EU size grading charts included on every listing',
      'Sample ordering available before scaling into bulk production',
      'Fast worldwide air courier delivery with live shipment tracking',
    ],
    categoryFilters: ['tshirts', 'custom'],
    ctaPrimaryLabel: 'Browse T-Shirts',
    ctaPrimaryLink: '/products?category=tshirts',
    ctaSecondaryLabel: 'Custom T-Shirt Quote',
    ctaSecondaryLink: '/custom-manufacturing',
  },
  {
    slug: 'tracksuits-manufacturer',
    path: '/tracksuits-manufacturer',
    title: 'Tracksuits Manufacturer & Wholesale Sports Sets | W LORD MARKET',
    h1: 'Tracksuits Manufacturer for Teams, Gyms & Retail Brands',
    metaDescription:
      'Custom tech-fleece and tricot tracksuits manufactured in Sialkot, Pakistan for international sportswear brands, clubs, and wholesalers.',
    keywords:
      'Tracksuits Manufacturer, Wholesale Tracksuits, Custom Team Tracksuits, Tech Fleece Supplier Pakistan',
    eyebrow: 'Training & Lifestyle Sets · Sialkot',
    intro:
      'Produce matching zip jackets and tapered joggers in poly-tricot, scuba knit, or cotton-rich tech fleece with contrast piping, zippered pockets, and custom team crests.',
    highlights: [
      'Coordinated top + bottom sets graded across men, women, and youth sizes',
      'Heavy-duty YKK-style zippers, reflective piping, and reinforced seams',
      'Available both ready-to-buy individually and in custom wholesale runs',
      'Backed by W LORD MARKET buyer protection & quality checklists',
    ],
    categoryFilters: ['tracksuits', 'sportswear'],
    ctaPrimaryLabel: 'Explore Tracksuits',
    ctaPrimaryLink: '/products?category=tracksuits',
    ctaSecondaryLabel: 'Request Team Tracksuits',
    ctaSecondaryLink: '/wholesale-orders',
  },
  {
    slug: 'private-label-clothing',
    path: '/private-label-clothing',
    title: 'Private Label Clothing & OEM Apparel Manufacturing | W LORD MARKET',
    h1: 'Private Label Clothing & OEM Production Studio',
    metaDescription:
      'Build your apparel line with W LORD MARKET private label clothing: custom woven labels, hangtags, custom packaging, tech-pack review, and QC inspections.',
    keywords:
      'Private Label Clothing, OEM Apparel Manufacturer, Custom Woven Labels Clothing, Start Clothing Brand Supplier',
    eyebrow: 'End-to-End OEM & Brand Manufacturing',
    intro:
      'Launch or expand your clothing label without factory guesswork. Submit tech packs, custom logo artwork, and measurement specs to receive verified quotations from Sialkot workshops.',
    highlights: [
      'Custom woven neck labels, care tags, polybags, and retail hangtags',
      'Dedicated sample approval & digital quotation breakdown before payment',
      'Visible 9-stage production tracking from Cutting to Packaging & Dispatch',
      'Secure document validation and Admin oversight throughout production',
    ],
    categoryFilters: ['custom', 'hoodies', 'tshirts', 'jackets'],
    ctaPrimaryLabel: 'Private Label Program Guide',
    ctaPrimaryLink: '/private-label',
    ctaSecondaryLabel: 'Submit Tech Pack / RFQ',
    ctaSecondaryLink: '/custom-manufacturing',
  },
  {
    slug: 'custom-jackets',
    path: '/custom-jackets',
    title: 'Custom Jackets & Sialkot Leather Outerwear Manufacturer | W LORD MARKET',
    h1: 'Custom Jackets, Varsity Bombers & Sialkot Leather Outerwear',
    metaDescription:
      'Shop and customize full-grain Sialkot leather jackets, varsity bomber jackets, and weather-resistant sports windbreakers with global delivery.',
    keywords:
      'Custom Jackets Manufacturer, Leather Jacket Supplier Sialkot, Varsity Bomber Jackets Wholesale, Sports Windbreakers',
    eyebrow: 'Salman FKT & Verified Outerwear Workshops',
    intro:
      'Sialkot is world-renowned for durable outerwear and leathercraft. Explore full-grain leather moto jackets, chenille varsity bombers, and windproof training shells engineered for international buyers.',
    highlights: [
      'Crafted by experienced Sialkot leather and outerwear specialists',
      'Custom lining, hardware finishes, chenille patches, and embossed branding',
      'Detailed chest, shoulder, sleeve, and length measurements in cm and inches',
      'Worldwide express export dispatch with transparent USD pricing',
    ],
    categoryFilters: ['jackets', 'sportswear'],
    ctaPrimaryLabel: 'Shop Jackets & Leatherwear',
    ctaPrimaryLink: '/products?category=jackets',
    ctaSecondaryLabel: 'Request Custom Jacket Batch',
    ctaSecondaryLink: '/custom-manufacturing',
  },
];

export const SEARCH_SYNONYM_GROUPS: string[][] = [
  ['jacket', 'jackets', 'leather jacket', 'bomber jacket', 'sports jacket', 'windbreaker', 'outerwear', 'varsity'],
  ['hoodie', 'hoodies', 'fleece', 'sweatshirt', 'pullover'],
  ['tshirt', 't-shirt', 'tshirts', 't-shirts', 'tee', 'tees', 'shirt'],
  ['football', 'soccer', 'jersey', 'jerseys', 'kit', 'kits', 'uniform'],
  ['tracksuit', 'tracksuits', 'jogger', 'joggers', 'training set', 'sweatsuit'],
  ['cap', 'caps', 'hat', 'hats', 'headwear'],
  ['wholesale', 'bulk', 'oem', 'private label', 'custom', 'manufacturer'],
];

export function expandSearchTokens(rawQuery: string): string[] {
  const clean = (rawQuery || '').trim().toLowerCase();
  if (!clean) return [];
  const baseTokens = clean.split(/[\s,+/]+/).filter(Boolean);
  const expanded = new Set<string>([clean, ...baseTokens]);

  for (const group of SEARCH_SYNONYM_GROUPS) {
    const matchesPhrase = group.some((term) => clean.includes(term) || term.includes(clean));
    const matchesToken = baseTokens.some((tok) =>
      group.some((term) => term === tok || term.includes(tok) || (tok.length > 3 && tok.includes(term)))
    );
    if (matchesPhrase || matchesToken) {
      group.forEach((syn) => expanded.add(syn));
    }
  }

  return Array.from(expanded);
}

export function buildResponsiveCloudinaryUrl(url: string, width: number): string {
  if (!url || !url.includes('res.cloudinary.com') || !url.includes('/image/upload/')) {
    return url;
  }
  // Avoid duplicating transform parameters if already present
  const marker = '/image/upload/';
  const idx = url.indexOf(marker);
  if (idx === -1) return url;
  const before = url.slice(0, idx + marker.length);
  const after = url.slice(idx + marker.length);
  if (after.startsWith('f_auto') || after.startsWith('w_') || after.startsWith('c_')) {
    return url;
  }
  return `${before}f_auto,q_auto,w_${width}/${after}`;
}

export function buildCloudinarySrcSet(url?: string): string | undefined {
  if (!url || !url.includes('res.cloudinary.com') || !url.includes('/image/upload/')) {
    return undefined;
  }
  const widths = [400, 800, 1200];
  return widths.map((w) => `${buildResponsiveCloudinaryUrl(url, w)} ${w}w`).join(', ');
}

export function suggestProductSeoFields(product: Partial<Product>): {
  seoTitle: string;
  seoDescription: string;
  seoImageAlt: string;
  seoKeywords: string[];
} {
  const name = (product.name || 'W LORD MARKET Apparel').trim();
  const category = (product.category || 'apparel').trim();
  const sellerName = (product.sellerName || 'W LORD MARKET').trim();
  const effectivePrice =
    typeof product.salePrice === 'number' && product.salePrice > 0 && product.salePrice < Number(product.price || 0)
      ? product.salePrice
      : Number(product.price || 0);
  const priceSnippet = effectivePrice > 0 ? `$${effectivePrice.toFixed(2)} USD` : 'USD export pricing';
  const materialPart = product.material ? ` Material: ${product.material}.` : '';
  const sizePart =
    Array.isArray(product.sizes) && product.sizes.length > 0
      ? ` Sizes: ${product.sizes.slice(0, 6).join(', ')}.`
      : '';

  const seoTitle = `${name} — Factory-Direct ${category} | W LORD MARKET`.slice(0, 68);
  const seoDescription = `${name} from ${sellerName} at W LORD MARKET (${priceSnippet}).${materialPart}${sizePart} Tracked international shipping worldwide from Sialkot, Pakistan.`.slice(
    0,
    158
  );
  const seoImageAlt = `${name} — ${category} product photo by ${sellerName} on W LORD MARKET`;

  const keywordSet = new Set<string>(
    [
      name,
      category,
      product.subcategory || '',
      sellerName,
      'W LORD MARKET',
      'Sialkot manufacturer',
      'wholesale apparel',
      ...(Array.isArray(product.tags) ? product.tags : []),
    ]
      .map((k) => k.trim())
      .filter(Boolean)
  );

  return {
    seoTitle,
    seoDescription,
    seoImageAlt,
    seoKeywords: Array.from(keywordSet).slice(0, 12),
  };
}

function escapeXml(raw: string): string {
  return (raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildDynamicSitemapXml(
  products: Product[],
  sellers: Seller[],
  blogSlugs: string[] = []
): string {
  const today = new Date().toISOString().slice(0, 10);
  const staticUrls: Array<{ path: string; changefreq: string; priority: string }> = [
    { path: '/', changefreq: 'daily', priority: '1.0' },
    { path: '/products', changefreq: 'daily', priority: '0.9' },
    { path: '/wholesale', changefreq: 'weekly', priority: '0.9' },
    { path: '/custom-manufacturing', changefreq: 'weekly', priority: '0.9' },
    { path: '/wholesale-orders', changefreq: 'weekly', priority: '0.8' },
    { path: '/seller-ranking', changefreq: 'weekly', priority: '0.8' },
    { path: '/manufacturers', changefreq: 'weekly', priority: '0.8' },
    { path: '/become-a-seller', changefreq: 'weekly', priority: '0.8' },
    { path: '/campaigns', changefreq: 'weekly', priority: '0.8' },
    { path: '/blog', changefreq: 'weekly', priority: '0.7' },
    { path: '/trust-center', changefreq: 'monthly', priority: '0.7' },
    { path: '/about-us', changefreq: 'monthly', priority: '0.6' },
    { path: '/contact-us', changefreq: 'monthly', priority: '0.6' },
    { path: '/faq', changefreq: 'monthly', priority: '0.6' },
    { path: '/shipping-policy', changefreq: 'monthly', priority: '0.6' },
    { path: '/refund-policy', changefreq: 'monthly', priority: '0.5' },
    { path: '/privacy-policy', changefreq: 'monthly', priority: '0.5' },
    { path: '/terms', changefreq: 'monthly', priority: '0.5' },
    ...SEO_LANDING_PAGES.map((p) => ({
      path: p.path,
      changefreq: 'weekly',
      priority: '0.85',
    })),
  ];

  const activeProducts = products.filter((p) => isProductPubliclyVisible(p, sellers));
  const activeSellers = sellers.filter((s) => s.status === 'active' && s.showName);

  const urlNodes: string[] = [];

  for (const item of staticUrls) {
    urlNodes.push(`  <url>
    <loc>${escapeXml(`${BASE_SITE_URL}${item.path}`)}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${item.changefreq}</changefreq>
    <priority>${item.priority}</priority>
  </url>`);
  }

  for (const p of activeProducts) {
    const lastmod = (p.updatedAt || p.createdAt || today).slice(0, 10);
    urlNodes.push(`  <url>
    <loc>${escapeXml(`${BASE_SITE_URL}/products/${encodeURIComponent(p.id)}`)}</loc>
    <lastmod>${escapeXml(lastmod)}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>`);
  }

  for (const s of activeSellers) {
    const lastmod = (s.updatedAt || s.createdAt || today).slice(0, 10);
    urlNodes.push(`  <url>
    <loc>${escapeXml(`${BASE_SITE_URL}/seller/${encodeURIComponent(s.showName)}`)}</loc>
    <lastmod>${escapeXml(lastmod)}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.7</priority>
  </url>`);
  }

  for (const slug of blogSlugs) {
    urlNodes.push(`  <url>
    <loc>${escapeXml(`${BASE_SITE_URL}/blog/${encodeURIComponent(slug)}`)}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.65</priority>
  </url>`);
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlNodes.join('\n')}
</urlset>`;
}

export interface SeoHealthAuditReport {
  checkedAt: string;
  publicProductsCount: number;
  missingSeoTitleCount: number;
  missingSeoDescriptionCount: number;
  missingImageAltCount: number;
  brokenOrInvalidImageUrls: Array<{ id: string; name: string; issue: string }>;
  failedRuntimeImageCount: number;
  missingDescriptions: Array<{ id: string; name: string }>;
  activeSellersCount: number;
  landingPagesCount: number;
}

const RUNTIME_BROKEN_IMAGES_KEY = 'wlord_broken_images_v1';

export function recordBrokenProductImage(src: string) {
  if (!src) return;
  try {
    const prev = JSON.parse(sessionStorage.getItem(RUNTIME_BROKEN_IMAGES_KEY) || '[]') as string[];
    if (!prev.includes(src)) {
      sessionStorage.setItem(RUNTIME_BROKEN_IMAGES_KEY, JSON.stringify([...prev, src].slice(-50)));
    }
  } catch {
    // Ignore sessionStorage restrictions
  }
}

export function getRecordedBrokenProductImages(): string[] {
  try {
    return JSON.parse(sessionStorage.getItem(RUNTIME_BROKEN_IMAGES_KEY) || '[]') as string[];
  } catch {
    return [];
  }
}

export function auditCatalogSeoHealth(products: Product[], sellers: Seller[]): SeoHealthAuditReport {
  const publicProducts = products.filter((p) => isProductPubliclyVisible(p, sellers));
  const missingDescriptions: Array<{ id: string; name: string }> = [];
  const brokenOrInvalidImageUrls: Array<{ id: string; name: string; issue: string }> = [];

  let missingSeoTitleCount = 0;
  let missingSeoDescriptionCount = 0;
  let missingImageAltCount = 0;

  for (const p of publicProducts) {
    if (!p.seoTitle || !p.seoTitle.trim()) missingSeoTitleCount++;
    if (!p.seoDescription || !p.seoDescription.trim()) {
      missingSeoDescriptionCount++;
      missingDescriptions.push({ id: p.id, name: p.name });
    }
    if (!p.seoImageAlt || !p.seoImageAlt.trim()) missingImageAltCount++;
    if (!p.image || !sanitizeSafeUrl(p.image, true)) {
      brokenOrInvalidImageUrls.push({
        id: p.id,
        name: p.name,
        issue: p.image ? 'Unsafe or malformed image URL' : 'Missing primary product image',
      });
    }
  }

  return {
    checkedAt: new Date().toISOString(),
    publicProductsCount: publicProducts.length,
    missingSeoTitleCount,
    missingSeoDescriptionCount,
    missingImageAltCount,
    brokenOrInvalidImageUrls,
    failedRuntimeImageCount: getRecordedBrokenProductImages().length,
    missingDescriptions: missingDescriptions.slice(0, 25),
    activeSellersCount: sellers.filter((s) => s.status === 'active').length,
    landingPagesCount: SEO_LANDING_PAGES.length,
  };
}

export interface RealWebVitalsSnapshot {
  lcpMs?: number;
  cls?: number;
  inpMs?: number;
  fcpMs?: number;
  ttfbMs?: number;
  domReadyMs?: number;
  observedAt: string;
}

export function subscribeRealWebVitals(onUpdate: (snapshot: RealWebVitalsSnapshot) => void): () => void {
  if (typeof window === 'undefined' || typeof PerformanceObserver === 'undefined') {
    return () => {};
  }

  const state: RealWebVitalsSnapshot = {
    observedAt: new Date().toISOString(),
  };

  try {
    const navEntries = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
    if (navEntries && navEntries.length > 0) {
      const nav = navEntries[0];
      if (nav.responseStart > 0) state.ttfbMs = Math.round(nav.responseStart);
      if (nav.domContentLoadedEventEnd > 0) state.domReadyMs = Math.round(nav.domContentLoadedEventEnd);
    }
    const paintEntries = performance.getEntriesByType('paint');
    const fcp = paintEntries.find((e) => e.name === 'first-contentful-paint');
    if (fcp) state.fcpMs = Math.round(fcp.startTime);
    onUpdate({ ...state, observedAt: new Date().toISOString() });
  } catch {
    // Ignore unsupported nav entries
  }

  const observers: PerformanceObserver[] = [];

  try {
    const lcpObs = new PerformanceObserver((list) => {
      const entries = list.getEntries();
      const last = entries[entries.length - 1];
      if (last) {
        state.lcpMs = Math.round(last.startTime);
        onUpdate({ ...state, observedAt: new Date().toISOString() });
      }
    });
    lcpObs.observe({ type: 'largest-contentful-paint', buffered: true });
    observers.push(lcpObs);
  } catch {
    // Unsupported browser observer
  }

  try {
    let clsAccum = 0;
    const clsObs = new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as Array<PerformanceEntry & { value?: number; hadRecentInput?: boolean }>) {
        if (!entry.hadRecentInput && typeof entry.value === 'number') {
          clsAccum += entry.value;
        }
      }
      state.cls = Number(clsAccum.toFixed(4));
      onUpdate({ ...state, observedAt: new Date().toISOString() });
    });
    clsObs.observe({ type: 'layout-shift', buffered: true });
    observers.push(clsObs);
  } catch {
    // Unsupported browser observer
  }

  try {
    let maxInp = 0;
    const inpObs = new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as Array<PerformanceEntry & { duration?: number }>) {
        if (typeof entry.duration === 'number' && entry.duration > maxInp) {
          maxInp = entry.duration;
        }
      }
      if (maxInp > 0) {
        state.inpMs = Math.round(maxInp);
        onUpdate({ ...state, observedAt: new Date().toISOString() });
      }
    });
    inpObs.observe({ type: 'event', buffered: true });
    observers.push(inpObs);
  } catch {
    // Unsupported browser observer
  }

  return () => {
    observers.forEach((obs) => {
      try {
        obs.disconnect();
      } catch {
        // Ignore disconnect errors
      }
    });
  };
}
