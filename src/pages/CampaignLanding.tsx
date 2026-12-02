import React, { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight, Globe, Ruler, ShieldCheck, Truck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { isProductPubliclyVisible } from '../services/commissionUtils';
import ProductCard from '../components/ProductCard';
import SEO from '../components/SEO';
import {
  APPAREL_SIZE_CHART,
  INTERNATIONAL_DESTINATIONS,
} from '../services/marketingUtils';

interface CampaignMeta {
  slug: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  keywords: string;
  categoryFilter?: string;
}

const CAMPAIGNS: CampaignMeta[] = [
  {
    slug: 'wholesale-hoodies',
    eyebrow: 'North America & Europe Streetwear Dispatch',
    title: 'Wholesale Heavyweight Hoodies & Fleecewear',
    subtitle:
      'Explore factory-direct 400–450 GSM pullover and zip hoodies crafted in Sialkot with true US/UK/EU size grading.',
    keywords: 'Wholesale Hoodies, Clothing Manufacturer Pakistan, Wholesale Clothing',
    categoryFilter: 'hoodies',
  },
  {
    slug: 'custom-football-kits',
    eyebrow: 'Clubs, Academies & Supporter Releases',
    title: 'Custom Football Jerseys & Team Sportswear',
    subtitle:
      'Match-grade polyester football kits, tracksuits, and sublimation team uniforms supplied by Salman Sports SKT and Arslan Sports.',
    keywords: 'Custom Sportswear Manufacturer, Custom Football Jerseys, Sportswear Supplier, Tracksuit Manufacturer',
    categoryFilter: 'football',
  },
  {
    slug: 'leather-jackets',
    eyebrow: 'Salman FKT Leather & Outerwear Atelier',
    title: 'Full-Grain Leather & Bomber Jackets',
    subtitle:
      'Hand-finished motorcycle, café racer, and varsity bomber jackets exported directly from Sialkot for international riders and outerwear labels.',
    keywords: 'Leather Jackets, Clothing Manufacturer Pakistan, W LORD MARKET',
    categoryFilter: 'jackets',
  },
  {
    slug: 'usa-europe-shipping',
    eyebrow: 'Global Export Campaign',
    title: 'USA, UK & Europe Direct Apparel Selection',
    subtitle:
      'Curated hoodies, graphic tees, tracksuits, and sportswear priced in USD with free worldwide shipping on qualifying orders.',
    keywords: 'Wholesale Clothing, Sportswear Supplier, Custom T-Shirts, Tracksuit Manufacturer',
  },
];

export const CampaignLanding: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { products, sellers, settings, formatPrice } = useStore();
  const [showChart, setShowChart] = useState(false);

  const activeCampaign = useMemo(
    () => CAMPAIGNS.find((c) => c.slug === slug) || CAMPAIGNS[3],
    [slug]
  );

  const campaignProducts = useMemo(() => {
    const active = products.filter((p) => isProductPubliclyVisible(p, sellers));
    if (!activeCampaign.categoryFilter) {
      return active.filter((p) => p.featured || p.isBestSeller || p.isTrending).slice(0, 12);
    }
    return active
      .filter((p) => p.category === activeCampaign.categoryFilter)
      .slice(0, 12);
  }, [products, sellers, activeCampaign]);

  return (
    <div className="bg-[#F8F9FA] min-h-screen py-10 px-4">
      <SEO
        title={`${activeCampaign.title} — W LORD MARKET`}
        description={activeCampaign.subtitle}
        keywords={activeCampaign.keywords}
        canonicalPath={slug ? `/campaigns/${slug}` : '/campaigns'}
      />

      <div className="max-w-7xl mx-auto space-y-10">
        {/* Campaign Header */}
        <div className="bg-[#0D0F12] text-white p-8 md:p-12 space-y-5">
          <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#60A5FA] block">
            {activeCampaign.eyebrow}
          </span>
          <h1 className="font-display text-4xl sm:text-5xl font-extrabold uppercase tracking-tight leading-none">
            {activeCampaign.title}
          </h1>
          <p className="text-sm sm:text-base text-gray-300 max-w-2xl leading-relaxed">
            {activeCampaign.subtitle}
          </p>

          <div className="flex flex-wrap gap-2 pt-2">
            {CAMPAIGNS.map((camp) => (
              <Link
                key={camp.slug}
                to={`/campaigns/${camp.slug}`}
                className={`px-3.5 py-2 text-[11px] font-bold uppercase tracking-wider border transition-colors ${
                  camp.slug === activeCampaign.slug
                    ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white'
                    : 'border-white/25 text-gray-200 hover:border-white'
                }`}
              >
                {camp.title.split(' & ')[0]}
              </Link>
            ))}
          </div>
        </div>

        {/* Key Campaign Value Row */}
        <div className="grid sm:grid-cols-3 gap-4 text-xs">
          <div className="bg-white border border-gray-200 p-4 flex items-center gap-3">
            <Truck size={18} className="text-[#1D4ED8] shrink-0" />
            <div>
              <div className="font-bold uppercase">
                Free Shipping Over {formatPrice(settings.freeShippingThreshold)}
              </div>
              <div className="text-gray-500">
                Flat {formatPrice(settings.standardShippingFee)} international dispatch under threshold
              </div>
            </div>
          </div>
          <div className="bg-white border border-gray-200 p-4 flex items-center gap-3">
            <Globe size={18} className="text-[#1D4ED8] shrink-0" />
            <div>
              <div className="font-bold uppercase">Serving US, UK &amp; EU Buyers</div>
              <div className="text-gray-500 line-clamp-1">
                {INTERNATIONAL_DESTINATIONS.slice(0, 6).join(', ')} &amp; more
              </div>
            </div>
          </div>
          <div className="bg-white border border-gray-200 p-4 flex items-center gap-3">
            <ShieldCheck size={18} className="text-emerald-700 shrink-0" />
            <div>
              <div className="font-bold uppercase">Admin-Verified Quality</div>
              <div className="text-gray-500">Stock &amp; specs checked before invoicing</div>
            </div>
          </div>
        </div>

        {/* Size Chart Quick Toggle */}
        <div className="bg-white border border-gray-200 p-5">
          <button
            type="button"
            onClick={() => setShowChart(!showChart)}
            className="w-full flex items-center justify-between text-xs font-bold uppercase tracking-wider cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Ruler size={16} className="text-[#1D4ED8]" />
              International Apparel Size Chart (US / UK / EU / cm &amp; inches)
            </span>
            <span className="text-[#1D4ED8]">{showChart ? 'Hide Size Chart' : 'View Size Chart'}</span>
          </button>

          {showChart && (
            <div className="overflow-x-auto mt-4">
              <table className="w-full text-xs text-left border-t border-gray-200">
                <thead>
                  <tr className="border-b border-gray-200 text-gray-500 uppercase">
                    <th className="py-2 pr-4">Label</th>
                    <th className="py-2 pr-4">US Size</th>
                    <th className="py-2 pr-4">UK Size</th>
                    <th className="py-2 pr-4">EU Size</th>
                    <th className="py-2 pr-4">Chest (Inches)</th>
                    <th className="py-2 pr-4">Chest (cm)</th>
                    <th className="py-2">Garment Length</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 font-mono-num">
                  {APPAREL_SIZE_CHART.map((r) => (
                    <tr key={r.size}>
                      <td className="py-2 pr-4 font-bold">{r.size}</td>
                      <td className="py-2 pr-4">{r.us}</td>
                      <td className="py-2 pr-4">{r.uk}</td>
                      <td className="py-2 pr-4">{r.eu}</td>
                      <td className="py-2 pr-4">{r.chestIn}</td>
                      <td className="py-2 pr-4">{r.chestCm}</td>
                      <td className="py-2">{r.lengthCm}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Campaign Products */}
        <div>
          <div className="flex items-end justify-between mb-6 pb-3 border-b border-gray-200">
            <h2 className="font-display text-3xl font-extrabold uppercase tracking-tight">
              Campaign Selection ({campaignProducts.length})
            </h2>
            <Link
              to="/products"
              className="text-xs font-bold uppercase tracking-widest text-[#1D4ED8] hover:underline flex items-center gap-1"
            >
              <span>Full Catalog</span>
              <ArrowRight size={13} />
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {campaignProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </div>

        {/* Wholesale CTA */}
        <div className="bg-[#0D0F12] text-white p-8 flex flex-wrap items-center justify-between gap-6">
          <div>
            <h3 className="font-display text-2xl font-extrabold uppercase tracking-tight">
              Need Bulk Packs, Club Numbers, or Custom Neck Labels?
            </h3>
            <p className="text-xs text-gray-300 mt-1">
              Submit your project specs directly to our Sialkot wholesale export desk.
            </p>
          </div>
          <Link
            to="/wholesale"
            className="inline-flex items-center gap-2 bg-[#1D4ED8] hover:bg-blue-600 text-white px-6 py-3.5 text-xs font-bold uppercase tracking-widest"
          >
            <span>Request Custom / Wholesale Quote</span>
            <ArrowRight size={15} />
          </Link>
        </div>
      </div>
    </div>
  );
};

export default CampaignLanding;
