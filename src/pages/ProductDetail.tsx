import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Check,
  ChevronLeft,
  Flag,
  Globe,
  Heart,
  ImagePlus,
  Ruler,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Star,
  Store,
  Truck,
  X,
  Zap,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { sanitizeSafeUrl, signInWithGooglePopup } from '../services/authUtils';
import { getSellerTierLabel, isProductPubliclyVisible } from '../services/commissionUtils';
import {
  APPAREL_SIZE_CHART,
  FOOTWEAR_SIZE_CHART,
  INTERNATIONAL_DESTINATIONS,
} from '../services/marketingUtils';
import {
  computeProductReviewStats,
  findEligibleOrderForProductReview,
  hasCustomerAlreadyReviewedProduct,
  isSellerVerifiedPublicly,
  resolveSellerVerificationLevel,
} from '../services/securityUtils';
import { processQcInspectionPhoto } from '../services/uploadUtils';
import { ReviewReportReason } from '../types/marketplace';
import ProductImage from '../components/ProductImage';
import ProductCard from '../components/ProductCard';
import SEO from '../components/SEO';

export const ProductDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const {
    products,
    sellers,
    orders,
    reviews,
    user,
    isAdmin,
    settings,
    recentlyViewed,
    formatPrice,
    addToCart,
    toggleWishlist,
    isInWishlist,
    recordRecentlyViewed,
    submitReview,
    reportReview,
    trackAnalyticsEvent,
    t,
  } = useStore();

  const product = useMemo(() => products.find((p) => p.id === id), [products, id]);

  const galleryImages = useMemo(() => {
    if (!product) return [];
    const list = [product.image, ...(product.images || [])].filter(Boolean);
    return Array.from(new Set(list));
  }, [product]);

  const [activeImage, setActiveImage] = useState<string>('');
  const [selectedSize, setSelectedSize] = useState<string>('M');
  const [selectedColor, setSelectedColor] = useState<string>('Black');
  const [quantity, setQuantity] = useState<number>(1);
  const [addedToast, setAddedToast] = useState(false);
  const [showSizeChart, setShowSizeChart] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const [reviewRating, setReviewRating] = useState<number>(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewPhotos, setReviewPhotos] = useState<string[]>([]);
  const [reviewPhotoUrlDraft, setReviewPhotoUrlDraft] = useState('');
  const [uploadingReviewPhoto, setUploadingReviewPhoto] = useState(false);
  const [reviewBusy, setReviewBusy] = useState(false);
  const [reviewError, setReviewError] = useState('');
  const [reviewSuccess, setReviewSuccess] = useState(false);

  const [reportingReviewId, setReportingReviewId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState<ReviewReportReason>('spam');
  const [reportDetails, setReportDetails] = useState('');
  const [reportNotice, setReportNotice] = useState('');

  const initializedProductIdRef = useRef<string | null>(null);
  const trackedProductIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!product) return;
    if (initializedProductIdRef.current !== product.id) {
      initializedProductIdRef.current = product.id;
      setActiveImage(product.image);
      setSelectedSize(product.sizes?.[0] || 'Standard');
      setSelectedColor(product.colors?.[0] || 'Default');
      setQuantity(1);
    }
    if (trackedProductIdRef.current !== product.id) {
      trackedProductIdRef.current = product.id;
      recordRecentlyViewed(product.id);
      trackAnalyticsEvent('product_view', `/products/${product.id}`, product.id);
    }
  }, [product, trackAnalyticsEvent, recordRecentlyViewed]);

  const productSeller = useMemo(
    () => sellers.find((s) => s.id === product?.sellerId),
    [sellers, product]
  );

  const isPublic = product ? isProductPubliclyVisible(product, sellers) : false;
  const canPreviewUnapproved = Boolean(
    product && (isPublic || isAdmin || (user && user.uid === product.sellerOwnerUid))
  );

  const rawProductReviews = useMemo(
    () => reviews.filter((r) => r.productId === product?.id),
    [reviews, product]
  );
  const reviewStats = useMemo(() => computeProductReviewStats(rawProductReviews), [rawProductReviews]);
  const productReviews = reviewStats.visibleReviews;

  const eligibleOrderForReview = useMemo(
    () =>
      product && user?.emailVerified
        ? findEligibleOrderForProductReview(product.id, user.uid, user.email || undefined, orders)
        : undefined,
    [product, user, orders]
  );

  const alreadyReviewedByUser = useMemo(
    () =>
      product && user?.uid
        ? hasCustomerAlreadyReviewedProduct(product.id, user.uid, rawProductReviews)
        : false,
    [product, user?.uid, rawProductReviews]
  );

  const relatedProducts = useMemo(() => {
    if (!product) return [];
    return products
      .filter(
        (p) =>
          p.id !== product.id &&
          isProductPubliclyVisible(p, sellers) &&
          p.category === product.category
      )
      .slice(0, 4);
  }, [products, sellers, product]);

  const recentOtherProducts = useMemo(() => {
    if (!product) return [];
    return recentlyViewed
      .filter((rid) => rid !== product.id)
      .map((rid) => products.find((p) => p.id === rid && isProductPubliclyVisible(p, sellers)))
      .filter((p): p is NonNullable<typeof p> => Boolean(p))
      .slice(0, 4);
  }, [recentlyViewed, products, sellers, product]);

  if (!product || !canPreviewUnapproved) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center">
        <h1 className="font-display text-3xl font-extrabold uppercase mb-3">
          {!product ? 'Product Not Found' : 'Product Unavailable'}
        </h1>
        <p className="text-sm text-gray-500 mb-6">
          {!product
            ? 'This listing may have been archived or removed.'
            : 'This listing is currently pending Admin review or belongs to an inactive storefront.'}
        </p>
        <Link
          to="/products"
          className="inline-block bg-[#0D0F12] text-white px-6 py-3 text-xs font-bold uppercase tracking-widest"
        >
          Return to Catalog
        </Link>
      </div>
    );
  }

  const hasSale =
    typeof product.salePrice === 'number' &&
    product.salePrice > 0 &&
    product.salePrice < product.price;
  const effectivePrice = hasSale ? (product.salePrice as number) : product.price;

  const handleAddToCart = () => {
    addToCart(product, quantity, selectedSize, selectedColor);
    setAddedToast(true);
    setTimeout(() => setAddedToast(false), 2000);
  };

  const handleBuyNow = () => {
    addToCart(product, quantity, selectedSize, selectedColor);
    navigate('/cart');
  };

  const handleReviewPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setReviewError('');
    setUploadingReviewPhoto(true);
    try {
      const url = await processQcInspectionPhoto(file);
      setReviewPhotos((prev) => Array.from(new Set([...prev, url])).slice(0, 2));
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'Unable to attach review photo.');
    } finally {
      setUploadingReviewPhoto(false);
      e.target.value = '';
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewError('');
    setReviewSuccess(false);
    if (reviewComment.trim().length < 3) {
      setReviewError('Please enter at least 3 characters for your review.');
      return;
    }
    setReviewBusy(true);
    try {
      await submitReview(product.id, reviewRating, reviewComment, reviewPhotos);
      setReviewComment('');
      setReviewPhotos([]);
      setReviewSuccess(true);
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'Unable to submit review.');
    } finally {
      setReviewBusy(false);
    }
  };

  const handleReportReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportingReviewId) return;
    try {
      await reportReview(reportingReviewId, reportReason, reportDetails);
      setReportingReviewId(null);
      setReportDetails('');
      setReportNotice('Thank you. Your report has been logged for Admin review.');
    } catch (err) {
      setReportNotice(err instanceof Error ? err.message : 'Unable to submit review report.');
    }
  };

  const totalReviewCount = reviewStats.count || product.ratingCount || 0;
  const displayedRating = reviewStats.averageRating ?? product.rating ?? 5;
  const wishlisted = isInWishlist(product.id);
  const canonicalProductUrl = `https://www.wlordmarket.com/products/${encodeURIComponent(product.id)}`;
  const primaryAltText = product.seoImageAlt || product.name;

  const handleCopyProductLink = async () => {
    try {
      await navigator.clipboard.writeText(canonicalProductUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Fallback ignored
    }
  };

  return (
    <div className="bg-white py-8 px-4">
      <SEO
        title={product.seoTitle || `${product.name} — W LORD MARKET`}
        description={
          product.seoDescription ||
          product.description ||
          `${product.name} crafted in Sialkot by ${product.sellerName || 'W LORD MARKET'} for worldwide shipping.`
        }
        keywords={
          (product.seoKeywords && product.seoKeywords.length > 0
            ? product.seoKeywords.join(', ')
            : `${product.name}, ${product.category}, Custom Sportswear Manufacturer, Wholesale Clothing, W LORD MARKET`)
        }
        canonicalPath={`/products/${product.id}`}
        ogType="product"
        image={activeImage || product.image}
        breadcrumbs={[
          { name: 'Home', path: '/' },
          { name: product.category, path: `/products?category=${encodeURIComponent(product.category)}` },
          { name: product.name, path: `/products/${product.id}` },
        ]}
        schemaJson={{
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: product.name,
          image: galleryImages,
          description: product.seoDescription || product.description,
          sku: product.sku || product.id,
          brand: {
            '@type': 'Brand',
            name: product.manufacturerBrand || productSeller?.shopName || 'W LORD MARKET',
          },
          ...(totalReviewCount > 0
            ? {
                aggregateRating: {
                  '@type': 'AggregateRating',
                  ratingValue: Number(displayedRating.toFixed(1)),
                  reviewCount: totalReviewCount,
                },
              }
            : {}),
          offers: {
            '@type': 'Offer',
            url: canonicalProductUrl,
            priceCurrency: 'USD',
            price: effectivePrice,
            availability:
              product.stock > 0
                ? 'https://schema.org/InStock'
                : 'https://schema.org/OutOfStock',
            seller: {
              '@type': 'Organization',
              name: productSeller?.shopName || product.sellerName || 'W LORD MARKET',
            },
          },
        }}
      />

      <div className="max-w-7xl mx-auto">
        {!isPublic && (
          <div className="mb-5 bg-amber-50 border border-amber-300 px-4 py-3 text-xs text-amber-950 font-semibold">
            Private Preview Only: Status is <strong className="uppercase">{product.status}</strong> / Approval:{' '}
            <strong className="uppercase">{product.approvalStatus || 'approved'}</strong>. Public buyers cannot view or purchase this item until approved and store status is Active.
          </div>
        )}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <nav aria-label="Breadcrumb" className="text-xs text-gray-500 flex flex-wrap items-center gap-1.5">
            <Link to="/" className="hover:text-[#0D0F12] font-semibold">
              Home
            </Link>
            <span>/</span>
            <Link
              to={`/products?category=${encodeURIComponent(product.category)}`}
              className="hover:text-[#0D0F12] font-semibold uppercase"
            >
              {product.category}
            </Link>
            <span>/</span>
            <span className="text-[#0D0F12] font-bold">{product.name}</span>
          </nav>

          <Link
            to="/products"
            className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-gray-600 hover:text-[#1D4ED8]"
          >
            <ChevronLeft size={15} />
            <span>Back to Catalog</span>
          </Link>
        </div>

        <div className="grid lg:grid-cols-12 gap-10 items-start">
          {/* Gallery */}
          <div className="lg:col-span-6 space-y-3">
            <div className="aspect-[4/5] bg-[#F3F4F6] border border-gray-200 overflow-hidden">
              <ProductImage
                src={activeImage || product.image}
                alt={primaryAltText}
                loading="eager"
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="w-full h-full object-cover"
              />
            </div>
            {galleryImages.length > 1 && (
              <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
                {galleryImages.map((imgUrl, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveImage(imgUrl)}
                    className={`aspect-square border overflow-hidden cursor-pointer ${
                      activeImage === imgUrl
                        ? 'border-[#0D0F12] ring-1 ring-[#0D0F12]'
                        : 'border-gray-200 opacity-75 hover:opacity-100'
                    }`}
                  >
                    <ProductImage
                      src={imgUrl}
                      alt={`${product.name} view ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Product Details */}
          <div className="lg:col-span-6 space-y-6">
            <div className="border-b border-gray-200 pb-5">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-gray-500 mb-2">
                <span>{product.category}</span>
                <span>·</span>
                <span className="font-mono-num">SKU: {product.sku || product.id}</span>
                {product.isGoldSeller && (
                  <>
                    <span>·</span>
                    <span className="text-[#B45309]">Gold Seller Quality</span>
                  </>
                )}
              </div>

              <h1 className="font-display text-4xl sm:text-5xl font-extrabold uppercase tracking-tight leading-none mb-4">
                {product.name}
              </h1>

              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-baseline gap-3">
                  <span className="font-mono-num text-3xl font-bold text-[#0D0F12]">
                    {formatPrice(effectivePrice)}
                  </span>
                  {hasSale && (
                    <span className="font-mono-num text-lg text-gray-400 line-through">
                      {formatPrice(product.price)}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1 text-sm text-gray-700">
                  <Star size={15} className="fill-[#B45309] text-[#B45309]" />
                  <span className="font-mono-num font-bold">
                    {(product.rating || 5).toFixed(1)}
                  </span>
                  <span className="text-xs text-gray-500">
                    ({productReviews.length || product.ratingCount || 0} reviews)
                  </span>
                </div>

                <span
                  className={`text-xs font-bold uppercase tracking-wider px-2.5 py-1 ${
                    product.stock > 0
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : 'bg-red-50 text-red-700 border border-red-200'
                  }`}
                >
                  {product.stock > 0 ? `${t.inStock} (${product.stock})` : t.outOfStock}
                </span>
              </div>
            </div>

            {product.description && (
              <p className="text-sm text-gray-700 leading-relaxed">{product.description}</p>
            )}

            {/* Sizes + International Size Chart */}
            {product.sizes && product.sizes.length > 0 && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-700">
                    {t.size}: <span className="text-[#0D0F12]">{selectedSize}</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowSizeChart(!showSizeChart)}
                    className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8] hover:underline cursor-pointer"
                  >
                    <Ruler size={13} />
                    <span>{showSizeChart ? 'Hide Size Chart' : 'International Size Chart (US/UK/EU)'}</span>
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {product.sizes.map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setSelectedSize(sz)}
                      className={`px-3.5 py-2 text-xs font-bold uppercase tracking-wider border cursor-pointer ${
                        selectedSize === sz
                          ? 'bg-[#0D0F12] text-white border-[#0D0F12]'
                          : 'bg-white text-[#0D0F12] border-gray-300 hover:border-[#0D0F12]'
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>

                {showSizeChart && (
                  <div className="mt-3 bg-[#F8F9FA] border border-gray-200 p-3 overflow-x-auto">
                    {product.category === 'footwear' ? (
                      <table className="w-full text-[11px] text-left font-mono-num">
                        <thead>
                          <tr className="border-b border-gray-200 text-gray-500">
                            <th className="py-1.5 pr-3">US</th>
                            <th className="py-1.5 pr-3">UK</th>
                            <th className="py-1.5 pr-3">EU</th>
                            <th className="py-1.5">Foot Length (cm)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                          {FOOTWEAR_SIZE_CHART.map((row) => (
                            <tr key={row.us}>
                              <td className="py-1.5 pr-3 font-bold">{row.us}</td>
                              <td className="py-1.5 pr-3">{row.uk}</td>
                              <td className="py-1.5 pr-3">{row.eu}</td>
                              <td className="py-1.5">{row.cm}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    ) : (
                      <table className="w-full text-[11px] text-left font-mono-num">
                        <thead>
                          <tr className="border-b border-gray-200 text-gray-500">
                            <th className="py-1.5 pr-2">Size</th>
                            <th className="py-1.5 pr-2">US / UK</th>
                            <th className="py-1.5 pr-2">EU</th>
                            <th className="py-1.5 pr-2">Chest (in)</th>
                            <th className="py-1.5">Chest (cm)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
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
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Colors */}
            {product.colors && product.colors.length > 0 && (
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-2">
                  {t.color}: <span className="text-[#0D0F12]">{selectedColor}</span>
                </label>
                <div className="flex flex-wrap gap-2">
                  {product.colors.map((col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() => setSelectedColor(col)}
                      className={`px-3.5 py-2 text-xs font-semibold border cursor-pointer ${
                        selectedColor === col
                          ? 'bg-[#0D0F12] text-white border-[#0D0F12]'
                          : 'bg-white text-[#0D0F12] border-gray-300 hover:border-[#0D0F12]'
                      }`}
                    >
                      {col}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Quantity & Action Buttons */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center gap-4">
                <span className="text-xs font-bold uppercase tracking-wider text-gray-700">
                  {t.quantity}
                </span>
                <div className="inline-flex items-center border border-gray-300">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="px-3.5 py-2 text-sm font-bold hover:bg-gray-100 cursor-pointer"
                  >
                    −
                  </button>
                  <span className="px-4 py-2 font-mono-num text-sm font-bold border-x border-gray-300">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setQuantity((q) => Math.min(Math.max(1, product.stock), q + 1))
                    }
                    className="px-3.5 py-2 text-sm font-bold hover:bg-gray-100 cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  disabled={product.stock <= 0}
                  onClick={handleAddToCart}
                  className={`py-4 px-6 text-xs font-bold uppercase tracking-widest flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-40 ${
                    addedToast
                      ? 'bg-emerald-700 text-white'
                      : 'bg-[#0D0F12] hover:bg-gray-800 text-white'
                  }`}
                >
                  {addedToast ? <Check size={16} /> : <ShoppingBag size={16} />}
                  <span>{addedToast ? 'Added to Cart' : t.addToCart}</span>
                </button>
                <button
                  type="button"
                  disabled={product.stock <= 0}
                  onClick={handleBuyNow}
                  className="bg-[#1D4ED8] hover:bg-blue-700 text-white py-4 px-6 text-xs font-bold uppercase tracking-widest flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-40"
                >
                  <Zap size={16} />
                  <span>{t.buyNow}</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => toggleWishlist(product.id)}
                  className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold uppercase tracking-wider border cursor-pointer transition-colors ${
                    wishlisted
                      ? 'bg-[#0D0F12] text-rose-400 border-[#0D0F12]'
                      : 'bg-white text-[#0D0F12] border-gray-300 hover:border-[#0D0F12]'
                  }`}
                >
                  <Heart size={14} className={wishlisted ? 'fill-rose-400' : ''} />
                  <span>{wishlisted ? 'Saved in Wishlist' : 'Save to Wishlist'}</span>
                </button>

                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="inline-flex items-center gap-1 text-gray-500 font-bold uppercase mr-1">
                    <Share2 size={12} /> Share:
                  </span>
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(`${product.name} — ${canonicalProductUrl}`)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="border border-gray-300 px-2.5 py-1 font-semibold hover:border-[#0D0F12]"
                  >
                    WhatsApp
                  </a>
                  <a
                    href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(canonicalProductUrl)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="border border-gray-300 px-2.5 py-1 font-semibold hover:border-[#0D0F12]"
                  >
                    Facebook
                  </a>
                  <a
                    href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(product.name)}&url=${encodeURIComponent(canonicalProductUrl)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="border border-gray-300 px-2.5 py-1 font-semibold hover:border-[#0D0F12]"
                  >
                    X
                  </a>
                  <a
                    href={`https://pinterest.com/pin/create/button/?url=${encodeURIComponent(canonicalProductUrl)}&media=${encodeURIComponent(activeImage || product.image)}&description=${encodeURIComponent(product.name)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="border border-gray-300 px-2.5 py-1 font-semibold hover:border-[#0D0F12]"
                  >
                    Pinterest
                  </a>
                  <button
                    type="button"
                    onClick={handleCopyProductLink}
                    className="border border-gray-300 px-2.5 py-1 font-semibold hover:border-[#0D0F12] cursor-pointer"
                  >
                    {copiedLink ? 'Copied!' : 'Copy Link'}
                  </button>
                </div>
              </div>
            </div>

            {/* Seller & Spec Meta */}
            <div className="bg-[#F8F9FA] border border-gray-200 p-5 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-bold text-[#0D0F12]">
                  <Store size={15} className="text-[#1D4ED8]" />
                  <span>
                    {t.sellerLabel}:{' '}
                    {productSeller ? (
                      <Link
                        to={`/seller/${productSeller.showName}`}
                        className="text-[#1D4ED8] underline underline-offset-2"
                      >
                        {productSeller.shopName}
                      </Link>
                    ) : (
                      product.sellerName || 'W LORD MARKET Official'
                    )}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {productSeller && isSellerVerifiedPublicly(productSeller) && (
                    <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                      <ShieldCheck size={11} /> Verified Seller
                    </span>
                  )}
                  {productSeller?.isGoldSeller ? (
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#B45309]">
                      Gold Seller
                    </span>
                  ) : productSeller ? (
                    <span className="text-[10px] font-bold uppercase tracking-wider text-gray-600">
                      {getSellerTierLabel(productSeller.tier)} · {resolveSellerVerificationLevel(productSeller)}
                    </span>
                  ) : null}
                </div>
              </div>

              {productSeller && (
                <div className="text-[11px] text-gray-600">
                  {productSeller.businessType || 'Apparel Manufacturer'} ·{' '}
                  {productSeller.city || 'Sialkot'}, {productSeller.country || 'Pakistan'}
                </div>
              )}

              {product.material && (
                <div>
                  <span className="font-bold uppercase text-gray-500">{t.materialLabel}: </span>
                  <span className="text-gray-800">{product.material}</span>
                </div>
              )}

              {product.specifications && (
                <div>
                  <span className="font-bold uppercase text-gray-500">{t.specsLabel}: </span>
                  <span className="text-gray-800">{product.specifications}</span>
                </div>
              )}

              {(product.wholesalePrice ||
                (product.minOrderQty && product.minOrderQty > 1) ||
                product.customizationOptions ||
                productSeller?.customManufacturingOffered) && (
                <div className="border border-blue-200 bg-white p-3.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold uppercase tracking-wider text-[#1D4ED8]">
                      Wholesale &amp; Custom Production
                    </span>
                    {typeof product.wholesalePrice === 'number' && product.wholesalePrice > 0 && (
                      <span className="font-mono-num font-bold text-[#0D0F12]">
                        Bulk Unit: {formatPrice(product.wholesalePrice)}
                      </span>
                    )}
                  </div>
                  {(product.minOrderQty || productSeller?.minOrderQtyDefault) && (
                    <div className="text-[11px] text-gray-700 font-mono-num">
                      MOQ: {product.minOrderQty || productSeller?.minOrderQtyDefault}+ units
                    </div>
                  )}
                  {(product.customizationOptions || productSeller?.customizationCapabilities) && (
                    <div className="text-[11px] text-gray-700">
                      Customization: {product.customizationOptions || productSeller?.customizationCapabilities}
                    </div>
                  )}
                  <div className="pt-1">
                    <Link
                      to={`/wholesale?seller=${encodeURIComponent(product.sellerId)}&product=${encodeURIComponent(product.id)}`}
                      className="inline-block bg-[#0D0F12] hover:bg-[#1D4ED8] text-white px-4 py-2 text-[11px] font-bold uppercase tracking-widest transition-colors"
                    >
                      Request Wholesale / Custom Quote →
                    </Link>
                  </div>
                </div>
              )}

              <div className="pt-2 border-t border-gray-200 flex items-start gap-2 text-gray-600">
                <Truck size={14} className="text-[#1D4ED8] shrink-0 mt-0.5" />
                <span>
                  FREE SHIPPING ON ORDERS OVER {formatPrice(settings.freeShippingThreshold)} · Flat{' '}
                  {formatPrice(settings.standardShippingFee)} international dispatch below threshold.
                </span>
              </div>
              <div className="flex items-start gap-2 text-gray-600">
                <Globe size={14} className="text-[#1D4ED8] shrink-0 mt-0.5" />
                <span>
                  Shipping Destinations: {INTERNATIONAL_DESTINATIONS.slice(0, 8).join(', ')}, and worldwide.{' '}
                  <Link
                    to={`/wholesale?seller=${encodeURIComponent(product.sellerId)}&product=${encodeURIComponent(product.id)}`}
                    className="text-[#1D4ED8] underline font-semibold"
                  >
                    Need bulk/custom pricing?
                  </Link>
                </span>
              </div>
              <div className="flex items-center gap-2 text-gray-600">
                <ShieldCheck size={14} className="text-emerald-700" />
                <span>Admin-verified inventory &amp; invoice workflow prior to payment capture.</span>
              </div>
            </div>
          </div>
        </div>

        {/* Reviews Section */}
        <section className="mt-16 pt-10 border-t border-gray-200 grid lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5">
            <h2 className="font-display text-2xl font-extrabold uppercase tracking-tight mb-4">
              {t.writeReview}
            </h2>
            {!user || !user.emailVerified ? (
              <div className="bg-[#F8F9FA] border border-gray-200 p-6 space-y-4">
                <p className="text-sm text-gray-600">{t.signInToReview}</p>
                <button
                  type="button"
                  onClick={() => signInWithGooglePopup()}
                  className="bg-[#0D0F12] text-white px-5 py-2.5 text-xs font-bold uppercase tracking-widest cursor-pointer"
                >
                  Sign In with Google
                </button>
              </div>
            ) : alreadyReviewedByUser ? (
              <div className="bg-emerald-50 border border-emerald-200 p-5 text-xs text-emerald-900 space-y-1.5">
                <div className="font-bold uppercase">Verified Review Recorded</div>
                <p>You have already submitted a verified buyer review for this product.</p>
              </div>
            ) : !eligibleOrderForReview ? (
              <div className="bg-[#F8F9FA] border border-gray-200 p-6 space-y-2 text-xs text-gray-700">
                <div className="font-bold uppercase text-[#0D0F12] flex items-center gap-1.5">
                  <ShieldCheck size={15} className="text-emerald-700" />
                  <span>Verified Purchase Reviews Only</span>
                </div>
                <p className="leading-relaxed">
                  To protect international buyers from fake reviews, only customers with a confirmed or progressing order containing this product can publish a review.
                </p>
              </div>
            ) : (
              <form
                onSubmit={handleReviewSubmit}
                className="bg-[#F8F9FA] border border-gray-200 p-5 space-y-4"
              >
                <div className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5">
                  Verified Purchase Eligible · Order #{eligibleOrderForReview.orderNumber}
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider mb-1">
                    Rating
                  </label>
                  <select
                    value={reviewRating}
                    onChange={(e) => setReviewRating(Number(e.target.value))}
                    className="w-full border border-gray-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value={5}>5 Stars — Excellent</option>
                    <option value={4}>4 Stars — Very Good</option>
                    <option value={3}>3 Stars — Good</option>
                    <option value={2}>2 Stars — Fair</option>
                    <option value={1}>1 Star — Needs Improvement</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider mb-1">
                    Your Experience
                  </label>
                  <textarea
                    rows={4}
                    required
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="Comment on fabric weight, stitching, fit, or export delivery..."
                    className="w-full border border-gray-300 px-3 py-2 text-sm bg-white focus:outline-none focus:border-[#0D0F12]"
                  />
                </div>

                {/* Optional Photo Upload / URL (up to 2) */}
                <div className="space-y-2">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600">
                    Optional Product Photos ({reviewPhotos.length}/2)
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <label className="inline-flex items-center gap-1.5 border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold cursor-pointer hover:border-[#0D0F12]">
                      <ImagePlus size={13} />
                      <span>{uploadingReviewPhoto ? 'Uploading...' : 'Upload Photo'}</span>
                      <input
                        type="file"
                        accept=".jpg,.jpeg,.png,.webp"
                        className="hidden"
                        disabled={uploadingReviewPhoto || reviewPhotos.length >= 2}
                        onChange={handleReviewPhotoUpload}
                      />
                    </label>
                    <div className="flex gap-1 flex-1 min-w-[180px]">
                      <input
                        type="url"
                        value={reviewPhotoUrlDraft}
                        onChange={(e) => setReviewPhotoUrlDraft(e.target.value)}
                        placeholder="Or https:// image URL"
                        className="flex-1 border border-gray-300 px-2.5 py-1 text-xs bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const safe = sanitizeSafeUrl(reviewPhotoUrlDraft, false);
                          if (safe && reviewPhotos.length < 2) {
                            setReviewPhotos((prev) => Array.from(new Set([...prev, safe])));
                            setReviewPhotoUrlDraft('');
                          }
                        }}
                        className="border border-gray-300 bg-white px-2.5 py-1 text-xs font-bold uppercase cursor-pointer"
                      >
                        Add
                      </button>
                    </div>
                  </div>
                  {reviewPhotos.length > 0 && (
                    <div className="flex gap-2 pt-1">
                      {reviewPhotos.map((u, idx) => (
                        <div key={idx} className="relative w-14 h-14 border border-gray-300 overflow-hidden bg-white">
                          <img src={u} alt="Review preview" className="w-full h-full object-cover" />
                          <button
                            type="button"
                            onClick={() => setReviewPhotos((prev) => prev.filter((_, i) => i !== idx))}
                            className="absolute top-0 right-0 bg-black/70 text-white p-0.5 cursor-pointer"
                            aria-label="Remove review photo"
                          >
                            <X size={10} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {reviewError && <p className="text-xs text-red-600">{reviewError}</p>}
                {reviewSuccess && (
                  <p className="text-xs text-emerald-700 font-semibold">
                    Thank you! Your verified review has been published.
                  </p>
                )}
                <button
                  type="submit"
                  disabled={reviewBusy}
                  className="bg-[#0D0F12] hover:bg-[#1D4ED8] text-white px-6 py-3 text-xs font-bold uppercase tracking-widest cursor-pointer"
                >
                  {reviewBusy ? 'Submitting...' : t.submitReview}
                </button>
              </form>
            )}
          </div>

          <div className="lg:col-span-7">
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2 className="font-display text-2xl font-extrabold uppercase tracking-tight">
                {t.reviewsTitle} ({productReviews.length})
              </h2>
              {reportNotice && (
                <span className="text-xs font-semibold text-emerald-700">{reportNotice}</span>
              )}
            </div>
            {productReviews.length === 0 ? (
              <p className="text-sm text-gray-500 border border-gray-200 p-6">
                {t.noReviewsYet}
              </p>
            ) : (
              <div className="space-y-4">
                {productReviews.map((rev) => (
                  <div key={rev.id} className="border border-gray-200 p-5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold">{rev.authorName}</span>
                        {rev.verifiedPurchase && (
                          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2 py-0.5 border border-emerald-200">
                            Verified Purchase
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-xs text-gray-400">
                          {new Date(rev.createdAt).toLocaleDateString()}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setReportingReviewId(rev.id);
                            setReportNotice('');
                          }}
                          className="inline-flex items-center gap-1 text-[11px] text-gray-400 hover:text-red-600 cursor-pointer"
                        >
                          <Flag size={11} /> Report
                        </button>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      {Array.from({ length: rev.rating }).map((_, idx) => (
                        <Star
                          key={idx}
                          size={13}
                          className="fill-[#B45309] text-[#B45309]"
                        />
                      ))}
                    </div>
                    <p className="text-sm text-gray-700">{rev.comment}</p>
                    {Array.isArray(rev.photos) && rev.photos.length > 0 && (
                      <div className="flex gap-2 pt-1">
                        {rev.photos.map((photoUrl, pIdx) => (
                          <a
                            key={pIdx}
                            href={photoUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="w-16 h-16 border border-gray-200 overflow-hidden block"
                          >
                            <ProductImage src={photoUrl} alt={`Customer photo ${pIdx + 1}`} />
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Report Review Modal */}
        {reportingReviewId && (
          <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
            <form
              onSubmit={handleReportReviewSubmit}
              className="bg-white border border-gray-300 max-w-md w-full p-6 space-y-4 text-xs"
            >
              <div className="flex items-center justify-between border-b border-gray-200 pb-3">
                <h3 className="font-display text-xl font-extrabold uppercase">Report Review</h3>
                <button
                  type="button"
                  onClick={() => setReportingReviewId(null)}
                  className="p-1 border border-gray-300 cursor-pointer"
                >
                  <X size={14} />
                </button>
              </div>
              <div>
                <label className="block font-bold uppercase text-gray-600 mb-1">Reason</label>
                <select
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value as ReviewReportReason)}
                  className="w-full border border-gray-300 px-3 py-2 bg-white text-sm"
                >
                  <option value="spam">Spam or Promotional Link</option>
                  <option value="abusive">Abusive or Inappropriate Language</option>
                  <option value="misleading">Misleading or Inaccurate Content</option>
                  <option value="fake_order_concern">Suspected Inauthentic Review</option>
                  <option value="other">Other Policy Concern</option>
                </select>
              </div>
              <div>
                <label className="block font-bold uppercase text-gray-600 mb-1">
                  Details (Optional)
                </label>
                <textarea
                  rows={3}
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  placeholder="Briefly explain why this review should be inspected..."
                  className="w-full border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReportingReviewId(null)}
                  className="border border-gray-300 px-4 py-2 font-bold uppercase cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-[#0D0F12] text-white px-4 py-2 font-bold uppercase cursor-pointer"
                >
                  Submit Report
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Related Products */}
        {relatedProducts.length > 0 && (
          <section className="mt-16 pt-10 border-t border-gray-200">
            <h2 className="font-display text-2xl font-extrabold uppercase tracking-tight mb-6">
              {t.relatedProducts}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {relatedProducts.map((rp) => (
                <ProductCard key={rp.id} product={rp} />
              ))}
            </div>
          </section>
        )}

        {/* Recently Viewed Products */}
        {recentOtherProducts.length > 0 && (
          <section className="mt-12 pt-10 border-t border-gray-200">
            <h2 className="font-display text-2xl font-extrabold uppercase tracking-tight mb-6">
              Recently Viewed
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {recentOtherProducts.map((rp) => (
                <ProductCard key={rp.id} product={rp} />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};

export default ProductDetail;
