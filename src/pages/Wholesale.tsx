import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  Factory,
  Globe,
  MessageCircle,
  Package,
  Ruler,
  ShieldCheck,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { STUDIO_MEDIA } from '../data/catalog';
import {
  APPAREL_SIZE_CHART,
  INTERNATIONAL_DESTINATIONS,
} from '../services/marketingUtils';
import ProductImage from '../components/ProductImage';
import SEO from '../components/SEO';

const PRODUCT_TYPES = [
  'Wholesale Hoodies & Fleecewear',
  'Custom Football Jerseys & Team Kits',
  'Tracksuits & Training Sets',
  'Custom T-Shirts & Polo Shirts',
  'Leather & Bomber Jackets',
  'Team Sportswear (Basketball / Hockey / Baseball)',
  'Activewear & Gym Apparel',
  'Private-Label / Cut-and-Sew Apparel',
];

export const Wholesale: React.FC = () => {
  const { sellers, products, settings, submitInquiry } = useStore();
  const [searchParams] = useSearchParams();

  const paramSellerId = searchParams.get('seller') || '';
  const paramProductId = searchParams.get('product') || '';

  const activeWholesaleSellers = useMemo(
    () =>
      sellers.filter(
        (s) =>
          s.status === 'active' &&
          (s.customManufacturingOffered ||
            /manufacturer|wholesaler|sportswear/i.test(s.businessType || ''))
      ),
    [sellers]
  );

  const [selectedSellerId, setSelectedSellerId] = useState(paramSellerId);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [country, setCountry] = useState('United States');
  const [customCountry, setCustomCountry] = useState('');
  const [productType, setProductType] = useState(PRODUCT_TYPES[0]);
  const [quantity, setQuantity] = useState('50–150 units');
  const [sizeRequirements, setSizeRequirements] = useState('S, M, L, XL, 2XL (US/EU Mix)');
  const [customizationDetails, setCustomizationDetails] = useState('');
  const [message, setMessage] = useState('');
  const [consentMarketing, setConsentMarketing] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');
  const [showSizeGuide, setShowSizeGuide] = useState(false);

  const targetedSeller = useMemo(
    () => sellers.find((s) => s.id === selectedSellerId),
    [sellers, selectedSellerId]
  );
  const targetedProduct = useMemo(
    () => products.find((p) => p.id === paramProductId),
    [products, paramProductId]
  );

  useEffect(() => {
    if (paramSellerId) setSelectedSellerId(paramSellerId);
    if (targetedProduct) {
      setMessage((prev) =>
        prev
          ? prev
          : `Requesting wholesale / custom manufacturing quote for: ${targetedProduct.name} (SKU: ${targetedProduct.sku || targetedProduct.id}).`
      );
      if (targetedProduct.minOrderQty && targetedProduct.minOrderQty > 1) {
        setQuantity(`${targetedProduct.minOrderQty}+ units`);
      }
      if (targetedProduct.customizationOptions) {
        setCustomizationDetails(targetedProduct.customizationOptions);
      }
    }
  }, [paramSellerId, targetedProduct]);

  const effectiveCountry = country === 'Other' ? customCountry.trim() || 'Other' : country;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await submitInquiry({
        type: 'wholesale',
        sellerId: targetedSeller?.id || undefined,
        sellerName: targetedSeller?.shopName || undefined,
        targetProductId: targetedProduct?.id || undefined,
        name,
        email,
        country: effectiveCountry,
        productType,
        quantity,
        sizeRequirements,
        customizationDetails,
        consentMarketing,
        subject: `Wholesale Quote${targetedSeller ? ` [${targetedSeller.shopName}]` : ''}: ${productType} (${quantity}) — ${effectiveCountry}`,
        message,
      });
      setSubmitted(true);
      setCustomizationDetails('');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send wholesale inquiry.');
    } finally {
      setSubmitting(false);
    }
  };

  const whatsappText = encodeURIComponent(
    `Hello W LORD MARKET Export Desk${targetedSeller ? ` (${targetedSeller.shopName})` : ''}, I would like to discuss a wholesale/custom manufacturing inquiry for ${productType} (${quantity}) shipping to ${effectiveCountry}.`
  );

  return (
    <div className="bg-[#F8F9FA] min-h-screen">
      <SEO
        title="Custom Sportswear Manufacturer & Wholesale Clothing — W LORD MARKET"
        description="Request custom sportswear, wholesale hoodies, custom football jerseys, tracksuits, and private-label apparel manufacturing directly from Sialkot, Pakistan for USA, UK, Europe, and worldwide buyers."
        keywords="Custom Sportswear Manufacturer, Wholesale Hoodies, Custom Football Jerseys, Tracksuit Manufacturer, Sportswear Supplier, Leather Jackets, Custom T-Shirts, Clothing Manufacturer Pakistan, Wholesale Clothing"
        canonicalPath="/wholesale"
      />

      {/* Hero Banner */}
      <section className="bg-[#0D0F12] text-white py-12 md:py-16 px-4 border-b border-white/10">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#60A5FA] block">
              Sialkot, Pakistan · Export Manufacturing Network
            </span>
            <h1 className="font-display text-4xl sm:text-5xl font-extrabold uppercase tracking-tight leading-none">
              Custom Manufacturing &amp; Wholesale Export Desk
            </h1>
            <p className="text-sm sm:text-base text-gray-300 leading-relaxed max-w-2xl">
              Partner directly with our Sialkot workshops—Salman Sports SKT, Salman FKT, and Arslan Sports—for custom team kits, wholesale hoodies, tracksuits, leather outerwear, and private-label clothing tailored for buyers in the USA, UK, Germany, France, Italy, Spain, Netherlands, and worldwide.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <a
                href="#wholesale-form"
                className="bg-[#1D4ED8] hover:bg-blue-600 text-white px-5 py-3 text-xs font-bold uppercase tracking-widest transition-colors"
              >
                Quick Wholesale Inquiry
              </a>
              <Link
                to="/custom-manufacturing"
                className="border border-white/30 hover:border-white text-white px-5 py-3 text-xs font-bold uppercase tracking-widest transition-colors"
              >
                Custom Manufacturing Hub
              </Link>
              <Link
                to="/wholesale-orders"
                className="border border-white/30 hover:border-white text-white px-5 py-3 text-xs font-bold uppercase tracking-widest transition-colors"
              >
                Wholesale Order Desk
              </Link>
              <Link
                to="/request-sample"
                className="border border-white/30 hover:border-white text-white px-5 py-3 text-xs font-bold uppercase tracking-widest transition-colors"
              >
                Request Sample
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="aspect-[16/10] border border-white/15 overflow-hidden bg-[#181B20]">
              <ProductImage
                src={STUDIO_MEDIA.sialkotFactory}
                alt="Sialkot Clothing and Sportswear Manufacturing Workshop"
                loading="eager"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Manufacturing Capabilities & Honest Terms */}
      <section className="max-w-7xl mx-auto px-4 py-12">
        <div className="grid md:grid-cols-4 gap-5 mb-10">
          {[
            {
              icon: Factory,
              title: 'Direct Sialkot Production',
              text: 'Cut-and-sew fleece, sublimation printing, embroidery, and leather craftsmanship coordinated with our connected Sialkot divisions.',
            },
            {
              icon: Package,
              title: 'Flexible Custom Specs',
              text: 'Submit artwork notes, GSM fabric weights, custom woven labels, and multi-size breakdowns matched to your target region.',
            },
            {
              icon: Globe,
              title: 'USA, UK & EU Destinations',
              text: 'Prepared for air courier dispatch and wholesale export shipments to North America, the UK, Europe, Middle East, and Australia.',
            },
            {
              icon: ShieldCheck,
              title: 'Manual Admin Verification',
              text: 'Every quote is reviewed individually by our export coordinator to confirm unit pricing, fabric availability, and realistic timelines.',
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div key={card.title} className="bg-white border border-gray-200 p-5 space-y-2">
                <Icon size={20} className="text-[#1D4ED8]" />
                <h2 className="font-display text-xl font-extrabold uppercase tracking-tight">
                  {card.title}
                </h2>
                <p className="text-xs text-gray-600 leading-relaxed">{card.text}</p>
              </div>
            );
          })}
        </div>

        {/* Form + Info Grid */}
        <div id="wholesale-form" className="grid lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 bg-white border border-gray-200 p-6 sm:p-8">
            <h2 className="font-display text-3xl font-extrabold uppercase tracking-tight mb-2">
              Submit Wholesale / Custom Quote Inquiry
            </h2>
            <p className="text-xs text-gray-600 mb-6">
              Share your garment category, estimated quantities, sizing mix, and branding details. Quotes, sample terms, and production schedules are confirmed individually after technical review.
            </p>

            {submitted ? (
              <div className="bg-emerald-50 border border-emerald-300 p-6 space-y-4">
                <div className="flex items-center gap-2 text-emerald-800 font-bold text-base">
                  <CheckCircle2 size={20} />
                  <span>Wholesale Inquiry Saved</span>
                </div>
                <p className="text-xs text-emerald-900 leading-relaxed">
                  Your structured quote request has been recorded for Admin review. Our Sialkot export team reviews inquiries in order and replies with specification confirmation and exact USD pricing.
                </p>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => setSubmitted(false)}
                    className="bg-[#0D0F12] text-white px-5 py-2.5 text-xs font-bold uppercase tracking-widest cursor-pointer"
                  >
                    Submit Another Inquiry
                  </button>
                  <a
                    href={`https://wa.me/${settings.supportWhatsapp.replace(/[^\d]/g, '')}?text=${whatsappText}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 bg-emerald-700 text-white px-5 py-2.5 text-xs font-bold uppercase tracking-widest"
                  >
                    <MessageCircle size={14} />
                    <span>Follow Up on WhatsApp</span>
                  </a>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider mb-1">
                    Preferred Manufacturer / Seller Network
                  </label>
                  <select
                    value={selectedSellerId}
                    onChange={(e) => setSelectedSellerId(e.target.value)}
                    className="w-full border border-gray-300 px-3.5 py-2.5 min-h-[44px] text-sm bg-white"
                  >
                    <option value="">W LORD MARKET Export Desk (Match Best Manufacturer)</option>
                    {sellers
                      .filter((s) => s.status === 'active')
                      .map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.shopName} ({s.city || 'Sialkot'}, {s.country || 'Pakistan'})
                        </option>
                      ))}
                  </select>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider mb-1">
                      Contact Name / Brand *
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Full Name or Company"
                      className="w-full border border-gray-300 px-3.5 py-2.5 text-sm bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider mb-1">
                      Business Email *
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="buyer@company.com"
                      className="w-full border border-gray-300 px-3.5 py-2.5 text-sm bg-white"
                    />
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider mb-1">
                      Destination Country *
                    </label>
                    <select
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      className="w-full border border-gray-300 px-3.5 py-2.5 text-sm bg-white"
                    >
                      {INTERNATIONAL_DESTINATIONS.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                      <option value="Other">Other Country</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider mb-1">
                      Product Type *
                    </label>
                    <select
                      value={productType}
                      onChange={(e) => setProductType(e.target.value)}
                      className="w-full border border-gray-300 px-3.5 py-2.5 text-sm bg-white"
                    >
                      {PRODUCT_TYPES.map((pt) => (
                        <option key={pt} value={pt}>
                          {pt}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {country === 'Other' && (
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider mb-1">
                      Specify Destination Country *
                    </label>
                    <input
                      type="text"
                      required
                      value={customCountry}
                      onChange={(e) => setCustomCountry(e.target.value)}
                      placeholder="e.g. Switzerland, Poland, Norway"
                      className="w-full border border-gray-300 px-3.5 py-2.5 text-sm bg-white"
                    />
                  </div>
                )}

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider mb-1">
                      Estimated Quantity *
                    </label>
                    <input
                      type="text"
                      required
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                      placeholder="e.g. 100 hoodies or 30 team kits"
                      className="w-full border border-gray-300 px-3.5 py-2.5 text-sm bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider mb-1">
                      Size Requirements
                    </label>
                    <input
                      type="text"
                      value={sizeRequirements}
                      onChange={(e) => setSizeRequirements(e.target.value)}
                      placeholder="e.g. US Men S-2XL, Youth M-XL"
                      className="w-full border border-gray-300 px-3.5 py-2.5 text-sm bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider mb-1">
                    Customization Details (Logo, Printing, Fabric GSM, Labels)
                  </label>
                  <input
                    type="text"
                    value={customizationDetails}
                    onChange={(e) => setCustomizationDetails(e.target.value)}
                    placeholder="e.g. 420 GSM French Terry, puff screen print, woven neck labels"
                    className="w-full border border-gray-300 px-3.5 py-2.5 text-sm bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider mb-1">
                    Additional Project Notes *
                  </label>
                  <textarea
                    rows={4}
                    required
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Describe target colors, tech-pack availability, or delivery window..."
                    className="w-full border border-gray-300 px-3.5 py-2.5 text-sm bg-white"
                  />
                </div>

                <label className="flex items-start gap-2.5 text-xs text-gray-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consentMarketing}
                    onChange={(e) => setConsentMarketing(e.target.checked)}
                    className="mt-0.5 accent-[#1D4ED8]"
                  />
                  <span>
                    Optional: I consent to receive seasonal Sialkot wholesale catalog sheets from W LORD MARKET.
                  </span>
                </label>

                {error && <p className="text-xs text-red-600 font-semibold">{error}</p>}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full bg-[#0D0F12] hover:bg-[#1D4ED8] text-white py-3.5 text-xs font-bold uppercase tracking-widest transition-colors cursor-pointer disabled:opacity-50"
                >
                  {submitting ? 'Submitting Quote Request...' : 'Submit Wholesale Inquiry'}
                </button>
              </form>
            )}
          </div>

          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white border border-gray-200 p-6 space-y-4">
              <h3 className="font-display text-2xl font-extrabold uppercase tracking-tight">
                Verified Manufacturing Partners
              </h3>
              <ul className="space-y-3 text-xs text-gray-700">
                {activeWholesaleSellers.length > 0 ? (
                  activeWholesaleSellers.slice(0, 6).map((s) => (
                    <li key={s.id} className="border-b border-gray-100 pb-2.5 last:border-b-0 last:pb-0">
                      <div className="flex items-center justify-between gap-2">
                        <strong className="text-[#0D0F12]">{s.shopName}</strong>
                        <Link
                          to={`/seller/${s.showName}`}
                          className="text-[11px] font-bold text-[#1D4ED8] hover:underline"
                        >
                          Storefront →
                        </Link>
                      </div>
                      <span className="text-gray-600 block">
                        {s.businessType || 'Apparel Manufacturer'} · {s.city || 'Sialkot'}, {s.country || 'Pakistan'}
                        {s.minOrderQtyDefault ? ` · MOQ ${s.minOrderQtyDefault}+` : ''}
                      </span>
                    </li>
                  ))
                ) : (
                  <>
                    <li className="border-b border-gray-100 pb-2.5">
                      <strong className="text-[#0D0F12] block">Salman Sports SKT</strong>
                      Sublimated football jerseys, basketball kits, club training tracksuits.
                    </li>
                    <li className="border-b border-gray-100 pb-2.5">
                      <strong className="text-[#0D0F12] block">Salman FKT</strong>
                      Leather jackets, bomber outerwear, heavyweight fleece hoodies.
                    </li>
                    <li>
                      <strong className="text-[#0D0F12] block">Arslan Sports</strong>
                      Custom team uniforms, shorts, caps, and gym activewear runs.
                    </li>
                  </>
                )}
              </ul>

              <div className="pt-2 space-y-2 text-xs">
                <p className="text-gray-600">
                  Export Email:{' '}
                  <span className="font-semibold text-[#0D0F12]">{settings.supportEmail}</span>
                </p>
                <a
                  href={`https://wa.me/${settings.supportWhatsapp.replace(/[^\d]/g, '')}?text=${whatsappText}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2.5 text-xs font-bold uppercase tracking-wider"
                >
                  <MessageCircle size={14} />
                  <span>Direct Export WhatsApp (+{settings.supportWhatsapp})</span>
                </a>
              </div>
            </div>

            <div className="bg-white border border-gray-200 p-6 space-y-3">
              <button
                type="button"
                onClick={() => setShowSizeGuide(!showSizeGuide)}
                className="w-full flex items-center justify-between text-xs font-bold uppercase tracking-wider text-[#0D0F12] cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <Ruler size={15} className="text-[#1D4ED8]" />
                  International Apparel Size Reference (US / UK / EU)
                </span>
                <span className="text-[#1D4ED8]">{showSizeGuide ? 'Hide' : 'Show'}</span>
              </button>

              {showSizeGuide && (
                <div className="overflow-x-auto pt-2">
                  <table className="w-full text-[11px] text-left border-t border-gray-200">
                    <thead>
                      <tr className="border-b border-gray-200 text-gray-500">
                        <th className="py-2 pr-2">Size</th>
                        <th className="py-2 pr-2">US / UK</th>
                        <th className="py-2 pr-2">EU</th>
                        <th className="py-2 pr-2">Chest (in)</th>
                        <th className="py-2">Chest (cm)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 font-mono-num">
                      {APPAREL_SIZE_CHART.map((row) => (
                        <tr key={row.size}>
                          <td className="py-1.5 pr-2 font-bold">{row.size}</td>
                          <td className="py-1.5 pr-2">{row.us}</td>
                          <td className="py-1.5 pr-2">{row.eu}</td>
                          <td className="py-1.5 pr-2">{row.chestIn}</td>
                          <td className="py-1.5">{row.chestCm}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default Wholesale;
