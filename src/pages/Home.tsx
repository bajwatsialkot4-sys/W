import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  Factory,
  Globe,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { CATEGORIES, STUDIO_MEDIA } from '../data/catalog';
import { isProductPubliclyVisible } from '../services/commissionUtils';
import ProductCard from '../components/ProductCard';
import ProductImage from '../components/ProductImage';
import SEO from '../components/SEO';

export const Home: React.FC = () => {
  const { products, sellers, settings, recentlyViewed, formatPrice, t } = useStore();

  const sec = useMemo(
    () => ({
      featured: true,
      trending: true,
      newArrivals: true,
      bestSellers: true,
      sportswear: true,
      customManufacturing: true,
      wholesale: true,
      goldSellers: true,
      specialOffers: true,
      internationalShipping: true,
      ...(settings.homepageSections || {}),
    }),
    [settings.homepageSections]
  );

  const activeProducts = useMemo(
    () => products.filter((p) => isProductPubliclyVisible(p, sellers)),
    [products, sellers]
  );

  const featuredProducts = useMemo(
    () => activeProducts.filter((p) => p.featured).slice(0, 8),
    [activeProducts]
  );

  const trendingProducts = useMemo(
    () => activeProducts.filter((p) => p.isTrending).slice(0, 4),
    [activeProducts]
  );

  const newArrivals = useMemo(
    () => activeProducts.filter((p) => p.isNewArrival).slice(0, 4),
    [activeProducts]
  );

  const bestSellers = useMemo(
    () => activeProducts.filter((p) => p.isBestSeller).slice(0, 4),
    [activeProducts]
  );

  const goldSellerProducts = useMemo(
    () => activeProducts.filter((p) => p.isGoldSeller).slice(0, 4),
    [activeProducts]
  );

  const sportswearProducts = useMemo(
    () =>
      activeProducts
        .filter((p) => ['football', 'sportswear', 'activewear', 'tracksuits'].includes(p.category))
        .slice(0, 4),
    [activeProducts]
  );

  const wholesaleProducts = useMemo(
    () =>
      activeProducts
        .filter((p) => ['custom', 'hoodies', 'tracksuits'].includes(p.category))
        .slice(0, 4),
    [activeProducts]
  );

  const specialOfferProducts = useMemo(
    () =>
      activeProducts
        .filter((p) => typeof p.salePrice === 'number' && p.salePrice > 0 && p.salePrice < p.price)
        .slice(0, 4),
    [activeProducts]
  );

  const recentlyViewedProducts = useMemo(
    () =>
      recentlyViewed
        .map((id) => activeProducts.find((p) => p.id === id))
        .filter((p): p is NonNullable<typeof p> => Boolean(p))
        .slice(0, 4),
    [recentlyViewed, activeProducts]
  );

  const categoryPreviews = useMemo(() => {
    return CATEGORIES.map((cat) => {
      const sample = activeProducts.find((p) => p.category === cat.id);
      return {
        ...cat,
        previewImage: sample?.image || STUDIO_MEDIA.heroApparel,
        count: activeProducts.filter((p) => p.category === cat.id).length,
      };
    });
  }, [activeProducts]);

  return (
    <div className="bg-white">
      <SEO
        title={
          settings.seoDefaultTitle ||
          'W LORD MARKET — Custom Sportswear Manufacturer & Wholesale Apparel Marketplace'
        }
        description={
          settings.seoDefaultDescription ||
          'Shop factory-direct hoodies, graphic t-shirts, tracksuits, leather jackets, custom football jerseys, and wholesale sportswear crafted in Sialkot, Pakistan for USA, UK, Europe & worldwide.'
        }
        keywords="Custom Sportswear Manufacturer, Wholesale Hoodies, Custom Football Jerseys, Tracksuit Manufacturer, Sportswear Supplier, Leather Jackets, Custom T-Shirts, Clothing Manufacturer Pakistan, Wholesale Clothing"
        canonicalPath="/"
        schemaJson={{
          '@context': 'https://schema.org',
          '@type': 'Organization',
          name: 'W LORD MARKET',
          url: 'https://www.wlordmarket.com',
          address: {
            '@type': 'PostalAddress',
            addressLocality: 'Sialkot',
            addressCountry: 'PK',
          },
        }}
      />

      {/* Editorial Hero */}
      <section className="relative bg-[#0D0F12] text-white overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 py-12 md:py-20 grid lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 z-10">
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#60A5FA] mb-4">
              {t.heroEyebrow}
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold uppercase tracking-tight leading-[0.98] mb-5">
              {settings.heroHeadline}
            </h1>
            <p className="text-sm sm:text-base text-gray-300 leading-relaxed max-w-xl mb-8">
              W LORD MARKET connects international buyers directly with export-grade Sialkot manufacturing hubs—featuring Salman Sports SKT, Salman FKT, and Arslan Sports—for streetwear fleece, full-grain leather jackets, and custom match kits.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                to="/products"
                className="inline-flex items-center gap-2 bg-[#1D4ED8] hover:bg-blue-600 text-white px-7 py-3.5 text-xs font-bold uppercase tracking-widest transition-colors"
              >
                <span>{t.heroCtaShop}</span>
                <ArrowRight size={15} />
              </Link>
              <Link
                to="/wholesale"
                className="inline-flex items-center gap-2 border border-white/30 hover:border-white text-white px-7 py-3.5 text-xs font-bold uppercase tracking-widest transition-colors"
              >
                <span>{t.heroCtaCustom}</span>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative aspect-[16/10] border border-white/15 overflow-hidden bg-[#181B20]">
              <ProductImage
                src={STUDIO_MEDIA.heroApparel}
                alt="W LORD MARKET Apparel Collection"
                loading="eager"
                className="w-full h-full object-cover"
              />
              <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-5 flex items-end justify-between gap-4">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-[#60A5FA] block">
                    Export Standard · Sialkot
                  </span>
                  <span className="text-sm font-semibold text-white">
                    Hoodies from {formatPrice(45)} · Leatherwear from {formatPrice(120)}
                  </span>
                </div>
                <Link
                  to="/products?category=jackets"
                  className="text-xs font-bold uppercase tracking-wider text-white underline underline-offset-4 shrink-0"
                >
                  Shop Outerwear
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Value & Free Shipping Strip */}
      <section className="bg-[#F8F9FA] border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 py-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div className="flex items-center gap-3">
            <Truck size={18} className="text-[#1D4ED8] shrink-0" />
            <div>
              <div className="font-bold uppercase tracking-wider text-[#0D0F12]">
                Free Shipping Over {formatPrice(settings.freeShippingThreshold)}
              </div>
              <div className="text-gray-500">Tracked DHL &amp; FedEx Worldwide</div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Factory size={18} className="text-[#1D4ED8] shrink-0" />
            <div>
              <div className="font-bold uppercase tracking-wider text-[#0D0F12]">
                Sialkot Factory Direct
              </div>
              <div className="text-gray-500">Salman Sports SKT · Salman FKT · Arslan</div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <ShieldCheck size={18} className="text-[#1D4ED8] shrink-0" />
            <div>
              <div className="font-bold uppercase tracking-wider text-[#0D0F12]">
                Admin-Reviewed Orders
              </div>
              <div className="text-gray-500">Verified stock before payment invoice</div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Globe size={18} className="text-[#1D4ED8] shrink-0" />
            <div>
              <div className="font-bold uppercase tracking-wider text-[#0D0F12]">
                USA, UK, Europe &amp; MENA
              </div>
              <div className="text-gray-500">Retail orders &amp; bulk custom packs</div>
            </div>
          </div>
        </div>
      </section>

      {settings.campaignBannerText && (
        <section className="bg-[#1D4ED8] text-white px-4 py-3 border-b border-blue-800">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="font-bold uppercase tracking-wider">
              {settings.campaignBannerText}
            </span>
            <div className="flex items-center gap-4 font-bold uppercase tracking-wider">
              <Link to="/campaigns" className="underline underline-offset-4 hover:text-blue-100">
                Explore Campaigns
              </Link>
              <Link to="/wholesale" className="underline underline-offset-4 hover:text-blue-100">
                Wholesale Desk →
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* Categories Grid */}
      <section className="max-w-7xl mx-auto px-4 py-14">
        <div className="flex items-end justify-between mb-8 pb-3 border-b border-gray-200">
          <div>
            <h2 className="font-display text-3xl font-extrabold uppercase tracking-tight">
              {t.shopByCategory}
            </h2>
            <p className="text-xs text-gray-500 mt-1">
              Streetwear, leather outerwear, football kits, and club uniforms
            </p>
          </div>
          <Link
            to="/products"
            className="text-xs font-bold uppercase tracking-widest text-[#1D4ED8] hover:underline flex items-center gap-1"
          >
            <span>{t.viewAll}</span>
            <ArrowRight size={13} />
          </Link>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {categoryPreviews.map((cat) => (
            <Link
              key={cat.id}
              to={`/products?category=${cat.id}`}
              className="group border border-gray-200 hover:border-[#0D0F12] bg-white transition-colors"
            >
              <div className="aspect-[4/3] bg-[#F3F4F6] overflow-hidden">
                <ProductImage
                  src={cat.previewImage}
                  alt={cat.label}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              </div>
              <div className="p-3.5 flex items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-bold uppercase tracking-tight text-[#0D0F12]">
                    {cat.label}
                  </div>
                  <div className="text-[11px] text-gray-500 line-clamp-1">
                    {cat.description}
                  </div>
                </div>
                <ArrowRight
                  size={15}
                  className="text-gray-400 group-hover:text-[#1D4ED8] shrink-0"
                />
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured Products */}
      {sec.featured && featuredProducts.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 py-10">
          <div className="flex items-end justify-between mb-8 pb-3 border-b border-gray-200">
            <h2 className="font-display text-3xl font-extrabold uppercase tracking-tight">
              {t.featuredProducts}
            </h2>
            <Link
              to="/products"
              className="text-xs font-bold uppercase tracking-widest text-[#1D4ED8] hover:underline"
            >
              {t.viewAll}
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {featuredProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Gold Seller Showcase */}
      {sec.goldSellers && goldSellerProducts.length > 0 && (
        <section className="bg-[#0D0F12] text-white py-14 px-4 my-10">
          <div className="max-w-7xl mx-auto">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8 pb-4 border-b border-white/15">
              <div>
                <div className="flex items-center gap-2 text-[#FBBF24] text-xs font-bold uppercase tracking-widest mb-1">
                  <Award size={15} />
                  <span>Verified Flagship Tier</span>
                </div>
                <h2 className="font-display text-3xl font-extrabold uppercase tracking-tight">
                  {t.goldSellerSection}
                </h2>
                <p className="text-xs text-gray-400 mt-1">{t.goldSellerSub}</p>
              </div>
              <Link
                to="/seller-ranking"
                className="text-xs font-bold uppercase tracking-widest text-[#FBBF24] hover:underline"
              >
                Explore Verified Sellers →
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {goldSellerProducts.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Configurable Sales Collections */}
      <section className="max-w-7xl mx-auto px-4 py-10 space-y-14">
        {sec.trending && trendingProducts.length > 0 && (
          <div>
            <div className="flex items-end justify-between mb-6 pb-3 border-b border-gray-200">
              <h2 className="font-display text-3xl font-extrabold uppercase tracking-tight">
                {t.trendingProducts}
              </h2>
              <Link
                to="/products?sort=rating"
                className="text-xs font-bold uppercase tracking-widest text-[#1D4ED8]"
              >
                {t.viewAll}
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {trendingProducts.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </div>
        )}

        {sec.newArrivals && newArrivals.length > 0 && (
          <div>
            <div className="flex items-end justify-between mb-6 pb-3 border-b border-gray-200">
              <h2 className="font-display text-3xl font-extrabold uppercase tracking-tight">
                {t.newArrivals}
              </h2>
              <Link
                to="/products?sort=newest"
                className="text-xs font-bold uppercase tracking-widest text-[#1D4ED8]"
              >
                {t.viewAll}
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {newArrivals.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </div>
        )}

        {sec.bestSellers && bestSellers.length > 0 && (
          <div>
            <div className="flex items-end justify-between mb-6 pb-3 border-b border-gray-200">
              <h2 className="font-display text-3xl font-extrabold uppercase tracking-tight">
                {t.bestSellers}
              </h2>
              <Link
                to="/products"
                className="text-xs font-bold uppercase tracking-widest text-[#1D4ED8]"
              >
                {t.viewAll}
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {bestSellers.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </div>
        )}

        {sec.sportswear && sportswearProducts.length > 0 && (
          <div>
            <div className="flex items-end justify-between mb-6 pb-3 border-b border-gray-200">
              <div>
                <h2 className="font-display text-3xl font-extrabold uppercase tracking-tight">
                  Sportswear &amp; Teamwear Collection
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Match jerseys, tracksuits, and training gear from Salman Sports SKT &amp; Arslan Sports
                </p>
              </div>
              <Link
                to="/products?category=sportswear"
                className="text-xs font-bold uppercase tracking-widest text-[#1D4ED8]"
              >
                {t.viewAll}
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {sportswearProducts.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </div>
        )}

        {sec.wholesale && wholesaleProducts.length > 0 && (
          <div>
            <div className="flex items-end justify-between mb-6 pb-3 border-b border-gray-200">
              <div>
                <h2 className="font-display text-3xl font-extrabold uppercase tracking-tight">
                  Wholesale &amp; Custom-Ready Apparel
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Private-label hoodies, blank fleece, and club kits ready for custom export quotes
                </p>
              </div>
              <Link
                to="/wholesale-orders"
                className="text-xs font-bold uppercase tracking-widest text-[#1D4ED8]"
              >
                Wholesale Orders →
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {wholesaleProducts.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </div>
        )}

        {sec.specialOffers && specialOfferProducts.length > 0 && (
          <div>
            <div className="flex items-end justify-between mb-6 pb-3 border-b border-gray-200">
              <div>
                <h2 className="font-display text-3xl font-extrabold uppercase tracking-tight">
                  Special Markdown Offers
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Discounted factory-direct items priced below regular MSRP
                </p>
              </div>
              <Link
                to="/products?offer=sale"
                className="text-xs font-bold uppercase tracking-widest text-[#1D4ED8]"
              >
                {t.viewAll}
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {specialOfferProducts.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </div>
        )}

        {recentlyViewedProducts.length > 0 && (
          <div>
            <div className="flex items-end justify-between mb-6 pb-3 border-b border-gray-200">
              <h2 className="font-display text-2xl font-extrabold uppercase tracking-tight">
                Recently Viewed Items
              </h2>
              <Link
                to="/account"
                className="text-xs font-bold uppercase tracking-widest text-[#1D4ED8]"
              >
                Account &amp; Wishlist →
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {recentlyViewedProducts.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Manufacturing & Wholesale Section */}
      {sec.customManufacturing && (
        <section className="bg-[#F8F9FA] border-y border-gray-200 py-14 px-4 mt-8">
          <div className="max-w-7xl mx-auto grid lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6">
              <div className="aspect-[16/10] border border-gray-200 overflow-hidden bg-white">
                <ProductImage
                  src={STUDIO_MEDIA.sialkotFactory}
                  alt="W LORD MARKET Sialkot Manufacturing Workshop"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
            <div className="lg:col-span-6">
              <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#1D4ED8] block mb-2">
                Direct From Sialkot, Pakistan
              </span>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-tight mb-4">
                {t.manufacturingTitle}
              </h2>
              <p className="text-sm text-gray-600 leading-relaxed mb-6">
                {t.manufacturingSub}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-7">
                {[
                  { name: 'Salman Sports SKT', role: 'Sublimation & Teamwear' },
                  { name: 'Salman FKT', role: 'Leather & Heavy Outerwear' },
                  { name: 'Arslan Sports', role: 'Club Kits & Training Gear' },
                ].map((partner) => (
                  <div
                    key={partner.name}
                    className="bg-white border border-gray-200 p-3.5"
                  >
                    <div className="text-xs font-bold uppercase text-[#0D0F12]">
                      {partner.name}
                    </div>
                    <div className="text-[11px] text-gray-500 mt-0.5">{partner.role}</div>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap gap-3">
                <Link
                  to="/custom-manufacturing"
                  className="bg-[#0D0F12] hover:bg-[#1D4ED8] text-white px-6 py-3 text-xs font-bold uppercase tracking-widest transition-colors"
                >
                  Custom Manufacturing Studio
                </Link>
                <Link
                  to="/wholesale-orders"
                  className="border border-[#0D0F12] hover:bg-[#0D0F12] hover:text-white text-[#0D0F12] px-6 py-3 text-xs font-bold uppercase tracking-widest transition-colors"
                >
                  Bulk Wholesale Orders
                </Link>
                <Link
                  to="/request-sample"
                  className="border border-gray-300 hover:border-[#0D0F12] text-[#0D0F12] px-6 py-3 text-xs font-bold uppercase tracking-widest transition-colors"
                >
                  Request Sample
                </Link>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* International Shipping & Customer Trust */}
      {sec.internationalShipping && (
        <section className="max-w-7xl mx-auto px-4 py-14">
          <div className="grid md:grid-cols-2 gap-10">
            <div className="border border-gray-200 p-7">
              <h3 className="font-display text-2xl font-extrabold uppercase tracking-tight mb-3">
                {t.shippingInfoTitle}
              </h3>
              <p className="text-sm text-gray-600 leading-relaxed mb-5">
                Every order ships from our Sialkot export logistics desk via insured international air courier to the United States, United Kingdom, Germany, France, Italy, Spain, Netherlands, Europe, and worldwide. Orders over{' '}
                <span className="font-mono-num font-bold text-[#0D0F12]">
                  {formatPrice(settings.freeShippingThreshold)}
                </span>{' '}
                qualify for Free International Shipping; smaller orders carry a flat{' '}
                <span className="font-mono-num font-bold text-[#0D0F12]">
                  {formatPrice(settings.standardShippingFee)}
                </span>{' '}
                dispatch rate.
              </p>
              <Link
                to="/shipping-policy"
                className="text-xs font-bold uppercase tracking-widest text-[#1D4ED8] hover:underline"
              >
                Read Shipping Policy →
              </Link>
            </div>

            <div className="border border-gray-200 p-7">
              <h3 className="font-display text-2xl font-extrabold uppercase tracking-tight mb-3">
                {t.customerTrustTitle}
              </h3>
              <ul className="space-y-2.5 text-sm text-gray-700">
                <li>• Clear GSM fabric specifications and US/UK/EU size references.</li>
                <li>• Transparent USD default pricing with multi-currency estimator.</li>
                <li>• Manual Admin verification ensures inventory and custom sizing accuracy before invoicing.</li>
                <li>• Real-time Order ID tracking and private customer account order history.</li>
              </ul>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};

export default Home;
