import React from 'react';
import { Link } from 'react-router-dom';
import { Award, MapPin, ShieldCheck, Store } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import SEO from '../components/SEO';

export const SellerRanking: React.FC = () => {
  const { sellers, products, settings } = useStore();
  const activeSellers = sellers.filter((s) => s.status === 'active');

  return (
    <div className="bg-[#F8F9FA] min-h-screen py-12 px-4">
      <SEO
        title="Verified Sportswear & Apparel Manufacturers — W LORD MARKET"
        description="Explore verified Sialkot apparel manufacturers and Gold Seller storefronts including Salman Sports SKT, Salman FKT, and Arslan Sports on W LORD MARKET."
        canonicalPath="/seller-ranking"
      />
      <div className="max-w-7xl mx-auto space-y-10">
        <div className="bg-[#0D0F12] text-white p-8 md:p-12 flex flex-wrap items-end justify-between gap-6">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-[#FBBF24] mb-2">
              Sialkot Partner Network &amp; Independent Sellers
            </div>
            <h1 className="font-display text-4xl sm:text-5xl font-extrabold uppercase tracking-tight mb-3">
              Verified Manufacturers &amp; Sellers
            </h1>
            <p className="text-sm text-gray-300 max-w-2xl">
              Every storefront on W LORD MARKET is vetted by Administration. Explore our founding Sialkot workshops alongside verified partner labels.
            </p>
          </div>
          <Link
            to="/become-a-seller"
            className="bg-[#1D4ED8] hover:bg-blue-600 text-white px-5 py-3 text-xs font-bold uppercase tracking-widest shrink-0"
          >
            Become a Seller →
          </Link>
        </div>

        {/* Tier Structure */}
        <div className="grid md:grid-cols-3 gap-5">
          {[
            {
              title: 'Standard Seller Tier',
              fee: `${settings.commissionRates.standard}% Platform Commission`,
              desc: 'Starting tier for newly approved brands and workshops with full storefront & order routing.',
            },
            {
              title: 'Verified Seller Tier',
              fee: `${settings.commissionRates.seller}% Platform Commission`,
              desc: 'Established export sellers demonstrating reliable dispatch and strong buyer ratings.',
            },
            {
              title: 'Gold Seller Tier',
              fee: `${settings.commissionRates.gold}% Platform Commission`,
              desc: 'Flagship Sialkot manufacturers featuring Gold badge placement and homepage showcase.',
            },
          ].map((tier) => (
            <div key={tier.title} className="bg-white border border-gray-200 p-6">
              <div className="text-xs font-bold uppercase tracking-widest text-[#1D4ED8] mb-1">
                {tier.fee}
              </div>
              <h2 className="font-display text-2xl font-extrabold uppercase mb-2">
                {tier.title}
              </h2>
              <p className="text-xs text-gray-600 leading-relaxed">{tier.desc}</p>
            </div>
          ))}
        </div>

        {/* Sellers Directory */}
        <div className="grid md:grid-cols-2 gap-6">
          {activeSellers.map((seller, index) => {
            const count = products.filter(
              (p) => p.sellerId === seller.id && p.status === 'active'
            ).length;
            return (
              <div
                key={seller.id}
                className="bg-white border border-gray-200 p-6 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="font-mono-num text-xs font-bold text-gray-400">
                      RANK #{index + 1}
                    </span>
                    {seller.isGoldSeller ? (
                      <span className="inline-flex items-center gap-1 bg-[#0D0F12] text-[#FBBF24] px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest">
                        <Award size={12} /> Gold Seller
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 bg-gray-100 text-gray-700 px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest">
                        <ShieldCheck size={12} /> Verified {seller.tier}
                      </span>
                    )}
                  </div>

                  <h3 className="font-display text-2xl font-extrabold uppercase tracking-tight">
                    {seller.shopName}
                  </h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    {seller.businessType || 'Apparel Manufacturer'}
                  </p>
                  <div className="flex items-center gap-1.5 text-xs text-gray-600 mt-2">
                    <MapPin size={13} />
                    <span>
                      {seller.city || 'Sialkot'}, {seller.country || 'Pakistan'}
                    </span>
                  </div>
                </div>

                <div className="pt-4 border-t border-gray-100 flex items-center justify-between">
                  <span className="text-xs font-semibold text-gray-700">
                    {count} Active Products
                  </span>
                  <Link
                    to={`/seller/${seller.showName}`}
                    className="inline-flex items-center gap-1.5 bg-[#0D0F12] hover:bg-[#1D4ED8] text-white px-4 py-2 text-xs font-bold uppercase tracking-wider"
                  >
                    <Store size={13} />
                    <span>Visit Storefront</span>
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default SellerRanking;
