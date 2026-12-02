import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  CheckCircle2,
  ClipboardCheck,
  Factory,
  Layers,
  MapPin,
  Package,
  ShieldCheck,
  Tag,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { CustomQuoteForm } from '../components/CustomQuoteForm';
import { PRODUCTION_STAGES, QC_CHECKLIST_POINTS } from '../services/manufacturingUtils';
import SEO from '../components/SEO';

export const PrivateLabelPage: React.FC = () => {
  return (
    <div className="bg-[#F8F9FA] min-h-screen">
      <SEO
        title="Private Label Clothing Manufacturing — W LORD MARKET"
        description="Launch your own streetwear or sportswear label with woven neck labels, care tags, custom hangtags, frosted polybags, and OEM cut-and-sew production."
        canonicalPath="/private-label"
      />
      <section className="bg-[#0D0F12] text-white py-12 px-4">
        <div className="max-w-6xl mx-auto space-y-3">
          <span className="text-xs font-bold uppercase tracking-widest text-[#60A5FA]">
            OEM White-Label Program
          </span>
          <h1 className="font-display text-3xl sm:text-5xl font-extrabold uppercase">
            Private Label Clothing Production
          </h1>
          <p className="text-sm text-gray-300 max-w-2xl">
            Build proprietary apparel collections under your own brand label with custom patterns, Pantone fabric dyeing, neck tags, hangtags, and blind export shipping.
          </p>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 py-10 space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            {
              icon: Tag,
              title: 'Custom Woven & Care Labels',
              text: 'Damask woven main neck labels, satin fold care tags, size tabs, and heat-transfer inside neck branding in your typography.',
            },
            {
              icon: Package,
              title: 'Branded Export Packaging',
              text: 'Custom matte frosted zip bags, printed hangtags, UPC/EAN barcode stickers, and brand-specific folding tolerances.',
            },
            {
              icon: Factory,
              title: 'Full Cut-and-Sew Grading',
              text: 'Submit custom garment tech packs or select from US/UK/EU grading tables across XS–3XL with pre-production sample verification.',
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div key={card.title} className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
                <Icon className="w-6 h-6 text-blue-700" />
                <h2 className="text-lg font-bold text-slate-900">{card.title}</h2>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{card.text}</p>
              </div>
            );
          })}
        </div>

        <CustomQuoteForm initialCategory="Private Label Clothing" />
      </div>
    </div>
  );
};

