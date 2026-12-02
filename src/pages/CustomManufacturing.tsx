import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  ClipboardCheck,
  Factory,
  Layers,
  Package,
  Ruler,
  ShieldCheck,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { STUDIO_MEDIA } from '../data/catalog';
import { CustomQuoteForm } from '../components/CustomQuoteForm';
import { SizeMeasurementSystem } from '../components/SizeMeasurementSystem';
import ProductImage from '../components/ProductImage';
import SEO from '../components/SEO';

export const CustomManufacturing: React.FC = () => {
  const { settings, sellers, qualityInspections } = useStore();
  const [searchParams] = useSearchParams();
  const initialCatParam = searchParams.get('category') || '';

  const visibleCategories = useMemo(
    () =>
      (settings.customManufacturingCategories || [])
        .filter((c) => !c.hidden)
        .sort((a, b) => a.displayOrder - b.displayOrder),
    [settings.customManufacturingCategories]
  );

  const [selectedCategory, setSelectedCategory] = useState<string>(
    initialCatParam || visibleCategories[0]?.name || 'Custom Hoodies'
  );

  const verifiedManufacturers = useMemo(
    () =>
      sellers.filter(
        (s) => s.status === 'active' && (s.manufacturerVerified || s.customManufacturingOffered)
      ),
    [sellers]
  );

  const jumpToQuote = (categoryName: string) => {
    setSelectedCategory(categoryName);
    const el = document.getElementById('custom-quote-builder');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="bg-[#F8F9FA] min-h-screen">
      <SEO
        title="Custom Clothing Manufacturing — W LORD MARKET"
        description="Custom hoodies, t-shirts, tracksuits, sportswear, football jerseys, team uniforms, leather jackets, caps, and private label clothing production from verified manufacturers."
        keywords="Custom Clothing Manufacturing, Private Label Apparel, Custom Hoodies Manufacturer, Custom Football Jerseys, OEM Sportswear"
        canonicalPath="/custom-manufacturing"
      />

      {/* Hero Section */}
      <section className="bg-[#0D0F12] text-white py-12 md:py-16 px-4 border-b border-white/10">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#60A5FA] block">
              OEM &amp; Private Label · Global Apparel Production
            </span>
            <h1 className="font-display text-4xl sm:text-5xl font-extrabold uppercase tracking-tight leading-none">
              Custom Clothing Manufacturing Hub
            </h1>
            <p className="text-sm sm:text-base text-gray-300 leading-relaxed max-w-2xl">
              Connect directly with verified clothing &amp; sportswear manufacturers for custom cut-and-sew production, dye sublimation, 3D embroidery, private-label packaging, pre-production samples, and 10-point quality inspection.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={() => jumpToQuote(selectedCategory)}
                className="inline-flex items-center gap-2 bg-[#1D4ED8] hover:bg-blue-600 text-white px-6 py-3 text-xs font-bold uppercase tracking-widest transition-colors"
              >
                <span>Request a Custom Quote</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <Link
                to="/wholesale-orders"
                className="border border-white/30 hover:border-white text-white px-5 py-3 text-xs font-bold uppercase tracking-widest transition-colors"
              >
                Wholesale Orders
              </Link>
              <Link
                to="/request-sample"
                className="border border-white/30 hover:border-white text-white px-5 py-3 text-xs font-bold uppercase tracking-widest transition-colors"
              >
                Order a Sample
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="aspect-[16/10] border border-white/15 overflow-hidden bg-[#181B20]">
              <ProductImage
                src={STUDIO_MEDIA.sialkotFactory}
                alt="Custom Clothing Manufacturing Production Line"
                loading="eager"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Quick Process Strip */}
      <section className="bg-white border-b border-slate-200 py-5 px-4">
        <div className="max-w-7xl mx-auto grid grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <Link to="/how-production-works" className="flex items-center gap-2.5 text-slate-800 hover:text-blue-700">
            <Layers className="w-4 h-4 text-blue-700 shrink-0" />
            <span><strong>9-Stage Production</strong> Tracking</span>
          </Link>
          <Link to="/quality-control" className="flex items-center gap-2.5 text-slate-800 hover:text-blue-700">
            <ClipboardCheck className="w-4 h-4 text-blue-700 shrink-0" />
            <span><strong>10-Point Quality Control</strong> Inspection</span>
          </Link>
          <Link to="/private-label" className="flex items-center gap-2.5 text-slate-800 hover:text-blue-700">
            <Package className="w-4 h-4 text-blue-700 shrink-0" />
            <span><strong>Private Label</strong> Woven Tags &amp; Packs</span>
          </Link>
          <Link to="/manufacturers" className="flex items-center gap-2.5 text-slate-800 hover:text-blue-700">
            <Factory className="w-4 h-4 text-blue-700 shrink-0" />
            <span><strong>Verified Manufacturers</strong> Directory</span>
          </Link>
        </div>
      </section>

      {/* 12 Admin-Managed Custom Manufacturing Categories */}
      <section className="max-w-7xl mx-auto px-4 py-12 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-blue-700">
              12 Production Lines
            </span>
            <h2 className="font-display text-3xl font-extrabold uppercase tracking-tight text-slate-900 mt-1">
              Custom Manufacturing Categories
            </h2>
          </div>
          <a
            href="#size-charts"
            className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-blue-700 hover:underline"
          >
            <Ruler className="w-4 h-4" />
            <span>View Size &amp; Measurement Guide</span>
          </a>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {visibleCategories.map((cat) => {
            const isSelected = selectedCategory === cat.name;
            return (
              <div
                key={cat.id}
                className={`bg-white border rounded-xl p-5 flex flex-col justify-between transition-all ${
                  isSelected
                    ? 'border-blue-700 ring-2 ring-blue-100'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-base font-bold text-slate-900">{cat.name}</h3>
                    <span className="text-[11px] font-mono-num font-bold bg-slate-100 text-slate-800 px-2 py-0.5 rounded shrink-0">
                      MOQ {cat.minOrderQty}+
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{cat.description}</p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {cat.customizableOptions.map((opt) => (
                      <span
                        key={opt}
                        className="text-[11px] bg-slate-50 border border-slate-200 text-slate-700 px-2 py-0.5 rounded"
                      >
                        {opt}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => jumpToQuote(cat.name)}
                    className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-blue-700 hover:text-blue-900"
                  >
                    <span>Request Custom Quote</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <Link
                    to={`/products?q=${encodeURIComponent(cat.name.replace(/^Custom\s+/i, ''))}`}
                    className="text-[11px] font-semibold text-slate-500 hover:text-slate-800"
                  >
                    View Samples →
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Quote Request Builder */}
      <section id="custom-quote-builder" className="max-w-7xl mx-auto px-4 pb-12">
        <CustomQuoteForm key={selectedCategory} initialCategory={selectedCategory} />
      </section>

      {/* Size & Measurement System */}
      <section id="size-charts" className="max-w-7xl mx-auto px-4 pb-12">
        <SizeMeasurementSystem showCustomInputs={false} />
      </section>

      {/* Verified Manufacturers Preview */}
      <section className="max-w-7xl mx-auto px-4 pb-14 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-tight text-slate-900">
              Factory &amp; Manufacturer Network
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">
              Verified manufacturer badges and capacities appear strictly when confirmed by W LORD MARKET Administration.
            </p>
          </div>
          <Link
            to="/manufacturers"
            className="text-xs font-bold uppercase tracking-widest text-blue-700 hover:underline"
          >
            All Manufacturers →
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {verifiedManufacturers.slice(0, 4).map((seller) => {
            const passedQcCount = qualityInspections.filter(
              (qc) => qc.sellerId === seller.id && qc.passedOverall
            ).length;
            return (
              <div key={seller.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {seller.manufacturerVerified && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                        <ShieldCheck className="w-3.5 h-3.5" /> Verified Manufacturer
                      </span>
                    )}
                    {seller.isGoldSeller && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                        <Award className="w-3.5 h-3.5" /> Gold Seller
                      </span>
                    )}
                  </div>
                  <h3 className="text-base font-bold text-slate-900">{seller.shopName}</h3>
                  <p className="text-xs text-slate-600">
                    {seller.businessType || 'Apparel Manufacturer'} · {seller.city || 'Sialkot'},{' '}
                    {seller.country || 'Pakistan'}
                  </p>
                  {seller.verifiedProductionCapacity && (
                    <p className="text-xs text-slate-700">
                      <strong>Verified Capacity:</strong> {seller.verifiedProductionCapacity}
                    </p>
                  )}
                  {passedQcCount > 0 && (
                    <p className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 className="w-3.5 h-3.5" /> {passedQcCount} Logged QC Pass(es)
                    </p>
                  )}
                </div>

                <Link
                  to={`/seller/${seller.showName}`}
                  className="text-xs font-bold text-blue-700 hover:underline pt-2"
                >
                  View Manufacturer Profile →
                </Link>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};

export default CustomManufacturing;
