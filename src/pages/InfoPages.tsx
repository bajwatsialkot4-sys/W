import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, MapPin, MessageCircle } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { FAQ_ITEMS, STUDIO_MEDIA } from '../data/catalog';
import ProductImage from '../components/ProductImage';
import SEO from '../components/SEO';

export const AboutUs: React.FC = () => (
  <div className="bg-white py-12 px-4">
    <SEO
      title="About Us — Clothing & Sportswear Manufacturer Pakistan | W LORD MARKET"
      description="Learn about W LORD MARKET in Sialkot, Pakistan and our partner divisions Salman Sports SKT, Salman FKT, and Arslan Sports supplying wholesale hoodies, leather jackets, and custom football jerseys worldwide."
      canonicalPath="/about-us"
    />
    <div className="max-w-5xl mx-auto space-y-8">
      <div className="border-b border-gray-200 pb-6">
        <span className="text-xs font-bold uppercase tracking-widest text-[#1D4ED8]">
          Sialkot, Pakistan · International Marketplace
        </span>
        <h1 className="font-display text-4xl sm:text-5xl font-extrabold uppercase tracking-tight mt-2">
          About W LORD MARKET
        </h1>
      </div>

      <div className="aspect-[16/9] border border-gray-200 overflow-hidden">
        <ProductImage
          src={STUDIO_MEDIA.sialkotFactory}
          alt="W LORD MARKET Sialkot Production Floor"
          className="w-full h-full object-cover"
        />
      </div>

      <div className="space-y-4 text-base text-gray-700 leading-relaxed">
        <p>
          <strong>W LORD MARKET</strong> (https://www.wlordmarket.com) is an international factory-direct clothing, leather outerwear, and team sportswear marketplace anchored in Sialkot, Pakistan—one of the world’s most respected manufacturing cities for athletic uniforms and leather apparel.
        </p>
        <p>
          Working hand-in-hand with our connected manufacturing divisions—<strong>Salman Sports SKT</strong>, <strong>Salman FKT</strong>, and <strong>Arslan Sports</strong>—we deliver hoodies, graphic tees, tracksuits, full-grain leather jackets, bomber jackets, football fan supporter kits, and custom OEM production directly to buyers across the United States, United Kingdom, Europe, and the Middle East.
        </p>
      </div>

      <div className="flex flex-wrap gap-3">
        <Link
          to="/products"
          className="bg-[#0D0F12] text-white px-6 py-3 text-xs font-bold uppercase tracking-widest"
        >
          Browse Catalog
        </Link>
        <Link
          to="/wholesale"
          className="bg-[#1D4ED8] text-white px-6 py-3 text-xs font-bold uppercase tracking-widest"
        >
          Wholesale &amp; Custom Quotes
        </Link>
        <Link
          to="/become-a-seller"
          className="border border-gray-300 px-6 py-3 text-xs font-bold uppercase tracking-widest"
        >
          Become a Seller
        </Link>
      </div>
    </div>
  </div>
);

export const ContactUs: React.FC = () => {
  const { settings, submitInquiry, t } = useStore();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitInquiry({
      type: 'contact',
      name,
      email,
      subject,
      message,
    });
    setSent(true);
    setName('');
    setEmail('');
    setSubject('');
    setMessage('');
  };

  return (
    <div className="bg-[#F8F9FA] min-h-screen py-12 px-4">
      <SEO title="Contact Us — W LORD MARKET" canonicalPath="/contact-us" />
      <div className="max-w-5xl mx-auto grid md:grid-cols-12 gap-8">
        <div className="md:col-span-5 bg-[#0D0F12] text-white p-8 space-y-6">
          <h1 className="font-display text-3xl font-extrabold uppercase tracking-tight">
            {t.contactTitle}
          </h1>
          <p className="text-xs text-gray-300 leading-relaxed">
            Reach our Sialkot export team for retail order support, wholesale price sheets, or custom sports kit inquiries.
          </p>
          <div className="space-y-4 text-xs">
            <div className="flex items-start gap-3">
              <Mail size={16} className="text-[#60A5FA] shrink-0" />
              <span>{settings.supportEmail}</span>
            </div>
            <div className="flex items-start gap-3">
              <MessageCircle size={16} className="text-emerald-400 shrink-0" />
              <a
                href={`https://wa.me/${settings.supportWhatsapp.replace(/[^\d]/g, '')}`}
                target="_blank"
                rel="noreferrer"
                className="underline"
              >
                WhatsApp +{settings.supportWhatsapp}
              </a>
            </div>
            <div className="flex items-start gap-3">
              <MapPin size={16} className="text-[#60A5FA] shrink-0" />
              <span>{settings.supportAddress}</span>
            </div>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="md:col-span-7 bg-white border border-gray-200 p-8 space-y-4"
        >
          <h2 className="font-display text-2xl font-extrabold uppercase">Send Inquiry</h2>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t.fullName}
            className="w-full border border-gray-300 px-3.5 py-2.5 text-sm"
          />
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={t.email}
            className="w-full border border-gray-300 px-3.5 py-2.5 text-sm"
          />
          <input
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Subject (e.g. Bulk Team Kits / Order Support)"
            className="w-full border border-gray-300 px-3.5 py-2.5 text-sm"
          />
          <textarea
            rows={5}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Describe garment types, quantities, destination country, or Order ID..."
            className="w-full border border-gray-300 px-3.5 py-2.5 text-sm"
          />
          {sent && <p className="text-xs text-emerald-700 font-bold">{t.messageSent}</p>}
          <button
            type="submit"
            className="bg-[#0D0F12] hover:bg-[#1D4ED8] text-white px-6 py-3 text-xs font-bold uppercase tracking-widest cursor-pointer"
          >
            {t.sendMessage}
          </button>
        </form>
      </div>
    </div>
  );
};

