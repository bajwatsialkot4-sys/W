import React, { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Award, MapPin, ShieldCheck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import ProductCard from '../components/ProductCard';
import SEO from '../components/SEO';

export const SellerStorefront: React.FC = () => {
  const { showName } = useParams<{ showName: string }>();
  const { sellers, products } = useStore();

  const seller = useMemo(
    () =>
      sellers.find(
        (s) =>
          s.showName.toLowerCase() === (showName || '').toLowerCase() ||
          s.id.toLowerCase() === (showName || '').toLowerCase()
      ),
    [sellers, showName]
  );

  const sellerProducts = useMemo(() => {
    if (!seller) return [];
    return products.filter(
      (p) => p.sellerId === seller.id && p.status === 'active'
    );
  }, [products, seller]);

  if (!seller || seller.status !== 'active') {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="font-display text-3xl font-extrabold uppercase mb-3">
          Storefront Not Found
        </h1>
        <p className="text-sm text-gray-600 mb-6">
          This seller storefront is either pending review or does not exist.
        </p>
        <Link
          to="/products"
          className="inline-block bg-[#0D0F12] text-white px-6 py-3 text-xs font-bold uppercase tracking-widest"
        >
          Explore Main Catalog
        </Link>
      </div>
    );
  }

  return (
    <div className="bg-[#F8F9FA] min-h-screen py-10 px-4">
      <SEO
        title={`${seller.shopName} — W LORD MARKET Verified Seller`}
        description={`Shop factory-direct apparel and sportswear from ${seller.shopName} (${seller.businessType || 'Manufacturer'}) in ${seller.city || 'Sialkot'}, ${seller.country || 'Pakistan'}.`}
        canonicalPath={`/seller/${seller.showName}`}
        schemaJson={{
          '@context': 'https://schema.org',
          '@type': 'Store',
          name: seller.shopName,
          url: `https://www.wlordmarket.com/#/seller/${seller.showName}`,
          address: {
            '@type': 'PostalAddress',
            addressLocality: seller.city || 'Sialkot',
            addressCountry: seller.country || 'Pakistan',
          },
        }}
      />
      <div className="max-w-7xl mx-auto space-y-8">
        <div className="bg-[#0D0F12] text-white p-8 flex flex-wrap items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 mb-2">
              {seller.isGoldSeller ? (
                <span className="inline-flex items-center gap-1 text-[#FBBF24] text-xs font-bold uppercase tracking-widest">
                  <Award size={14} /> Gold Seller Storefront
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[#60A5FA] text-xs font-bold uppercase tracking-widest">
                  <ShieldCheck size={14} /> Verified Marketplace Seller
                </span>
              )}
            </div>
            <h1 className="font-display text-4xl font-extrabold uppercase tracking-tight">
              {seller.shopName}
            </h1>
            <div className="flex items-center gap-4 text-xs text-gray-300 mt-2">
              <span>{seller.businessType}</span>
              <span className="flex items-center gap-1">
                <MapPin size={13} />
                {seller.city}, {seller.country}
              </span>
            </div>
          </div>

          <div className="font-mono-num text-sm bg-white/10 px-4 py-2.5">
            {sellerProducts.length} Active Listings
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {sellerProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </div>
    </div>
  );
};

export default SellerStorefront;
