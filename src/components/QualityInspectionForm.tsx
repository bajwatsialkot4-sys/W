import React, { useState } from 'react';
import { Camera, CheckCircle2, ClipboardCheck, Link2, Trash2 } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { QualityInspection, QualityInspectionChecklistItem } from '../types/marketplace';
import {
  createDefaultQcChecklist,
  evaluateQcOverallPassed,
} from '../services/manufacturingUtils';
import {
  MAX_QC_PHOTOS,
  processQcInspectionPhoto,
  validateExternalDesignUrl,
} from '../services/uploadUtils';

interface QualityInspectionFormProps {
  requestId?: string;
  requestNumber?: string;
  sellerId?: string;
  productId?: string;
  orderId?: string;
  onSubmitted?: (inspection: QualityInspection) => void;
}

export const QualityInspectionForm: React.FC<QualityInspectionFormProps> = ({
  requestId,
  requestNumber,
  sellerId,
  productId,
  orderId,
  onSubmitted,
}) => {
  const { submitQualityInspection } = useStore();
  const [checklist, setChecklist] = useState<QualityInspectionChecklistItem[]>(
    createDefaultQcChecklist
  );
  const [defectsFound, setDefectsFound] = useState('');
  const [correctiveAction, setCorrectiveAction] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [photoLinkInput, setPhotoLinkInput] = useState('');
  const [photoError, setPhotoError] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [savedReport, setSavedReport] = useState<QualityInspection | null>(null);

  const passedOverall = evaluateQcOverallPassed(checklist);

  const setItemStatus = (
    key: QualityInspectionChecklistItem['key'],
    status: QualityInspectionChecklistItem['status']
  ) => {
    setChecklist((prev) =>
      prev.map((item) => (item.key === key ? { ...item, status } : item))
    );
  };

  const setItemNote = (key: QualityInspectionChecklistItem['key'], note: string) => {
    setChecklist((prev) =>
      prev.map((item) => (item.key === key ? { ...item, note } : item))
    );
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    setPhotoError('');
    if (photos.length + files.length > MAX_QC_PHOTOS) {
      setPhotoError(`Maximum ${MAX_QC_PHOTOS} inspection photos allowed per report.`);
      return;
    }

    setUploadingPhoto(true);
    try {
      const next: string[] = [];
      for (const file of files) {
        const url = await processQcInspectionPhoto(file);
        next.push(url);
      }
      setPhotos((prev) => [...prev, ...next].slice(0, MAX_QC_PHOTOS));
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Unable to process QC photo.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleAddPhotoUrl = () => {
    setPhotoError('');
    if (photos.length >= MAX_QC_PHOTOS) {
      setPhotoError(`Maximum ${MAX_QC_PHOTOS} inspection photos allowed.`);
      return;
    }
    const res = validateExternalDesignUrl(photoLinkInput);
    if (!res.valid || !res.normalizedUrl) {
      setPhotoError(res.error || 'Enter a valid https:// photo URL.');
      return;
    }
    setPhotos((prev) => [...prev, res.normalizedUrl!]);
    setPhotoLinkInput('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const report = await submitQualityInspection({
        requestId,
        orderId,
        productId,
        sellerId,
        checklist,
        defectsFound,
        correctiveAction,
        inspectionPhotos: photos,
      });
      setSavedReport(report);
      onSubmitted?.(report);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save QC inspection.');
    } finally {
      setSubmitting(false);
    }
  };

  if (savedReport) {
    return (
      <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 space-y-2">
        <div className="flex items-center gap-2 text-emerald-800 font-bold text-sm">
          <CheckCircle2 className="w-5 h-5" />
          10-Point Quality Inspection Recorded ({savedReport.passedOverall ? 'PASSED' : 'CORRECTION FLAGGED'})
        </div>
        <p className="text-xs text-slate-700">
          Report ID: <span className="font-mono font-semibold">{savedReport.id}</span> · Inspected by{' '}
          {savedReport.inspectorName}
        </p>
        <button
          type="button"
          onClick={() => setSavedReport(null)}
          className="px-3 py-1.5 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-800 hover:bg-slate-50"
        >
          Log Follow-Up Inspection
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <ClipboardCheck className="w-4 h-4 text-blue-700" />
            10-Point Quality Control Inspection {requestNumber ? `(${requestNumber})` : ''}
          </h4>
          <p className="text-xs text-slate-600">
            All 10 points must be checked and marked Pass before a verified QC Pass badge is shown.
          </p>
        </div>
        <span
          className={`px-2.5 py-1 rounded text-xs font-bold self-start ${
            passedOverall
              ? 'bg-emerald-100 text-emerald-800'
              : 'bg-amber-100 text-amber-800'
          }`}
        >
          Preview Result: {passedOverall ? 'PASS (10/10)' : 'CORRECTION NEEDED'}
        </span>
      </div>

      <div className="space-y-2.5">
        {checklist.map((item, idx) => (
          <div
            key={item.key}
            className="bg-white border border-slate-200 rounded-lg p-3 space-y-2"
          >
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
              <span className="text-xs sm:text-sm font-semibold text-slate-800">
                {idx + 1}. {item.label}
              </span>
              <div className="flex gap-1.5 shrink-0">
                {(
                  [
                    ['pass', 'Pass', 'bg-emerald-600 text-white border-emerald-600'],
                    ['correction_needed', 'Correction', 'bg-amber-600 text-white border-amber-600'],
                    ['fail', 'Fail', 'bg-red-600 text-white border-red-600'],
                  ] as const
                ).map(([statusKey, label, activeClass]) => (
                  <button
                    key={statusKey}
                    type="button"
                    onClick={() => setItemStatus(item.key, statusKey)}
                    className={`px-2.5 py-1 text-xs font-semibold rounded border transition-colors ${
                      item.status === statusKey
                        ? activeClass
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <input
              type="text"
              value={item.note || ''}
              onChange={(e) => setItemNote(item.key, e.target.value)}
              placeholder="Optional inspector tolerance / batch observation..."
              className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded bg-slate-50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-600"
            />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="block">
          <span className="block text-xs font-semibold text-slate-700 mb-1">
            Defects Found (if any)
          </span>
          <textarea
            rows={2}
            value={defectsFound}
            onChange={(e) => setDefectsFound(e.target.value)}
            placeholder="Record exact seam, shading, or count issues..."
            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
          />
        </label>
        <label className="block">
          <span className="block text-xs font-semibold text-slate-700 mb-1">
            Corrective Action Taken / Required
          </span>
          <textarea
            rows={2}
            value={correctiveAction}
            onChange={(e) => setCorrectiveAction(e.target.value)}
            placeholder="Describe re-stitching, replacement pieces, or steam finishing..."
            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
          />
        </label>
      </div>

      {/* Inspection Photos */}
      <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <span className="text-xs font-bold text-slate-800">
            Inspection Photos (.jpg, .png, .webp · max 2 MB, up to {MAX_QC_PHOTOS})
          </span>
          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0D0F12] text-white text-xs font-semibold rounded cursor-pointer hover:bg-slate-800 self-start">
            <Camera className="w-3.5 h-3.5" />
            {uploadingPhoto ? 'Processing...' : 'Upload Inspection Photo'}
            <input
              type="file"
              multiple
              accept=".jpg,.jpeg,.png,.webp"
              onChange={handlePhotoUpload}
              disabled={uploadingPhoto}
              className="hidden"
            />
          </label>
        </div>

        <div className="flex gap-2">
          <div className="relative flex-1">
            <Link2 className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
            <input
              type="url"
              value={photoLinkInput}
              onChange={(e) => setPhotoLinkInput(e.target.value)}
              placeholder="Or attach https:// inspection photo link"
              className="w-full pl-8 pr-2.5 py-1.5 text-xs border border-slate-300 rounded"
            />
          </div>
          <button
            type="button"
            onClick={handleAddPhotoUrl}
            className="px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded hover:bg-slate-50"
          >
            Add URL
          </button>
        </div>

        {photoError && <p className="text-xs text-red-700">{photoError}</p>}

        {photos.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {photos.map((src, idx) => (
              <div key={idx} className="relative w-16 h-16 rounded border border-slate-200 overflow-hidden">
                <img src={src} alt={`QC ${idx + 1}`} className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== idx))}
                  className="absolute top-0.5 right-0.5 bg-white/90 rounded p-0.5 text-red-600"
                  aria-label="Remove photo"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {error && <p className="text-xs text-red-700 font-medium">{error}</p>}

      <button
        type="submit"
        disabled={submitting || uploadingPhoto}
        className="px-5 py-2.5 bg-[#1D4ED8] hover:bg-blue-800 disabled:opacity-60 text-white text-xs sm:text-sm font-bold rounded-lg"
      >
        {submitting ? 'Saving 10-Point Inspection...' : 'Save Quality Inspection Report'}
      </button>
    </form>
  );
};
