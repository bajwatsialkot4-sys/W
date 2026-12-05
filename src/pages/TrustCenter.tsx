import React from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  CreditCard,
  FileText,
  HelpCircle,
  Lock,
  Mail,
  MapPin,
  MessageCircle,
  PackageCheck,
  RefreshCw,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { FAQ_ITEMS } from '../data/catalog';
import { DEFAULT_TRUST_PAGES, SELLER_VERIFICATION_LEVELS } from '../services/securityUtils';
import SEO from '../components/SEO';

export const TrustCenter: React.FC = () => {
  const { settings, formatPrice } = useStore();
  const trust = {
    ...DEFAULT_TRUST_PAGES,
    ...(settings.trustPages || {}),
  };

  return (
    <div className="bg-[#F8F9FA] min-h-screen py-10 px-4">
      <SEO
        title="Customer Trust Center, Buyer Protection & Policies — W LORD MARKET"
        description="Read W LORD MARKET buyer protection policies, payment verification explainer, shipping & return rules, privacy standards, and seller verification stages."
        canonicalPath="/trust-center"
        breadcrumbs={[
          { name: 'Home', path: '/' },
          { name: 'Customer Trust Center', path: '/trust-center' },
        ]}
      />

      <div className="max-w-6xl mx-auto space-y-8">
        {/* Hero */}
        <section className="bg-[#0D0F12] text-white p-7 sm:p-10 space-y-4">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-emerald-400">
            <ShieldCheck size={16} />
            <span>W LORD MARKET · Transparency &amp; Buyer Protection</span>
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-extrabold uppercase tracking-tight">
            Customer Trust Center
          </h1>
          <p className="text-sm sm:text-base text-gray-300 max-w-3xl leading-relaxed">
            {trust.buyerProtectionSummary}
          </p>
          <div className="flex flex-wrap gap-3 pt-2 text-xs font-bold uppercase tracking-wider">
            <Link
              to="/track-order"
              className="min-h-[44px] inline-flex items-center gap-2 bg-[#1D4ED8] hover:bg-blue-600 text-white px-5 py-2.5"
            >
              <PackageCheck size={14} /> Track Order Status
            </Link>
            <Link
              to="/contact-us"
              className="min-h-[44px] inline-flex items-center gap-2 border border-white/30 hover:bg-white hover:text-[#0D0F12] text-white px-5 py-2.5"
            >
              <Mail size={14} /> Contact Customer Support
            </Link>
            <Link
              to="/seller-ranking"
              className="min-h-[44px] inline-flex items-center gap-2 border border-white/30 hover:bg-white hover:text-[#0D0F12] text-white px-5 py-2.5"
            >
              <CheckCircle2 size={14} /> Verified Sellers Directory
            </Link>
          </div>
        </section>

        {/* Core Policy Grid */}
        <div className="grid md:grid-cols-2 gap-6">
          <section className="bg-white border border-gray-200 p-6 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#1D4ED8]">
              <FileText size={15} /> About W LORD MARKET
            </div>
            <h2 className="font-display text-2xl font-extrabold uppercase">Marketplace Identity</h2>
            <p className="text-sm text-gray-700 leading-relaxed">{trust.aboutUsSummary}</p>
            <Link to="/about-us" className="inline-block text-xs font-bold text-[#1D4ED8] underline">
              Read Full Story →
            </Link>
          </section>

          <section className="bg-white border border-gray-200 p-6 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#1D4ED8]">
              <CreditCard size={15} /> Payment Information &amp; Transparency
            </div>
            <h2 className="font-display text-2xl font-extrabold uppercase">
              Honest Manual Payment Verification
            </h2>
            <p className="text-sm text-gray-700 leading-relaxed">{trust.paymentInformationText}</p>
          </section>

          <section className="bg-white border border-gray-200 p-6 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#1D4ED8]">
              <Truck size={15} /> International Shipping Policy
            </div>
            <h2 className="font-display text-2xl font-extrabold uppercase">
              Worldwide Courier Delivery
            </h2>
            <p className="text-sm text-gray-700 leading-relaxed">{trust.shippingPolicyText}</p>
            <p className="text-xs font-mono-num font-bold text-[#0D0F12]">
              Active Free Shipping Threshold: {formatPrice(settings.freeShippingThreshold)} · Flat Fee:{' '}
              {formatPrice(settings.standardShippingFee)}
            </p>
            <Link
              to="/shipping-policy"
              className="inline-block text-xs font-bold text-[#1D4ED8] underline"
            >
              Open Full Shipping Policy →
            </Link>
          </section>

          <section className="bg-white border border-gray-200 p-6 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#1D4ED8]">
              <RefreshCw size={15} /> Returns &amp; Refund Policy
            </div>
            <h2 className="font-display text-2xl font-extrabold uppercase">
              Defects, Transit Damage &amp; Custom Orders
            </h2>
            <p className="text-sm text-gray-700 leading-relaxed">{trust.returnsRefundPolicyText}</p>
            <Link
              to="/refund-policy"
              className="inline-block text-xs font-bold text-[#1D4ED8] underline"
            >
              Open Full Refund Policy →
            </Link>
          </section>

          <section className="bg-white border border-gray-200 p-6 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#1D4ED8]">
              <Lock size={15} /> Privacy &amp; Data Protection
            </div>
            <h2 className="font-display text-2xl font-extrabold uppercase">Privacy Policy</h2>
            <p className="text-sm text-gray-700 leading-relaxed">{trust.privacyPolicyText}</p>
            <Link
              to="/privacy-policy"
              className="inline-block text-xs font-bold text-[#1D4ED8] underline"
            >
              Open Privacy Policy →
            </Link>
          </section>

          <section className="bg-white border border-gray-200 p-6 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#1D4ED8]">
              <FileText size={15} /> Terms &amp; Conditions
            </div>
            <h2 className="font-display text-2xl font-extrabold uppercase">Marketplace Terms</h2>
            <p className="text-sm text-gray-700 leading-relaxed">{trust.termsConditionsText}</p>
            <Link to="/terms" className="inline-block text-xs font-bold text-[#1D4ED8] underline">
              Open Terms &amp; Conditions →
            </Link>
          </section>
        </div>

        {/* 5-Stage Seller Verification */}
        <section className="bg-white border border-gray-200 p-6 sm:p-8 space-y-4">
          <h2 className="font-display text-2xl font-extrabold uppercase">
            How Sellers Receive the &ldquo;Verified Seller&rdquo; Badge
          </h2>
          <p className="text-sm text-gray-600 leading-relaxed">
            No storefront can assign its own verification badge. Every seller advances through Admin-auditable stages before earning public &ldquo;Verified Seller&rdquo; status:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 text-xs">
            {SELLER_VERIFICATION_LEVELS.map((stage, idx) => (
              <div key={stage} className="border border-gray-200 bg-[#F8F9FA] p-3.5 space-y-1">
                <div className="font-mono-num text-[11px] font-bold text-[#1D4ED8]">
                  STAGE {idx + 1}
                </div>
                <div className="font-bold text-[#0D0F12] uppercase">{stage}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Contact & Customer Support */}
        <section className="bg-white border border-gray-200 p-6 sm:p-8 grid md:grid-cols-2 gap-6 items-center">
          <div className="space-y-3">
            <h2 className="font-display text-2xl font-extrabold uppercase">
              Direct Customer Support &amp; Contact
            </h2>
            <p className="text-sm text-gray-700 leading-relaxed">
              {trust.customerSupportPolicyText}
            </p>
          </div>
          <div className="bg-[#0D0F12] text-white p-5 space-y-3 text-xs">
            <div className="flex items-center gap-2.5">
              <Mail size={15} className="text-[#60A5FA]" />
              <span>{settings.supportEmail}</span>
            </div>
            <div className="flex items-center gap-2.5">
              <MessageCircle size={15} className="text-emerald-400" />
              <a
                href={`https://wa.me/${settings.supportWhatsapp.replace(/[^\d]/g, '')}`}
                target="_blank"
                rel="noreferrer"
                className="underline"
              >
                WhatsApp +{settings.supportWhatsapp}
              </a>
            </div>
            <div className="flex items-center gap-2.5">
              <MapPin size={15} className="text-[#60A5FA]" />
              <span>{settings.supportAddress}</span>
            </div>
          </div>
        </section>

        {/* Frequently Asked Questions */}
        <section className="bg-white border border-gray-200 p-6 sm:p-8 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-2xl font-extrabold uppercase flex items-center gap-2">
              <HelpCircle size={20} className="text-[#1D4ED8]" />
              <span>Frequently Asked Questions</span>
            </h2>
            <Link to="/faq" className="text-xs font-bold uppercase text-[#1D4ED8] underline">
              Full FAQ Page →
            </Link>
          </div>
          <div className="grid md:grid-cols-2 gap-4">
            {FAQ_ITEMS.slice(0, 6).map((item) => (
              <div key={item.q} className="border border-gray-200 p-4 space-y-1.5">
                <h3 className="text-sm font-bold text-[#0D0F12]">{item.q}</h3>
                <p className="text-xs text-gray-600 leading-relaxed">{item.a}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};

export default TrustCenter;
