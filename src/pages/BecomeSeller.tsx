import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  DollarSign,
  Globe,
  Package,
  ShieldCheck,
  Store,
  Upload,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import SEO from '../components/SEO';

export const BecomeSeller: React.FC = () => {
  const { settings, sellers } = useStore();
  const activeCount = sellers.filter((s) => s.status === 'active').length;

  return (
    <div className="bg-[#F8F9FA] min-h-screen">
      <SEO
        title="Become a Seller — W LORD MARKET"
        description="Sell clothing, leatherwear, and custom sportswear globally on W LORD MARKET. Register your workshop or apparel label, manage products, track commission, and fulfill international orders."
        keywords="Clothing Manufacturer Pakistan, Sportswear Supplier, Sell Clothing Online, W LORD MARKET Seller Portal, Gold Seller Marketplace"
        canonicalPath="/become-a-seller"
      />

      {/* Hero */}
      <section className="bg-[#0D0F12] text-white py-12 md:py-16 px-4 border-b border-white/10">
        <div className="max-w-7xl mx-auto flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="max-w-2xl space-y-4">
            <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#FBBF24] block">
              Global Seller Acquisition · Sialkot &amp; Worldwide Brands
            </span>
            <h1 className="font-display text-4xl sm:text-5xl font-extrabold uppercase tracking-tight leading-none">
              Sell Your Apparel &amp; Sportswear on W LORD MARKET
            </h1>
            <p className="text-sm sm:text-base text-gray-300 leading-relaxed">
              Launch an approved storefront on W LORD MARKET to showcase hoodies, leather jackets, tracksuits, and custom team kits to retail and wholesale buyers across the USA, UK, Europe, and beyond.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                to="/register-seller"
                className="inline-flex items-center gap-2 bg-[#1D4ED8] hover:bg-blue-600 text-white px-6 py-3.5 text-xs font-bold uppercase tracking-widest transition-colors"
              >
                <span>Register Seller Store</span>
                <ArrowRight size={15} />
              </Link>
              <Link
                to="/seller-login"
                className="inline-flex items-center gap-2 border border-white/30 hover:border-white text-white px-6 py-3.5 text-xs font-bold uppercase tracking-widest transition-colors"
              >
                <span>Seller Dashboard Login</span>
              </Link>
            </div>
          </div>

          <div className="bg-white/5 border border-white/15 p-6 max-w-sm w-full space-y-3 text-xs">
            <div className="font-bold uppercase tracking-widest text-[#60A5FA]">
              Marketplace Summary
            </div>
            <div className="flex justify-between border-b border-white/10 pb-2">
              <span className="text-gray-300">Active Approved Stores</span>
              <span className="font-mono-num font-bold text-white">{activeCount}</span>
            </div>
            <div className="flex justify-between border-b border-white/10 pb-2">
              <span className="text-gray-300">Default Pricing Currency</span>
              <span className="font-mono-num font-bold text-white">USD ($)</span>
            </div>
            <div className="flex justify-between border-b border-white/10 pb-2">
              <span className="text-gray-300">Commission Range</span>
              <span className="font-mono-num font-bold text-white">
                {settings.commissionRates.standard}% – {settings.commissionRates.gold}%
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-300">Application Review</span>
              <span className="font-bold text-emerald-400">Admin Verified</span>
            </div>
          </div>
        </div>
      </section>

      {/* Onboarding Steps */}
      <section className="max-w-7xl mx-auto px-4 py-12 space-y-12">
        <div>
          <h2 className="font-display text-3xl font-extrabold uppercase tracking-tight mb-6">
            How Selling on W LORD MARKET Works
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                step: '01',
                icon: Store,
                title: 'Register & Verify',
                desc: 'Sign in with Google and submit your manufacturer, wholesaler, or brand profile including country, categories, and optional documents.',
              },
              {
                step: '02',
                icon: ShieldCheck,
                title: 'Admin Review & Approval',
                desc: 'New applications enter Pending review. Once approved by an Administrator, your storefront becomes active across the global marketplace.',
              },
              {
                step: '03',
                icon: Upload,
                title: 'Upload Products & Wholesale MOQ',
                desc: 'Publish retail and wholesale USD pricing, MOQ tiers, size variants, custom manufacturing notes, and live inventory counts.',
              },
              {
                step: '04',
                icon: Package,
                title: 'Fulfill & Track Earnings',
                desc: 'Confirm preparation on authorized order splits, track fulfillment, and monitor gross sales minus transparent platform commission and refunds.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.step} className="bg-white border border-gray-200 p-6 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono-num text-xs font-bold text-[#1D4ED8]">
                      STEP {item.step}
                    </span>
                    <Icon size={18} className="text-[#0D0F12]" />
                  </div>
                  <h3 className="font-display text-xl font-extrabold uppercase tracking-tight">
                    {item.title}
                  </h3>
                  <p className="text-xs text-gray-600 leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Commission & Gold Seller Program */}
        <div className="grid lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 bg-white border border-gray-200 p-6 sm:p-8 space-y-5">
            <div className="flex items-center gap-2 text-[#1D4ED8] text-xs font-bold uppercase tracking-widest">
              <DollarSign size={15} />
              <span>Commission &amp; Payout Calculation</span>
            </div>
            <h2 className="font-display text-3xl font-extrabold uppercase tracking-tight">
              Transparent Marketplace Tiers
            </h2>
            <p className="text-xs text-gray-600 leading-relaxed">
              Your seller dashboard automatically computes net earnings on every order split (Gross Sales − Refund Adjustments − Commission Rate = Net Seller Earnings) and tracks pending and paid settlements recorded by Admin.
            </p>

            <div className="grid sm:grid-cols-3 gap-4">
              {[
                {
                  name: 'New Seller',
                  rate: `${settings.commissionRates.standard}%`,
                  note: 'Starting tier for newly approved storefronts with full product, MOQ & order tools.',
                },
                {
                  name: 'Standard Seller',
                  rate: `${settings.commissionRates.seller}%`,
                  note: 'Established manufacturers and wholesalers maintaining verified dispatch quality.',
                },
                {
                  name: 'Gold Seller',
                  rate: `${settings.commissionRates.gold}%`,
                  note: 'Flagship manufacturers (5%–8% tier) with Gold badge and priority storefront showcase.',
                },
              ].map((tier) => (
                <div key={tier.name} className="border border-gray-200 p-4 bg-[#F8F9FA]">
                  <div className="font-mono-num text-2xl font-extrabold text-[#0D0F12]">
                    {tier.rate}
                  </div>
                  <div className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8] mt-1">
                    {tier.name}
                  </div>
                  <p className="text-[11px] text-gray-600 mt-2 leading-relaxed">{tier.note}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 bg-[#0D0F12] text-white p-6 sm:p-8 space-y-4">
            <div className="flex items-center gap-2 text-[#FBBF24] text-xs font-bold uppercase tracking-widest">
              <Award size={16} />
              <span>Gold Seller Program</span>
            </div>
            <h3 className="font-display text-2xl font-extrabold uppercase tracking-tight">
              Flagship Export Visibility
            </h3>
            <ul className="space-y-2.5 text-xs text-gray-300">
              <li className="flex items-start gap-2">
                <CheckCircle2 size={14} className="text-[#FBBF24] shrink-0 mt-0.5" />
                <span>Featured {settings.commissionRates.gold}% Gold tier commission (5%–8% admin-configurable).</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 size={14} className="text-[#FBBF24] shrink-0 mt-0.5" />
                <span>Gold Seller highlight badge on product cards, storefronts, and ranking directory.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 size={14} className="text-[#FBBF24] shrink-0 mt-0.5" />
                <span>Eligible for featured homepage Gold Seller showcase and direct wholesale quote routing.</span>
              </li>
              <li className="flex items-start gap-2">
                <Globe size={14} className="text-[#60A5FA] shrink-0 mt-0.5" />
                <span>Direct exposure to US, UK, and European wholesale &amp; retail buyers.</span>
              </li>
            </ul>

            <div className="pt-3 flex flex-wrap gap-3">
              <Link
                to="/register-seller"
                className="bg-[#FBBF24] text-[#0D0F12] hover:bg-amber-300 px-5 py-3 text-xs font-bold uppercase tracking-widest"
              >
                Start Seller Application
              </Link>
              <Link
                to="/seller-ranking"
                className="border border-white/30 text-white hover:border-white px-5 py-3 text-xs font-bold uppercase tracking-widest"
              >
                View Seller Rankings
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default BecomeSeller;
