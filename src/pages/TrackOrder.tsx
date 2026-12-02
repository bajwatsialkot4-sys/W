import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { PackageSearch, CheckCircle2, Clock, Truck, ExternalLink, Factory } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { sanitizeSafeUrl } from '../services/authUtils';
import {
  normalizeOrderStatusForTimeline,
  ORDER_TIMELINE_STEPS,
} from '../services/commissionUtils';
import { PRODUCTION_STAGES } from '../services/manufacturingUtils';
import { ManufacturingTracking, OrderTracking } from '../types/marketplace';
import SEO from '../components/SEO';

export const TrackOrder: React.FC = () => {
  const { trackOrderByNumberAndEmail, trackManufacturingByNumberAndEmail, formatPrice, t } =
    useStore();
  const [searchParams] = useSearchParams();

  const [orderNumber, setOrderNumber] = useState(searchParams.get('order') || '');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<OrderTracking | null>(null);
  const [mfgResult, setMfgResult] = useState<ManufacturingTracking | null>(null);

  useEffect(() => {
    const q = searchParams.get('order');
    if (q) setOrderNumber(q);
  }, [searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setResult(null);
    setMfgResult(null);
    setLoading(true);
    try {
      const cleanId = orderNumber.trim().toUpperCase();
      const isMfgPrefix =
        cleanId.startsWith('WLM-MFG-') ||
        cleanId.startsWith('WLM-WHL-') ||
        cleanId.startsWith('WLM-SMP-');

      if (isMfgPrefix) {
        const mfgFound = await trackManufacturingByNumberAndEmail(cleanId, email);
        if (mfgFound) {
          setMfgResult(mfgFound);
          return;
        }
      }

      const found = await trackOrderByNumberAndEmail(cleanId, email);
      if (found) {
        setResult(found);
        return;
      }

      if (!isMfgPrefix) {
        const mfgFallback = await trackManufacturingByNumberAndEmail(cleanId, email);
        if (mfgFallback) {
          setMfgResult(mfgFallback);
          return;
        }
      }

      setError(
        'No matching order or manufacturing request found for that ID and Email combination. Please verify both fields.'
      );
    } catch {
      setError('Unable to verify order right now. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const normalizedStatus = result
    ? normalizeOrderStatusForTimeline(result.orderStatus)
    : 'New Order';
  const activeStepIndex = result
    ? ORDER_TIMELINE_STEPS.indexOf(normalizedStatus)
    : -1;
  const safeTrackUrl = result ? sanitizeSafeUrl(result.trackingUrl) : '';

  const mfgProductionIdx =
    mfgResult?.productionStage ? PRODUCTION_STAGES.indexOf(mfgResult.productionStage) : -1;

  return (
    <div className="bg-[#F8F9FA] min-h-screen py-12 px-4">
      <SEO title="Track Order & Production — W LORD MARKET" canonicalPath="/track-order" />
      <div className="max-w-2xl mx-auto">
        <div className="bg-white border border-gray-200 p-6 sm:p-8 mb-6">
          <div className="flex items-center gap-3 mb-2">
            <PackageSearch size={24} className="text-[#1D4ED8]" />
            <h1 className="font-display text-3xl font-extrabold uppercase tracking-tight">
              {t.trackOrderTitle}
            </h1>
          </div>
          <p className="text-sm text-gray-500 mb-6">
            {t.trackOrderSub} Supports retail orders (<span className="font-mono">WLM-*</span>) and custom manufacturing / wholesale requests (<span className="font-mono">WLM-MFG-*</span>, <span className="font-mono">WLM-WHL-*</span>).
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider mb-1">
                {t.orderIdLabel}
              </label>
              <input
                type="text"
                required
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value)}
                placeholder="e.g. WLM-4X9A2K1B or WLM-MFG-7K2M9A"
                className="w-full min-h-[44px] border border-gray-300 px-4 py-3 text-sm font-mono-num uppercase focus:outline-none focus:border-[#0D0F12]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider mb-1">
                {t.email}
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email used at checkout or quote request"
                className="w-full min-h-[44px] border border-gray-300 px-4 py-3 text-sm focus:outline-none focus:border-[#0D0F12]"
              />
            </div>

            {error && <p className="text-xs text-red-600 font-semibold">{error}</p>}

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[48px] bg-[#0D0F12] hover:bg-[#1D4ED8] text-white py-3.5 text-xs font-bold uppercase tracking-widest transition-colors cursor-pointer"
            >
              {loading ? 'Checking...' : t.trackButton}
            </button>
          </form>
        </div>

        {result && (
          <div className="bg-white border border-gray-200 p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-200 pb-4">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-gray-500">
                  Order Reference
                </div>
                <div className="font-mono-num text-xl font-bold text-[#0D0F12]">
                  {result.orderNumber}
                </div>
              </div>
              <div className="text-right">
                <span className="inline-block bg-[#0D0F12] text-white px-3 py-1 text-xs font-bold uppercase tracking-wider">
                  {result.orderStatus}
                </span>
                <div className="text-xs text-gray-500 mt-1">
                  Payment: <span className="font-semibold">{result.paymentStatus}</span>
                </div>
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-4 text-xs bg-[#F8F9FA] p-4 border border-gray-200">
              <div>
                <span className="text-gray-500 block">Destination</span>
                <span className="font-bold text-[#0D0F12]">
                  {result.destinationSummary || 'International'}
                </span>
              </div>
              <div>
                <span className="text-gray-500 block">Items</span>
                <span className="font-mono-num font-bold text-[#0D0F12]">
                  {result.itemCount || 1}
                </span>
              </div>
              <div>
                <span className="text-gray-500 block">Total</span>
                <span className="font-mono-num font-bold text-[#0D0F12]">
                  {formatPrice(result.total)}
                </span>
              </div>
            </div>

            {(result.shippingCarrier || result.trackingNumber || safeTrackUrl) && (
              <div className="bg-blue-50/50 border border-blue-200 p-4 text-xs space-y-1.5">
                <div className="font-bold uppercase text-[#0D0F12] flex items-center gap-1.5">
                  <Truck size={15} className="text-[#1D4ED8]" />
                  <span>Carrier &amp; Tracking Information</span>
                </div>
                <div className="text-gray-800">
                  Carrier: <strong>{result.shippingCarrier || 'Assigned Courier'}</strong>
                  {result.trackingNumber && (
                    <>
                      {' '}
                      · Tracking #: <span className="font-mono-num font-bold">{result.trackingNumber}</span>
                    </>
                  )}
                </div>
                {result.dispatchedAt && (
                  <div className="text-gray-500">
                    Dispatched: {new Date(result.dispatchedAt).toLocaleString()}
                  </div>
                )}
                {safeTrackUrl && (
                  <a
                    href={safeTrackUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-[#1D4ED8] font-bold underline pt-1"
                  >
                    <span>Open Live Carrier Tracking</span>
                    <ExternalLink size={12} />
                  </a>
                )}
              </div>
            )}

            {result.orderStatus === 'Cancelled' || result.orderStatus === 'Refunded' ? (
              <div className="p-4 bg-red-50 border border-red-200 text-xs text-red-700 font-semibold">
                This order has been marked {result.orderStatus}. Contact support if you have questions.
              </div>
            ) : (
              <div className="space-y-3">
                <h2 className="text-xs font-bold uppercase tracking-widest text-gray-500">
                  Fulfillment Progress
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {ORDER_TIMELINE_STEPS.map((stage, idx) => {
                    const reached = activeStepIndex >= idx;
                    return (
                      <div
                        key={stage}
                        className={`p-2.5 border text-xs flex items-center gap-1.5 ${
                          reached
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-900 font-bold'
                            : 'bg-white border-gray-200 text-gray-400'
                        }`}
                      >
                        {reached ? <CheckCircle2 size={13} /> : <Clock size={13} />}
                        <span className="truncate">{stage}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <p className="text-[11px] text-gray-400">
              Last updated: {new Date(result.updatedAt).toLocaleString()}
            </p>
          </div>
        )}

        {mfgResult && (
          <div className="bg-white border border-gray-200 p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-200 pb-4">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-gray-500 flex items-center gap-1.5">
                  <Factory size={14} className="text-[#1D4ED8]" />
                  <span>Manufacturing &amp; Wholesale Request</span>
                </div>
                <div className="font-mono-num text-xl font-bold text-[#0D0F12]">
                  {mfgResult.requestNumber}
                </div>
                <div className="text-xs text-gray-600 mt-0.5">{mfgResult.productName}</div>
              </div>
              <div className="text-right">
                <span className="inline-block bg-[#1D4ED8] text-white px-3 py-1 text-xs font-bold uppercase tracking-wider">
                  {mfgResult.status}
                </span>
                {mfgResult.linkedOrderNumber && (
                  <div className="text-xs text-gray-600 mt-1">
                    Linked Order:{' '}
                    <span className="font-mono font-bold">{mfgResult.linkedOrderNumber}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-4 text-xs bg-[#F8F9FA] p-4 border border-gray-200">
              <div>
                <span className="text-gray-500 block">Category</span>
                <span className="font-bold text-[#0D0F12]">
                  {mfgResult.productCategory || 'Custom Manufacturing'}
                </span>
              </div>
              <div>
                <span className="text-gray-500 block">Quantity</span>
                <span className="font-mono-num font-bold text-[#0D0F12]">
                  {mfgResult.requiredQuantity || 1} pcs
                </span>
              </div>
              <div>
                <span className="text-gray-500 block">Assigned Manufacturer</span>
                <span className="font-bold text-[#0D0F12]">
                  {mfgResult.assignedSellerName || 'Pending Admin Assignment'}
                </span>
              </div>
            </div>

            {(mfgResult.sampleStage || typeof mfgResult.qcPassed === 'boolean') && (
              <div className="grid sm:grid-cols-2 gap-3 text-xs">
                {mfgResult.sampleStage && (
                  <div className="p-3 bg-blue-50 border border-blue-200 rounded">
                    <span className="text-gray-600 block">Sample Status</span>
                    <strong className="text-[#0D0F12]">{mfgResult.sampleStage}</strong>
                  </div>
                )}
                {typeof mfgResult.qcPassed === 'boolean' && (
                  <div
                    className={`p-3 border rounded ${
                      mfgResult.qcPassed
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-amber-50 border-amber-200 text-amber-900'
                    }`}
                  >
                    <span className="block">10-Point Quality Inspection</span>
                    <strong>
                      {mfgResult.qcPassed ? 'Passed (10/10)' : 'Correction Flagged'}
                    </strong>
                  </div>
                )}
              </div>
            )}

            <div className="space-y-3">
              <h2 className="text-xs font-bold uppercase tracking-widest text-gray-500">
                9-Stage Manufacturing Production Tracker
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {PRODUCTION_STAGES.map((stage, idx) => {
                  const reached = mfgProductionIdx >= idx;
                  return (
                    <div
                      key={stage}
                      className={`p-2.5 border text-xs flex items-center gap-1.5 ${
                        reached
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-900 font-bold'
                          : 'bg-white border-gray-200 text-gray-400'
                      }`}
                    >
                      {reached ? <CheckCircle2 size={13} /> : <Clock size={13} />}
                      <span className="truncate">
                        {idx + 1}. {stage}
                      </span>
                    </div>
                  );
                })}
              </div>
              {mfgResult.estimatedCompletionDate && (
                <p className="text-xs text-gray-600">
                  Estimated Completion Date:{' '}
                  <strong>{mfgResult.estimatedCompletionDate}</strong>
                </p>
              )}
            </div>

            <div className="bg-slate-50 border border-slate-200 p-3 text-xs text-gray-700 flex flex-wrap items-center justify-between gap-2">
              <span>Sign in with Google to review quotations, pay invoices, or submit sample feedback.</span>
              <Link to="/account" className="text-[#1D4ED8] font-bold underline">
                Open My Account →
              </Link>
            </div>

            <p className="text-[11px] text-gray-400">
              Last updated: {new Date(mfgResult.updatedAt).toLocaleString()}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default TrackOrder;
