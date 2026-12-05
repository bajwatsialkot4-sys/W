import React from 'react';
import { Link } from 'react-router-dom';
import { Award, MapPin, ShieldCheck, Store } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  getEffectiveCommissionRate,
  getSellerTierLabel,
  isProductPubliclyVisible,
} from '../services/commissionUtils';
import {
  isSellerVerifiedPublicly,
  resolveSellerVerificationLevel,
} from '../services/securityUtils';
import SEO from '../components/SEO';

export const SellerRanking: React.FC = () => {
  const { sellers, products, settings } = useStore();
  const activeSellers = sellers.filter((s) => s.status === 'active');

  return (
    <div className="bg-[#F8F9FA] min-h-screen py-12 px-4">
      <SEO
        title="Verified Sportswear & Apparel Manufacturers — W LORD MARKET"
        description="Explore verified Sialkot apparel manufacturers, wholesale suppliers, and Gold Seller storefronts including Salman Sports SKT, Salman FKT, and Arslan Sports on W LORD MARKET."
        canonicalPath="/seller-ranking"
      />
      <div className="max-w-7xl mx-auto space-y-10">
        <div className="bg-[#0D0F12] text-white p-8 md:p-12 flex flex-wrap items-end justify-between gap-6">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-[#FBBF24] mb-2">
              Global Seller Network · Sialkot &amp; International Manufacturers
            </div>
            <h1 className="font-display text-4xl sm:text-5xl font-extrabold uppercase tracking-tight mb-3">
              Verified Manufacturers &amp; Sellers
            </h1>
            <p className="text-sm text-gray-300 max-w-2xl">
              Every storefront on W LORD MARKET is vetted by Administration. Explore our founding Sialkot workshops alongside verified international clothing manufacturers, wholesalers, and sportswear suppliers.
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
              title: 'New Seller Tier',
              fee: `${settings.commissionRates.standard}% Platform Commission`,
              desc: 'Starting tier for newly approved brands, suppliers, and workshops with full storefront & order routing.',
            },
            {
              title: 'Standard Seller Tier',
              fee: `${settings.commissionRates.seller}% Platform Commission`,
              desc: 'Established export sellers demonstrating reliable dispatch, accurate inventory, and strong buyer ratings.',
            },
            {
              title: 'Gold Seller Tier',
              fee: `${settings.commissionRates.gold}% Platform Commission (5%–8%)`,
              desc: 'Flagship verified manufacturers featuring Gold badge placement and priority marketplace showcase.',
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
              (p) => p.sellerId === seller.id && isProductPubliclyVisible(p, sellers)
            ).length;
            const rate = getEffectiveCommissionRate(seller, settings.commissionRates);
            return (
              <div
                key={seller.id}
                className="bg-white border border-gray-200 p-6 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="font-mono-num text-xs font-bold text-gray-400">
                      RANK #{seller.rank || index + 1}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {isSellerVerifiedPublicly(seller) ? (
                        <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-1 text-[10px] font-bold uppercase tracking-widest">
                          <ShieldCheck size={12} /> Verified Seller
                        </span>
                      ) : (
                        <span className="bg-amber-50 text-amber-800 border border-amber-200 px-2 py-1 text-[10px] font-bold uppercase tracking-widest">
                          {resolveSellerVerificationLevel(seller)}
                        </span>
                      )}
                      {seller.isGoldSeller ? (
                        <span className="inline-flex items-center gap-1 bg-[#0D0F12] text-[#FBBF24] px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest">
                          <Award size={12} /> Gold Seller
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 bg-gray-100 text-gray-700 px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest">
                          {getSellerTierLabel(seller.tier)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h3 className="font-display text-2xl font-extrabold uppercase tracking-tight">
                        {seller.shopName}
                      </h3>
                      <p className="text-xs text-gray-500 mt-0.5">
                        {seller.businessType || 'Apparel Manufacturer'}
                        {seller.businessExperience ? ` · ${seller.businessExperience}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-gray-600 mt-2">
                    <span className="flex items-center gap-1.5">
                      <MapPin size={13} />
                      {seller.city || 'Sialkot'}, {seller.country || 'Pakistan'}
                    </span>
                    {seller.customManufacturingOffered && (
                      <span className="font-semibold text-[#1D4ED8]">
                        Custom / Wholesale {seller.minOrderQtyDefault ? `(MOQ ${seller.minOrderQtyDefault}+)` : ''}
                      </span>
                    )}
                  </div>

                  {seller.description && (
                    <p className="text-xs text-gray-600 mt-2 line-clamp-2 leading-relaxed">
                      {seller.description}
                    </p>
                  )}
                </div>

                <div className="pt-4 border-t border-gray-100 flex items-center justify-between gap-3">
                  <div className="text-xs font-semibold text-gray-700 font-mono-num">
                    {count} Approved Products · Tier Rate {rate}%
                  </div>
                  <Link
                    to={`/seller/${seller.showName}`}
                    className="inline-flex items-center gap-1.5 bg-[#0D0F12] hover:bg-[#1D4ED8] text-white px-4 py-2.5 text-xs font-bold uppercase tracking-wider"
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
