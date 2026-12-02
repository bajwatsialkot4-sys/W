import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  FileText,
  Link2,
  MessageCircle,
  Package,
  Paperclip,
  Send,
  Trash2,
  Upload,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  ManufacturingAttachment,
  ManufacturingRequest,
  WholesaleOrderType,
} from '../types/marketplace';
import { WHOLESALE_ORDER_TYPES } from '../services/manufacturingUtils';
import {
  ALLOWED_MANUFACTURING_EXTENSIONS,
  MAX_MANUFACTURING_ATTACHMENTS,
  processManufacturingAttachmentFile,
  validateExternalDesignUrl,
} from '../services/uploadUtils';
import { createClientUuid } from '../services/authUtils';
import SEO from '../components/SEO';

export const WholesaleOrders: React.FC = () => {
  const { user, settings, submitManufacturingRequest } = useStore();

  const visibleCategories = useMemo(
    () =>
      (settings.customManufacturingCategories || [])
        .filter((c) => !c.hidden)
        .sort((a, b) => a.displayOrder - b.displayOrder),
    [settings.customManufacturingCategories]
  );

  const [wholesaleOrderType, setWholesaleOrderType] =
    useState<WholesaleOrderType>('small_wholesale');
  const [customerName, setCustomerName] = useState(user?.displayName || '');
  const [businessName, setBusinessName] = useState('');
  const [customerEmail, setCustomerEmail] = useState(user?.email || '');
  const [customerPhone, setCustomerPhone] = useState('');
  const [productCategory, setProductCategory] = useState(
    visibleCategories[0]?.name || 'Bulk Clothing Production'
  );
  const [productName, setProductName] = useState('');
  const [requiredQuantity, setRequiredQuantity] = useState('100');
  const [sizeBreakdown, setSizeBreakdown] = useState('S: 20, M: 30, L: 30, XL: 20');
  const [colorPreferences, setColorPreferences] = useState('');
  const [fabricType, setFabricType] = useState('');
  const [targetPricePerPieceUsd, setTargetPricePerPieceUsd] = useState('');
  const [deliveryCountry, setDeliveryCountry] = useState('');
  const [requiredDeliveryDate, setRequiredDeliveryDate] = useState('');
  const [additionalInstructions, setAdditionalInstructions] = useState('');
  const [requestSample, setRequestSample] = useState(false);

  const [attachments, setAttachments] = useState<ManufacturingAttachment[]>([]);
  const [externalUrl, setExternalUrl] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [isUploading, setIsUploading] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [result, setResult] = useState<{
    request: ManufacturingRequest;
    whatsappShareUrl?: string;
  } | null>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    setUploadError('');
    if (attachments.length + files.length > MAX_MANUFACTURING_ATTACHMENTS) {
      setUploadError(`Maximum ${MAX_MANUFACTURING_ATTACHMENTS} attachments allowed.`);
      return;
    }

    setIsUploading(true);
    try {
      const next: ManufacturingAttachment[] = [];
      for (const file of files) {
        next.push(await processManufacturingAttachmentFile(file));
      }
      setAttachments((prev) => [...prev, ...next].slice(0, MAX_MANUFACTURING_ATTACHMENTS));
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Unable to attach file.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleAddExternalUrl = () => {
    setUploadError('');
    if (attachments.length >= MAX_MANUFACTURING_ATTACHMENTS) {
      setUploadError(`Maximum ${MAX_MANUFACTURING_ATTACHMENTS} attachments allowed.`);
      return;
    }
    const check = validateExternalDesignUrl(externalUrl);
    if (!check.valid || !check.normalizedUrl) {
      setUploadError(check.error || 'Enter a valid https:// tech-pack link.');
      return;
    }
    setAttachments((prev) => [
      ...prev,
      {
        id: createClientUuid('ext'),
        name: check.normalizedUrl!.replace(/^https?:\/\//, '').slice(0, 60),
        mimeType: 'text/uri-list',
        sizeBytes: 0,
        url: check.normalizedUrl!,
        storageMode: 'external_link',
        uploadedAt: new Date().toISOString(),
      },
    ]);
    setExternalUrl('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    const qty = Math.floor(Number(requiredQuantity) || 0);
    if (qty < 1) {
      setSubmitError('Please enter a valid wholesale quantity.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await submitManufacturingRequest({
        requestKind: 'wholesale_order',
        wholesaleOrderType,
        customerName,
        businessName,
        customerEmail,
        customerPhone,
        productCategory,
        productName,
        requiredQuantity: qty,
        sizeBreakdown,
        colorPreferences: colorPreferences || 'Assorted wholesale colors',
        fabricType,
        targetPricePerPieceUsd: targetPricePerPieceUsd
          ? Number(targetPricePerPieceUsd)
          : undefined,
        deliveryCountry,
        requiredDeliveryDate,
        additionalInstructions,
        attachments,
        requestSample,
      });
      setResult(res);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to submit wholesale order request.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-[#F8F9FA] min-h-screen">
      <SEO
        title="Wholesale Orders — W LORD MARKET"
        description="Place small wholesale, medium wholesale, large bulk, retailer, brand owner, sports team, or repeat wholesale clothing orders without forced sign-in."
        canonicalPath="/wholesale-orders"
      />

      <section className="bg-[#0D0F12] text-white py-10 px-4 border-b border-white/10">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#60A5FA] block">
              Direct B2B Wholesale Desk
            </span>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-tight">
              Wholesale &amp; Bulk Ordering System
            </h1>
            <p className="text-xs sm:text-sm text-gray-300">
              Dedicated B2B wholesale submission separate from retail cart checkout. No forced login required — submit as a guest and track anytime with your Request ID &amp; email, or sign in with Google to approve formal quotations.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              to="/custom-manufacturing"
              className="px-4 py-2.5 border border-white/30 text-white text-xs font-bold uppercase tracking-wider hover:border-white"
            >
              Custom Manufacturing
            </Link>
            <Link
              to="/track-order"
              className="px-4 py-2.5 bg-[#1D4ED8] text-white text-xs font-bold uppercase tracking-wider hover:bg-blue-600"
            >
              Track Wholesale Order
            </Link>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 py-10 space-y-8">
        {/* Wholesale Order Type Selector */}
        <div className="space-y-3">
          <h2 className="text-base sm:text-lg font-bold text-slate-900">
            1. Select Wholesale Order Type
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {WHOLESALE_ORDER_TYPES.map((wt) => {
              const active = wholesaleOrderType === wt.id;
              return (
                <button
                  key={wt.id}
                  type="button"
                  onClick={() => setWholesaleOrderType(wt.id)}
                  className={`text-left p-4 rounded-xl border transition-all ${
                    active
                      ? 'bg-[#0D0F12] text-white border-[#0D0F12] shadow-sm'
                      : 'bg-white text-slate-800 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold">{wt.label}</span>
                    <span
                      className={`text-[10px] font-mono-num font-bold px-2 py-0.5 rounded ${
                        active ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {wt.moqHint}
                    </span>
                  </div>
                  <p className={`text-xs mt-1.5 ${active ? 'text-gray-300' : 'text-slate-600'}`}>
                    {wt.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Submission Result or Form */}
        {result ? (
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-6 space-y-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Wholesale Order Request Logged
                </h3>
                <p className="text-sm text-slate-700 mt-1">
                  Request ID:{' '}
                  <span className="font-mono font-bold text-slate-900">
                    {result.request.requestNumber}
                  </span>{' '}
                  · Status: <strong>{result.request.status}</strong>
                </p>
                <p className="text-xs text-slate-600 mt-1">
                  {result.request.emailNotificationStatus}
                </p>
              </div>
            </div>

            <div className="bg-white border border-emerald-200 rounded-lg p-4 text-xs sm:text-sm text-slate-700 space-y-1.5">
              <p>
                Once our team reviews stock/factory capacity and issues a USD quotation, sign in with Google using{' '}
                <strong>{result.request.customerEmail}</strong> in{' '}
                <Link to="/account" className="text-blue-700 underline font-semibold">
                  My Account
                </Link>{' '}
                to review pricing, approve the quotation, and generate your formal order.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                to={`/track-order?order=${encodeURIComponent(result.request.requestNumber)}`}
                className="px-5 py-2.5 bg-[#0D0F12] text-white text-xs font-bold uppercase tracking-wider rounded-lg"
              >
                Track Request Progress
              </Link>
              {result.whatsappShareUrl && (
                <a
                  href={result.whatsappShareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-700 text-white text-xs font-bold uppercase tracking-wider rounded-lg"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Send on WhatsApp</span>
                </a>
              )}
              <button
                type="button"
                onClick={() => setResult(null)}
                className="px-4 py-2.5 bg-white border border-slate-300 text-slate-800 text-xs font-semibold rounded-lg"
              >
                New Wholesale Request
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-slate-200 rounded-xl p-5 sm:p-7 space-y-5"
          >
            <div className="flex items-center gap-2 pb-3 border-b border-slate-200">
              <Package className="w-5 h-5 text-blue-700" />
              <h2 className="text-base sm:text-lg font-bold text-slate-900">
                2. Wholesale Buyer &amp; Production Details
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <label className="block">
                <span className="block text-xs font-semibold text-slate-700 mb-1">Full Name *</span>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg"
                />
              </label>
              <label className="block">
                <span className="block text-xs font-semibold text-slate-700 mb-1">
                  Company / Store / Club
                </span>
                <input
                  type="text"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="Optional business name"
                  className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg"
                />
              </label>
              <label className="block">
                <span className="block text-xs font-semibold text-slate-700 mb-1">
                  Business Email *
                </span>
                <input
                  type="email"
                  required
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg"
                />
              </label>
              <label className="block">
                <span className="block text-xs font-semibold text-slate-700 mb-1">
                  Phone / WhatsApp
                </span>
                <input
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="+44 7700 900077"
                  className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <label className="block">
                <span className="block text-xs font-semibold text-slate-700 mb-1">Category *</span>
                <select
                  value={productCategory}
                  onChange={(e) => setProductCategory(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {visibleCategories.map((cat) => (
                    <option key={cat.id} value={cat.name}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block sm:col-span-2">
                <span className="block text-xs font-semibold text-slate-700 mb-1">
                  Product / Collection Description *
                </span>
                <input
                  type="text"
                  required
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                  placeholder="e.g. Heavyweight Fleece Tracksuits & Zip Hoodies Assortment"
                  className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg"
                />
              </label>
              <label className="block">
                <span className="block text-xs font-semibold text-slate-700 mb-1">
                  Total Quantity (pcs) *
                </span>
                <input
                  type="number"
                  min={1}
                  required
                  value={requiredQuantity}
                  onChange={(e) => setRequiredQuantity(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <label className="block sm:col-span-2">
                <span className="block text-xs font-semibold text-slate-700 mb-1">
                  Size Breakdown *
                </span>
                <input
                  type="text"
                  required
                  value={sizeBreakdown}
                  onChange={(e) => setSizeBreakdown(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg"
                />
              </label>
              <label className="block">
                <span className="block text-xs font-semibold text-slate-700 mb-1">
                  Colors &amp; Colorways *
                </span>
                <input
                  type="text"
                  required
                  value={colorPreferences}
                  onChange={(e) => setColorPreferences(e.target.value)}
                  placeholder="e.g. Black, Navy, Heather Grey"
                  className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg"
                />
              </label>
              <label className="block">
                <span className="block text-xs font-semibold text-slate-700 mb-1">
                  Target Price / Piece (USD)
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={targetPricePerPieceUsd}
                  onChange={(e) => setTargetPricePerPieceUsd(e.target.value)}
                  placeholder="Optional"
                  className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="block">
                <span className="block text-xs font-semibold text-slate-700 mb-1">
                  Preferred Fabric / GSM
                </span>
                <input
                  type="text"
                  value={fabricType}
                  onChange={(e) => setFabricType(e.target.value)}
                  placeholder="e.g. 380 GSM French Terry"
                  className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg"
                />
              </label>
              <label className="block">
                <span className="block text-xs font-semibold text-slate-700 mb-1">
                  Destination Country *
                </span>
                <input
                  type="text"
                  required
                  value={deliveryCountry}
                  onChange={(e) => setDeliveryCountry(e.target.value)}
                  placeholder="e.g. United States, Germany, UAE"
                  className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg"
                />
              </label>
              <label className="block">
                <span className="block text-xs font-semibold text-slate-700 mb-1">
                  Target Delivery Date
                </span>
                <input
                  type="date"
                  value={requiredDeliveryDate}
                  onChange={(e) => setRequiredDeliveryDate(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg"
                />
              </label>
            </div>

            <label className="block">
              <span className="block text-xs font-semibold text-slate-700 mb-1">
                Wholesale Packing, Barcode &amp; Branding Instructions
              </span>
              <textarea
                rows={3}
                value={additionalInstructions}
                onChange={(e) => setAdditionalInstructions(e.target.value)}
                placeholder="Share carton labeling, hangtags, woven tags, or repeat-order SKU references..."
                className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg"
              />
            </label>

            {/* Upload artwork / PO */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-xs sm:text-sm font-bold text-slate-900 flex items-center gap-1.5">
                    <Paperclip className="w-4 h-4 text-blue-700" />
                    Attach Tech Packs, Logo Files or Packing Specs
                  </p>
                  <p className="text-[11px] text-slate-600">
                    {ALLOWED_MANUFACTURING_EXTENSIONS.map((e) => `.${e}`).join(', ')} · max 2 MB each
                  </p>
                </div>
                <label className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#0D0F12] text-white text-xs font-semibold rounded-lg cursor-pointer self-start">
                  <Upload className="w-3.5 h-3.5" />
                  {isUploading ? 'Processing...' : 'Upload Files'}
                  <input
                    type="file"
                    multiple
                    accept=".jpg,.jpeg,.png,.webp,.pdf,.svg,.ai"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Link2 className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="url"
                    value={externalUrl}
                    onChange={(e) => setExternalUrl(e.target.value)}
                    placeholder="Or paste HTTPS tech-pack / purchase spec URL"
                    className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAddExternalUrl}
                  className="px-4 py-2 bg-white border border-slate-300 text-xs font-semibold rounded-lg"
                >
                  Attach URL
                </button>
              </div>

              {uploadError && <p className="text-xs text-red-700">{uploadError}</p>}

              {attachments.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {attachments.map((att) => (
                    <span
                      key={att.id}
                      className="inline-flex items-center gap-2 bg-white border border-slate-200 px-3 py-1.5 rounded-lg text-xs"
                    >
                      <FileText className="w-3.5 h-3.5 text-slate-500" />
                      <span className="truncate max-w-[180px]">{att.name}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setAttachments((prev) => prev.filter((a) => a.id !== att.id))
                        }
                        className="text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <label className="flex items-center gap-2.5 text-xs sm:text-sm text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={requestSample}
                onChange={(e) => setRequestSample(e.target.checked)}
                className="w-4 h-4 accent-blue-700"
              />
              <span>Request a physical pre-production sample before bulk manufacturing begins</span>
            </label>

            {submitError && <p className="text-xs text-red-700 font-medium">{submitError}</p>}

            <button
              type="submit"
              disabled={submitting || isUploading}
              className="inline-flex items-center gap-2 px-6 py-3 bg-[#1D4ED8] hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-bold rounded-lg"
            >
              <Send className="w-4 h-4" />
              {submitting ? 'Submitting Wholesale Request...' : 'Submit Wholesale Order Request'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

export default WholesaleOrders;
