import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Globe,
  Menu,
  Search,
  ShoppingBag,
  User,
  X,
  Truck,
  ShieldCheck,
  Store,
  ChevronRight,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { BRAND_LOGO_URL, CATEGORIES } from '../data/catalog';
import { LANGUAGES } from '../data/translations';
import { CurrencyCode, LanguageCode } from '../types/marketplace';
import { sanitizeSafeUrl } from '../services/authUtils';
import {
  captureUtmParams,
  syncAnalyticsScript,
  syncGoogleVerificationMeta,
} from '../services/marketingUtils';

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    t,
    language,
    setLanguageCode,
    currency,
    setCurrencyCode,
    settings,
    cartCount,
    wishlist,
    user,
    isAdmin,
    submitInquiry,
    trackAnalyticsEvent,
  } = useStore();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterConsent, setNewsletterConsent] = useState(false);
  const [newsletterStatus, setNewsletterStatus] = useState<'idle' | 'saving' | 'done' | 'error'>('idle');

  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    captureUtmParams();
  }, [location.search]);

  useEffect(() => {
    syncAnalyticsScript(settings.analyticsMeasurementId);
    syncGoogleVerificationMeta(settings.googleSearchConsoleVerification);
  }, [settings.analyticsMeasurementId, settings.googleSearchConsoleVerification]);

  useEffect(() => {
    setMobileMenuOpen(false);
    window.scrollTo(0, 0);
    trackAnalyticsEvent('page_view', location.pathname + location.search);
  }, [location.pathname, location.search, trackAnalyticsEvent]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchTerm.trim();
    if (q) {
      navigate(`/search?q=${encodeURIComponent(q)}`);
    } else {
      navigate('/products');
    }
  };

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim() || !newsletterConsent) return;
    setNewsletterStatus('saving');
    try {
      await submitInquiry({
        type: 'newsletter',
        email: newsletterEmail.trim(),
        consentMarketing: true,
      });
      setNewsletterEmail('');
      setNewsletterConsent(false);
      setNewsletterStatus('done');
      setTimeout(() => setNewsletterStatus('idle'), 4000);
    } catch {
      setNewsletterStatus('error');
    }
  };

  const enabledCurrencies = (settings.currencies || []).filter((c) => c.enabled);
  const activeSocialLinks = Object.entries(settings.socialLinks || {})
    .map(([network, rawUrl]) => ({
      network,
      url: sanitizeSafeUrl(rawUrl || '', false),
    }))
    .filter((item) => item.url.length > 0);

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#0D0F12]">
      {/* Announcement & Locale Utility Bar */}
      <div className="bg-[#0D0F12] text-white text-xs border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-semibold tracking-wider uppercase text-[11px]">
            {settings.promoBannerEnabled !== false ? (
              <>
                <Truck size={14} className="text-[#60A5FA] shrink-0" />
                <span>{settings.promoBannerText || t.freeShippingBanner}</span>
              </>
            ) : (
              <>
                <Globe size={14} className="text-[#60A5FA] shrink-0" />
                <span>W LORD MARKET · SIALKOT INTERNATIONAL EXPORT MARKETPLACE</span>
              </>
            )}
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <label className="flex items-center gap-1 text-[11px] text-gray-300">
              <Globe size={13} />
              <select
                aria-label="Language"
                value={language.code}
                onChange={(e) => setLanguageCode(e.target.value as LanguageCode)}
                className="bg-[#0D0F12] text-white font-semibold uppercase tracking-wider focus:outline-none cursor-pointer"
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.nativeLabel}
                  </option>
                ))}
              </select>
            </label>

            <span className="text-white/25">|</span>

            <select
              aria-label="Currency"
              value={currency.code}
              onChange={(e) => setCurrencyCode(e.target.value as CurrencyCode)}
              className="bg-[#0D0F12] text-white text-[11px] font-mono-num font-semibold focus:outline-none cursor-pointer"
            >
              {enabledCurrencies.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} ({c.symbol.trim()})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Main Header */}
      <header className="sticky top-0 z-40 bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 h-16 md:h-20 flex items-center justify-between gap-4">
          {/* Mobile menu + Brand */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 -ml-2 text-[#0D0F12] hover:bg-gray-100 cursor-pointer"
            >
              <Menu size={22} />
            </button>

            <Link to="/" className="flex items-center gap-2.5 shrink-0">
              <img
                src={BRAND_LOGO_URL}
                alt="W LORD MARKET Logo"
                referrerPolicy="no-referrer"
                className="w-9 h-9 md:w-11 md:h-11 object-cover border border-gray-200"
              />
              <div className="leading-none">
                <span className="font-display text-xl md:text-2xl font-extrabold tracking-tight uppercase block text-[#0D0F12]">
                  W LORD MARKET
                </span>
                <span className="hidden sm:block text-[10px] uppercase tracking-[0.18em] text-gray-500 font-semibold mt-0.5">
                  Sialkot Factory Direct
                </span>
              </div>
            </Link>
          </div>

          {/* Search Bar (Desktop) */}
          <form
            onSubmit={handleSearchSubmit}
            className="hidden md:flex flex-grow max-w-xl border border-gray-300 focus-within:border-[#0D0F12] bg-[#F8F9FA]"
          >
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="w-full px-4 py-2.5 text-sm bg-transparent focus:outline-none text-[#0D0F12]"
            />
            <button
              type="submit"
              className="bg-[#0D0F12] text-white px-5 text-xs font-bold uppercase tracking-widest hover:bg-[#1D4ED8] transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <Search size={14} />
              <span>{t.searchBtn}</span>
            </button>
          </form>

          {/* Header Actions */}
          <div className="flex items-center gap-2 md:gap-4 shrink-0">
            <Link
              to="/track-order"
              className="hidden xl:inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-gray-700 hover:text-[#1D4ED8] whitespace-nowrap shrink-0"
            >
              {t.navTrackOrder}
            </Link>

            <Link
              to="/seller-login"
              className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-gray-700 hover:text-[#1D4ED8] whitespace-nowrap shrink-0"
            >
              <Store size={15} />
              <span>{t.navSellerLogin}</span>
            </Link>

            {isAdmin && (
              <Link
                to="/admin"
                className="hidden sm:inline-flex items-center gap-1 bg-[#1D4ED8] text-white px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider whitespace-nowrap shrink-0"
              >
                <ShieldCheck size={13} />
                <span>{t.navAdmin}</span>
              </Link>
            )}

            <Link
              to="/account"
              aria-label={t.navAccount}
              className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-semibold uppercase tracking-wider text-[#0D0F12] hover:bg-gray-100 whitespace-nowrap shrink-0"
            >
              <User size={18} />
              <span className="hidden lg:inline">
                {user?.displayName?.split(' ')[0] || t.navAccount}
              </span>
            </Link>

            <Link
              to="/cart"
              aria-label={t.navCart}
              className="relative inline-flex items-center gap-2 bg-[#0D0F12] text-white px-3.5 py-2 text-xs font-bold uppercase tracking-wider hover:bg-[#1D4ED8] transition-colors whitespace-nowrap shrink-0"
            >
              <ShoppingBag size={16} />
              <span className="hidden sm:inline">{t.navCart}</span>
              <span className="font-mono-num bg-white text-[#0D0F12] px-1.5 py-0.5 text-[11px] leading-none font-bold">
                {cartCount}
              </span>
            </Link>
          </div>
        </div>

        {/* Mobile Search Bar */}
        <div className="md:hidden px-4 pb-3">
          <form
            onSubmit={handleSearchSubmit}
            className="flex border border-gray-300 bg-[#F8F9FA]"
          >
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="w-full px-3 py-2 text-sm bg-transparent focus:outline-none"
            />
            <button
              type="submit"
              aria-label={t.searchBtn}
              className="bg-[#0D0F12] text-white px-3.5 flex items-center justify-center"
            >
              <Search size={16} />
            </button>
          </form>
        </div>

        {/* Desktop Category Strip */}
        <nav
          aria-label="Primary categories"
          className="hidden lg:block bg-[#F8F9FA] border-t border-gray-200"
        >
          <div className="max-w-7xl mx-auto px-4 flex items-center justify-between gap-4 overflow-x-auto">
            <div className="flex items-center gap-6 py-2.5">
              <Link
                to="/"
                className="text-xs font-bold uppercase tracking-wider text-[#0D0F12] hover:text-[#1D4ED8] whitespace-nowrap shrink-0"
              >
                {t.navHome}
              </Link>
              <Link
                to="/products"
                className="text-xs font-bold uppercase tracking-wider text-[#0D0F12] hover:text-[#1D4ED8] whitespace-nowrap shrink-0"
              >
                {t.navShop}
              </Link>
              <Link
                to="/custom-manufacturing"
                className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8] hover:underline whitespace-nowrap shrink-0"
              >
                Custom Manufacturing
              </Link>
              <Link
                to="/wholesale-orders"
                className="text-xs font-bold uppercase tracking-wider text-[#0D0F12] hover:text-[#1D4ED8] whitespace-nowrap shrink-0"
              >
                Wholesale Orders
              </Link>
              <Link
                to="/manufacturers"
                className="text-xs font-semibold uppercase tracking-wider text-gray-700 hover:text-[#1D4ED8] whitespace-nowrap shrink-0"
              >
                Manufacturers
              </Link>
              {CATEGORIES.slice(0, 5).map((cat) => (
                <Link
                  key={cat.id}
                  to={`/products?category=${cat.id}`}
                  className="text-xs font-medium uppercase tracking-wider text-gray-600 hover:text-[#1D4ED8] whitespace-nowrap shrink-0"
                >
                  {cat.label}
                </Link>
              ))}
            </div>
            <div className="flex items-center gap-5 py-2.5 shrink-0">
              <Link
                to="/campaigns"
                className="text-xs font-semibold uppercase tracking-wider text-gray-700 hover:text-[#1D4ED8] whitespace-nowrap shrink-0"
              >
                Campaigns
              </Link>
              <Link
                to="/become-a-seller"
                className="text-xs font-semibold uppercase tracking-wider text-gray-700 hover:text-[#1D4ED8] whitespace-nowrap shrink-0"
              >
                {t.navBecomeSeller}
              </Link>
              <Link
                to="/seller-ranking"
                className="text-xs font-semibold uppercase tracking-wider text-gray-700 hover:text-[#1D4ED8] whitespace-nowrap shrink-0"
              >
                {t.navSellers}
              </Link>
              <Link
                to="/blog"
                className="text-xs font-semibold uppercase tracking-wider text-gray-700 hover:text-[#1D4ED8] whitespace-nowrap shrink-0"
              >
                {t.navBlog}
              </Link>
              <Link
                to="/contact-us"
                className="text-xs font-semibold uppercase tracking-wider text-gray-700 hover:text-[#1D4ED8] whitespace-nowrap shrink-0"
              >
                {t.navContact}
              </Link>
            </div>
          </div>
        </nav>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-80 max-w-[85vw] bg-white h-full overflow-y-auto p-5 flex flex-col shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-gray-200">
              <span className="font-display text-xl font-extrabold uppercase tracking-tight">
                W LORD MARKET
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="p-2 text-gray-600 hover:text-black"
              >
                <X size={20} />
              </button>
            </div>

            <div className="py-4 space-y-1 border-b border-gray-200">
              <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400 px-2 pb-1">
                Navigation
              </p>
              {[
                { to: '/', label: t.navHome },
                { to: '/products', label: t.navShop },
                { to: '/custom-manufacturing', label: 'Custom Manufacturing' },
                { to: '/wholesale-orders', label: 'Wholesale Orders' },
                { to: '/request-sample', label: 'Request a Sample' },
                { to: '/private-label', label: 'Private Label Program' },
                { to: '/how-production-works', label: 'How Production Works' },
                { to: '/quality-control', label: 'Quality Control & Inspection' },
                { to: '/manufacturers', label: 'Verified Manufacturers' },
                { to: '/wholesale', label: 'Bulk Quote Desk' },
                { to: '/campaigns', label: 'Featured Campaigns' },
                { to: '/track-order', label: t.navTrackOrder },
                { to: '/seller-ranking', label: t.navSellers },
                { to: '/become-a-seller', label: t.navBecomeSeller },
                { to: '/register-seller', label: 'Seller Application Form' },
                { to: '/seller-login', label: t.navSellerLogin },
                { to: '/account', label: `${t.navAccount}${wishlist.length > 0 ? ` (${wishlist.length} saved)` : ''}` },
                { to: '/blog', label: t.navBlog },
                { to: '/about-us', label: t.navAbout },
                { to: '/contact-us', label: t.navContact },
                { to: '/admin', label: t.navAdmin },
              ].map((link) => (
                <Link
                  key={link.to}
                  to={link.to}
                  className="flex items-center justify-between px-2 py-2.5 text-sm font-semibold text-[#0D0F12] hover:bg-gray-50"
                >
                  <span>{link.label}</span>
                  <ChevronRight size={15} className="text-gray-400" />
                </Link>
              ))}
            </div>

            <div className="py-4 space-y-1 border-b border-gray-200">
              <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400 px-2 pb-1">
                {t.shopByCategory}
              </p>
              {CATEGORIES.map((cat) => (
                <Link
                  key={cat.id}
                  to={`/products?category=${cat.id}`}
                  className="block px-2 py-2 text-sm text-gray-700 hover:text-[#1D4ED8]"
                >
                  {cat.label}
                </Link>
              ))}
            </div>

            <div className="py-4 space-y-3">
              <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400 px-2">
                Language &amp; Currency
              </p>
              <div className="grid grid-cols-2 gap-2 px-2">
                <select
                  aria-label="Mobile Language"
                  value={language.code}
                  onChange={(e) => setLanguageCode(e.target.value as LanguageCode)}
                  className="border border-gray-300 px-2.5 py-2 text-xs font-semibold bg-white"
                >
                  {LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.nativeLabel}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Mobile Currency"
                  value={currency.code}
                  onChange={(e) => setCurrencyCode(e.target.value as CurrencyCode)}
                  className="border border-gray-300 px-2.5 py-2 text-xs font-mono-num font-semibold bg-white"
                >
                  {enabledCurrencies.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} ({c.symbol.trim()})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-grow">{children}</main>

      {/* Newsletter Band */}
      <section className="bg-[#0D0F12] text-white border-t border-white/10 py-12 px-4">
        <div className="max-w-7xl mx-auto grid md:grid-cols-2 gap-8 items-center">
          <div>
            <h2 className="font-display text-3xl font-bold uppercase tracking-tight">
              {t.newsletterTitle}
            </h2>
            <p className="text-sm text-gray-400 mt-1 max-w-lg">{t.newsletterSub}</p>
          </div>
          <form onSubmit={handleNewsletterSubmit} className="space-y-3">
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="email"
                required
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                placeholder={t.newsletterPlaceholder}
                className="flex-grow px-4 py-3 bg-white/10 border border-white/20 text-white placeholder:text-gray-400 text-sm focus:outline-none focus:border-white"
              />
              <button
                type="submit"
                disabled={newsletterStatus === 'saving' || !newsletterConsent}
                className="bg-[#1D4ED8] hover:bg-blue-600 text-white px-6 py-3 text-xs font-bold uppercase tracking-widest transition-colors cursor-pointer shrink-0 disabled:opacity-50"
              >
                {newsletterStatus === 'saving' ? '...' : t.subscribeBtn}
              </button>
            </div>
            <label className="flex items-start gap-2 text-[11px] text-gray-300 cursor-pointer">
              <input
                type="checkbox"
                required
                checked={newsletterConsent}
                onChange={(e) => setNewsletterConsent(e.target.checked)}
                className="mt-0.5 accent-[#1D4ED8]"
              />
              <span>
                I consent to receive catalog updates and wholesale release announcements from W LORD MARKET.
              </span>
            </label>
          </form>
          {newsletterStatus === 'done' && (
            <p className="text-xs text-emerald-400 md:col-start-2">{t.subscribedSuccess}</p>
          )}
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-[#111318] text-gray-300 pt-14 pb-8 px-4 border-t border-white/10">
        <div className="max-w-7xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 pb-12 border-b border-white/10">
          <div>
            <div className="flex items-center gap-2.5 mb-4">
              <img
                src={BRAND_LOGO_URL}
                alt="W LORD MARKET"
                referrerPolicy="no-referrer"
                className="w-10 h-10 object-cover border border-white/20"
              />
              <div>
                <div className="font-display text-xl font-extrabold text-white uppercase">
                  W LORD MARKET
                </div>
                <div className="text-[10px] uppercase tracking-widest text-gray-400">
                  wlordmarket.com
                </div>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-gray-400 mb-4">
              International clothing, leatherwear, and sportswear marketplace operating from Sialkot, Pakistan. Partner manufacturing network: Salman Sports SKT, Salman FKT &amp; Arslan Sports.
            </p>
            <p className="text-xs text-gray-400">{settings.supportAddress}</p>
            {activeSocialLinks.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-4">
                {activeSocialLinks.map((soc) => (
                  <a
                    key={soc.network}
                    href={soc.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="border border-white/20 hover:border-white px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-gray-200 hover:text-white transition-colors"
                  >
                    {soc.network}
                  </a>
                ))}
              </div>
            )}
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-widest text-white mb-4">
              Catalog
            </h3>
            <ul className="space-y-2 text-xs">
              {CATEGORIES.map((cat) => (
                <li key={cat.id}>
                  <Link
                    to={`/products?category=${cat.id}`}
                    className="hover:text-white transition-colors"
                  >
                    {cat.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-widest text-white mb-4">
              Marketplace &amp; Sellers
            </h3>
            <ul className="space-y-2 text-xs">
              <li>
                <Link to="/custom-manufacturing" className="hover:text-white transition-colors">
                  Custom Clothing Manufacturing
                </Link>
              </li>
              <li>
                <Link to="/wholesale-orders" className="hover:text-white transition-colors">
                  Wholesale Bulk Orders
                </Link>
              </li>
              <li>
                <Link to="/request-sample" className="hover:text-white transition-colors">
                  Request Sample
                </Link>
              </li>
              <li>
                <Link to="/private-label" className="hover:text-white transition-colors">
                  Private Label Clothing
                </Link>
              </li>
              <li>
                <Link to="/how-production-works" className="hover:text-white transition-colors">
                  How Production Works
                </Link>
              </li>
              <li>
                <Link to="/quality-control" className="hover:text-white transition-colors">
                  Quality Control &amp; 10-Point QC
                </Link>
              </li>
              <li>
                <Link to="/manufacturers" className="hover:text-white transition-colors">
                  Verified Manufacturers Directory
                </Link>
              </li>
              <li>
                <Link to="/wholesale" className="hover:text-white transition-colors">
                  Wholesale Quote Desk
                </Link>
              </li>
              <li>
                <Link to="/become-a-seller" className="hover:text-white transition-colors">
                  {t.navBecomeSeller}
                </Link>
              </li>
              <li>
                <Link to="/seller-login" className="hover:text-white transition-colors">
                  {t.navSellerLogin}
                </Link>
              </li>
              <li>
                <Link to="/track-order" className="hover:text-white transition-colors">
                  {t.navTrackOrder}
                </Link>
              </li>
              <li>
                <Link to="/account" className="hover:text-white transition-colors">
                  Customer Account &amp; Wishlist
                </Link>
              </li>
              <li>
                <Link to="/admin" className="hover:text-white transition-colors">
                  Admin Control Panel
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-widest text-white mb-4">
              Support &amp; Policies
            </h3>
            <ul className="space-y-2 text-xs">
              <li>
                <Link to="/about-us" className="hover:text-white transition-colors">
                  About W LORD MARKET
                </Link>
              </li>
              <li>
                <Link to="/contact-us" className="hover:text-white transition-colors">
                  {t.navContact}
                </Link>
              </li>
              <li>
                <Link to="/faq" className="hover:text-white transition-colors">
                  FAQ
                </Link>
              </li>
              <li>
                <Link to="/shipping-policy" className="hover:text-white transition-colors">
                  Shipping Policy
                </Link>
              </li>
              <li>
                <Link to="/refund-policy" className="hover:text-white transition-colors">
                  Refund &amp; Return Policy
                </Link>
              </li>
              <li>
                <Link to="/terms" className="hover:text-white transition-colors">
                  Terms &amp; Conditions
                </Link>
              </li>
              <li>
                <Link to="/privacy-policy" className="hover:text-white transition-colors">
                  Privacy Policy
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="max-w-7xl mx-auto pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-gray-500">
          <p>
            © {new Date().getFullYear()} W LORD MARKET (https://www.wlordmarket.com). {t.footerRights}
          </p>
          <p>
            Export Desk: {settings.supportEmail} · WhatsApp: +{settings.supportWhatsapp}
          </p>
        </div>
      </footer>
    </div>
  );
};

export default Layout;
