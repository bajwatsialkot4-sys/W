import React, { useState } from 'react';
import { AlertTriangle, Check, EyeOff, Flag, ShieldAlert, ShieldCheck, Star } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { DEFAULT_TRUST_PAGES } from '../services/securityUtils';
import { SecurityEvent, TrustCenterPagesConfig } from '../types/marketplace';

interface AdminSecurityDashboardProps {
  onNotify: (msg: string) => void;
}

export const AdminSecurityDashboard: React.FC<AdminSecurityDashboardProps> = ({ onNotify }) => {
  const {
    securityEvents,
    reviews,
    reviewReports,
    orders,
    settings,
    resolveSecurityEventAdmin,
    moderateReviewAdmin,
    resolveReviewReportAdmin,
    updateMarketplaceSettings,
  } = useStore();

  const [subTab, setSubTab] = useState<'events' | 'reviews' | 'trust_cms'>('events');
  const [eventFilter, setEventFilter] = useState<'all' | SecurityEvent['status']>('open');

  const initialTrust: TrustCenterPagesConfig = {
    ...DEFAULT_TRUST_PAGES,
    ...(settings.trustPages || {}),
  };
  const [trustDraft, setTrustDraft] = useState<TrustCenterPagesConfig>(initialTrust);
  const [savingTrust, setSavingTrust] = useState(false);

  const flaggedOrdersCount = orders.filter(
    (o) => Boolean(o.flaggedForReview) || (o.fraudScore || 0) >= 25
  ).length;
  const openEvents = securityEvents.filter((e) => e.status === 'open' || e.status === 'investigating');
  const openReports = reviewReports.filter((r) => r.status === 'open');

  const filteredEvents = securityEvents.filter((e) =>
    eventFilter === 'all' ? true : e.status === eventFilter
  );

  const handleSaveTrustCms = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingTrust(true);
    try {
      await updateMarketplaceSettings({ trustPages: trustDraft });
      onNotify('Saved Customer Trust Center & Policy pages.');
    } finally {
      setSavingTrust(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-gray-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-extrabold uppercase">
              Security, Fraud Prevention &amp; Trust Moderation
            </h2>
            <p className="text-xs text-gray-500">
              Audit checkout risk signals, blocked file uploads, customer review reports, and dynamic Trust Center policy pages.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs font-mono-num">
            <span className="border border-red-200 bg-red-50 text-red-800 px-3 py-1.5 font-bold">
              {openEvents.length} Open Security Alerts
            </span>
            <span className="border border-amber-200 bg-amber-50 text-amber-800 px-3 py-1.5 font-bold">
              {openReports.length} Open Review Reports
            </span>
            <span className="border border-blue-200 bg-blue-50 text-[#1D4ED8] px-3 py-1.5 font-bold">
              {flaggedOrdersCount} Flagged Orders
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 border-t border-gray-100 pt-3">
          {[
            { id: 'events', label: `Security Events (${securityEvents.length})` },
            { id: 'reviews', label: `Review Moderation (${reviews.length} / Reports: ${reviewReports.length})` },
            { id: 'trust_cms', label: 'Trust Center Policy CMS' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSubTab(item.id as typeof subTab)}
              className={`min-h-[40px] px-4 py-2 text-xs font-bold uppercase tracking-wider border cursor-pointer ${
                subTab === item.id
                  ? 'bg-[#0D0F12] text-white border-[#0D0F12]'
                  : 'bg-white text-gray-700 border-gray-300 hover:border-[#0D0F12]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* SECURITY EVENTS */}
      {subTab === 'events' && (
        <div className="bg-white border border-gray-200 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-xl font-extrabold uppercase flex items-center gap-2">
              <ShieldAlert size={18} className="text-red-600" />
              <span>Security &amp; Fraud Signals</span>
            </h3>
            <div className="flex flex-wrap gap-1.5 text-[11px] font-bold uppercase">
              {(['open', 'investigating', 'resolved', 'dismissed', 'all'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setEventFilter(status)}
                  className={`px-3 py-1.5 border cursor-pointer ${
                    eventFilter === status
                      ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                      : 'bg-white text-gray-600 border-gray-300'
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>
          </div>

          {filteredEvents.length === 0 ? (
            <p className="text-sm text-gray-500 py-8 text-center">
              No security events matching &ldquo;{eventFilter}&rdquo;.
            </p>
          ) : (
            <div className="divide-y divide-gray-200">
              {filteredEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2 py-0.5 text-[10px] font-bold uppercase ${
                          ev.severity === 'high'
                            ? 'bg-red-100 text-red-800 border border-red-300'
                            : ev.severity === 'medium'
                            ? 'bg-amber-100 text-amber-800 border border-amber-300'
                            : 'bg-gray-100 text-gray-700 border border-gray-300'
                        }`}
                      >
                        {ev.severity} · {ev.eventType.replace(/_/g, ' ')}
                      </span>
                      <span className="font-mono-num text-gray-500">
                        {new Date(ev.createdAt).toLocaleString()}
                      </span>
                      <span className="uppercase font-bold text-[#1D4ED8]">[{ev.status}]</span>
                    </div>
                    <div className="font-semibold text-sm text-[#0D0F12]">{ev.summary}</div>
                    {(ev.actorEmail || ev.metadataSummary) && (
                      <div className="text-gray-600">
                        {ev.actorEmail ? `Actor: ${ev.actorEmail} · ` : ''}
                        {ev.metadataSummary || ''}
                      </div>
                    )}
                    {ev.resolutionNote && (
                      <div className="text-emerald-700 font-semibold">
                        Admin Note: {ev.resolutionNote}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1.5 shrink-0">
                    {(['investigating', 'resolved', 'dismissed'] as const).map((nextStatus) => (
                      <button
                        key={nextStatus}
                        type="button"
                        disabled={ev.status === nextStatus}
                        onClick={async () => {
                          await resolveSecurityEventAdmin(ev.id, nextStatus);
                          onNotify(`Marked security event as ${nextStatus}.`);
                        }}
                        className="min-h-[36px] border border-gray-300 px-3 py-1 font-bold uppercase hover:bg-[#0D0F12] hover:text-white cursor-pointer disabled:opacity-40"
                      >
                        {nextStatus}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* REVIEW MODERATION & REPORTS */}
      {subTab === 'reviews' && (
        <div className="space-y-6">
          <div className="bg-white border border-gray-200 p-5 space-y-4">
            <h3 className="font-display text-xl font-extrabold uppercase flex items-center gap-2">
              <Flag size={18} className="text-amber-600" />
              <span>Submitted Review Reports ({reviewReports.length})</span>
            </h3>
            {reviewReports.length === 0 ? (
              <p className="text-sm text-gray-500 py-4">No buyer review reports have been submitted.</p>
            ) : (
              <div className="divide-y divide-gray-200 text-xs">
                {reviewReports.map((rep) => (
                  <div
                    key={rep.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold uppercase text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5">
                          {rep.reason}
                        </span>
                        <span className="font-mono-num text-gray-500">Review {rep.reviewId}</span>
                        <span className="uppercase font-bold text-[#1D4ED8]">[{rep.status}]</span>
                      </div>
                      <p className="text-gray-700">{rep.details || 'No additional notes provided.'}</p>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={async () => {
                          await resolveReviewReportAdmin(rep.id, 'reviewed');
                          onNotify('Marked report as reviewed.');
                        }}
                        className="bg-emerald-700 text-white px-3 py-1.5 font-bold uppercase cursor-pointer"
                      >
                        Mark Reviewed
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await resolveReviewReportAdmin(rep.id, 'dismissed');
                          onNotify('Dismissed report.');
                        }}
                        className="border border-gray-300 px-3 py-1.5 font-bold uppercase cursor-pointer"
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-gray-200 p-5 space-y-4">
            <h3 className="font-display text-xl font-extrabold uppercase">
              Verified Buyer Reviews Moderation ({reviews.length})
            </h3>
            {reviews.length === 0 ? (
              <p className="text-sm text-gray-500 py-4">No product reviews published yet.</p>
            ) : (
              <div className="divide-y divide-gray-200 text-xs">
                {reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-sm text-[#0D0F12]">{rev.authorName}</span>
                        <span className="inline-flex items-center gap-0.5 text-[#B45309] font-bold">
                          <Star size={12} className="fill-[#B45309]" /> {rev.rating}
                        </span>
                        <span className="font-mono-num text-gray-500">Product: {rev.productId}</span>
                        <span
                          className={`px-2 py-0.5 text-[10px] font-bold uppercase ${
                            rev.moderationStatus === 'hidden'
                              ? 'bg-red-50 text-red-700 border border-red-200'
                              : rev.moderationStatus === 'flagged'
                              ? 'bg-amber-50 text-amber-800 border border-amber-200'
                              : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          }`}
                        >
                          {rev.moderationStatus || 'approved'}
                        </span>
                        {typeof rev.reportCount === 'number' && rev.reportCount > 0 && (
                          <span className="inline-flex items-center gap-1 text-red-600 font-bold">
                            <AlertTriangle size={11} /> {rev.reportCount} report(s)
                          </span>
                        )}
                      </div>
                      <p className="text-gray-700">{rev.comment}</p>
                    </div>
                    <div className="flex flex-wrap gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={async () => {
                          await moderateReviewAdmin(rev.id, 'approved');
                          onNotify('Review approved for public storefront.');
                        }}
                        className="inline-flex items-center gap-1 bg-emerald-700 text-white px-3 py-1.5 font-bold uppercase cursor-pointer"
                      >
                        <Check size={12} /> Approve
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await moderateReviewAdmin(rev.id, 'hidden');
                          onNotify('Review hidden from public storefront.');
                        }}
                        className="inline-flex items-center gap-1 border border-red-300 text-red-700 px-3 py-1.5 font-bold uppercase cursor-pointer"
                      >
                        <EyeOff size={12} /> Hide
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TRUST CENTER CMS EDITOR */}
      {subTab === 'trust_cms' && (
        <form onSubmit={handleSaveTrustCms} className="bg-white border border-gray-200 p-6 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck size={20} className="text-emerald-700" />
            <h3 className="font-display text-2xl font-extrabold uppercase">
              Trust Center &amp; Policy CMS
            </h3>
          </div>
          <p className="text-xs text-gray-500">
            Edits here immediately update `/trust-center`, `/shipping-policy`, `/refund-policy`, `/privacy-policy`, and `/terms`.
          </p>

          {(
            [
              ['buyerProtectionSummary', 'Buyer Protection Overview'],
              ['aboutUsSummary', 'About W LORD MARKET Summary'],
              ['paymentInformationText', 'Payment Information & Verification Transparency'],
              ['shippingPolicyText', 'International Shipping Policy'],
              ['returnsRefundPolicyText', 'Returns & Refund Policy'],
              ['privacyPolicyText', 'Privacy Policy'],
              ['termsConditionsText', 'Terms & Conditions'],
              ['customerSupportPolicyText', 'Customer Support Information'],
            ] as const
          ).map(([field, label]) => (
            <div key={field}>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1">
                {label}
              </label>
              <textarea
                rows={3}
                value={trustDraft[field] || ''}
                onChange={(e) => setTrustDraft((prev) => ({ ...prev, [field]: e.target.value }))}
                className="w-full border border-gray-300 px-3 py-2 text-sm bg-white"
              />
            </div>
          ))}

          <button
            type="submit"
            disabled={savingTrust}
            className="min-h-[44px] bg-[#0D0F12] hover:bg-[#1D4ED8] text-white px-6 py-3 text-xs font-bold uppercase tracking-widest cursor-pointer disabled:opacity-50"
          >
            {savingTrust ? 'Saving...' : 'Save Trust Center Policies'}
          </button>
        </form>
      )}
    </div>
  );
};

export default AdminSecurityDashboard;
