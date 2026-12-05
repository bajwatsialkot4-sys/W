import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Factory, Globe, ShieldCheck, Truck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { isProductPubliclyVisible } from '../services/commissionUtils';
import { SEO_LANDING_PAGES, SeoLandingDefinition } from '../services/seoPerformanceUtils';
import ProductCard from '../components/ProductCard';
import SEO from '../components/SEO';

interface SeoLandingPageProps {
  slug: string;
}

export const SeoLandingPage: React.FC<SeoLandingPageProps> = ({ slug }) => {
  const { products, sellers, settings, formatPrice } = useStore();

  const page: SeoLandingDefinition = useMemo(
    () => SEO_LANDING_PAGES.find((p) => p.slug === slug) || SEO_LANDING_PAGES[0],
    [slug]
  );

  const matchingProducts = useMemo(() => {
    const publicList = products.filter((p) => isProductPubliclyVisible(p, sellers));
    const filtered = publicList.filter((p) =>
      page.categoryFilters.includes((p.category || '').toLowerCase())
    );
    return (filtered.length > 0 ? filtered : publicList).slice(0, 8);
  }, [products, sellers, page.categoryFilters]);

  return (
    <div className="bg-[#F8F9FA] min-h-screen py-8 sm:py-10 px-4">
      <SEO
        title={page.title}
        description={page.metaDescription}
        keywords={page.keywords}
        canonicalPath={page.path}
        breadcrumbs={[
          { name: 'Home', path: '/' },
          { name: page.h1, path: page.path },
        ]}
        schemaJson={{
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: page.h1,
          description: page.metaDescription,
          url: `https://www.wlordmarket.com${page.path}`,
          mainEntity: {
            '@type': 'ItemList',
            numberOfItems: matchingProducts.length,
            itemListElement: matchingProducts.map((p, idx) => ({
              '@type': 'ListItem',
              position: idx + 1,
              url: `https://www.wlordmarket.com/products/${encodeURIComponent(p.id)}`,
              name: p.name,
            })),
          },
        }}
      />

      <div className="max-w-7xl mx-auto space-y-10">
        {/* Visible Breadcrumb */}
        <nav aria-label="Breadcrumb" className="text-xs text-gray-500 flex items-center gap-2">
          <Link to="/" className="hover:text-[#0D0F12] font-semibold">
            Home
          </Link>
          <span>/</span>
          <Link to="/products" className="hover:text-[#0D0F12] font-semibold">
            Catalog
          </Link>
          <span>/</span>
          <span className="text-[#0D0F12] font-bold">{page.h1}</span>
        </nav>

        {/* Hero Section */}
        <section className="bg-[#0D0F12] text-white p-7 sm:p-10 space-y-5">
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#60A5FA]">
            <Factory size={14} />
            <span>{page.eyebrow}</span>
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-extrabold uppercase tracking-tight leading-tight max-w-4xl">
            {page.h1}
          </h1>
          <p className="text-sm sm:text-base text-gray-300 max-w-3xl leading-relaxed">
            {page.intro}
          </p>

          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              to={page.ctaPrimaryLink}
              className="min-h-[44px] inline-flex items-center gap-2 bg-[#1D4ED8] hover:bg-blue-600 text-white px-6 py-3 text-xs font-bold uppercase tracking-widest"
            >
              <span>{page.ctaPrimaryLabel}</span>
              <ArrowRight size={14} />
            </Link>
            <Link
              to={page.ctaSecondaryLink}
              className="min-h-[44px] inline-flex items-center gap-2 border border-white/30 hover:bg-white hover:text-[#0D0F12] text-white px-6 py-3 text-xs font-bold uppercase tracking-widest"
            >
              <span>{page.ctaSecondaryLabel}</span>
            </Link>
          </div>
        </section>

        {/* Highlights & Export Standards */}
        <section className="grid md:grid-cols-2 gap-6">
          <div className="bg-white border border-gray-200 p-6 space-y-4">
            <h2 className="font-display text-2xl font-extrabold uppercase tracking-tight text-[#0D0F12]">
              Manufacturing &amp; Export Capabilities
            </h2>
            <ul className="space-y-3 text-sm text-gray-700">
              {page.highlights.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <CheckCircle2 size={16} className="text-emerald-700 shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-white border border-gray-200 p-6 space-y-4 text-sm text-gray-700">
            <h2 className="font-display text-2xl font-extrabold uppercase tracking-tight text-[#0D0F12]">
              Worldwide Shipping &amp; Buyer Protection
            </h2>
            <div className="space-y-3">
              <div className="flex items-start gap-2.5">
                <Truck size={16} className="text-[#1D4ED8] shrink-0 mt-0.5" />
                <span>
                  Free international shipping automatically applies on qualifying orders over{' '}
                  <strong>{formatPrice(settings.freeShippingThreshold)}</strong>.
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <Globe size={16} className="text-[#1D4ED8] shrink-0 mt-0.5" />
                <span>
                  Tracked export shipping to USA, UK, Germany, France, Italy, Spain, Netherlands, Canada, UAE, and Australia.
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <ShieldCheck size={16} className="text-emerald-700 shrink-0 mt-0.5" />
                <span>
                  Every seller application and product listing is reviewed via W LORD MARKET Administration prior to public activation.
                </span>
              </div>
            </div>
            <div className="pt-2">
              <Link
                to="/trust-center"
                className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8] underline"
              >
                Read Buyer Protection &amp; Verification Standards →
              </Link>
            </div>
          </div>
        </section>

        {/* Matching Active Products */}
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 pb-3">
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-tight">
              Featured Factory-Direct Listings ({matchingProducts.length})
            </h2>
            <Link
              to="/products"
              className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8] hover:underline"
            >
              View All Catalog Products →
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {matchingProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>

        {/* Cross-Links to Other Key Categories */}
        <section className="bg-white border border-gray-200 p-6 space-y-3">
          <h2 className="font-display text-xl font-extrabold uppercase tracking-tight">
            Explore Other Sialkot Manufacturing Lines
          </h2>
          <div className="flex flex-wrap gap-2">
            {SEO_LANDING_PAGES.filter((other) => other.slug !== page.slug).map((other) => (
              <Link
                key={other.slug}
                to={other.path}
                className="border border-gray-300 px-3 py-2 text-xs font-bold uppercase tracking-wider text-[#0D0F12] hover:border-[#1D4ED8] hover:text-[#1D4ED8]"
              >
                {other.h1}
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};

export default SeoLandingPage;