export const HowProductionWorksPage: React.FC = () => {
  return (
    <div className="bg-[#F8F9FA] min-h-screen">
      <SEO
        title="How Custom Production Works — W LORD MARKET"
        description="Transparent 9-stage custom clothing manufacturing workflow from quote request, sample approval, cutting, printing/embroidery, stitching, and 10-point QC to shipment."
        canonicalPath="/how-production-works"
      />
      <section className="bg-[#0D0F12] text-white py-12 px-4">
        <div className="max-w-6xl mx-auto space-y-3">
          <span className="text-xs font-bold uppercase tracking-widest text-[#60A5FA]">
            End-to-End Manufacturing Workflow
          </span>
          <h1 className="font-display text-3xl sm:text-5xl font-extrabold uppercase">
            How Custom Production Works
          </h1>
          <p className="text-sm text-gray-300 max-w-2xl">
            Every custom order moves through structured milestones visible in your Customer Account and public non-PII Track Order lookup.
          </p>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 py-10 space-y-10">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              step: '01',
              title: 'Quote & Tech-Pack Submission',
              desc: 'Submit your garment category, quantities, sizing, fabric GSM, and artwork (.jpg, .png, .pdf, .svg, .ai).',
            },
            {
              step: '02',
              title: 'Admin Review & Quote Approval',
              desc: 'We assign a verified manufacturer, issue a clear USD quotation, and create a formal unpaid order only once you accept.',
            },
            {
              step: '03',
              title: 'Optional Sample Order',
              desc: 'Order a physical pre-production sample, inspect shipping & fit, and log feedback before bulk cutting begins.',
            },
            {
              step: '04',
              title: '9-Stage Bulk Production & QC',
              desc: 'Follow live stages from Materials Prep through Stitching, 10-Point Quality Inspection, Packaging, and International Dispatch.',
            },
          ].map((item) => (
            <div key={item.step} className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
              <span className="font-mono-num text-xs font-bold text-blue-700">STEP {item.step}</span>
              <h2 className="text-base font-bold text-slate-900">{item.title}</h2>
              <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-blue-700" />
            <h2 className="text-lg sm:text-xl font-bold text-slate-900">
              Live 9-Stage Production Tracker Stages
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {PRODUCTION_STAGES.map((stage, idx) => (
              <div
                key={stage}
                className="flex items-center gap-3 p-3 bg-slate-50 border border-slate-200 rounded-lg"
              >
                <span className="w-7 h-7 rounded-full bg-[#0D0F12] text-white text-xs font-bold flex items-center justify-center shrink-0">
                  {idx + 1}
                </span>
                <span className="text-xs sm:text-sm font-semibold text-slate-900">{stage}</span>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              to="/custom-manufacturing"
              className="px-5 py-2.5 bg-[#1D4ED8] text-white text-xs font-bold uppercase tracking-wider rounded-lg"
            >
              Start a Custom Quote
            </Link>
            <Link
              to="/request-sample"
              className="px-5 py-2.5 border border-slate-300 bg-white text-slate-900 text-xs font-bold uppercase tracking-wider rounded-lg"
            >
              Order a Sample First
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export const RequestSamplePage: React.FC = () => {
  return (
    <div className="bg-[#F8F9FA] min-h-screen">
      <SEO
        title="Order Pre-Production Sample — W LORD MARKET"
        description="Commission custom clothing and sportswear pre-production samples with tracking, customer fit feedback, and final production approval."
        canonicalPath="/request-sample"
      />
      <section className="bg-[#0D0F12] text-white py-10 px-4">
        <div className="max-w-5xl mx-auto space-y-2">
          <span className="text-xs font-bold uppercase tracking-widest text-[#60A5FA]">
            Sample Before Bulk Production
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase">
            Request a Custom Sample Order
          </h1>
          <p className="text-xs sm:text-sm text-gray-300 max-w-2xl">
            Verify fabric GSM, sizing tolerance, print sharpness, and stitching craftsmanship with a physical sample before committing to bulk quantities.
          </p>
        </div>
      </section>
      <div className="max-w-5xl mx-auto px-4 py-10">
        <CustomQuoteForm initialKind="sample_request" defaultRequestSample={true} />
      </div>
    </div>
  );
};

export const QualityControlPage: React.FC = () => {
  const { qualityInspections, sellers } = useStore();

  return (
    <div className="bg-[#F8F9FA] min-h-screen">
      <SEO
        title="10-Point Quality Control Inspection — W LORD MARKET"
        description="Explore our 10-point garment quality inspection system covering fabric GSM, color consistency, stitching, printing, embroidery, and verified inspection records."
        canonicalPath="/quality-control"
      />
      <section className="bg-[#0D0F12] text-white py-12 px-4">
        <div className="max-w-6xl mx-auto space-y-3">
          <span className="text-xs font-bold uppercase tracking-widest text-[#60A5FA]">
            Batch Inspection Protocol
          </span>
          <h1 className="font-display text-3xl sm:text-5xl font-extrabold uppercase">
            10-Point Quality Control Inspection
          </h1>
          <p className="text-sm text-gray-300 max-w-2xl">
            QC Pass verification badges are issued exclusively from logged 10-point inspection reports—never self-declared or fabricated.
          </p>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 py-10 space-y-8">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="w-5 h-5 text-blue-700" />
            <h2 className="text-lg font-bold text-slate-900">
              Mandatory 10-Point Inspection Checklist
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {QC_CHECKLIST_POINTS.map((pt, i) => (
              <div key={pt.key} className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs sm:text-sm text-slate-800 flex items-start gap-2.5">
                <span className="font-mono-num font-bold text-blue-700">{String(i + 1).padStart(2, '0')}.</span>
                <span>{pt.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Real QC Inspection Log */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="text-lg font-bold text-slate-900">
            Recent Logged Inspection Reports ({qualityInspections.length})
          </h2>
          {qualityInspections.length === 0 ? (
            <p className="text-xs sm:text-sm text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-4">
              No batch inspection reports have been logged publicly yet. Once an Admin or assigned manufacturer completes a 10-point inspection on a production order, it appears here automatically.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {qualityInspections.slice(0, 12).map((qc) => {
                const seller = sellers.find((s) => s.id === qc.sellerId);
                return (
                  <div key={qc.id} className="border border-slate-200 rounded-lg p-4 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-slate-900">
                        {qc.requestNumber || qc.id}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded font-bold ${
                          qc.passedOverall
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {qc.passedOverall ? 'QC PASSED (10/10)' : 'CORRECTION FLAGGED'}
                      </span>
                    </div>
                    <p className="text-slate-600">
                      Factory: <strong>{seller?.shopName || qc.sellerId || 'W LORD MARKET'}</strong> ·
                      Inspector: {qc.inspectorName} · {new Date(qc.inspectedAt).toLocaleDateString()}
                    </p>
                    {qc.defectsFound && (
                      <p className="text-amber-800">
                        <strong>Notes:</strong> {qc.defectsFound}
                      </p>
                    )}
                    {qc.inspectionPhotos.length > 0 && (
                      <div className="flex gap-2 pt-1">
                        {qc.inspectionPhotos.slice(0, 4).map((url, idx) => (
                          <img
                            key={idx}
                            src={url}
                            alt={`QC proof ${idx + 1}`}
                            className="w-14 h-14 object-cover rounded border border-slate-200"
                          />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const ManufacturersDirectoryPage: React.FC = () => {
  const { sellers, qualityInspections } = useStore();

  const manufacturers = useMemo(
    () =>
      sellers.filter(
        (s) =>
          s.status === 'active' &&
          (s.manufacturerVerified ||
            s.customManufacturingOffered ||
            /manufacturer|sportswear|wholesaler/i.test(s.businessType || ''))
      ),
    [sellers]
  );

  return (
    <div className="bg-[#F8F9FA] min-h-screen">
      <SEO
        title="Verified Clothing Manufacturers — W LORD MARKET"
        description="Browse approved and Admin-verified clothing manufacturers, sportswear suppliers, and outerwear workshops connected to W LORD MARKET."
        canonicalPath="/manufacturers"
      />
      <section className="bg-[#0D0F12] text-white py-12 px-4">
        <div className="max-w-7xl mx-auto space-y-3">
          <span className="text-xs font-bold uppercase tracking-widest text-[#60A5FA]">
            Global Apparel Supplier Network
          </span>
          <h1 className="font-display text-3xl sm:text-5xl font-extrabold uppercase">
            Manufacturing Partners &amp; Suppliers
          </h1>
          <p className="text-sm text-gray-300 max-w-2xl">
            Verified manufacturer badges, production capacities, and certifications are shown strictly when audited and confirmed by W LORD MARKET Administration.
          </p>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 py-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {manufacturers.map((seller) => {
          const passedQc = qualityInspections.filter(
            (q) => q.sellerId === seller.id && q.passedOverall
          ).length;
          return (
            <div
              key={seller.id}
              className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  {seller.manufacturerVerified && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold">
                      <ShieldCheck className="w-3.5 h-3.5" /> Verified Manufacturer
                    </span>
                  )}
                  {seller.isGoldSeller && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold">
                      <Award className="w-3.5 h-3.5" /> Gold Partner
                    </span>
                  )}
                </div>

                <div>
                  <h2 className="text-xl font-bold text-slate-900">{seller.shopName}</h2>
                  <p className="text-xs text-slate-600 flex items-center gap-1 mt-1">
                    <MapPin className="w-3.5 h-3.5" />
                    {seller.city || 'Sialkot'}, {seller.country || 'Pakistan'} ·{' '}
                    {seller.businessType || 'Manufacturer'}
                  </p>
                </div>

                {seller.description && (
                  <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                    {seller.description}
                  </p>
                )}

                <div className="text-xs space-y-1 text-slate-700 pt-1">
                  {seller.minOrderQtyDefault && (
                    <p>
                      <strong>Default MOQ:</strong> {seller.minOrderQtyDefault}+ pcs
                    </p>
                  )}
                  {seller.verifiedProductionCapacity && (
                    <p>
                      <strong>Verified Capacity:</strong> {seller.verifiedProductionCapacity}
                    </p>
                  )}
                  {seller.manufacturingCertifications &&
                    seller.manufacturingCertifications.length > 0 && (
                      <p>
                        <strong>Verified Certifications:</strong>{' '}
                        {seller.manufacturingCertifications.join(', ')}
                      </p>
                    )}
                  {seller.manufacturingSpecialties &&
                    seller.manufacturingSpecialties.length > 0 && (
                      <p>
                        <strong>Specialties:</strong> {seller.manufacturingSpecialties.join(', ')}
                      </p>
                    )}
                  {passedQc > 0 && (
                    <p className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" /> {passedQc} Verified QC Pass(es)
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-3 border-t border-slate-100">
                <Link
                  to={`/seller/${seller.showName}`}
                  className="px-4 py-2 bg-[#0D0F12] text-white text-xs font-bold uppercase tracking-wider rounded-lg"
                >
                  View Storefront
                </Link>
                <Link
                  to="/custom-manufacturing"
                  className="px-4 py-2 border border-slate-300 text-slate-800 text-xs font-bold uppercase tracking-wider rounded-lg"
                >
                  Request Custom Quote
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