export const FAQ: React.FC = () => (
  <div className="bg-[#F8F9FA] min-h-screen py-12 px-4">
    <SEO
      title="FAQ — International Orders, Sizing & Custom Manufacturing | W LORD MARKET"
      description="Answers on international shipping, USD pricing, free shipping over $100, US/UK/EU sizing, and custom sportswear wholesale orders from Sialkot, Pakistan."
      canonicalPath="/faq"
      schemaJson={{
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: FAQ_ITEMS.map((item) => ({
          '@type': 'Question',
          name: item.q,
          acceptedAnswer: {
            '@type': 'Answer',
            text: item.a,
          },
        })),
      }}
    />
    <div className="max-w-3xl mx-auto space-y-6">
      <h1 className="font-display text-4xl font-extrabold uppercase tracking-tight">
        Frequently Asked Questions
      </h1>
      <div className="space-y-4">
        {FAQ_ITEMS.map((item) => (
          <div key={item.q} className="bg-white border border-gray-200 p-6">
            <h2 className="font-bold text-base text-[#0D0F12] mb-2">{item.q}</h2>
            <p className="text-sm text-gray-600 leading-relaxed">{item.a}</p>
          </div>
        ))}
      </div>
      <div className="bg-white border border-gray-200 p-5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <span className="font-semibold text-gray-700">
          Planning a custom team kit or wholesale order?
        </span>
        <Link to="/wholesale" className="text-[#1D4ED8] font-bold uppercase tracking-wider underline">
          Open Wholesale Desk →
        </Link>
      </div>
    </div>
  </div>
);

export const ShippingPolicy: React.FC = () => {
  const { settings, formatPrice } = useStore();
  return (
    <div className="bg-white py-12 px-4">
      <SEO
        title="International Shipping Policy — W LORD MARKET"
        description="Worldwide export shipping rules from Sialkot, Pakistan to USA, UK, Germany, France, Italy, Spain, Netherlands, Europe, and global destinations."
        canonicalPath="/shipping-policy"
      />
      <div className="max-w-3xl mx-auto space-y-5 text-sm text-gray-700 leading-relaxed">
        <h1 className="font-display text-4xl font-extrabold uppercase tracking-tight text-[#0D0F12]">
          International Shipping Policy
        </h1>
        <p>
          W LORD MARKET ships worldwide from Sialkot, Pakistan to the United States, United Kingdom, European Union, Middle East, Canada, and Australia via tracked international express air couriers (DHL / FedEx).
        </p>
        <p>
          <strong>Free Shipping Rule:</strong> Orders with a merchandise subtotal equal to or above{' '}
          <strong>{formatPrice(settings.freeShippingThreshold)}</strong> qualify automatically for Free International Shipping. Orders below this threshold carry a transparent flat fee of{' '}
          <strong>{formatPrice(settings.standardShippingFee)}</strong>.
        </p>
        <p>
          <strong>Dispatch Windows:</strong> Ready-stock garments typically dispatch within 2–4 business days after Admin review and payment confirmation; custom sublimated uniforms and private-label runs dispatch within 10–14 business days.
        </p>
      </div>
    </div>
  );
};

export const RefundPolicy: React.FC = () => (
  <div className="bg-white py-12 px-4">
    <SEO title="Refund & Return Policy — W LORD MARKET" canonicalPath="/refund-policy" />
    <div className="max-w-3xl mx-auto space-y-5 text-sm text-gray-700 leading-relaxed">
      <h1 className="font-display text-4xl font-extrabold uppercase tracking-tight text-[#0D0F12]">
        Refund &amp; Return Policy
      </h1>
      <p>
        Standard retail garments showing transit damage or manufacturing defects may be reported within 14 days of delivery with clear photographs and your Order ID for replacement or refund review.
      </p>
      <p>
        Custom teamwear featuring personalized player names, squad numbers, or private-label woven tags is produced specifically to client approval and is eligible for remake/refund if defective or mismatched against the approved tech pack.
      </p>
    </div>
  </div>
);

export const Terms: React.FC = () => (
  <div className="bg-white py-12 px-4">
    <SEO title="Terms & Conditions — W LORD MARKET" canonicalPath="/terms" />
    <div className="max-w-3xl mx-auto space-y-5 text-sm text-gray-700 leading-relaxed">
      <h1 className="font-display text-4xl font-extrabold uppercase tracking-tight text-[#0D0F12]">
        Terms &amp; Conditions
      </h1>
      <p>
        By placing an order or registering a seller store on W LORD MARKET (https://www.wlordmarket.com), you agree to accurate checkout and compliance with international customs import regulations applicable in your destination country.
      </p>
      <p>
        All marketplace orders undergo Admin verification prior to official payment capture to confirm factory inventory and export dispatch availability.
      </p>
    </div>
  </div>
);

export const PrivacyPolicy: React.FC = () => (
  <div className="bg-white py-12 px-4">
    <SEO title="Privacy Policy — W LORD MARKET" canonicalPath="/privacy-policy" />
    <div className="max-w-3xl mx-auto space-y-5 text-sm text-gray-700 leading-relaxed">
      <h1 className="font-display text-4xl font-extrabold uppercase tracking-tight text-[#0D0F12]">
        Privacy Policy
      </h1>
      <p>
        W LORD MARKET isolates customer contact details, delivery addresses, and order records behind authenticated Cloud Firestore access controls. Third-party marketplace sellers receive only order line items and fulfillment destinations unless customer email visibility is explicitly authorized.
      </p>
      <p>
        Public order status lookup verifies requests via cryptographic SHA-256 email hashing without exposing private account information.
      </p>
    </div>
  </div>
);
