import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  DollarSign,
  ExternalLink,
  Factory,
  FileText,
  Lock,
  Package,
  Truck,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  calculateQuotationTotalUsd,
  PRODUCTION_STAGES,
  SAMPLE_STAGES,
} from '../services/manufacturingUtils';
import { formatCustomMeasurements } from '../data/sizeCharts';
import { sanitizeSafeUrl } from '../services/authUtils';
import {
  ManufacturingRequest,
  ProductionStage,
  SampleOrderStage,
  Seller,
} from '../types/marketplace';
import { QualityInspectionForm } from './QualityInspectionForm';

interface SellerManufacturingPanelProps {
  seller: Seller;
  onNotify?: (message: string) => void;
}

export const SellerManufacturingPanel: React.FC<SellerManufacturingPanelProps> = ({
  seller,
  onNotify,
}) => {
  const {
    user,
    manufacturingRequests,
    qualityInspections,
    saveManufacturingQuotation,
    updateSampleOrder,
    updateProductionProgress,
    getManufacturingInternalNote,
    saveManufacturingInternalNote,
  } = useStore();

  const assignedRequests = useMemo(
    () =>
      manufacturingRequests.filter(
        (r) =>
          r.assignedSellerId === seller.id ||
          (user?.uid && r.assignedSellerOwnerUid === user.uid)
      ),
    [manufacturingRequests, seller.id, user?.uid]
  );

  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [activeTool, setActiveTool] = useState<
    Record<string, 'overview' | 'quote' | 'sample' | 'production' | 'notes' | 'qc'>
  >({});

  // Quotation form state keyed by requestId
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

  // Sample draft keyed by requestId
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

  // Production draft keyed by requestId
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

  // Internal factory notes keyed by requestId
  const [internalDrafts, setInternalDrafts] = useState<
    Record<string, { internalFactoryNotes: string; costNotes: string; loaded?: boolean }>
  >({});

  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Record<string, { msg: string; error?: boolean }>>({});

  const notifyRequest = (reqId: string, msg: string, error = false) => {
    setFeedback((prev) => ({ ...prev, [reqId]: { msg, error } }));
    if (!error) onNotify?.(msg);
  };

  const openRequest = (req: ManufacturingRequest) => {
    if (expandedId === req.id) {
      setExpandedId(null);
      return;
    }
    setExpandedId(req.id);
    if (!activeTool[req.id]) {
      setActiveTool((prev) => ({ ...prev, [req.id]: 'overview' }));
    }

    const defaultExpiry = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
    setQuoteDrafts((prev) => ({
      ...prev,
      [req.id]: prev[req.id] || {
        unitPriceUsd: req.quotation ? String(req.quotation.unitPriceUsd) : String(req.targetPricePerPieceUsd || 18),
        moq: req.quotation ? String(req.quotation.moq) : String(Math.max(10, req.requiredQuantity || 50)),
        sampleCostUsd: req.quotation ? String(req.quotation.sampleCostUsd) : '65',
        customizationCostUsd: req.quotation ? String(req.quotation.customizationCostUsd) : '150',
        packagingCostUsd: req.quotation ? String(req.quotation.packagingCostUsd) : '80',
        shippingEstimateUsd: req.quotation ? String(req.quotation.shippingEstimateUsd) : '140',
        productionTimeEstimate: req.quotation?.productionTimeEstimate || '18–24 business days',
        expiryDate: req.quotation?.expiryDate?.slice(0, 10) || defaultExpiry,
        termsAndConditions:
          req.quotation?.termsAndConditions ||
          '30% production deposit via Admin invoice upon quote approval; balance prior to DHL/FedEx dispatch.',
        note: '',
      },
    }));

    setSampleDrafts((prev) => ({
      ...prev,
      [req.id]: prev[req.id] || {
        stage: req.sampleOrder?.stage || 'Sample Requested',
        samplePriceUsd: req.sampleOrder?.samplePriceUsd ? String(req.sampleOrder.samplePriceUsd) : '65',
        sampleCarrier: req.sampleOrder?.sampleCarrier || 'DHL Express',
        sampleTrackingNumber: req.sampleOrder?.sampleTrackingNumber || '',
      },
    }));

    setProdDrafts((prev) => ({
      ...prev,
      [req.id]: prev[req.id] || {
        currentStage: req.production?.currentStage || 'Order Approved',
        estimatedCompletionDate: req.production?.estimatedCompletionDate?.slice(0, 10) || '',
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

  return (
    <div className="space-y-4">
      <div className="bg-white border border-gray-200 p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-extrabold uppercase tracking-tight">
            Assigned Custom Manufacturing &amp; Wholesale Queue ({assignedRequests.length})
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Privacy-scoped workspace: only production requests assigned to {seller.shopName} appear here. Prepare quotes, dispatch samples, update 9-stage progress, and log 10-point QC inspections.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          {seller.manufacturerVerified ? (
            <span className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-50 border border-emerald-300 text-emerald-900 font-bold uppercase">
              <CheckCircle2 size={13} />
              Admin Verified Manufacturer
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-3 py-1.5 bg-gray-100 border border-gray-300 text-gray-700 font-bold uppercase">
              <Factory size={13} />
              Standard Manufacturing Partner
            </span>
          )}
        </div>
      </div>

      {assignedRequests.length === 0 ? (
        <div className="bg-white border border-gray-200 p-10 text-center space-y-2">
          <Factory size={34} className="mx-auto text-gray-300" />
          <p className="text-sm font-semibold text-gray-700">
            No custom manufacturing or wholesale RFQs assigned yet.
          </p>
          <p className="text-xs text-gray-500 max-w-md mx-auto">
            When Administration assigns an incoming buyer quote request or bulk order to {seller.shopName}, full specifications and tech-pack files will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {assignedRequests.map((req) => {
            const isOpen = expandedId === req.id;
            const tool = activeTool[req.id] || 'overview';
            const qDraft = quoteDrafts[req.id];
            const sDraft = sampleDrafts[req.id];
            const pDraft = prodDrafts[req.id];
            const iDraft = internalDrafts[req.id];
            const reqQcReports = qualityInspections.filter((q) => q.requestId === req.id);
            const customMeasStr = formatCustomMeasurements(req.customMeasurements);

            return (
              <div key={req.id} className="bg-white border border-gray-200">
                <div className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-num text-sm font-bold text-[#0D0F12]">
                        {req.requestNumber}
                      </span>
                      <span className="px-2 py-0.5 text-[10px] font-bold uppercase bg-blue-50 text-[#1D4ED8] border border-blue-200">
                        {req.requestKind.replace('_', ' ')}
                      </span>
                      <span className="px-2 py-0.5 text-[10px] font-bold uppercase bg-[#F8F9FA] border border-gray-300">
                        {req.status.replace(/_/g, ' ')}
                      </span>
                    </div>
                    <div className="text-sm font-bold text-[#0D0F12]">
                      {req.productName}{' '}
                      <span className="font-normal text-gray-500">
                        · {req.requiredQuantity} {req.quantityLabel || 'pcs'} · Ship to {req.deliveryCountry}
                      </span>
                    </div>
                    <div className="text-xs text-gray-500">
                      Buyer: {req.businessName || req.customerName}
                      {req.requiredDeliveryDate ? ` · Target Delivery: ${req.requiredDeliveryDate}` : ''}
                      {req.production?.currentStage ? ` · Stage: ${req.production.currentStage}` : ''}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => openRequest(req)}
                    className="min-h-[44px] px-4 py-2 bg-[#0D0F12] hover:bg-[#1D4ED8] text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
                  >
                    {isOpen ? 'Close Workspace' : 'Manage Production & Quote'}
                  </button>
                </div>

                {isOpen && (
                  <div className="border-t border-gray-200 p-4 sm:p-5 bg-[#F8F9FA] space-y-4">
                    {/* Sub-tool tabs */}
                    <div className="flex flex-wrap gap-2">
                      {(
                        [
                          ['overview', 'Buyer Specs & Files', FileText],
                          ['quote', 'Prepare / Revise Quote', DollarSign],
                          ['sample', 'Sample Tracking', Package],
                          ['production', '9-Stage Progress', Truck],
                          ['notes', 'Internal Factory Notes', Lock],
                          ['qc', `10-Point QC (${reqQcReports.length})`, ClipboardCheck],
                        ] as const
                      ).map(([k, lbl, Icon]) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setActiveTool((prev) => ({ ...prev, [req.id]: k }))}
                          className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold uppercase border cursor-pointer ${
                            tool === k
                              ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                              : 'bg-white text-gray-700 border-gray-300 hover:border-[#0D0F12]'
                          }`}
                        >
                          <Icon size={13} />
                          <span>{lbl}</span>
                        </button>
                      ))}
                    </div>

                    {feedback[req.id] && (
                      <div
                        className={`p-3 border text-xs font-semibold ${
                          feedback[req.id].error
                            ? 'bg-red-50 border-red-300 text-red-800'
                            : 'bg-emerald-50 border-emerald-300 text-emerald-900'
                        }`}
                      >
                        {feedback[req.id].msg}
                      </div>
                    )}

                    {/* TOOL 1: OVERVIEW */}
                    {tool === 'overview' && (
                      <div className="bg-white border border-gray-200 p-4 space-y-3 text-xs">
                        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                          <div>
                            <span className="text-[10px] uppercase text-gray-500 block">Category</span>
                            <strong>{req.productCategory}</strong>
                          </div>
                          <div>
                            <span className="text-[10px] uppercase text-gray-500 block">Quantity</span>
                            <strong className="font-mono-num">
                              {req.requiredQuantity} {req.quantityLabel || 'pcs'}
                            </strong>
                          </div>
                          <div>
                            <span className="text-[10px] uppercase text-gray-500 block">Target Price</span>
                            <strong className="font-mono-num">
                              {req.targetPricePerPieceUsd ? `$${req.targetPricePerPieceUsd}/pc` : 'Open quote'}
                            </strong>
                          </div>
                          <div>
                            <span className="text-[10px] uppercase text-gray-500 block">Fabric &amp; GSM</span>
                            <strong>
                              {req.fabricType || 'Not specified'} {req.fabricWeightGsm ? `(${req.fabricWeightGsm})` : ''}
                            </strong>
                          </div>
                          <div>
                            <span className="text-[10px] uppercase text-gray-500 block">Color Preferences</span>
                            <strong>{req.colorPreferences || 'Standard'}</strong>
                          </div>
                          <div>
                            <span className="text-[10px] uppercase text-gray-500 block">Delivery Deadline</span>
                            <strong>{req.requiredDeliveryDate || 'Flexible'}</strong>
                          </div>
                        </div>

                        <div className="border-t border-gray-100 pt-2.5 space-y-1.5">
                          <div>
                            <strong>Size Breakdown:</strong> {req.sizeBreakdown || 'Not specified'}
                          </div>
                          {customMeasStr && (
                            <div>
                              <strong>Custom Measurements:</strong> {customMeasStr}
                            </div>
                          )}
                          {req.logoPrintingDetails && (
                            <div>
                              <strong>Logo / Printing:</strong> {req.logoPrintingDetails}
                            </div>
                          )}
                          {req.embroideryDetails && (
                            <div>
                              <strong>Embroidery / Labels:</strong> {req.embroideryDetails}
                            </div>
                          )}
                          {req.packagingDetails && (
                            <div>
                              <strong>Packaging Specs:</strong> {req.packagingDetails}
                            </div>
                          )}
                          {req.additionalInstructions && (
                            <div className="bg-[#F8F9FA] p-2.5 border border-gray-200">
                              <strong>Customer Instructions:</strong> {req.additionalInstructions}
                            </div>
                          )}
                        </div>

                        {req.attachments && req.attachments.length > 0 && (
                          <div className="border-t border-gray-100 pt-2.5">
                            <div className="font-bold uppercase text-gray-600 mb-1.5">
                              Customer Uploaded Tech Packs &amp; Artwork ({req.attachments.length})
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {req.attachments.map((att) => {
                                const safeUrl = sanitizeSafeUrl(att.url, true);
                                return safeUrl ? (
                                  <a
                                    key={att.id}
                                    href={safeUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-gray-300 bg-[#F8F9FA] hover:border-[#1D4ED8] text-[#1D4ED8] font-semibold"
                                  >
                                    <ExternalLink size={12} />
                                    <span className="truncate max-w-[200px]">{att.name}</span>
                                  </a>
                                ) : null;
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* TOOL 2: PREPARE / REVISE QUOTATION */}
                    {tool === 'quote' && qDraft && (
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          setSavingKey(`quote-${req.id}`);
                          try {
                            await saveManufacturingQuotation(req.id, {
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
                            notifyRequest(req.id, `Quotation saved & sent for ${req.requestNumber}.`);
                          } catch (err) {
                            notifyRequest(
                              req.id,
                              err instanceof Error ? err.message : 'Unable to save quotation.',
                              true
                            );
                          } finally {
                            setSavingKey(null);
                          }
                        }}
                        className="bg-white border border-gray-200 p-4 space-y-3 text-xs"
                      >
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                          <label>
                            <span className="block font-bold uppercase text-gray-600 mb-1">Unit Price (USD) *</span>
                            <input
                              type="number"
                              min="0.1"
                              step="0.01"
                              required
                              value={qDraft.unitPriceUsd}
                              onChange={(e) =>
                                setQuoteDrafts((prev) => ({
                                  ...prev,
                                  [req.id]: { ...qDraft, unitPriceUsd: e.target.value },
                                }))
                              }
                              className="w-full min-h-[42px] border border-gray-300 px-2.5 font-mono-num"
                            />
                          </label>
                          <label>
                            <span className="block font-bold uppercase text-gray-600 mb-1">MOQ (Units) *</span>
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
                              className="w-full min-h-[42px] border border-gray-300 px-2.5 font-mono-num"
                            />
                          </label>
                          <label>
                            <span className="block font-bold uppercase text-gray-600 mb-1">Sample Fee (USD)</span>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={qDraft.sampleCostUsd}
                              onChange={(e) =>
                                setQuoteDrafts((prev) => ({
                                  ...prev,
                                  [req.id]: { ...qDraft, sampleCostUsd: e.target.value },
                                }))
                              }
                              className="w-full min-h-[42px] border border-gray-300 px-2.5 font-mono-num"
                            />
                          </label>
                          <label>
                            <span className="block font-bold uppercase text-gray-600 mb-1">Customization Setup (USD)</span>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={qDraft.customizationCostUsd}
                              onChange={(e) =>
                                setQuoteDrafts((prev) => ({
                                  ...prev,
                                  [req.id]: { ...qDraft, customizationCostUsd: e.target.value },
                                }))
                              }
                              className="w-full min-h-[42px] border border-gray-300 px-2.5 font-mono-num"
                            />
                          </label>
                          <label>
                            <span className="block font-bold uppercase text-gray-600 mb-1">Packaging Cost (USD)</span>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={qDraft.packagingCostUsd}
                              onChange={(e) =>
                                setQuoteDrafts((prev) => ({
                                  ...prev,
                                  [req.id]: { ...qDraft, packagingCostUsd: e.target.value },
                                }))
                              }
                              className="w-full min-h-[42px] border border-gray-300 px-2.5 font-mono-num"
                            />
                          </label>
                          <label>
                            <span className="block font-bold uppercase text-gray-600 mb-1">Shipping Estimate (USD)</span>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={qDraft.shippingEstimateUsd}
                              onChange={(e) =>
                                setQuoteDrafts((prev) => ({
                                  ...prev,
                                  [req.id]: { ...qDraft, shippingEstimateUsd: e.target.value },
                                }))
                              }
                              className="w-full min-h-[42px] border border-gray-300 px-2.5 font-mono-num"
                            />
                          </label>
                        </div>

                        <div className="grid sm:grid-cols-2 gap-3">
                          <label>
                            <span className="block font-bold uppercase text-gray-600 mb-1">Lead Time Estimate *</span>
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
                              className="w-full min-h-[42px] border border-gray-300 px-2.5"
                            />
                          </label>
                          <label>
                            <span className="block font-bold uppercase text-gray-600 mb-1">Quote Valid Until *</span>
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
                              className="w-full min-h-[42px] border border-gray-300 px-2.5"
                            />
                          </label>
                        </div>

                        <label className="block">
                          <span className="block font-bold uppercase text-gray-600 mb-1">Terms &amp; Conditions</span>
                          <textarea
                            rows={2}
                            value={qDraft.termsAndConditions}
                            onChange={(e) =>
                              setQuoteDrafts((prev) => ({
                                ...prev,
                                [req.id]: { ...qDraft, termsAndConditions: e.target.value },
                              }))
                            }
                            className="w-full border border-gray-300 p-2.5"
                          />
                        </label>

                        <div className="bg-blue-50 border border-blue-200 p-3 flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <span className="font-bold text-[#0D0F12]">
                              Calculated Quote Total ({req.requiredQuantity} pcs):{' '}
                            </span>
                            <span className="font-mono-num text-base font-bold text-[#1D4ED8]">
                              $
                              {calculateQuotationTotalUsd({
                                unitPriceUsd: Number(qDraft.unitPriceUsd) || 0,
                                quantity: req.requiredQuantity,
                                sampleCostUsd: Number(qDraft.sampleCostUsd) || 0,
                                customizationCostUsd: Number(qDraft.customizationCostUsd) || 0,
                                packagingCostUsd: Number(qDraft.packagingCostUsd) || 0,
                                shippingEstimateUsd: Number(qDraft.shippingEstimateUsd) || 0,
                              }).toLocaleString()}
                            </span>
                          </div>
                          <button
                            type="submit"
                            disabled={savingKey === `quote-${req.id}`}
                            className="min-h-[44px] bg-[#0D0F12] hover:bg-[#1D4ED8] text-white px-5 py-2 font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
                          >
                            {savingKey === `quote-${req.id}` ? 'Sending...' : 'Send / Update Quotation'}
                          </button>
                        </div>
                      </form>
                    )}

                    {/* TOOL 3: SAMPLE ORDER TRACKING */}
                    {tool === 'sample' && sDraft && (
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          setSavingKey(`sample-${req.id}`);
                          try {
                            await updateSampleOrder(req.id, {
                              stage: sDraft.stage,
                              samplePriceUsd: sDraft.samplePriceUsd ? Number(sDraft.samplePriceUsd) : undefined,
                              sampleCarrier: sDraft.sampleCarrier,
                              sampleTrackingNumber: sDraft.sampleTrackingNumber,
                            });
                            notifyRequest(req.id, `Sample status updated to ${sDraft.stage}.`);
                          } catch (err) {
                            notifyRequest(
                              req.id,
                              err instanceof Error ? err.message : 'Unable to update sample order.',
                              true
                            );
                          } finally {
                            setSavingKey(null);
                          }
                        }}
                        className="bg-white border border-gray-200 p-4 space-y-3 text-xs"
                      >
                        {req.sampleOrder?.customerFeedback && (
                          <div className="bg-amber-50 border border-amber-200 p-3 text-amber-900">
                            <strong>Buyer Sample Feedback:</strong> {req.sampleOrder.customerFeedback}
                          </div>
                        )}
                        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                          <label>
                            <span className="block font-bold uppercase text-gray-600 mb-1">Sample Stage</span>
                            <select
                              value={sDraft.stage}
                              onChange={(e) =>
                                setSampleDrafts((prev) => ({
                                  ...prev,
                                  [req.id]: { ...sDraft, stage: e.target.value as SampleOrderStage },
                                }))
                              }
                              className="w-full min-h-[42px] border border-gray-300 bg-white px-2.5"
                            >
                              {SAMPLE_STAGES.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label>
                            <span className="block font-bold uppercase text-gray-600 mb-1">Sample Price (USD)</span>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={sDraft.samplePriceUsd}
                              onChange={(e) =>
                                setSampleDrafts((prev) => ({
                                  ...prev,
                                  [req.id]: { ...sDraft, samplePriceUsd: e.target.value },
                                }))
                              }
                              className="w-full min-h-[42px] border border-gray-300 px-2.5 font-mono-num"
                            />
                          </label>
                          <label>
                            <span className="block font-bold uppercase text-gray-600 mb-1">Courier</span>
                            <input
                              type="text"
                              value={sDraft.sampleCarrier}
                              onChange={(e) =>
                                setSampleDrafts((prev) => ({
                                  ...prev,
                                  [req.id]: { ...sDraft, sampleCarrier: e.target.value },
                                }))
                              }
                              className="w-full min-h-[42px] border border-gray-300 px-2.5"
                            />
                          </label>
                          <label>
                            <span className="block font-bold uppercase text-gray-600 mb-1">Tracking Number</span>
                            <input
                              type="text"
                              value={sDraft.sampleTrackingNumber}
                              onChange={(e) =>
                                setSampleDrafts((prev) => ({
                                  ...prev,
                                  [req.id]: { ...sDraft, sampleTrackingNumber: e.target.value },
                                }))
                              }
                              placeholder="AWB..."
                              className="w-full min-h-[42px] border border-gray-300 px-2.5 font-mono-num"
                            />
                          </label>
                        </div>
                        <button
                          type="submit"
                          disabled={savingKey === `sample-${req.id}`}
                          className="min-h-[44px] bg-[#0D0F12] hover:bg-[#1D4ED8] text-white px-5 py-2 font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
                        >
                          {savingKey === `sample-${req.id}` ? 'Updating...' : 'Save Sample Dispatch Update'}
                        </button>
                      </form>
                    )}

                    {/* TOOL 4: 9-STAGE PRODUCTION PROGRESS */}
                    {tool === 'production' && pDraft && (
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          setSavingKey(`prod-${req.id}`);
                          try {
                            await updateProductionProgress(req.id, {
                              currentStage: pDraft.currentStage,
                              estimatedCompletionDate: pDraft.estimatedCompletionDate || undefined,
                              publicUpdateNote: pDraft.publicUpdateNote,
                            });
                            notifyRequest(req.id, `Production progress moved to ${pDraft.currentStage}.`);
                          } catch (err) {
                            notifyRequest(
                              req.id,
                              err instanceof Error ? err.message : 'Unable to update production stage.',
                              true
                            );
                          } finally {
                            setSavingKey(null);
                          }
                        }}
                        className="bg-white border border-gray-200 p-4 space-y-3 text-xs"
                      >
                        <div className="grid sm:grid-cols-2 gap-3">
                          <label>
                            <span className="block font-bold uppercase text-gray-600 mb-1">
                              Current Production Stage (9-Step Track)
                            </span>
                            <select
                              value={pDraft.currentStage}
                              onChange={(e) =>
                                setProdDrafts((prev) => ({
                                  ...prev,
                                  [req.id]: { ...pDraft, currentStage: e.target.value as ProductionStage },
                                }))
                              }
                              className="w-full min-h-[42px] border border-gray-300 bg-white px-2.5"
                            >
                              {PRODUCTION_STAGES.map((st, idx) => (
                                <option key={st} value={st}>
                                  {idx + 1}. {st}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label>
                            <span className="flex items-center gap-1 font-bold uppercase text-gray-600 mb-1">
                              <Calendar size={12} /> Estimated Completion Date
                            </span>
                            <input
                              type="date"
                              value={pDraft.estimatedCompletionDate}
                              onChange={(e) =>
                                setProdDrafts((prev) => ({
                                  ...prev,
                                  [req.id]: { ...pDraft, estimatedCompletionDate: e.target.value },
                                }))
                              }
                              className="w-full min-h-[42px] border border-gray-300 px-2.5"
                            />
                          </label>
                        </div>
                        <label className="block">
                          <span className="block font-bold uppercase text-gray-600 mb-1">
                            Customer-Visible Milestone Note
                          </span>
                          <input
                            type="text"
                            value={pDraft.publicUpdateNote}
                            onChange={(e) =>
                              setProdDrafts((prev) => ({
                                ...prev,
                                [req.id]: { ...pDraft, publicUpdateNote: e.target.value },
                              }))
                            }
                            placeholder="e.g. Sublimation panels printed and entering cut & sew line 2"
                            className="w-full min-h-[42px] border border-gray-300 px-2.5"
                          />
                        </label>
                        <button
                          type="submit"
                          disabled={savingKey === `prod-${req.id}`}
                          className="min-h-[44px] bg-[#1D4ED8] hover:bg-blue-800 text-white px-5 py-2 font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
                        >
                          {savingKey === `prod-${req.id}` ? 'Updating Stage...' : 'Publish Production Milestone'}
                        </button>
                      </form>
                    )}

                    {/* TOOL 5: INTERNAL FACTORY NOTES */}
                    {tool === 'notes' && (
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          if (!iDraft) return;
                          setSavingKey(`notes-${req.id}`);
                          try {
                            await saveManufacturingInternalNote(req.id, {
                              internalFactoryNotes: iDraft.internalFactoryNotes,
                              costNotes: iDraft.costNotes,
                            });
                            notifyRequest(req.id, 'Private internal factory notes saved.');
                          } catch (err) {
                            notifyRequest(
                              req.id,
                              err instanceof Error ? err.message : 'Unable to save internal notes.',
                              true
                            );
                          } finally {
                            setSavingKey(null);
                          }
                        }}
                        className="bg-white border border-gray-200 p-4 space-y-3 text-xs"
                      >
                        <div className="bg-amber-50 border border-amber-200 p-2.5 text-amber-900 flex items-center gap-2">
                          <Lock size={14} className="shrink-0" />
                          <span>
                            Protected internal notes: visible ONLY to {seller.shopName} and W LORD MARKET Administration. Never shared with buyers.
                          </span>
                        </div>
                        <label className="block">
                          <span className="block font-bold uppercase text-gray-600 mb-1">
                            Internal Factory / Pattern Notes
                          </span>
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
                            placeholder="Stitching floor assignments, GSM lot #, dye batch notes..."
                            className="w-full border border-gray-300 p-2.5"
                          />
                        </label>
                        <label className="block">
                          <span className="block font-bold uppercase text-gray-600 mb-1">
                            Internal Costing Notes (Optional)
                          </span>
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
                            placeholder="Fabric roll cost, trimming & embroidery labor estimates..."
                            className="w-full border border-gray-300 p-2.5"
                          />
                        </label>
                        <button
                          type="submit"
                          disabled={savingKey === `notes-${req.id}`}
                          className="min-h-[44px] bg-[#0D0F12] text-white px-5 py-2 font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
                        >
                          {savingKey === `notes-${req.id}` ? 'Saving...' : 'Save Internal Factory Notes'}
                        </button>
                      </form>
                    )}

                    {/* TOOL 6: 10-POINT QUALITY INSPECTION */}
                    {tool === 'qc' && (
                      <div className="space-y-4">
                        <QualityInspectionForm
                          requestId={req.id}
                          requestNumber={req.requestNumber}
                          sellerId={seller.id}
                          onSubmitted={(rep) =>
                            notifyRequest(
                              req.id,
                              `Recorded 10-point QC report (${rep.passedOverall ? 'PASSED' : 'CORRECTION NEEDED'}).`
                            )
                          }
                        />
                        {reqQcReports.length > 0 && (
                          <div className="bg-white border border-gray-200 p-4 space-y-2 text-xs">
                            <div className="font-bold uppercase text-gray-700">
                              Previous QC Reports ({reqQcReports.length})
                            </div>
                            {reqQcReports.map((qc) => (
                              <div key={qc.id} className="border border-gray-200 p-3 space-y-1">
                                <div className="flex justify-between">
                                  <span className="font-bold">
                                    {qc.passedOverall ? 'PASSED (10/10)' : 'CORRECTION NEEDED'}
                                  </span>
                                  <span className="text-gray-500">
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
  );
};

export default SellerManufacturingPanel;
