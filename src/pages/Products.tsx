import React, { useMemo, useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Filter, Search as SearchIcon, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { CATEGORIES } from '../data/catalog';
import { getSellerTierLabel, isProductPubliclyVisible } from '../services/commissionUtils';
import ProductCard from '../components/ProductCard';
import SEO from '../components/SEO';

const ITEMS_PER_PAGE = 24;

export const Products: React.FC = () => {
  const { products, sellers, searchProducts, formatPrice, t } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();

  const [queryTerm, setQueryTerm] = useState(searchParams.get('q') || '');
  const [selectedCategory, setSelectedCategory] = useState(
    searchParams.get('category') || 'all'
  );
  const [selectedSeller, setSelectedSeller] = useState(
    searchParams.get('seller') || 'all'
  );
  const [selectedTier, setSelectedTier] = useState(
    searchParams.get('tier') || 'all'
  );
  const [selectedCountry, setSelectedCountry] = useState(
    searchParams.get('country') || 'all'
  );
  const [wholesaleOnly, setWholesaleOnly] = useState(
    searchParams.get('wholesale') === '1'
  );
  const [selectedSize, setSelectedSize] = useState('all');
  const [selectedColor, setSelectedColor] = useState('all');
  const [offerFilter, setOfferFilter] = useState(searchParams.get('offer') || 'all');
  const [maxPrice, setMaxPrice] = useState<number>(500);
  const [minRating, setMinRating] = useState<number>(0);
  const [sortBy, setSortBy] = useState<string>(searchParams.get('sort') || 'newest');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState<number>(1);

  useEffect(() => {
    setQueryTerm(searchParams.get('q') || '');
    setSelectedCategory(searchParams.get('category') || 'all');
    setSelectedSeller(searchParams.get('seller') || 'all');
    setSelectedTier(searchParams.get('tier') || 'all');
    setSelectedCountry(searchParams.get('country') || 'all');
    setWholesaleOnly(searchParams.get('wholesale') === '1');
    setOfferFilter(searchParams.get('offer') || 'all');
    if (searchParams.get('sort')) {
      setSortBy(searchParams.get('sort') || 'newest');
    }
    setCurrentPage(1);
  }, [searchParams]);

  const publicProducts = useMemo(
    () => products.filter((p) => isProductPubliclyVisible(p, sellers)),
    [products, sellers]
  );

  const availableSizes = useMemo(() => {
    const set = new Set<string>();
    publicProducts.forEach((p) => p.sizes?.forEach((s) => set.add(s)));
    return Array.from(set);
  }, [publicProducts]);

  const availableColors = useMemo(() => {
    const set = new Set<string>();
    publicProducts.forEach((p) => p.colors?.forEach((c) => set.add(c)));
    return Array.from(set).slice(0, 16);
  }, [publicProducts]);

  const availableCountries = useMemo(() => {
    const set = new Set<string>();
    sellers
      .filter((s) => s.status === 'active')
      .forEach((s) => set.add((s.country || 'Pakistan').trim()));
    return Array.from(set).sort();
  }, [sellers]);

  const filteredProducts = useMemo(() => {
    let list = searchProducts(queryTerm, selectedCategory);

    if (offerFilter === 'sale') {
      list = list.filter(
        (p) => typeof p.salePrice === 'number' && p.salePrice > 0 && p.salePrice < p.price
      );
    }
    if (selectedSeller !== 'all') {
      list = list.filter((p) => p.sellerId === selectedSeller);
    }
    if (selectedTier !== 'all') {
      list = list.filter((p) => {
        const s = sellers.find((item) => item.id === p.sellerId);
        if (selectedTier === 'gold') return Boolean(s?.isGoldSeller || s?.tier === 'gold' || p.isGoldSeller);
        if (selectedTier === 'seller') return s?.tier === 'seller' && !s.isGoldSeller;
        return !s || (s.tier === 'standard' && !s.isGoldSeller);
      });
    }
    if (selectedCountry !== 'all') {
      list = list.filter((p) => {
        const s = sellers.find((item) => item.id === p.sellerId);
        return (s?.country || 'Pakistan').toLowerCase() === selectedCountry.toLowerCase();
      });
    }
    if (wholesaleOnly) {
      list = list.filter(
        (p) =>
          (typeof p.wholesalePrice === 'number' && p.wholesalePrice > 0) ||
          (typeof p.minOrderQty === 'number' && p.minOrderQty > 1) ||
          p.category === 'custom'
      );
    }
    if (selectedSize !== 'all') {
      list = list.filter((p) => p.sizes?.includes(selectedSize));
    }
    if (selectedColor !== 'all') {
      list = list.filter((p) => p.colors?.includes(selectedColor));
    }
    list = list.filter((p) => {
      const effective =
        typeof p.salePrice === 'number' && p.salePrice > 0 && p.salePrice < p.price
          ? p.salePrice
          : p.price;
      return effective <= maxPrice;
    });
    if (minRating > 0) {
      list = list.filter((p) => (p.rating || 5) >= minRating);
    }

    const copy = [...list];
    if (sortBy === 'price-asc') {
      copy.sort((a, b) => (a.salePrice || a.price) - (b.salePrice || b.price));
    } else if (sortBy === 'price-desc') {
      copy.sort((a, b) => (b.salePrice || b.price) - (a.salePrice || a.price));
    } else if (sortBy === 'rating') {
      copy.sort((a, b) => (b.rating || 5) - (a.rating || 5));
    } else {
      copy.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    }
    return copy;
  }, [
    searchProducts,
    queryTerm,
    selectedCategory,
    offerFilter,
    selectedSeller,
    selectedTier,
    selectedCountry,
    wholesaleOnly,
    sellers,
    selectedSize,
    selectedColor,
    maxPrice,
    minRating,
    sortBy,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedProducts = useMemo(() => {
    const start = (safePage - 1) * ITEMS_PER_PAGE;
    return filteredProducts.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredProducts, safePage]);

  useEffect(() => {
    setCurrentPage(1);
  }, [
    queryTerm,
    selectedCategory,
    offerFilter,
    selectedSeller,
    selectedTier,
    selectedCountry,
    wholesaleOnly,
    selectedSize,
    selectedColor,
    maxPrice,
    minRating,
    sortBy,
  ]);

  const handlePageChange = (page: number) => {
    const target = Math.max(1, Math.min(totalPages, page));
    setCurrentPage(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleReset = () => {
    setQueryTerm('');
    setSelectedCategory('all');
    setOfferFilter('all');
    setSelectedSeller('all');
    setSelectedTier('all');
    setSelectedCountry('all');
    setWholesaleOnly(false);
    setSelectedSize('all');
    setSelectedColor('all');
    setMaxPrice(500);
    setMinRating(0);
    setSortBy('newest');
    setCurrentPage(1);
    setSearchParams({});
  };

  const activeCategoryObj = CATEGORIES.find((c) => c.id === selectedCategory);
  const seoTitle = activeCategoryObj
    ? `${activeCategoryObj.label} — Factory-Direct from Sialkot | W LORD MARKET`
    : offerFilter === 'sale'
    ? 'Special Markdown Offers — W LORD MARKET'
    : 'Wholesale Clothing & Custom Sportswear Catalog — W LORD MARKET';

  return (
    <div className="bg-[#F8F9FA] min-h-screen py-8 px-4">
      <SEO
        title={seoTitle}
        description={
          activeCategoryObj
            ? `${activeCategoryObj.label}: ${activeCategoryObj.description}. Exported worldwide from Sialkot, Pakistan in USD pricing.`
            : 'Browse wholesale hoodies, custom t-shirts, tracksuits, leather jackets, custom football jerseys, and team sportswear crafted in Sialkot, Pakistan.'
        }
        keywords="Custom Sportswear Manufacturer, Wholesale Hoodies, Custom Football Jerseys, Tracksuit Manufacturer, Sportswear Supplier, Leather Jackets, Custom T-Shirts, Clothing Manufacturer Pakistan, Wholesale Clothing"
        canonicalPath={selectedCategory !== 'all' ? `/products?category=${selectedCategory}` : '/products'}
      />

      <div className="max-w-7xl mx-auto">
        <div className="bg-white border border-gray-200 p-6 mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-tight">
              {offerFilter === 'sale'
                ? 'Special Offers'
                : wholesaleOnly
                ? 'Wholesale & Bulk Catalog'
                : selectedCategory === 'all'
                ? t.navShop
                : activeCategoryObj?.label || t.navShop}
            </h1>
            <p className="text-xs text-gray-500 mt-1">
              {filteredProducts.length} verified factory-direct items available · Priced in USD
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-grow sm:flex-grow-0">
              <SearchIcon
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                type="text"
                value={queryTerm}
                onChange={(e) => setQueryTerm(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="pl-9 pr-3 py-2.5 min-h-[44px] border border-gray-300 text-sm bg-white w-full sm:w-64 focus:outline-none focus:border-[#0D0F12]"
              />
            </div>

            <select
              aria-label={t.sortBy}
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="border border-gray-300 px-3 py-2.5 min-h-[44px] text-xs font-semibold uppercase tracking-wider bg-white focus:outline-none"
            >
              <option value="newest">{t.sortNewest}</option>
              <option value="price-asc">{t.sortPriceAsc}</option>
              <option value="price-desc">{t.sortPriceDesc}</option>
              <option value="rating">{t.sortRating}</option>
            </select>

            <button
              type="button"
              onClick={() => setMobileFiltersOpen(!mobileFiltersOpen)}
              className="lg:hidden inline-flex items-center gap-1.5 border border-[#0D0F12] px-3 py-2.5 min-h-[44px] text-xs font-bold uppercase tracking-wider bg-white"
            >
              <Filter size={14} />
              <span>{t.filters}</span>
            </button>
          </div>
        </div>

        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Sidebar Filters */}
          <aside
            className={`lg:col-span-3 bg-white border border-gray-200 p-5 space-y-5 ${
              mobileFiltersOpen ? 'block' : 'hidden lg:block'
            }`}
          >
            <div className="flex items-center justify-between pb-3 border-b border-gray-200">
              <span className="text-xs font-bold uppercase tracking-widest">
                {t.filters}
              </span>
              <button
                type="button"
                onClick={handleReset}
                className="text-[11px] font-semibold text-[#1D4ED8] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <X size={12} />
                <span>{t.clearFilters}</span>
              </button>
            </div>

            <label className="flex items-center gap-2.5 border border-gray-200 bg-[#F8F9FA] p-3 text-xs font-bold uppercase tracking-wider cursor-pointer">
              <input
                type="checkbox"
                checked={wholesaleOnly}
                onChange={(e) => setWholesaleOnly(e.target.checked)}
                className="accent-[#1D4ED8] w-4 h-4"
              />
              <span>Wholesale / Bulk Pricing Only</span>
            </label>

            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
                Category
              </h2>
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('all')}
                  className={`block w-full text-left px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                    selectedCategory === 'all'
                      ? 'bg-[#0D0F12] text-white'
                      : 'text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  {t.allCategories}
                </button>
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`block w-full text-left px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                      selectedCategory === cat.id
                        ? 'bg-[#0D0F12] text-white'
                        : 'text-gray-700 hover:bg-gray-100'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
                {t.priceRange}: <span className="font-mono-num text-[#0D0F12]">{formatPrice(maxPrice)}</span>
              </h2>
              <input
                type="range"
                min={20}
                max={500}
                step={5}
                value={maxPrice}
                onChange={(e) => setMaxPrice(Number(e.target.value))}
                className="w-full accent-[#1D4ED8]"
              />
            </div>

            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
                {t.sellerLabel}
              </h2>
              <select
                value={selectedSeller}
                onChange={(e) => setSelectedSeller(e.target.value)}
                className="w-full border border-gray-300 px-2.5 py-2.5 min-h-[40px] text-xs bg-white"
              >
                <option value="all">All Verified Sellers</option>
                {sellers
                  .filter((s) => s.status === 'active')
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.shopName} ({getSellerTierLabel(s.tier)})
                    </option>
                  ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
                  Seller Tier
                </h2>
                <select
                  value={selectedTier}
                  onChange={(e) => setSelectedTier(e.target.value)}
                  className="w-full border border-gray-300 px-2.5 py-2.5 min-h-[40px] text-xs bg-white"
                >
                  <option value="all">All Seller Tiers</option>
                  <option value="gold">Gold Seller Only</option>
                  <option value="seller">Standard Seller</option>
                  <option value="standard">New Seller</option>
                </select>
              </div>

              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
                  Supplier Country
                </h2>
                <select
                  value={selectedCountry}
                  onChange={(e) => setSelectedCountry(e.target.value)}
                  className="w-full border border-gray-300 px-2.5 py-2.5 min-h-[40px] text-xs bg-white"
                >
                  <option value="all">All Countries</option>
                  {availableCountries.map((cnt) => (
                    <option key={cnt} value={cnt}>
                      {cnt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
                {t.size}
              </h2>
              <select
                value={selectedSize}
                onChange={(e) => setSelectedSize(e.target.value)}
                className="w-full border border-gray-300 px-2.5 py-2.5 min-h-[40px] text-xs bg-white"
              >
                <option value="all">All Sizes</option>
                {availableSizes.map((sz) => (
                  <option key={sz} value={sz}>
                    {sz}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
                {t.color}
              </h2>
              <select
                value={selectedColor}
                onChange={(e) => setSelectedColor(e.target.value)}
                className="w-full border border-gray-300 px-2.5 py-2.5 min-h-[40px] text-xs bg-white"
              >
                <option value="all">All Colors</option>
                {availableColors.map((col) => (
                  <option key={col} value={col}>
                    {col}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
                Minimum Rating
              </h2>
              <select
                value={minRating}
                onChange={(e) => setMinRating(Number(e.target.value))}
                className="w-full border border-gray-300 px-2.5 py-2.5 min-h-[40px] text-xs bg-white"
              >
                <option value={0}>Any Rating</option>
                <option value={4}>4.0+ Stars</option>
                <option value={4.5}>4.5+ Stars</option>
                <option value={4.8}>4.8+ Stars</option>
              </select>
            </div>
          </aside>

          {/* Product Grid */}
          <div className="lg:col-span-9">
            {filteredProducts.length > 0 ? (
              <div className="space-y-8">
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                  {paginatedProducts.map((product) => (
                    <ProductCard key={product.id} product={product} />
                  ))}
                </div>

                {totalPages > 1 && (
                  <div className="bg-white border border-gray-200 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs text-gray-600 font-mono-num">
                      Showing {(safePage - 1) * ITEMS_PER_PAGE + 1}–
                      {Math.min(safePage * ITEMS_PER_PAGE, filteredProducts.length)} of{' '}
                      {filteredProducts.length} items
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handlePageChange(safePage - 1)}
                        disabled={safePage <= 1}
                        className="inline-flex items-center gap-1 border border-gray-300 px-3 py-1.5 text-xs font-bold uppercase tracking-wider hover:bg-gray-100 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <ChevronLeft size={14} />
                        <span>Prev</span>
                      </button>

                      <span className="px-3 py-1.5 text-xs font-mono-num font-bold text-[#0D0F12]">
                        Page {safePage} / {totalPages}
                      </span>

                      <button
                        type="button"
                        onClick={() => handlePageChange(safePage + 1)}
                        disabled={safePage >= totalPages}
                        className="inline-flex items-center gap-1 border border-gray-300 px-3 py-1.5 text-xs font-bold uppercase tracking-wider hover:bg-gray-100 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <span>Next</span>
                        <ChevronRight size={14} />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-white border border-gray-200 p-12 text-center">
                <p className="text-base font-bold text-[#0D0F12] mb-2">{t.noResults}</p>
                <p className="text-xs text-gray-500 mb-5">
                  Try clearing filters or searching terms like Hoodie, Tracksuit, Leather Jacket, or Football.
                </p>
                <button
                  type="button"
                  onClick={handleReset}
                  className="bg-[#0D0F12] text-white px-5 py-2.5 text-xs font-bold uppercase tracking-widest cursor-pointer"
                >
                  {t.clearFilters}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Products;
