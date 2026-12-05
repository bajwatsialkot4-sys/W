import React, { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Award,
  CheckCircle2,
  ExternalLink,
  Factory,
  MapPin,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { getSellerTierLabel, isProductPubliclyVisible } from '../services/commissionUtils';
import { sanitizeSafeUrl } from '../services/authUtils';
import { INTERNATIONAL_DESTINATIONS } from '../services/marketingUtils';
import {
  computeProductReviewStats,
  isSellerVerifiedPublicly,
  resolveSellerVerificationLevel,
} from '../services/securityUtils';
import ProductCard from '../components/ProductCard';
import ProductImage from '../components/ProductImage';
import NotFound from './NotFound';
import SEO from '../components/SEO';

export const SellerStorefront: React.FC = () => {
  const { showName } = useParams<{ showName: string }>();
  const { sellers, products, reviews, qualityInspections, submitInquiry } = useStore();

  const [quoteName, setQuoteName] = useState('');
  const [quoteEmail, setQuoteEmail] = useState('');
  const [quoteCountry, setQuoteCountry] = useState('United States');
  const [quoteQty, setQuoteQty] = useState('50–150 units');
  const [quoteDetails, setQuoteDetails] = useState('');
  const [quoteBusy, setQuoteBusy] = useState(false);
  const [quoteSent, setQuoteSent] = useState(false);
  const [quoteError, setQuoteError] = useState('');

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
      (p) => p.sellerId === seller.id && isProductPubliclyVisible(p, sellers)
    );
  }, [products, sellers, seller]);

  const sellerReviews = useMemo(() => {
    const productIds = new Set(sellerProducts.map((p) => p.id));
    return computeProductReviewStats(reviews.filter((r) => productIds.has(r.productId))).visibleReviews;
  }, [reviews, sellerProducts]);

  const avgReviewScore = useMemo(() => {
    if (sellerReviews.length === 0) return null;
    const sum = sellerReviews.reduce((acc, r) => acc + r.rating, 0);
    return (sum / sellerReviews.length).toFixed(1);
  }, [sellerReviews]);

  const sellerPassedQc = useMemo(() => {
    if (!seller) return [];
    return qualityInspections.filter((q) => q.sellerId === seller.id && q.passedOverall);
  }, [qualityInspections, seller]);

  if (!seller || seller.status !== 'active') {
    return <NotFound />;
  }

  const safeWebsiteUrl = sanitizeSafeUrl(seller.websiteUrl, false);
  const safeLogoUrl = sanitizeSafeUrl(seller.logoUrl, false);

  const handleQuoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setQuoteError('');
    setQuoteBusy(true);
    try {
      await submitInquiry({
        type: 'wholesale',
        sellerId: seller.id,
        sellerName: seller.shopName,
        name: quoteName,
        email: quoteEmail,
        country: quoteCountry,
        quantity: quoteQty,
        productType: seller.productCategories?.join(', ') || seller.businessType || 'Custom Manufacturing',
        customizationDetails: quoteDetails,
        subject: `Storefront Wholesale Quote (${seller.shopName}) — ${quoteQty}`,
        message: quoteDetails || `Wholesale inquiry routed directly from ${seller.shopName} storefront.`,
      });
      setQuoteSent(true);
      setQuoteDetails('');
    } catch (err) {
      setQuoteError(err instanceof Error ? err.message : 'Unable to send wholesale quote.');
    } finally {
      setQuoteBusy(false);
    }
  };

  return (
    <div className="bg-[#F8F9FA] min-h-screen py-10 px-4">
      <SEO
        title={`${seller.shopName} — W LORD MARKET Seller Storefront`}
        description={
          seller.description ||
          `Shop factory-direct apparel and sportswear from ${seller.shopName} (${seller.businessType || 'Manufacturer'}) in ${seller.city || 'Sialkot'}, ${seller.country || 'Pakistan'}.`
        }
        canonicalPath={`/seller/${seller.showName}`}
        breadcrumbs={[
          { name: 'Home', path: '/' },
          { name: 'Sellers', path: '/seller-ranking' },
          { name: seller.shopName, path: `/seller/${seller.showName}` },
        ]}
        schemaJson={{
          '@context': 'https://schema.org',
          '@type': 'Store',
          name: seller.shopName,
          url: `https://www.wlordmarket.com/seller/${seller.showName}`,
          address: {
            '@type': 'PostalAddress',
            addressLocality: seller.city || 'Sialkot',
            addressCountry: seller.country || 'Pakistan',
          },
        }}
      />
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Hero Storefront Banner */}
        <div className="bg-[#0D0F12] text-white p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start gap-4 sm:gap-5">
            {safeLogoUrl && (
              <div className="w-16 h-16 sm:w-20 sm:h-20 bg-white border border-white/20 shrink-0 overflow-hidden">
                <ProductImage
                  src={safeLogoUrl}
                  alt={seller.shopName}
                  className="w-full h-full object-cover"
                />
              </div>
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-2">
                {isSellerVerifiedPublicly(seller) ? (
                  <span className="inline-flex items-center gap-1 text-emerald-300 text-xs font-bold uppercase tracking-widest">
                    <ShieldCheck size={14} /> Verified Seller
                  </span>
                ) : (
                  <span className="text-amber-300 text-xs font-bold uppercase tracking-widest">
                    {resolveSellerVerificationLevel(seller)}
                  </span>
                )}
                {seller.manufacturerVerified && (
                  <span className="inline-flex items-center gap-1 text-emerald-300 text-xs font-bold uppercase tracking-widest">
                    <CheckCircle2 size={14} /> Verified Manufacturer
                  </span>
                )}
                {seller.isGoldSeller ? (
                  <span className="inline-flex items-center gap-1 text-[#FBBF24] text-xs font-bold uppercase tracking-widest">
                    <Award size={14} /> Gold Seller Storefront
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[#60A5FA] text-xs font-bold uppercase tracking-widest">
                    {getSellerTierLabel(seller.tier)}
                  </span>
                )}
                {seller.businessExperience && (
                  <span className="text-xs text-gray-400">· {seller.businessExperience}</span>
                )}
              </div>

              <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-tight">
                {seller.shopName}
              </h1>

              <div className="flex flex-wrap items-center gap-4 text-xs text-gray-300 mt-2">
                <span>{seller.businessType || 'Apparel & Sportswear Manufacturer'}</span>
                <span className="flex items-center gap-1">
                  <MapPin size={13} />
                  {seller.city || 'Sialkot'}, {seller.country || 'Pakistan'}
                </span>
                {safeWebsiteUrl && (
                  <a
                    href={safeWebsiteUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[#60A5FA] hover:underline"
                  >
                    <span>Website</span>
                    <ExternalLink size={12} />
                  </a>
                )}
              </div>

              {seller.description && (
                <p className="text-xs sm:text-sm text-gray-300 mt-3 max-w-2xl leading-relaxed">
                  {seller.description}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="font-mono-num text-xs bg-white/10 px-4 py-3 text-center">
              <div className="text-lg font-bold text-white">{sellerProducts.length}</div>
              <div className="text-gray-300 uppercase">Products</div>
            </div>
            {avgReviewScore && (
              <div className="font-mono-num text-xs bg-white/10 px-4 py-3 text-center">
                <div className="text-lg font-bold text-[#FBBF24] flex items-center justify-center gap-1">
                  <Star size={14} className="fill-[#FBBF24]" />
                  <span>{avgReviewScore}</span>
                </div>
                <div className="text-gray-300 uppercase">{sellerReviews.length} Reviews</div>
              </div>
            )}
          </div>
        </div>

        {/* Storefront Capabilities Bar */}
        {(seller.productCategories?.length ||
          seller.customManufacturingOffered ||
          seller.minOrderQtyDefault ||
          seller.customizationCapabilities) && (
          <div className="bg-white border border-gray-200 p-5 grid md:grid-cols-3 gap-4 text-xs">
            <div>
              <div className="font-bold uppercase tracking-wider text-gray-500 mb-1">
                Product Categories
              </div>
              <div className="text-[#0D0F12] font-semibold">
                {seller.productCategories && seller.productCategories.length > 0
                  ? seller.productCategories.join(', ')
                  : 'Custom Apparel & Sportswear'}
              </div>
            </div>
            <div>
              <div className="font-bold uppercase tracking-wider text-gray-500 mb-1">
                Wholesale &amp; MOQ
              </div>
              <div className="text-[#0D0F12] font-semibold font-mono-num">
                {seller.customManufacturingOffered ? 'OEM / Custom Production Offered' : 'Standard Retail & Pack Orders'}
                {seller.minOrderQtyDefault ? ` · MOQ ${seller.minOrderQtyDefault}+ units` : ''}
              </div>
            </div>
            <div>
              <div className="font-bold uppercase tracking-wider text-gray-500 mb-1">
                Capabilities &amp; Verification
              </div>
              <div className="text-gray-700 space-y-1">
                <p>
                  {seller.customizationCapabilities ||
                    'Custom manufacturing & wholesale production coordinated via W LORD MARKET Admin'}
                </p>
                {seller.verifiedProductionCapacity && (
                  <p>
                    <strong>Verified Capacity:</strong> {seller.verifiedProductionCapacity}
                  </p>
                )}
                {seller.manufacturingCertifications &&
                  seller.manufacturingCertifications.length > 0 && (
                    <p>
                      <strong>Certifications:</strong>{' '}
                      {seller.manufacturingCertifications.join(', ')}
                    </p>
                  )}
                {sellerPassedQc.length > 0 && (
                  <p className="text-emerald-700 font-semibold">
                    {sellerPassedQc.length} Verified 10-Point QC Pass(es)
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Approved Products Grid */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5 pb-3 border-b border-gray-200">
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-tight">
              Approved Store Catalog ({sellerProducts.length})
            </h2>
            <Link
              to={`/wholesale?seller=${encodeURIComponent(seller.id)}`}
              className="text-xs font-bold uppercase tracking-widest text-[#1D4ED8] hover:underline"
            >
              Open Full Wholesale Desk →
            </Link>
          </div>

          {sellerProducts.length === 0 ? (
            <div className="bg-white border border-gray-200 p-10 text-center text-sm text-gray-500">
              No active approved products listed for this store yet. You can submit a custom manufacturing request below.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {sellerProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>

        {/* Verified Storefront Reviews (Real Records Only) */}
        {sellerReviews.length > 0 && (
          <div className="bg-white border border-gray-200 p-6 space-y-4">
            <h2 className="font-display text-2xl font-extrabold uppercase tracking-tight">
              Customer Reviews on {seller.shopName} ({sellerReviews.length})
            </h2>
            <div className="grid md:grid-cols-2 gap-4">
              {sellerReviews.slice(0, 6).map((rev) => (
                <div key={rev.id} className="border border-gray-200 p-4 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#0D0F12]">{rev.authorName}</span>
                    <span className="font-mono-num text-gray-400">
                      {new Date(rev.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    {Array.from({ length: rev.rating }).map((_, idx) => (
                      <Star key={idx} size={12} className="fill-[#B45309] text-[#B45309]" />
                    ))}
                  </div>
                  <p className="text-gray-700 leading-relaxed">{rev.comment}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Storefront Wholesale Inquiry Card */}
        <div className="bg-white border border-gray-200 p-6 sm:p-8 grid lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 space-y-3">
            <div className="flex items-center gap-2 text-[#1D4ED8] text-xs font-bold uppercase tracking-widest">
              <Factory size={15} />
              <span>Bulk &amp; Custom Order Desk</span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-tight">
              Request Quote From {seller.shopName}
            </h2>
            <p className="text-xs text-gray-600 leading-relaxed">
              Submit wholesale quantities, custom embroidery/sublimation details, or private-label tech packs directly for {seller.shopName}. Inquiries are reviewed safely through W LORD MARKET Administration without exposing private seller emails publicly.
            </p>
          </div>

          <div className="lg:col-span-7">
            {quoteSent ? (
              <div className="bg-emerald-50 border border-emerald-200 p-5 space-y-2 text-xs text-emerald-900">
                <div className="flex items-center gap-2 font-bold text-sm">
                  <CheckCircle2 size={16} />
                  <span>Wholesale Request Sent for {seller.shopName}</span>
                </div>
                <p>
                  Your quote request has been logged for {seller.shopName} and Admin coordination.
                </p>
                <button
                  type="button"
                  onClick={() => setQuoteSent(false)}
                  className="bg-[#0D0F12] text-white px-4 py-2 text-[11px] font-bold uppercase tracking-widest cursor-pointer"
                >
                  Send Another Request
                </button>
              </div>
            ) : (
              <form onSubmit={handleQuoteSubmit} className="space-y-3">
                <div className="grid sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    value={quoteName}
                    onChange={(e) => setQuoteName(e.target.value)}
                    placeholder="Your Name / Company *"
                    className="w-full border border-gray-300 px-3 py-2.5 min-h-[44px] text-sm bg-white"
                  />
                  <input
                    type="email"
                    required
                    value={quoteEmail}
                    onChange={(e) => setQuoteEmail(e.target.value)}
                    placeholder="Business Email *"
                    className="w-full border border-gray-300 px-3 py-2.5 min-h-[44px] text-sm bg-white"
                  />
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <select
                    value={quoteCountry}
                    onChange={(e) => setQuoteCountry(e.target.value)}
                    className="w-full border border-gray-300 px-3 py-2.5 min-h-[44px] text-sm bg-white"
                  >
                    {INTERNATIONAL_DESTINATIONS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    required
                    value={quoteQty}
                    onChange={(e) => setQuoteQty(e.target.value)}
                    placeholder="Quantity / MOQ (e.g. 100 units) *"
                    className="w-full border border-gray-300 px-3 py-2.5 min-h-[44px] text-sm bg-white"
                  />
                </div>
                <textarea
                  rows={3}
                  required
                  value={quoteDetails}
                  onChange={(e) => setQuoteDetails(e.target.value)}
                  placeholder="Describe custom logos, GSM fabric, colors, and size mix..."
                  className="w-full border border-gray-300 px-3 py-2.5 text-sm bg-white"
                />
                {quoteError && <p className="text-xs text-red-600">{quoteError}</p>}
                <button
                  type="submit"
                  disabled={quoteBusy}
                  className="w-full sm:w-auto bg-[#0D0F12] hover:bg-[#1D4ED8] text-white px-6 py-3 min-h-[44px] text-xs font-bold uppercase tracking-widest cursor-pointer disabled:opacity-50"
                >
                  {quoteBusy ? 'Sending...' : 'Request Wholesale Quote'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default SellerStorefront;
