import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  DollarSign,
  Download,
  ExternalLink,
  Lock,
  MessageCircle,
  Package,
  Plus,
  Search,
  ShieldCheck,
  Truck,
  FileText,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  calculateQuotationTotalUsd,
  generateManufacturingCsv,
  MANUFACTURING_STATUS_LIST,
  PRODUCTION_STAGES,
  SAMPLE_STAGES,
} from '../services/manufacturingUtils';
import { formatCustomMeasurements } from '../data/sizeCharts';
import { DEFAULT_CUSTOM_MANUFACTURING_CATEGORIES } from '../data/catalog';
import { buildWhatsAppManufacturingUrl } from '../services/notifications';
import { sanitizeSafeUrl } from '../services/authUtils';
import { triggerTextDownload } from '../services/backupUtils';
import {
  CustomManufacturingCategory,
  ManufacturingRequest,
  ManufacturingRequestKind,
  ManufacturingRequestStatus,
  ProductionStage,
  SampleOrderStage,
  Seller,
} from '../types/marketplace';
import { QualityInspectionForm } from './QualityInspectionForm';

interface AdminManufacturingHubProps {
  onNotify: (msg: string) => void;
}

export const AdminManufacturingHub: React.FC<AdminManufacturingHubProps> = ({
  onNotify,
}) => {
  const {
    manufacturingRequests,
    qualityInspections,
    sellers,
    settings,
    assignManufacturerAdmin,
    updateManufacturingStatusAdmin,
    saveManufacturingQuotation,
    updateSampleOrder,
    updateProductionProgress,
    getManufacturingInternalNote,
    saveManufacturingInternalNote,
    updateSellerAdmin,
    updateManufacturingCategoriesAdmin,
  } = useStore();

  const [subTab, setSubTab] = useState<'requests' | 'manufacturers' | 'categories'>(
    'requests'
  );
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ManufacturingRequestStatus>('all');
  const [kindFilter, setKindFilter] = useState<'all' | ManufacturingRequestKind>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [toolTab, setToolTab] = useState<
    Record<string, 'details' | 'assign_quote' | 'sample_prod' | 'internal' | 'qc'>
  >({});

  // Draft states keyed by requestId
  const [selectedSellerAssign, setSelectedSellerAssign] = useState<Record<string, string>>({});
  const [statusOverrides, setStatusOverrides] = useState<Record<string, ManufacturingRequestStatus>>({});
  const [quoteDrafts, setQuoteDrafts] = useState<
    Record<
      string,
      {
        unitPriceUsd: string;
        moq: string;
        sampleCostUsd: string;
        customizationCostUsd: string;
        packagingCostUsd: string;
        shippingEstimateUsd: string;
        productionTimeEstimate: string;
        expiryDate: string;
        termsAndConditions: string;
        note: string;
      }
    >
  >({});
  const [sampleDrafts, setSampleDrafts] = useState<
    Record<
      string,
      {
        stage: SampleOrderStage;
        samplePriceUsd: string;
        sampleCarrier: string;
        sampleTrackingNumber: string;
      }
    >
  >({});
  const [prodDrafts, setProdDrafts] = useState<
    Record<
      string,
      {
        currentStage: ProductionStage;
        estimatedCompletionDate: string;
        publicUpdateNote: string;
      }
    >
  >({});
  const [internalDrafts, setInternalDrafts] = useState<
    Record<string, { internalFactoryNotes: string; costNotes: string; loaded?: boolean }>
  >({});
  const [lastWhatsappUrls, setLastWhatsappUrls] = useState<Record<string, string>>({});

  // Verified Manufacturers editor drafts
  const [mfgEdits, setMfgEdits] = useState<
    Record<
      string,
      {
        verified: boolean;
        capacity: string;
        certs: string;
        moq: string;
      }
    >
  >({});

  // Custom Manufacturing Categories editor
  const initialCategories = useMemo(
    () =>
      (settings.customManufacturingCategories &&
      settings.customManufacturingCategories.length > 0
        ? settings.customManufacturingCategories
        : DEFAULT_CUSTOM_MANUFACTURING_CATEGORIES
      )
        .slice()
        .sort((a, b) => a.displayOrder - b.displayOrder),
    [settings.customManufacturingCategories]
  );
  const [categoriesDraft, setCategoriesDraft] =
    useState<CustomManufacturingCategory[]>(initialCategories);
  const [newCatName, setNewCatName] = useState('');
  const [newCatMoq, setNewCatMoq] = useState('25');
  const [newCatOptions, setNewCatOptions] = useState('Screen Print, Embroidery, Private Label');
  const [newCatDesc, setNewCatDesc] = useState('');

  const filteredRequests = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return manufacturingRequests.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (kindFilter !== 'all' && r.requestKind !== kindFilter) return false;
      if (!q) return true;
      return (
        r.requestNumber.toLowerCase().includes(q) ||
        r.customerName.toLowerCase().includes(q) ||
        r.customerEmail.toLowerCase().includes(q) ||
        r.productName.toLowerCase().includes(q) ||
        r.productCategory.toLowerCase().includes(q) ||
        (r.assignedSellerName || '').toLowerCase().includes(q)
      );
    });
  }, [manufacturingRequests, searchTerm, statusFilter, kindFilter]);

  const openRequest = (req: ManufacturingRequest) => {
    if (expandedId === req.id) {
      setExpandedId(null);
      return;
    }
    setExpandedId(req.id);
    if (!toolTab[req.id]) {
      setToolTab((prev) => ({ ...prev, [req.id]: 'details' }));
    }
    const activeSellers = sellers.filter((s) => s.status === 'active');
    setSelectedSellerAssign((prev) => ({
      ...prev,
      [req.id]: prev[req.id] || req.assignedSellerId || activeSellers[0]?.id || '',
    }));
    setStatusOverrides((prev) => ({
      ...prev,
      [req.id]: prev[req.id] || req.status,
    }));

    const defaultExpiry = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
    setQuoteDrafts((prev) => ({
      ...prev,
      [req.id]: prev[req.id] || {
        unitPriceUsd: req.quotation
          ? String(req.quotation.unitPriceUsd)
          : String(req.targetPricePerPieceUsd || 18),
        moq: req.quotation
          ? String(req.quotation.moq)
          : String(Math.max(10, req.requiredQuantity || 50)),
        sampleCostUsd: req.quotation ? String(req.quotation.sampleCostUsd) : '65',
        customizationCostUsd: req.quotation
          ? String(req.quotation.customizationCostUsd)
          : '150',
        packagingCostUsd: req.quotation ? String(req.quotation.packagingCostUsd) : '80',
        shippingEstimateUsd: req.quotation
          ? String(req.quotation.shippingEstimateUsd)
          : '140',
        productionTimeEstimate:
          req.quotation?.productionTimeEstimate || '18–25 business days',
        expiryDate: req.quotation?.expiryDate?.slice(0, 10) || defaultExpiry,
        termsAndConditions:
          req.quotation?.termsAndConditions ||
          '30% production deposit via W LORD MARKET Admin invoice upon quote acceptance; balance due before export shipment.',
        note: '',
      },
    }));

    setSampleDrafts((prev) => ({
      ...prev,
      [req.id]: prev[req.id] || {
        stage: req.sampleOrder?.stage || 'Sample Requested',
        samplePriceUsd: req.sampleOrder?.samplePriceUsd
          ? String(req.sampleOrder.samplePriceUsd)
          : '65',
        sampleCarrier: req.sampleOrder?.sampleCarrier || 'DHL Express',
        sampleTrackingNumber: req.sampleOrder?.sampleTrackingNumber || '',
      },
    }));

    setProdDrafts((prev) => ({
      ...prev,
      [req.id]: prev[req.id] || {
        currentStage: req.production?.currentStage || 'Order Approved',
        estimatedCompletionDate:
          req.production?.estimatedCompletionDate?.slice(0, 10) || '',
        publicUpdateNote: req.production?.publicUpdateNote || '',
      },
    }));

    if (!internalDrafts[req.id]?.loaded) {
      getManufacturingInternalNote(req.id)
        .then((note) => {
          setInternalDrafts((prev) => ({
            ...prev,
            [req.id]: {
              internalFactoryNotes: note?.internalFactoryNotes || '',
              costNotes: note?.costNotes || '',
              loaded: true,
            },
          }));
        })
        .catch(() => {});
    }
  };

  const handleSaveCategories = async () => {
    const normalized = categoriesDraft.map((cat, idx) => ({
      ...cat,
      displayOrder: idx + 1,
    }));
    await updateManufacturingCategoriesAdmin(normalized);
    onNotify(`Updated ${normalized.length} custom manufacturing categories.`);
  };

  const handleAddCategory = () => {
    if (!newCatName.trim()) return;
    const slug = newCatName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    const added: CustomManufacturingCategory = {
      id: `mfg-${slug}-${Date.now().toString(36)}`,
      name: newCatName.trim(),
      slug,
      description:
        newCatDesc.trim() ||
        'Custom OEM & private label production line from verified Sialkot factories.',
      minOrderQty: Math.max(1, Number(newCatMoq) || 25),
      customizableOptions: newCatOptions
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean),
      hidden: false,
      displayOrder: categoriesDraft.length + 1,
    };
    setCategoriesDraft((prev) => [...prev, added]);
    setNewCatName('');
    setNewCatDesc('');
  };

  return (
    <div className="space-y-6">
      {/* Header & Sub-Tabs */}
      <div className="bg-white border border-gray-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-extrabold uppercase tracking-tight">
              Custom Manufacturing, Wholesale RFQs &amp; QC Control
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Assign buyer quote requests to verified factories, issue itemized USD quotes, manage samples &amp; 9-stage production, inspect 10-point QC logs, and verify factory capacities.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs font-mono-num">
            <span className="border border-blue-200 bg-blue-50 text-[#1D4ED8] px-3 py-1.5 font-bold">
              {manufacturingRequests.length} Requests
            </span>
            <span className="border border-emerald-200 bg-emerald-50 text-emerald-800 px-3 py-1.5 font-bold">
              {qualityInspections.filter((q) => q.passedOverall).length} Passed QC Reports
            </span>
            <span className="border border-gray-200 bg-[#F8F9FA] px-3 py-1.5 font-bold">
              {sellers.filter((s) => s.manufacturerVerified).length} Verified Manufacturers
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 border-t border-gray-100 pt-3">
          {[
            ['requests', `Manufacturing & Wholesale RFQs (${manufacturingRequests.length})`],
            ['manufacturers', `Verified Manufacturers & Capacity (${sellers.length})`],
            ['categories', `Custom Categories (${categoriesDraft.length})`],
          ].map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => setSubTab(k as typeof subTab)}
              className={`min-h-[40px] px-4 py-2 text-xs font-bold uppercase tracking-wider border cursor-pointer ${
                subTab === k
                  ? 'bg-[#0D0F12] text-white border-[#0D0F12]'
                  : 'bg-white text-gray-700 border-gray-300 hover:border-[#0D0F12]'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      {/* SUBTAB 1: MANUFACTURING REQUESTS & QUOTES */}
      {subTab === 'requests' && (
        <div className="space-y-4">
          <div className="bg-white border border-gray-200 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search size={15} className="absolute left-3 top-3 text-gray-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search Request #, Customer, Product, Factory..."
                className="w-full min-h-[40px] border border-gray-300 pl-9 pr-3 text-xs"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <select
                value={kindFilter}
                onChange={(e) => setKindFilter(e.target.value as typeof kindFilter)}
                className="min-h-[40px] border border-gray-300 bg-white px-2.5 text-xs font-semibold"
              >
                <option value="all">All Request Kinds</option>
                <option value="custom_quote">Custom Quote</option>
                <option value="wholesale_order">Wholesale Order</option>
                <option value="sample_request">Sample Request</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
                className="min-h-[40px] border border-gray-300 bg-white px-2.5 text-xs font-semibold"
              >
                <option value="all">All Statuses</option>
                {MANUFACTURING_STATUS_LIST.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => {
                  const csv = generateManufacturingCsv(filteredRequests);
                  triggerTextDownload(
                    `W_LORD_MARKET_Manufacturing_${new Date().toISOString().slice(0, 10)}.csv`,
                    csv
                  );
                  onNotify(`Exported ${filteredRequests.length} manufacturing record(s) to CSV.`);
                }}
                className="min-h-[40px] inline-flex items-center gap-1.5 bg-[#0D0F12] text-white px-3.5 text-xs font-bold uppercase cursor-pointer"
              >
                <Download size={13} />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          {filteredRequests.length === 0 ? (
            <div className="bg-white border border-gray-200 p-10 text-center text-sm text-gray-500">
              No manufacturing or wholesale requests match the current filter.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredRequests.map((req) => {
                const isOpen = expandedId === req.id;
                const tool = toolTab[req.id] || 'details';
                const qDraft = quoteDrafts[req.id];
                const sDraft = sampleDrafts[req.id];
                const pDraft = prodDrafts[req.id];
                const iDraft = internalDrafts[req.id];
                const reqQcReports = qualityInspections.filter((q) => q.requestId === req.id);
                const customMeas = formatCustomMeasurements(req.customMeasurements);
                const waUrl = req.customerPhone
                  ? buildWhatsAppManufacturingUrl(req.customerPhone, {
                      requestNumber: req.requestNumber,
                      customerName: req.customerName,
                      productName: req.productName,
                      quantity: req.requiredQuantity,
                      status: req.status,
                      totalUsd: req.quotation?.totalEstimatedUsd,
                    })
                  : undefined;

                return (
                  <div key={req.id} className="bg-white border border-gray-200">
                    <div className="p-4 flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono-num text-sm font-bold text-[#0D0F12]">
                            {req.requestNumber}
                          </span>
                          <span className="px-2 py-0.5 text-[10px] font-bold uppercase bg-blue-50 text-[#1D4ED8] border border-blue-200">
                            {req.requestKind.replace('_', ' ')}
                          </span>
                          <span className="px-2 py-0.5 text-[10px] font-bold uppercase bg-[#F8F9FA] border border-gray-300">
                            {req.status}
                          </span>
                          {req.quotation && (
                            <span className="px-2 py-0.5 text-[10px] font-bold uppercase bg-emerald-50 text-emerald-800 border border-emerald-200 font-mono-num">
                              Quote: ${req.quotation.totalEstimatedUsd} ({req.quotation.customerDecision || 'pending'})
                            </span>
                          )}
                        </div>
                        <div className="text-sm font-bold text-[#0D0F12]">
                          {req.productName} ·{' '}
                          <span className="font-mono-num">
                            {req.requiredQuantity} {req.quantityLabel || 'pcs'}
                          </span>
                        </div>
                        <div className="text-xs text-gray-500">
                          Buyer: <strong>{req.customerName}</strong> ({req.customerEmail}) · Country: {req.deliveryCountry}{' '}
                          {req.assignedSellerName ? (
                            <span className="text-[#1D4ED8] font-semibold">
                              · Factory: {req.assignedSellerName}
                            </span>
                          ) : (
                            <span className="text-amber-700 font-semibold">· Unassigned</span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {waUrl && (
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="min-h-[40px] inline-flex items-center gap-1 border border-emerald-300 bg-emerald-50 text-emerald-800 px-3 py-1.5 text-xs font-bold uppercase"
                          >
                            <MessageCircle size={13} />
                            <span>WhatsApp</span>
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => openRequest(req)}
                          className="min-h-[40px] bg-[#0D0F12] hover:bg-[#1D4ED8] text-white px-4 py-2 text-xs font-bold uppercase cursor-pointer"
                        >
                          {isOpen ? 'Close' : 'Open Desk'}
                        </button>
                      </div>
                    </div>

                    {isOpen && (
                      <div className="border-t border-gray-200 bg-[#F8F9FA] p-4 sm:p-5 space-y-4 text-xs">
                        <div className="flex flex-wrap gap-2">
                          {(
                            [
                              ['details', 'Buyer Specs & Files', FileText],
                              ['assign_quote', 'Assign Factory & Quote', DollarSign],
                              ['sample_prod', 'Samples & 9-Step Stage', Truck],
                              ['internal', 'Internal Factory Notes', Lock],
                              ['qc', `10-Point QC (${reqQcReports.length})`, ClipboardCheck],
                            ] as const
                          ).map(([k, lbl, Icon]) => (
                            <button
                              key={k}
                              type="button"
                              onClick={() => setToolTab((prev) => ({ ...prev, [req.id]: k }))}
                              className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold uppercase border cursor-pointer ${
                                tool === k
                                  ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                                  : 'bg-white text-gray-700 border-gray-300'
                              }`}
                            >
                              <Icon size={13} />
                              <span>{lbl}</span>
                            </button>
                          ))}
                        </div>

                        {lastWhatsappUrls[req.id] && (
                          <div className="bg-emerald-50 border border-emerald-300 p-3 flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-emerald-900">
                              Customer summary ready for instant WhatsApp follow-up:
                            </span>
                            <a
                              href={lastWhatsappUrls[req.id]}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 bg-emerald-700 text-white px-3 py-1.5 font-bold uppercase"
                            >
                              <MessageCircle size={13} />
                              <span>Open WhatsApp Share</span>
                            </a>
                          </div>
                        )}

                        {tool === 'details' && (
                          <div className="bg-white border border-gray-200 p-4 space-y-2.5">
                            <div className="grid sm:grid-cols-3 gap-3">
                              <div>
                                <span className="text-[10px] uppercase text-gray-500 block">Business / Team</span>
                                <strong>{req.businessName || 'Individual / Brand'}</strong>
                              </div>
                              <div>
                                <span className="text-[10px] uppercase text-gray-500 block">Phone / WhatsApp</span>
                                <strong>{req.customerPhone || 'Not provided'}</strong>
                              </div>
                              <div>
                                <span className="text-[10px] uppercase text-gray-500 block">Category &amp; Wholesale Type</span>
                                <strong>
                                  {req.productCategory}
                                  {req.wholesaleOrderType ? ` (${req.wholesaleOrderType})` : ''}
                                </strong>
                              </div>
                              <div>
                                <span className="text-[10px] uppercase text-gray-500 block">Sizes</span>
                                <strong>{req.sizeBreakdown}</strong>
                              </div>
                              <div>
                                <span className="text-[10px] uppercase text-gray-500 block">Fabric / GSM</span>
                                <strong>
                                  {req.fabricType || 'Open'} {req.fabricWeightGsm || ''}
                                </strong>
                              </div>
                              <div>
                                <span className="text-[10px] uppercase text-gray-500 block">Target Price / Delivery</span>
                                <strong className="font-mono-num">
                                  {req.targetPricePerPieceUsd ? `$${req.targetPricePerPieceUsd}/pc` : 'Open'} ·{' '}
                                  {req.requiredDeliveryDate || 'Standard'}
                                </strong>
                              </div>
                            </div>

                            {customMeas && (
                              <div>
                                <strong>Custom Measurements:</strong> {customMeas}
                              </div>
                            )}
                            {req.logoPrintingDetails && (
                              <div>
                                <strong>Printing:</strong> {req.logoPrintingDetails}
                              </div>
                            )}
                            {req.embroideryDetails && (
                              <div>
                                <strong>Embroidery / Labeling:</strong> {req.embroideryDetails}
                              </div>
                            )}
                            {req.packagingDetails && (
                              <div>
                                <strong>Packaging:</strong> {req.packagingDetails}
                              </div>
                            )}
                            {req.additionalInstructions && (
                              <div className="bg-[#F8F9FA] p-2.5 border border-gray-200">
                                <strong>Instructions:</strong> {req.additionalInstructions}
                              </div>
                            )}
                            {req.linkedOrderNumber && (
                              <div className="bg-blue-50 border border-blue-200 p-2.5 text-[#1D4ED8] font-bold">
                                Linked Unpaid Formal Order:{' '}
                                <span className="font-mono-num">{req.linkedOrderNumber}</span> (Manage payment invoice in Orders &amp; Pay tab)
                              </div>
                            )}
                            {req.attachments && req.attachments.length > 0 && (
                              <div className="pt-2 border-t border-gray-100 flex flex-wrap gap-2">
                                {req.attachments.map((att) => {
                                  const safeUrl = sanitizeSafeUrl(att.url, true);
                                  return safeUrl ? (
                                    <a
                                      key={att.id}
                                      href={safeUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-gray-300 bg-[#F8F9FA] text-[#1D4ED8] font-semibold"
                                    >
                                      <ExternalLink size={12} />
                                      <span>{att.name}</span>
                                    </a>
                                  ) : null;
                                })}
                              </div>
                            )}
                          </div>
                        )}

                        {tool === 'assign_quote' && qDraft && (
                          <div className="space-y-4">
                            <div className="bg-white border border-gray-200 p-4 grid sm:grid-cols-2 gap-4">
                              <div className="space-y-2">
                                <label className="block font-bold uppercase text-gray-700">
                                  Assign Factory / Manufacturer
                                </label>
                                <div className="flex gap-2">
                                  <select
                                    value={selectedSellerAssign[req.id] || ''}
                                    onChange={(e) =>
                                      setSelectedSellerAssign((prev) => ({
                                        ...prev,
                                        [req.id]: e.target.value,
                                      }))
                                    }
                                    className="flex-1 min-h-[42px] border border-gray-300 bg-white px-2.5"
                                  >
                                    {sellers
                                      .filter((s) => s.status === 'active')
                                      .map((s) => (
                                        <option key={s.id} value={s.id}>
                                          {s.shopName} ({s.businessType || 'Partner'})
                                          {s.manufacturerVerified ? ' ✓' : ''}
                                        </option>
                                      ))}
                                  </select>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      const target = sellers.find(
                                        (s) => s.id === selectedSellerAssign[req.id]
                                      );
                                      if (!target) return;
                                      await assignManufacturerAdmin(req.id, target);
                                      onNotify(
                                        `Assigned ${req.requestNumber} to ${target.shopName}.`
                                      );
                                    }}
                                    className="min-h-[42px] bg-[#0D0F12] text-white px-4 font-bold uppercase cursor-pointer"
                                  >
                                    Assign
                                  </button>
                                </div>
                              </div>

                              <div className="space-y-2">
                                <label className="block font-bold uppercase text-gray-700">
                                  Admin Status Control
                                </label>
                                <div className="flex gap-2">
                                  <select
                                    value={statusOverrides[req.id] || req.status}
                                    onChange={(e) =>
                                      setStatusOverrides((prev) => ({
                                        ...prev,
                                        [req.id]: e.target.value as ManufacturingRequestStatus,
                                      }))
                                    }
                                    className="flex-1 min-h-[42px] border border-gray-300 bg-white px-2.5"
                                  >
                                    {MANUFACTURING_STATUS_LIST.map((st) => (
                                      <option key={st} value={st}>
                                        {st}
                                      </option>
                                    ))}
                                  </select>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await updateManufacturingStatusAdmin(
                                        req.id,
                                        statusOverrides[req.id] || req.status
                                      );
                                      onNotify(`Updated status for ${req.requestNumber}.`);
                                    }}
                                    className="min-h-[42px] bg-[#1D4ED8] text-white px-4 font-bold uppercase cursor-pointer"
                                  >
                                    Set Status
                                  </button>
                                </div>
                              </div>
                            </div>

                            <form
                              onSubmit={async (e) => {
                                e.preventDefault();
                                const res = await saveManufacturingQuotation(req.id, {
                                  unitPriceUsd: Number(qDraft.unitPriceUsd) || 0,
                                  moq: Math.max(1, Number(qDraft.moq) || 1),
                                  sampleCostUsd: Number(qDraft.sampleCostUsd) || 0,
                                  customizationCostUsd: Number(qDraft.customizationCostUsd) || 0,
                                  packagingCostUsd: Number(qDraft.packagingCostUsd) || 0,
                                  shippingEstimateUsd: Number(qDraft.shippingEstimateUsd) || 0,
                                  productionTimeEstimate: qDraft.productionTimeEstimate,
                                  expiryDate: new Date(qDraft.expiryDate).toISOString(),
                                  termsAndConditions: qDraft.termsAndConditions,
                                  note: qDraft.note,
                                });
                                if (res.whatsappShareUrl) {
                                  setLastWhatsappUrls((prev) => ({
                                    ...prev,
                                    [req.id]: res.whatsappShareUrl!,
                                  }));
                                }
                                onNotify(`Quotation issued for ${req.requestNumber}.`);
                              }}
                              className="bg-white border border-gray-200 p-4 space-y-3"
                            >
                              <div className="font-bold uppercase text-gray-800">
                                Prepare / Issue Customer Quotation (USD)
                              </div>
                              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                                <label>
                                  <span className="block text-[10px] font-bold uppercase text-gray-500 mb-1">Unit USD *</span>
                                  <input
                                    type="number"
                                    step="0.01"
                                    required
                                    value={qDraft.unitPriceUsd}
                                    onChange={(e) =>
                                      setQuoteDrafts((prev) => ({
                                        ...prev,
                                        [req.id]: { ...qDraft, unitPriceUsd: e.target.value },
                                      }))
                                    }
                                    className="w-full min-h-[40px] border border-gray-300 px-2 font-mono-num"
                                  />
                                </label>
                                <label>
                                  <span className="block text-[10px] font-bold uppercase text-gray-500 mb-1">MOQ *</span>
                                  <input
                                    type="number"
                                    min="1"
                                    required
                                    value={qDraft.moq}
                                    onChange={(e) =>
                                      setQuoteDrafts((prev) => ({
                                        ...prev,
                                        [req.id]: { ...qDraft, moq: e.target.value },
                                      }))
                                    }
                                    className="w-full min-h-[40px] border border-gray-300 px-2 font-mono-num"
                                  />
                                </label>
                                <label>
                                  <span className="block text-[10px] font-bold uppercase text-gray-500 mb-1">Sample Fee</span>
                                  <input
                                    type="number"
                                    step="0.01"
                                    value={qDraft.sampleCostUsd}
                                    onChange={(e) =>
                                      setQuoteDrafts((prev) => ({
                                        ...prev,
                                        [req.id]: { ...qDraft, sampleCostUsd: e.target.value },
                                      }))
                                    }
                                    className="w-full min-h-[40px] border border-gray-300 px-2 font-mono-num"
                                  />
                                </label>
                                <label>
                                  <span className="block text-[10px] font-bold uppercase text-gray-500 mb-1">Custom Setup</span>
                                  <input
                                    type="number"
                                    step="0.01"
                                    value={qDraft.customizationCostUsd}
                                    onChange={(e) =>
                                      setQuoteDrafts((prev) => ({
                                        ...prev,
                                        [req.id]: { ...qDraft, customizationCostUsd: e.target.value },
                                      }))
                                    }
                                    className="w-full min-h-[40px] border border-gray-300 px-2 font-mono-num"
                                  />
                                </label>
                                <label>
                                  <span className="block text-[10px] font-bold uppercase text-gray-500 mb-1">Packaging</span>
                                  <input
                                    type="number"
                                    step="0.01"
                                    value={qDraft.packagingCostUsd}
                                    onChange={(e) =>
                                      setQuoteDrafts((prev) => ({
                                        ...prev,
                                        [req.id]: { ...qDraft, packagingCostUsd: e.target.value },
                                      }))
                                    }
                                    className="w-full min-h-[40px] border border-gray-300 px-2 font-mono-num"
                                  />
                                </label>
                                <label>
                                  <span className="block text-[10px] font-bold uppercase text-gray-500 mb-1">Shipping Est.</span>
                                  <input
                                    type="number"
                                    step="0.01"
                                    value={qDraft.shippingEstimateUsd}
                                    onChange={(e) =>
                                      setQuoteDrafts((prev) => ({
                                        ...prev,
                                        [req.id]: { ...qDraft, shippingEstimateUsd: e.target.value },
                                      }))
                                    }
                                    className="w-full min-h-[40px] border border-gray-300 px-2 font-mono-num"
                                  />
                                </label>
                              </div>

                              <div className="grid sm:grid-cols-2 gap-3">
                                <input
                                  type="text"
                                  required
                                  value={qDraft.productionTimeEstimate}
                                  onChange={(e) =>
                                    setQuoteDrafts((prev) => ({
                                      ...prev,
                                      [req.id]: { ...qDraft, productionTimeEstimate: e.target.value },
                                    }))
                                  }
                                  placeholder="Production lead time"
                                  className="min-h-[40px] border border-gray-300 px-2.5"
                                />
                                <input
                                  type="date"
                                  required
                                  value={qDraft.expiryDate}
                                  onChange={(e) =>
                                    setQuoteDrafts((prev) => ({
                                      ...prev,
                                      [req.id]: { ...qDraft, expiryDate: e.target.value },
                                    }))
                                  }
                                  className="min-h-[40px] border border-gray-300 px-2.5"
                                />
                              </div>

                              <textarea
                                rows={2}
                                value={qDraft.termsAndConditions}
                                onChange={(e) =>
                                  setQuoteDrafts((prev) => ({
                                    ...prev,
                                    [req.id]: { ...qDraft, termsAndConditions: e.target.value },
                                  }))
                                }
                                placeholder="Quotation terms and conditions..."
                                className="w-full border border-gray-300 p-2.5"
                              />

                              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                <span className="font-mono-num font-bold text-sm text-[#1D4ED8]">
                                  Total Estimate ({req.requiredQuantity} units): $
                                  {calculateQuotationTotalUsd({
                                    unitPriceUsd: Number(qDraft.unitPriceUsd) || 0,
                                    quantity: req.requiredQuantity,
                                    sampleCostUsd: Number(qDraft.sampleCostUsd) || 0,
                                    customizationCostUsd: Number(qDraft.customizationCostUsd) || 0,
                                    packagingCostUsd: Number(qDraft.packagingCostUsd) || 0,
                                    shippingEstimateUsd: Number(qDraft.shippingEstimateUsd) || 0,
                                  }).toLocaleString()}
                                </span>
                                <button
                                  type="submit"
                                  className="min-h-[44px] bg-[#1D4ED8] text-white px-5 py-2 font-bold uppercase cursor-pointer"
                                >
                                  Save &amp; Send Quotation
                                </button>
                              </div>
                            </form>
                          </div>
                        )}

                        {tool === 'sample_prod' && sDraft && pDraft && (
                          <div className="grid lg:grid-cols-2 gap-4">
                            <form
                              onSubmit={async (e) => {
                                e.preventDefault();
                                const res = await updateSampleOrder(req.id, {
                                  stage: sDraft.stage,
                                  samplePriceUsd: sDraft.samplePriceUsd
                                    ? Number(sDraft.samplePriceUsd)
                                    : undefined,
                                  sampleCarrier: sDraft.sampleCarrier,
                                  sampleTrackingNumber: sDraft.sampleTrackingNumber,
                                });
                                if (res && res.whatsappShareUrl) {
                                  setLastWhatsappUrls((prev) => ({
                                    ...prev,
                                    [req.id]: res.whatsappShareUrl!,
                                  }));
                                }
                                onNotify(`Sample stage updated for ${req.requestNumber}.`);
                              }}
                              className="bg-white border border-gray-200 p-4 space-y-3"
                            >
                              <div className="font-bold uppercase text-gray-800 flex items-center gap-1.5">
                                <Package size={14} className="text-[#1D4ED8]" /> Sample Dispatch &amp; Review
                              </div>
                              {req.sampleOrder?.customerFeedback && (
                                <div className="bg-amber-50 border border-amber-200 p-2.5 text-amber-900">
                                  <strong>Buyer Feedback:</strong> {req.sampleOrder.customerFeedback}
                                </div>
                              )}
                              <select
                                value={sDraft.stage}
                                onChange={(e) =>
                                  setSampleDrafts((prev) => ({
                                    ...prev,
                                    [req.id]: { ...sDraft, stage: e.target.value as SampleOrderStage },
                                  }))
                                }
                                className="w-full min-h-[40px] border border-gray-300 bg-white px-2.5"
                              >
                                {SAMPLE_STAGES.map((st) => (
                                  <option key={st} value={st}>
                                    {st}
                                  </option>
                                ))}
                              </select>
                              <div className="grid grid-cols-3 gap-2">
                                <input
                                  type="number"
                                  step="0.01"
                                  value={sDraft.samplePriceUsd}
                                  onChange={(e) =>
                                    setSampleDrafts((prev) => ({
                                      ...prev,
                                      [req.id]: { ...sDraft, samplePriceUsd: e.target.value },
                                    }))
                                  }
                                  placeholder="Price USD"
                                  className="min-h-[40px] border border-gray-300 px-2 font-mono-num"
                                />
                                <input
                                  type="text"
                                  value={sDraft.sampleCarrier}
                                  onChange={(e) =>
                                    setSampleDrafts((prev) => ({
                                      ...prev,
                                      [req.id]: { ...sDraft, sampleCarrier: e.target.value },
                                    }))
                                  }
                                  placeholder="Carrier"
                                  className="min-h-[40px] border border-gray-300 px-2"
                                />
                                <input
                                  type="text"
                                  value={sDraft.sampleTrackingNumber}
                                  onChange={(e) =>
                                    setSampleDrafts((prev) => ({
                                      ...prev,
                                      [req.id]: { ...sDraft, sampleTrackingNumber: e.target.value },
                                    }))
                                  }
                                  placeholder="AWB #"
                                  className="min-h-[40px] border border-gray-300 px-2 font-mono-num"
                                />
                              </div>
                              <button
                                type="submit"
                                className="min-h-[40px] bg-[#0D0F12] text-white px-4 py-2 font-bold uppercase cursor-pointer"
                              >
                                Update Sample Stage
                              </button>
                            </form>

                            <form
                              onSubmit={async (e) => {
                                e.preventDefault();
                                const res = await updateProductionProgress(req.id, {
                                  currentStage: pDraft.currentStage,
                                  estimatedCompletionDate:
                                    pDraft.estimatedCompletionDate || undefined,
                                  publicUpdateNote: pDraft.publicUpdateNote,
                                });
                                if (res && res.whatsappShareUrl) {
                                  setLastWhatsappUrls((prev) => ({
                                    ...prev,
                                    [req.id]: res.whatsappShareUrl!,
                                  }));
                                }
                                onNotify(
                                  `Production moved to ${pDraft.currentStage} for ${req.requestNumber}.`
                                );
                              }}
                              className="bg-white border border-gray-200 p-4 space-y-3"
                            >
                              <div className="font-bold uppercase text-gray-800 flex items-center gap-1.5">
                                <Truck size={14} className="text-[#1D4ED8]" /> 9-Step Production Tracker
                              </div>
                              <select
                                value={pDraft.currentStage}
                                onChange={(e) =>
                                  setProdDrafts((prev) => ({
                                    ...prev,
                                    [req.id]: { ...pDraft, currentStage: e.target.value as ProductionStage },
                                  }))
                                }
                                className="w-full min-h-[40px] border border-gray-300 bg-white px-2.5"
                              >
                                {PRODUCTION_STAGES.map((st, idx) => (
                                  <option key={st} value={st}>
                                    {idx + 1}. {st}
                                  </option>
                                ))}
                              </select>
                              <input
                                type="date"
                                value={pDraft.estimatedCompletionDate}
                                onChange={(e) =>
                                  setProdDrafts((prev) => ({
                                    ...prev,
                                    [req.id]: { ...pDraft, estimatedCompletionDate: e.target.value },
                                  }))
                                }
                                className="w-full min-h-[40px] border border-gray-300 px-2.5"
                              />
                              <input
                                type="text"
                                value={pDraft.publicUpdateNote}
                                onChange={(e) =>
                                  setProdDrafts((prev) => ({
                                    ...prev,
                                    [req.id]: { ...pDraft, publicUpdateNote: e.target.value },
                                  }))
                                }
                                placeholder="Customer-visible status note..."
                                className="w-full min-h-[40px] border border-gray-300 px-2.5"
                              />
                              <button
                                type="submit"
                                className="min-h-[40px] bg-[#1D4ED8] text-white px-4 py-2 font-bold uppercase cursor-pointer"
                              >
                                Update Production Stage
                              </button>
                            </form>
                          </div>
                        )}

                        {tool === 'internal' && (
                          <form
                            onSubmit={async (e) => {
                              e.preventDefault();
                              await saveManufacturingInternalNote(req.id, {
                                internalFactoryNotes: iDraft?.internalFactoryNotes || '',
                                costNotes: iDraft?.costNotes || '',
                              });
                              onNotify(`Saved internal factory notes for ${req.requestNumber}.`);
                            }}
                            className="bg-white border border-gray-200 p-4 space-y-3"
                          >
                            <div className="bg-amber-50 border border-amber-200 p-2.5 text-amber-900">
                              Stored strictly in protected subcollection — never exposed to customers or public tracking pages.
                            </div>
                            <textarea
                              rows={3}
                              value={iDraft?.internalFactoryNotes || ''}
                              onChange={(e) =>
                                setInternalDrafts((prev) => ({
                                  ...prev,
                                  [req.id]: {
                                    internalFactoryNotes: e.target.value,
                                    costNotes: iDraft?.costNotes || '',
                                    loaded: true,
                                  },
                                }))
                              }
                              placeholder="Internal factory & production floor notes..."
                              className="w-full border border-gray-300 p-2.5"
                            />
                            <textarea
                              rows={2}
                              value={iDraft?.costNotes || ''}
                              onChange={(e) =>
                                setInternalDrafts((prev) => ({
                                  ...prev,
                                  [req.id]: {
                                    internalFactoryNotes: iDraft?.internalFactoryNotes || '',
                                    costNotes: e.target.value,
                                    loaded: true,
                                  },
                                }))
                              }
                              placeholder="Internal costing breakdown & vendor margin notes..."
                              className="w-full border border-gray-300 p-2.5"
                            />
                            <button
                              type="submit"
                              className="min-h-[42px] bg-[#0D0F12] text-white px-5 py-2 font-bold uppercase cursor-pointer"
                            >
                              Save Protected Internal Notes
                            </button>
                          </form>
                        )}

                        {tool === 'qc' && (
                          <div className="space-y-4">
                            <QualityInspectionForm
                              requestId={req.id}
                              requestNumber={req.requestNumber}
                              sellerId={req.assignedSellerId}
                              onSubmitted={(rep) =>
                                onNotify(
                                  `10-Point QC saved (${rep.passedOverall ? 'PASSED' : 'CORRECTION NEEDED'}) for ${req.requestNumber}.`
                                )
                              }
                            />
                            {reqQcReports.length > 0 && (
                              <div className="bg-white border border-gray-200 p-4 space-y-2">
                                <div className="font-bold uppercase text-gray-700">
                                  Inspection History ({reqQcReports.length})
                                </div>
                                {reqQcReports.map((qc) => (
                                  <div key={qc.id} className="border border-gray-200 p-3 space-y-1">
                                    <div className="flex justify-between font-bold">
                                      <span>
                                        {qc.passedOverall ? 'PASSED (10/10)' : 'CORRECTION NEEDED'} ·{' '}
                                        {qc.inspectorName}
                                      </span>
                                      <span className="text-gray-400">
                                        {new Date(qc.createdAt).toLocaleString()}
                                      </span>
                                    </div>
                                    {qc.defectsFound && <p>Defects: {qc.defectsFound}</p>}
                                    {qc.correctiveAction && <p>Corrective Action: {qc.correctiveAction}</p>}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 2: VERIFIED MANUFACTURERS & CAPACITY */}
      {subTab === 'manufacturers' && (
        <div className="bg-white border border-gray-200 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-xl font-extrabold uppercase">
                Verified Factory Credentials &amp; Monthly Production Capacity
              </h3>
              <p className="text-xs text-gray-500">
                Verification badges, capacity figures, and certifications appear publicly on Seller Storefronts and the Manufacturers Directory ONLY after explicit Admin entry here.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {sellers.map((s: Seller) => {
              const draft = mfgEdits[s.id] || {
                verified: Boolean(s.manufacturerVerified),
                capacity: s.verifiedProductionCapacity || '',
                certs: (s.manufacturingCertifications || []).join(', '),
                moq: s.minOrderQtyDefault ? String(s.minOrderQtyDefault) : '25',
              };
              const setField = (patch: Partial<typeof draft>) =>
                setMfgEdits((prev) => ({
                  ...prev,
                  [s.id]: { ...draft, ...patch },
                }));

              return (
                <div
                  key={s.id}
                  className="border border-gray-200 p-4 grid md:grid-cols-12 gap-3 items-end text-xs"
                >
                  <div className="md:col-span-3 space-y-1">
                    <div className="font-bold text-sm text-[#0D0F12] flex items-center gap-1.5">
                      <span>{s.shopName}</span>
                      {draft.verified && <ShieldCheck size={14} className="text-emerald-700" />}
                    </div>
                    <div className="text-gray-500">
                      {s.businessType || 'Partner'} · {s.city}, {s.country} · Status: <strong>{s.status}</strong>
                    </div>
                    <label className="inline-flex items-center gap-1.5 font-bold cursor-pointer pt-1">
                      <input
                        type="checkbox"
                        checked={draft.verified}
                        onChange={(e) => setField({ verified: e.target.checked })}
                      />
                      <span>Admin Verified Manufacturer</span>
                    </label>
                  </div>

                  <div className="md:col-span-3">
                    <label className="block text-[10px] font-bold uppercase text-gray-500 mb-1">
                      Verified Monthly Capacity
                    </label>
                    <input
                      type="text"
                      value={draft.capacity}
                      onChange={(e) => setField({ capacity: e.target.value })}
                      placeholder="e.g. 5,000 units/month"
                      className="w-full min-h-[40px] border border-gray-300 px-2.5"
                    />
                  </div>

                  <div className="md:col-span-3">
                    <label className="block text-[10px] font-bold uppercase text-gray-500 mb-1">
                      Certifications (Comma Separated)
                    </label>
                    <input
                      type="text"
                      value={draft.certs}
                      onChange={(e) => setField({ certs: e.target.value })}
                      placeholder="e.g. ISO 9001, OEKO-TEX"
                      className="w-full min-h-[40px] border border-gray-300 px-2.5"
                    />
                  </div>

                  <div className="md:col-span-1">
                    <label className="block text-[10px] font-bold uppercase text-gray-500 mb-1">
                      MOQ
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={draft.moq}
                      onChange={(e) => setField({ moq: e.target.value })}
                      className="w-full min-h-[40px] border border-gray-300 px-2 font-mono-num"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await updateSellerAdmin(s.id, {
                          manufacturerVerified: draft.verified,
                          verifiedProductionCapacity: draft.capacity.trim() || undefined,
                          manufacturingCertifications: draft.certs
                            .split(',')
                            .map((x) => x.trim())
                            .filter(Boolean),
                          minOrderQtyDefault: draft.moq ? Math.max(1, Number(draft.moq)) : undefined,
                        });
                        onNotify(`Saved verified manufacturer credentials for ${s.shopName}.`);
                      }}
                      className="w-full min-h-[40px] bg-[#0D0F12] hover:bg-[#1D4ED8] text-white px-3 py-2 font-bold uppercase cursor-pointer"
                    >
                      Save Credentials
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SUBTAB 3: CUSTOM MANUFACTURING CATEGORIES */}
      {subTab === 'categories' && (
        <div className="space-y-4">
          <div className="bg-white border border-gray-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-xl font-extrabold uppercase">
                  Custom Manufacturing Lines ({categoriesDraft.length})
                </h3>
                <p className="text-xs text-gray-500">
                  Add, edit, hide, or configure MOQ &amp; customization options for all storefront custom manufacturing categories.
                </p>
              </div>
              <button
                type="button"
                onClick={handleSaveCategories}
                className="min-h-[44px] inline-flex items-center gap-1.5 bg-[#1D4ED8] text-white px-5 py-2 text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                <CheckCircle2 size={14} />
                <span>Publish Category Changes</span>
              </button>
            </div>

            <div className="space-y-2.5">
              {categoriesDraft.map((cat, idx) => (
                <div
                  key={cat.id}
                  className="border border-gray-200 p-3 grid md:grid-cols-12 gap-2.5 items-center text-xs"
                >
                  <div className="md:col-span-3">
                    <input
                      type="text"
                      value={cat.name}
                      onChange={(e) => {
                        const next = [...categoriesDraft];
                        next[idx] = { ...cat, name: e.target.value };
                        setCategoriesDraft(next);
                      }}
                      className="w-full min-h-[38px] border border-gray-300 px-2 font-bold"
                    />
                  </div>
                  <div className="md:col-span-4">
                    <input
                      type="text"
                      value={cat.description}
                      onChange={(e) => {
                        const next = [...categoriesDraft];
                        next[idx] = { ...cat, description: e.target.value };
                        setCategoriesDraft(next);
                      }}
                      className="w-full min-h-[38px] border border-gray-300 px-2"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <input
                      type="number"
                      min={1}
                      value={cat.minOrderQty}
                      onChange={(e) => {
                        const next = [...categoriesDraft];
                        next[idx] = { ...cat, minOrderQty: Math.max(1, Number(e.target.value) || 1) };
                        setCategoriesDraft(next);
                      }}
                      className="w-full min-h-[38px] border border-gray-300 px-2 font-mono-num"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <input
                      type="text"
                      value={(cat.customizableOptions || []).join(', ')}
                      onChange={(e) => {
                        const next = [...categoriesDraft];
                        next[idx] = {
                          ...cat,
                          customizableOptions: e.target.value
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean),
                        };
                        setCategoriesDraft(next);
                      }}
                      placeholder="Print, Embroidery, Labels"
                      className="w-full min-h-[38px] border border-gray-300 px-2"
                    />
                  </div>
                  <div className="md:col-span-1 flex items-center justify-end gap-2">
                    <label className="inline-flex items-center gap-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={!cat.hidden}
                        onChange={(e) => {
                          const next = [...categoriesDraft];
                          next[idx] = { ...cat, hidden: !e.target.checked };
                          setCategoriesDraft(next);
                        }}
                      />
                      <span>Visible</span>
                    </label>
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-gray-200 pt-4 space-y-2.5 text-xs">
              <div className="font-bold uppercase text-gray-700 flex items-center gap-1.5">
                <Plus size={14} /> Add New Custom Manufacturing Category
              </div>
              <div className="grid sm:grid-cols-12 gap-2">
                <input
                  type="text"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="Category Name (e.g. Custom Compression Gear)"
                  className="sm:col-span-4 min-h-[40px] border border-gray-300 px-2.5"
                />
                <input
                  type="text"
                  value={newCatDesc}
                  onChange={(e) => setNewCatDesc(e.target.value)}
                  placeholder="Short description..."
                  className="sm:col-span-4 min-h-[40px] border border-gray-300 px-2.5"
                />
                <input
                  type="number"
                  min={1}
                  value={newCatMoq}
                  onChange={(e) => setNewCatMoq(e.target.value)}
                  placeholder="MOQ"
                  className="sm:col-span-1 min-h-[40px] border border-gray-300 px-2 font-mono-num"
                />
                <input
                  type="text"
                  value={newCatOptions}
                  onChange={(e) => setNewCatOptions(e.target.value)}
                  placeholder="Customization options"
                  className="sm:col-span-2 min-h-[40px] border border-gray-300 px-2"
                />
                <button
                  type="button"
                  onClick={handleAddCategory}
                  className="sm:col-span-1 min-h-[40px] bg-[#0D0F12] text-white font-bold uppercase cursor-pointer"
                >
                  Add
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminManufacturingHub;
