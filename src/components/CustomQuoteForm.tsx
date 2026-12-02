import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  FileText,
  Link2,
  MessageCircle,
  Paperclip,
  Ruler,
  Send,
  Trash2,
  Upload,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  CustomMeasurementInput,
  ManufacturingAttachment,
  ManufacturingRequest,
  ManufacturingRequestKind,
} from '../types/marketplace';
import {
  ALLOWED_MANUFACTURING_EXTENSIONS,
  MAX_MANUFACTURING_ATTACHMENTS,
  processManufacturingAttachmentFile,
  validateExternalDesignUrl,
} from '../services/uploadUtils';
import { createClientUuid } from '../services/authUtils';
import { SizeMeasurementSystem } from './SizeMeasurementSystem';

interface CustomQuoteFormProps {
  initialKind?: ManufacturingRequestKind;
  initialCategory?: string;
  initialProductName?: string;
  defaultRequestSample?: boolean;
  compact?: boolean;
  onSuccess?: (req: ManufacturingRequest) => void;
}

export const CustomQuoteForm: React.FC<CustomQuoteFormProps> = ({
  initialKind = 'custom_quote',
  initialCategory = '',
  initialProductName = '',
  defaultRequestSample = false,
  compact = false,
  onSuccess,
}) => {
  const { user, settings, submitManufacturingRequest } = useStore();

  const visibleCategories = useMemo(
    () =>
      (settings.customManufacturingCategories || [])
        .filter((c) => !c.hidden)
        .sort((a, b) => a.displayOrder - b.displayOrder),
    [settings.customManufacturingCategories]
  );

  const [requestKind, setRequestKind] = useState<ManufacturingRequestKind>(initialKind);
  const [customerName, setCustomerName] = useState(user?.displayName || '');
  const [businessName, setBusinessName] = useState('');
  const [customerEmail, setCustomerEmail] = useState(user?.email || '');
  const [customerPhone, setCustomerPhone] = useState('');
  const [productCategory, setProductCategory] = useState(
    initialCategory || visibleCategories[0]?.name || 'Custom Hoodies'
  );
  const [productName, setProductName] = useState(initialProductName);
  const [requiredQuantity, setRequiredQuantity] = useState(defaultRequestSample ? '3' : '50');
  const [sizeBreakdown, setSizeBreakdown] = useState('S: 10, M: 15, L: 15, XL: 10');
  const [showCustomMeasurements, setShowCustomMeasurements] = useState(false);
  const [customMeasurements, setCustomMeasurements] = useState<CustomMeasurementInput | undefined>(
    undefined
  );
  const [colorPreferences, setColorPreferences] = useState('');
  const [fabricType, setFabricType] = useState('');
  const [fabricWeightGsm, setFabricWeightGsm] = useState('');
  const [logoPrintingDetails, setLogoPrintingDetails] = useState('');
  const [embroideryDetails, setEmbroideryDetails] = useState('');
  const [packagingDetails, setPackagingDetails] = useState('');
  const [targetPricePerPieceUsd, setTargetPricePerPieceUsd] = useState('');
  const [deliveryCountry, setDeliveryCountry] = useState('');
  const [requiredDeliveryDate, setRequiredDeliveryDate] = useState('');
  const [additionalInstructions, setAdditionalInstructions] = useState('');
  const [requestSample, setRequestSample] = useState(
    defaultRequestSample || initialKind === 'sample_request'
  );

  const [attachments, setAttachments] = useState<ManufacturingAttachment[]>([]);
  const [externalDesignUrl, setExternalDesignUrl] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [isUploading, setIsUploading] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submittedResult, setSubmittedResult] = useState<{
    request: ManufacturingRequest;
    whatsappShareUrl?: string;
  } | null>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    setUploadError('');
    if (attachments.length + files.length > MAX_MANUFACTURING_ATTACHMENTS) {
      setUploadError(
        `Maximum ${MAX_MANUFACTURING_ATTACHMENTS} design files allowed per manufacturing request.`
      );
      return;
    }

    setIsUploading(true);
    try {
      const processed: ManufacturingAttachment[] = [];
      for (const file of files) {
        const att = await processManufacturingAttachmentFile(file);
        processed.push(att);
      }
      setAttachments((prev) => [...prev, ...processed].slice(0, MAX_MANUFACTURING_ATTACHMENTS));
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'File upload failed.');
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
    const check = validateExternalDesignUrl(externalDesignUrl);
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
    setExternalDesignUrl('');
  };

  const handleRemoveAttachment = (id: string) => {
    setAttachments((prev) => prev.filter((a) => a.id !== id));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');

    const qty = Math.floor(Number(requiredQuantity) || 0);
    if (qty < 1) {
      setSubmitError('Please enter a valid required quantity (minimum 1).');
      return;
    }
    if (!customerName.trim() || !customerEmail.trim() || !productName.trim() || !deliveryCountry.trim()) {
      setSubmitError('Please fill in all required fields marked with *.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitManufacturingRequest({
        requestKind,
        customerName,
        businessName,
        customerEmail,
        customerPhone,
        productCategory,
        productName,
        requiredQuantity: qty,
        sizeBreakdown,
        customMeasurements: showCustomMeasurements ? customMeasurements : undefined,
        colorPreferences: colorPreferences || 'Customer to confirm Pantone shades',
        fabricType,
        fabricWeightGsm,
        logoPrintingDetails,
        embroideryDetails,
        packagingDetails,
        targetPricePerPieceUsd: targetPricePerPieceUsd
          ? Number(targetPricePerPieceUsd)
          : undefined,
        deliveryCountry,
        requiredDeliveryDate,
        additionalInstructions,
        attachments,
        requestSample: requestSample || requestKind === 'sample_request',
      });
      setSubmittedResult(res);
      onSuccess?.(res.request);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to submit request. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedResult) {
    const req = submittedResult.request;
    return (
      <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-6 space-y-4">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
          <div>
            <h3 className="text-lg font-bold text-slate-900">
              Manufacturing Request Submitted
            </h3>
            <p className="text-sm text-slate-700 mt-1">
              Request Reference:{' '}
              <span className="font-mono font-bold text-slate-900">{req.requestNumber}</span>
            </p>
            <p className="text-xs text-slate-600 mt-1">
              Status: <strong>{req.status}</strong> · {req.emailNotificationStatus}
            </p>
          </div>
        </div>

        <div className="bg-white border border-emerald-200 rounded-lg p-4 text-xs sm:text-sm text-slate-700 space-y-1.5">
          <p>
            <strong>Next Step:</strong> Our Sialkot manufacturing desk will review your specs,
            assign a verified manufacturer, and prepare an itemized USD quotation.
          </p>
          <p>
            You can track progress anytime using Request Number{' '}
            <span className="font-mono font-semibold">{req.requestNumber}</span> + email{' '}
            <span className="font-semibold">{req.customerEmail}</span> on Track Order or inside{' '}
            <Link to="/account" className="text-blue-700 underline font-semibold">
              My Account
            </Link>
            .
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link
            to={`/track-order?order=${encodeURIComponent(req.requestNumber)}`}
            className="px-4 py-2.5 bg-[#0D0F12] text-white text-xs sm:text-sm font-semibold rounded-lg hover:bg-slate-800"
          >
            Track Manufacturing Request
          </Link>
          {submittedResult.whatsappShareUrl && (
            <a
              href={submittedResult.whatsappShareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-700 text-white text-xs sm:text-sm font-semibold rounded-lg hover:bg-emerald-800"
            >
              <MessageCircle className="w-4 h-4" />
              Send Specs via WhatsApp
            </a>
          )}
          <button
            type="button"
            onClick={() => {
              setSubmittedResult(null);
              setProductName('');
              setAdditionalInstructions('');
              setAttachments([]);
            }}
            className="px-4 py-2.5 border border-slate-300 bg-white text-slate-800 text-xs sm:text-sm font-semibold rounded-lg hover:bg-slate-50"
          >
            Submit Another Request
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={`bg-white border border-slate-200 rounded-xl ${compact ? 'p-4 sm:p-5' : 'p-5 sm:p-7'} space-y-6`}
    >
      {/* Mode selector */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-200">
        <div>
          <h3 className="text-lg sm:text-xl font-bold text-slate-900">
            Request a Custom Manufacturing Quote
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            Direct OEM factory quotation in USD — no upfront payment charged until you review &
            approve our quote.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setRequestKind('custom_quote')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${
              requestKind === 'custom_quote'
                ? 'bg-[#0D0F12] text-white border-[#0D0F12]'
                : 'bg-slate-50 text-slate-700 border-slate-200'
            }`}
          >
            Custom Quote
          </button>
          <button
            type="button"
            onClick={() => {
              setRequestKind('sample_request');
              setRequestSample(true);
            }}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${
              requestKind === 'sample_request'
                ? 'bg-blue-700 text-white border-blue-700'
                : 'bg-slate-50 text-slate-700 border-slate-200'
            }`}
          >
            Sample Order
          </button>
        </div>
      </div>

      {/* Section 1: Buyer Info */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <label className="block">
          <span className="block text-xs font-semibold text-slate-700 mb-1">Full Name *</span>
          <input
            type="text"
            required
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="Your full name"
            className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </label>
        <label className="block">
          <span className="block text-xs font-semibold text-slate-700 mb-1">
            Business / Brand / Team Name
          </span>
          <input
            type="text"
            value={businessName}
            onChange={(e) => setBusinessName(e.target.value)}
            placeholder="e.g. Northside FC / Apex Wear"
            className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </label>
        <label className="block">
          <span className="block text-xs font-semibold text-slate-700 mb-1">Email Address *</span>
          <input
            type="email"
            required
            value={customerEmail}
            onChange={(e) => setCustomerEmail(e.target.value)}
            placeholder="buyer@company.com"
            className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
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
            placeholder="+1 555 019 2834"
            className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </label>
      </div>

      {/* Section 2: Product & Volume */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <label className="block">
          <span className="block text-xs font-semibold text-slate-700 mb-1">
            Product Category *
          </span>
          <select
            value={productCategory}
            onChange={(e) => setProductCategory(e.target.value)}
            className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            {visibleCategories.map((cat) => (
              <option key={cat.id} value={cat.name}>
                {cat.name} (MOQ {cat.minOrderQty}+)
              </option>
            ))}
          </select>
        </label>
        <label className="block sm:col-span-2">
          <span className="block text-xs font-semibold text-slate-700 mb-1">
            Product Name / Garment Style *
          </span>
          <input
            type="text"
            required
            value={productName}
            onChange={(e) => setProductName(e.target.value)}
            placeholder="e.g. Heavyweight Boxy Drop-Shoulder Hoodie w/ Puff Print"
            className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </label>
        <label className="block">
          <span className="block text-xs font-semibold text-slate-700 mb-1">
            Required Quantity (pcs) *
          </span>
          <input
            type="number"
            min={1}
            max={1000000}
            required
            value={requiredQuantity}
            onChange={(e) => setRequiredQuantity(e.target.value)}
            className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </label>
      </div>

      {/* Section 3: Sizing, Fabric & Branding */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <label className="block lg:col-span-2">
          <span className="block text-xs font-semibold text-slate-700 mb-1">
            Size Breakdown *
          </span>
          <input
            type="text"
            required
            value={sizeBreakdown}
            onChange={(e) => setSizeBreakdown(e.target.value)}
            placeholder="e.g. XS: 5, S: 15, M: 20, L: 20, XL: 10, XXL: 5"
            className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </label>
        <label className="block">
          <span className="block text-xs font-semibold text-slate-700 mb-1">
            Color Preferences *
          </span>
          <input
            type="text"
            required
            value={colorPreferences}
            onChange={(e) => setColorPreferences(e.target.value)}
            placeholder="e.g. Jet Black, Washed Charcoal, Cobalt"
            className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </label>

        <label className="block">
          <span className="block text-xs font-semibold text-slate-700 mb-1">Fabric Type</span>
          <input
            type="text"
            value={fabricType}
            onChange={(e) => setFabricType(e.target.value)}
            placeholder="e.g. 100% Cotton French Terry / Interlock"
            className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </label>
        <label className="block">
          <span className="block text-xs font-semibold text-slate-700 mb-1">
            Fabric Weight (GSM)
          </span>
          <input
            type="text"
            value={fabricWeightGsm}
            onChange={(e) => setFabricWeightGsm(e.target.value)}
            placeholder="e.g. 420 GSM"
            className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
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
            placeholder="Optional e.g. 16.50"
            className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </label>

        <label className="block">
          <span className="block text-xs font-semibold text-slate-700 mb-1">
            Logo / Printing Details
          </span>
          <input
            type="text"
            value={logoPrintingDetails}
            onChange={(e) => setLogoPrintingDetails(e.target.value)}
            placeholder="e.g. 3D Puff front chest, DTF back graphic"
            className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </label>
        <label className="block">
          <span className="block text-xs font-semibold text-slate-700 mb-1">
            Embroidery Details
          </span>
          <input
            type="text"
            value={embroideryDetails}
            onChange={(e) => setEmbroideryDetails(e.target.value)}
            placeholder="e.g. Satin stitch cuff monogram / Chenille patch"
            className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </label>
        <label className="block">
          <span className="block text-xs font-semibold text-slate-700 mb-1">
            Packaging Details
          </span>
          <input
            type="text"
            value={packagingDetails}
            onChange={(e) => setPackagingDetails(e.target.value)}
            placeholder="e.g. Custom frosted zip polybags + hangtags"
            className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </label>
      </div>

      {/* Inline Custom Measurements Toggle */}
      <div className="space-y-3">
        <button
          type="button"
          onClick={() => setShowCustomMeasurements((v) => !v)}
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-blue-700 hover:text-blue-900"
        >
          <Ruler className="w-4 h-4" />
          {showCustomMeasurements
            ? 'Hide Custom Size Chart & Measurements'
            : 'Open Size Chart & Enter Custom Measurements (Optional)'}
        </button>
        {showCustomMeasurements && (
          <SizeMeasurementSystem
            compact
            showCustomInputs
            customValue={customMeasurements}
            onCustomChange={setCustomMeasurements}
          />
        )}
      </div>

      {/* Section 4: Delivery & Instructions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="block">
          <span className="block text-xs font-semibold text-slate-700 mb-1">
            Delivery Country *
          </span>
          <input
            type="text"
            required
            value={deliveryCountry}
            onChange={(e) => setDeliveryCountry(e.target.value)}
            placeholder="e.g. United States, United Kingdom, Germany"
            className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </label>
        <label className="block">
          <span className="block text-xs font-semibold text-slate-700 mb-1">
            Required Delivery Date
          </span>
          <input
            type="date"
            value={requiredDeliveryDate}
            onChange={(e) => setRequiredDeliveryDate(e.target.value)}
            className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </label>
      </div>

      <label className="block">
        <span className="block text-xs font-semibold text-slate-700 mb-1">
          Additional Production Notes / Neck Label / Hardware Instructions
        </span>
        <textarea
          rows={3}
          value={additionalInstructions}
          onChange={(e) => setAdditionalInstructions(e.target.value)}
          placeholder="Specify woven neck tags, zipper colors, drawstring tips, or team roster notes..."
          className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
        />
      </label>

      {/* Design / Tech-Pack Upload */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <p className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Paperclip className="w-4 h-4 text-blue-700" />
              Design Artwork, Logos & Tech Packs
            </p>
            <p className="text-xs text-slate-600 mt-0.5">
              Accepted formats: {ALLOWED_MANUFACTURING_EXTENSIONS.map((e) => `.${e}`).join(', ')} ·
              Max 2 MB per file · Up to {MAX_MANUFACTURING_ATTACHMENTS} files
            </p>
          </div>
          <label className="inline-flex items-center gap-2 px-3.5 py-2 bg-[#0D0F12] text-white text-xs font-semibold rounded-lg cursor-pointer hover:bg-slate-800 self-start">
            <Upload className="w-4 h-4" />
            {isUploading ? 'Processing...' : 'Upload Design Files'}
            <input
              type="file"
              multiple
              accept=".jpg,.jpeg,.png,.webp,.pdf,.svg,.ai"
              onChange={handleFileUpload}
              disabled={isUploading}
              className="hidden"
            />
          </label>
        </div>

        {/* External HTTPS tech-pack link fallback */}
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Link2 className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="url"
              value={externalDesignUrl}
              onChange={(e) => setExternalDesignUrl(e.target.value)}
              placeholder="Or paste HTTPS link (Google Drive, Dropbox, Figma tech pack)"
              className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          <button
            type="button"
            onClick={handleAddExternalUrl}
            className="px-4 py-2 bg-white border border-slate-300 text-slate-800 text-xs sm:text-sm font-semibold rounded-lg hover:bg-slate-100"
          >
            Attach Link
          </button>
        </div>

        {uploadError && (
          <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {uploadError}
          </p>
        )}

        {attachments.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            {attachments.map((att) => (
              <div
                key={att.id}
                className="flex items-center justify-between gap-2 bg-white border border-slate-200 rounded-lg p-2.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {att.mimeType.startsWith('image/') && att.url ? (
                    <img
                      src={att.url}
                      alt={att.name}
                      className="w-10 h-10 object-cover rounded border border-slate-200 shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded bg-slate-100 flex items-center justify-center shrink-0">
                      <FileText className="w-5 h-5 text-slate-600" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 truncate">{att.name}</p>
                    <p className="text-[11px] text-slate-500">
                      {att.storageMode === 'external_link'
                        ? 'External HTTPS Link'
                        : `${(att.sizeBytes / 1024).toFixed(0)} KB · Validated`}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveAttachment(att.id)}
                  aria-label="Remove attachment"
                  className="p-1.5 text-slate-400 hover:text-red-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Sample order option */}
      <label className="flex items-start gap-3 p-3.5 bg-blue-50/70 border border-blue-200 rounded-lg cursor-pointer">
        <input
          type="checkbox"
          checked={requestSample}
          onChange={(e) => setRequestSample(e.target.checked)}
          className="mt-0.5 w-4 h-4 accent-blue-700"
        />
        <div className="text-xs sm:text-sm text-slate-800">
          <span className="font-semibold text-slate-900">
            Include Pre-Production Sample Request
          </span>
          <p className="text-xs text-slate-600 mt-0.5">
            Track sample quote, sample dispatch tracking number, and submit fit/fabric feedback
            before approving bulk production.
          </p>
        </div>
      </label>

      {submitError && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs sm:text-sm text-red-700">
          {submitError}
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
        <p className="text-xs text-slate-500">
          All manufacturing specifications stay isolated to you, W LORD MARKET Admin, and your
          assigned verified factory.
        </p>
        <button
          type="submit"
          disabled={submitting || isUploading}
          className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#1D4ED8] hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-bold rounded-lg transition-colors"
        >
          <Send className="w-4 h-4" />
          {submitting
            ? 'Submitting Request...'
            : requestKind === 'sample_request'
            ? 'Submit Sample Order Request'
            : 'Submit Custom Quote Request'}
        </button>
      </div>
    </form>
  );
};
