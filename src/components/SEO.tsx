import React, { useEffect } from 'react';
import { BRAND_LOGO_URL } from '../data/catalog';

export interface BreadcrumbItem {
  name: string;
  path: string;
}

interface SEOProps {
  title: string;
  description?: string;
  keywords?: string;
  canonicalPath?: string;
  image?: string;
  ogType?: 'website' | 'product' | 'article';
  noindex?: boolean;
  schemaJson?: Record<string, unknown>;
  breadcrumbs?: BreadcrumbItem[];
}

const BASE_DOMAIN = 'https://www.wlordmarket.com';

const DEFAULT_KEYWORDS =
  'Custom Sportswear Manufacturer, Wholesale Hoodies, Custom Football Jerseys, Tracksuit Manufacturer, Sportswear Supplier, Leather Jackets, Custom T-Shirts, Clothing Manufacturer Pakistan, Wholesale Clothing, W LORD MARKET';

export const SEO: React.FC<SEOProps> = ({
  title,
  description = 'W LORD MARKET is a global clothing, leatherwear, and sportswear marketplace manufactured in Sialkot, Pakistan and exported worldwide to the USA, UK, Europe, and beyond.',
  keywords = DEFAULT_KEYWORDS,
  canonicalPath = '/',
  image = BRAND_LOGO_URL,
  ogType = 'website',
  noindex = false,
  schemaJson,
  breadcrumbs,
}) => {
  useEffect(() => {
    const fullTitle = title.includes('W LORD MARKET')
      ? title
      : `${title} | W LORD MARKET`;
    document.title = fullTitle;

    const ensureMeta = (attr: 'name' | 'property', key: string, content: string) => {
      let el = document.querySelector(`meta[${attr}="${key}"]`);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    const resolvedImage = image.startsWith('http')
      ? image
      : `${BASE_DOMAIN}${image.startsWith('/') ? image : `/${image}`}`;

    const cleanPath = canonicalPath === '/' ? '/' : canonicalPath.startsWith('/') ? canonicalPath : `/${canonicalPath}`;
    const canonicalUrl = `${BASE_DOMAIN}${cleanPath}`;

    ensureMeta('name', 'description', description);
    ensureMeta('name', 'keywords', keywords);
    ensureMeta('name', 'robots', noindex ? 'noindex, nofollow' : 'index, follow');
    ensureMeta('property', 'og:site_name', 'W LORD MARKET');
    ensureMeta('property', 'og:type', ogType);
    ensureMeta('property', 'og:title', fullTitle);
    ensureMeta('property', 'og:description', description);
    ensureMeta('property', 'og:url', canonicalUrl);
    ensureMeta('property', 'og:image', resolvedImage);
    ensureMeta('name', 'twitter:card', 'summary_large_image');
    ensureMeta('name', 'twitter:title', fullTitle);
    ensureMeta('name', 'twitter:description', description);
    ensureMeta('name', 'twitter:image', resolvedImage);

    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', canonicalUrl);

    const hrefLangs = ['x-default', 'en', 'ar', 'fr'];
    hrefLangs.forEach((lang) => {
      let alt = document.querySelector(`link[rel="alternate"][hreflang="${lang}"]`);
      if (!alt) {
        alt = document.createElement('link');
        alt.setAttribute('rel', 'alternate');
        alt.setAttribute('hreflang', lang);
        document.head.appendChild(alt);
      }
      alt.setAttribute('href', canonicalUrl);
    });

    const graphNodes: Record<string, unknown>[] = [];
    if (schemaJson) {
      graphNodes.push(schemaJson);
    } else if (cleanPath === '/' || !noindex) {
      graphNodes.push({
        '@context': 'https://schema.org',
        '@type': 'Organization',
        name: 'W LORD MARKET',
        url: BASE_DOMAIN,
        logo: resolvedImage,
        address: {
          '@type': 'PostalAddress',
          addressLocality: 'Sialkot',
          addressCountry: 'PK',
        },
        contactPoint: {
          '@type': 'ContactPoint',
          email: 'ukusa2439@gmail.com',
          contactType: 'customer support',
        },
      });
      if (cleanPath === '/') {
        graphNodes.push({
          '@context': 'https://schema.org',
          '@type': 'WebSite',
          name: 'W LORD MARKET',
          url: BASE_DOMAIN,
          potentialAction: {
            '@type': 'SearchAction',
            target: `${BASE_DOMAIN}/products?q={search_term_string}`,
            'query-input': 'required name=search_term_string',
          },
        });
      }
    }

    if (breadcrumbs && breadcrumbs.length > 0) {
      graphNodes.push({
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: breadcrumbs.map((crumb, index) => {
          const crumbPath = crumb.path === '/' ? '/' : crumb.path.startsWith('/') ? crumb.path : `/${crumb.path}`;
          return {
            '@type': 'ListItem',
            position: index + 1,
            name: crumb.name,
            item: `${BASE_DOMAIN}${crumbPath}`,
          };
        }),
      });
    }

    const scriptId = 'wlord-structured-data';
    let scriptEl = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (graphNodes.length > 0) {
      if (!scriptEl) {
        scriptEl = document.createElement('script');
        scriptEl.id = scriptId;
        scriptEl.type = 'application/ld+json';
        document.head.appendChild(scriptEl);
      }
      scriptEl.textContent = JSON.stringify(graphNodes.length === 1 ? graphNodes[0] : graphNodes);
    } else if (scriptEl) {
      scriptEl.remove();
    }
  }, [title, description, keywords, canonicalPath, image, ogType, noindex, schemaJson, breadcrumbs]);

  return null;
};

export default SEO;
