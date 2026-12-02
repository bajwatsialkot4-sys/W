import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  CreditCard,
  ExternalLink,
  Factory,
  Heart,
  LogOut,
  MessageCircle,
  Package,
  Save,
  Truck,
  User,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { db } from '../services/firebase';
import { signInWithGooglePopup, signOutAccount, sanitizeSafeUrl } from '../services/authUtils';
import {
  isProductPubliclyVisible,
  normalizeOrderStatusForTimeline,
  ORDER_TIMELINE_STEPS,
} from '../services/commissionUtils';
import { canAcceptQuotation, PRODUCTION_STAGES } from '../services/manufacturingUtils';
import { formatCustomMeasurements } from '../data/sizeCharts';
import {
  CustomerProfile,
  ManufacturingRequest,
  Order,
  PaymentMethodType,
} from '../types/marketplace';
import ProductCard from '../components/ProductCard';
import SEO from '../components/SEO';

const CUSTOMER_CAN_SUBMIT_PROOF_STATUSES = new Set([
  'New Order',
  'Order Received',
  'Under Review',
  'Confirmed',
  'Awaiting Payment',
  'Payment Under Review',
]);

export const Account: React.FC = () => {
  const {
    user,
    authReady,
    orders,
    products,
    sellers,
    wishlist,
    recentlyViewed,
    manufacturingRequests,
    qualityInspections,
    saveCustomerProfile,
    submitCustomerPaymentProof,
    respondToQuotationCustomer,
    updateSampleOrder,
    formatPrice,
  } = useStore();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [country, setCountry] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [proofMethod, setProofMethod] = useState<PaymentMethodType>('payoneer_link');
  const [proofRef, setProofRef] = useState('');
  const [proofUrl, setProofUrl] = useState('');
  const [proofNote, setProofNote] = useState('');
  const [proofSubmitting, setProofSubmitting] = useState(false);
  const [proofFeedback, setProofFeedback] = useState<{
    orderId: string;
    message: string;
    whatsappShareUrl?: string;
    isError?: boolean;
  } | null>(null);

  // Manufacturing quotes & sample feedback state
  const [expandedMfgId, setExpandedMfgId] = useState<string | null>(null);
  const [quoteDecisionNotes, setQuoteDecisionNotes] = useState<Record<string, string>>({});
  const [sampleFeedbackInputs, setSampleFeedbackInputs] = useState<Record<string, string>>({});
  const [mfgBusyId, setMfgBusyId] = useState<string | null>(null);
  const [mfgNotice, setMfgNotice] = useState<{
    reqId: string;
    msg: string;
    isError?: boolean;
    whatsappUrl?: string;
  } | null>(null);

  const openOrderPanel = (order: Order) => {
    if (expandedOrderId === order.id) {
      setExpandedOrderId(null);
      return;
    }
    setExpandedOrderId(order.id);
    setProofMethod(order.paymentMethod || 'payoneer_link');
    setProofRef(order.paymentReference || '');
    setProofUrl(order.paymentProofUrl || '');
    setProofNote(order.paymentProofNote || '');
    setProofFeedback(null);
  };

  const handleSubmitProof = async (e: React.FormEvent, orderId: string) => {
    e.preventDefault();
    setProofSubmitting(true);
    setProofFeedback(null);
    try {
      const res = await submitCustomerPaymentProof(orderId, {
        paymentMethod: proofMethod,
        paymentReference: proofRef,
        paymentProofUrl: proofUrl,
        paymentProofNote: proofNote,
      });
      setProofFeedback({
        orderId,
        message: `Payment reference submitted for Admin verification. (${res.emailNotificationStatus})`,
        whatsappShareUrl: res.whatsappShareUrl,
      });
    } catch (err) {
      setProofFeedback({
        orderId,
        message: err instanceof Error ? err.message : 'Unable to submit payment proof.',
        isError: true,
      });
    } finally {
      setProofSubmitting(false);
    }
  };

  useEffect(() => {
    if (user && user.emailVerified) {
      setFullName(user.displayName || '');
      getDoc(doc(db, 'customers', user.uid))
        .then((snap) => {
          if (snap.exists()) {
            const d = snap.data() as CustomerProfile;
            setFullName(d.fullName || user.displayName || '');
            setPhone(d.phone || '');
            setCountry(d.country || '');
            setCity(d.city || '');
            setAddress(d.address || '');
            setPostalCode(d.postalCode || '');
          }
        })
        .catch(() => {});
    }
  }, [user]);

  const myOrders = orders.filter((o) => o.customerUid === user?.uid);
  const myMfgRequests = useMemo(() => {
    const emailLower = (user?.email || '').trim().toLowerCase();
    return manufacturingRequests.filter(
      (r) =>
        (user?.uid && r.customerUid === user.uid) ||
        (emailLower && r.customerEmail.trim().toLowerCase() === emailLower)
    );
  }, [manufacturingRequests, user?.uid, user?.email]);

  const wishlistProducts = useMemo(
    () =>
      wishlist
        .map((id) => products.find((p) => p.id === id && isProductPubliclyVisible(p, sellers)))
        .filter((p): p is NonNullable<typeof p> => Boolean(p)),
    [wishlist, products, sellers]
  );

  const recentlyViewedProducts = useMemo(
    () =>
      recentlyViewed
        .map((id) => products.find((p) => p.id === id && isProductPubliclyVisible(p, sellers)))
        .filter((p): p is NonNullable<typeof p> => Boolean(p))
        .slice(0, 8),
    [recentlyViewed, products, sellers]
  );

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice('');
    try {
      await saveCustomerProfile({
        fullName,
        email: user?.email || '',
        phone,
        country,
        city,
        address,
        postalCode,
      });
      setSavedNotice('Shipping address & profile updated.');
    } catch (err) {
      setSavedNotice(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  if (!authReady) {
    return <div className="p-16 text-center text-sm text-gray-500">Loading account...</div>;
  }

  if (!user || !user.emailVerified) {
    return (
      <div className="bg-[#F8F9FA] min-h-screen py-16 px-4">
        <SEO title="Customer Account — W LORD MARKET" canonicalPath="/account" noindex />
        <div className="max-w-4xl mx-auto space-y-10">
          <div className="max-w-md mx-auto bg-white border border-gray-200 p-8 text-center">
            <User size={36} className="mx-auto text-[#1D4ED8] mb-4" />
            <h1 className="font-display text-3xl font-extrabold uppercase tracking-tight mb-2">
              Customer Account
            </h1>
            <p className="text-sm text-gray-600 mb-6">
              Sign in with Google to save your international shipping address, view your private order history, and access payment links once approved by Admin.
            </p>
            <button
              type="button"
              onClick={() => signInWithGooglePopup()}
              className="w-full bg-[#0D0F12] hover:bg-[#1D4ED8] text-white py-3.5 text-xs font-bold uppercase tracking-widest transition-colors cursor-pointer"
            >
              Continue with Google
            </button>
          </div>

          {wishlistProducts.length > 0 && (
            <div className="bg-white border border-gray-200 p-6">
              <h2 className="font-display text-2xl font-extrabold uppercase tracking-tight mb-4 flex items-center gap-2">
                <Heart size={18} className="text-rose-500" />
                <span>Saved Wishlist ({wishlistProducts.length})</span>
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {wishlistProducts.map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#F8F9FA] min-h-screen py-10 px-4">
      <SEO title="My Account — W LORD MARKET" canonicalPath="/account" noindex />
      <div className="max-w-6xl mx-auto space-y-8">
        <div className="bg-white border border-gray-200 p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-extrabold uppercase tracking-tight">
              Welcome, {fullName || user.displayName}
            </h1>
            <p className="text-xs text-gray-500 mt-1">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={() => signOutAccount()}
            className="inline-flex items-center gap-2 border border-gray-300 px-4 py-2 text-xs font-bold uppercase tracking-wider hover:bg-gray-100 cursor-pointer"
          >
            <LogOut size={14} />
            <span>Sign Out</span>
          </button>
        </div>

        <div className="grid lg:grid-cols-12 gap-8 items-start">
          {/* Profile & Address */}
          <div className="lg:col-span-5 bg-white border border-gray-200 p-6">
            <h2 className="font-display text-2xl font-extrabold uppercase tracking-tight mb-4">
              Saved Shipping Address
            </h2>
            <form onSubmit={handleSaveProfile} className="space-y-3">
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Full Name"
                className="w-full border border-gray-300 px-3 py-2.5 text-sm"
              />
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Phone / WhatsApp"
                className="w-full border border-gray-300 px-3 py-2.5 text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  placeholder="Country"
                  className="w-full border border-gray-300 px-3 py-2.5 text-sm"
                />
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="City"
                  className="w-full border border-gray-300 px-3 py-2.5 text-sm"
                />
              </div>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Street Address"
                className="w-full border border-gray-300 px-3 py-2.5 text-sm"
              />
              <input
                type="text"
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                placeholder="Postal / ZIP Code"
                className="w-full border border-gray-300 px-3 py-2.5 text-sm"
              />
              {savedNotice && (
                <p className="text-xs text-emerald-700 font-semibold">{savedNotice}</p>
              )}
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 bg-[#0D0F12] hover:bg-[#1D4ED8] text-white px-5 py-3 text-xs font-bold uppercase tracking-widest cursor-pointer"
              >
                <Save size={14} />
                <span>{saving ? 'Saving...' : 'Save Address'}</span>
              </button>
            </form>
          </div>

          {/* Private Order History */}
          <div className="lg:col-span-7 bg-white border border-gray-200 p-6">
            <h2 className="font-display text-2xl font-extrabold uppercase tracking-tight mb-4">
              Order History ({myOrders.length})
            </h2>

            {myOrders.length === 0 ? (
              <div className="border border-gray-200 p-8 text-center">
                <Package size={32} className="mx-auto text-gray-300 mb-3" />
                <p className="text-sm text-gray-500 mb-4">
                  You have not placed any signed-in orders yet.
                </p>
                <Link
                  to="/products"
                  className="inline-block bg-[#0D0F12] text-white px-5 py-2.5 text-xs font-bold uppercase tracking-widest"
                >
                  Shop Catalog
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {myOrders.map((order) => {
                  const open = expandedOrderId === order.id;
                  const normalizedStatus = normalizeOrderStatusForTimeline(order.orderStatus);
                  const stepIdx = ORDER_TIMELINE_STEPS.indexOf(normalizedStatus);
                  const canSubmitProof = CUSTOMER_CAN_SUBMIT_PROOF_STATUSES.has(order.orderStatus);
                  const safeTrackUrl = sanitizeSafeUrl(order.trackingUrl);
                  const safePaymentLink = sanitizeSafeUrl(order.paymentLink);
                  const safeProofLink = sanitizeSafeUrl(order.paymentProofUrl, true);
                  return (
                    <div key={order.id} className="border border-gray-200 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-mono-num text-sm font-bold text-[#0D0F12]">
                            {order.orderNumber}
                          </span>
                          <span className="text-xs text-gray-500 ml-3">
                            {new Date(order.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                          <span className="font-mono-num text-sm font-bold">
                            {formatPrice(order.total)}
                          </span>
                          <span className="bg-[#F8F9FA] border border-gray-300 px-2.5 py-0.5 text-[11px] font-bold uppercase">
                            {order.orderStatus}
                          </span>
                          <button
                            type="button"
                            onClick={() => openOrderPanel(order)}
                            className="min-h-[36px] px-2 text-xs font-bold text-[#1D4ED8] hover:underline cursor-pointer"
                          >
                            {open ? 'Hide' : 'Details / Pay'}
                          </button>
                        </div>
                      </div>

                      {open && (
                        <div className="mt-4 pt-4 border-t border-gray-100 space-y-4 text-xs">
                          {/* Totals & Status Summary */}
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-[#F8F9FA] border border-gray-200 p-3">
                            <div>
                              <span className="text-[10px] uppercase text-gray-500 block">
                                Payment Status
                              </span>
                              <span className="font-bold text-[#0D0F12]">
                                {order.paymentStatus}
                              </span>
                            </div>
                            <div>
                              <span className="text-[10px] uppercase text-gray-500 block">
                                Subtotal
                              </span>
                              <span className="font-mono-num font-bold">
                                {formatPrice(order.subtotal ?? order.total)}
                              </span>
                            </div>
                            <div>
                              <span className="text-[10px] uppercase text-gray-500 block">
                                Shipping
                              </span>
                              <span className="font-mono-num font-bold">
                                {(order.shippingCost || 0) === 0
                                  ? 'FREE'
                                  : formatPrice(order.shippingCost || 0)}
                              </span>
                            </div>
                            <div>
                              <span className="text-[10px] uppercase text-gray-500 block">
                                Final Total
                              </span>
                              <span className="font-mono-num font-bold text-[#1D4ED8]">
                                {formatPrice(order.total)}
                              </span>
                            </div>
                          </div>

                          {/* 8-Step Fulfillment Timeline */}
                          {order.orderStatus === 'Cancelled' || order.orderStatus === 'Refunded' ? (
                            <div className="p-3 bg-red-50 border border-red-200 text-red-800 font-semibold">
                              Order status: {order.orderStatus}
                              {typeof order.refundAmount === 'number' && order.refundAmount > 0
                                ? ` · Refund Recorded: ${formatPrice(order.refundAmount)}`
                                : ''}
                            </div>
                          ) : (
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                              {ORDER_TIMELINE_STEPS.map((step, idx) => {
                                const reached = stepIdx >= idx;
                                return (
                                  <div
                                    key={step}
                                    className={`p-2 border flex items-center gap-1.5 ${
                                      reached
                                        ? 'bg-emerald-50 border-emerald-300 text-emerald-900 font-bold'
                                        : 'bg-white border-gray-200 text-gray-400'
                                    }`}
                                  >
                                    {reached ? <CheckCircle2 size={12} /> : <Clock size={12} />}
                                    <span className="truncate text-[11px]">{step}</span>
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {/* Admin Payment Instructions & Approved Payment Link */}
                          {order.paymentInstructions && (
                            <div className="bg-blue-50 border border-blue-200 p-3 text-blue-900">
                              <span className="font-bold block mb-1">
                                Admin Payment Instructions:
                              </span>
                              {order.paymentInstructions}
                            </div>
                          )}
                          {safePaymentLink && (
                            <a
                              href={safePaymentLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-h-[44px] inline-flex items-center gap-1.5 bg-[#1D4ED8] text-white px-4 py-2.5 text-xs font-bold uppercase tracking-wider"
                            >
                              <span>Proceed to Approved Payment Link</span>
                              <ExternalLink size={13} />
                            </a>
                          )}

                          {/* Shipping & Carrier Tracking */}
                          {(order.shippingCarrier || order.trackingNumber || safeTrackUrl) && (
                            <div className="bg-[#F8F9FA] border border-gray-200 p-3 space-y-1">
                              <div className="font-bold uppercase text-[#0D0F12] flex items-center gap-1.5">
                                <Truck size={14} className="text-[#1D4ED8]" />
                                <span>International Shipment &amp; Tracking</span>
                              </div>
                              <div>
                                Carrier:{' '}
                                <strong>{order.shippingCarrier || 'International Courier'}</strong>
                                {order.trackingNumber && (
                                  <>
                                    {' '}
                                    · Tracking #:{' '}
                                    <span className="font-mono-num font-bold">
                                      {order.trackingNumber}
                                    </span>
                                  </>
                                )}
                              </div>
                              {order.dispatchedAt && (
                                <div className="text-gray-500">
                                  Dispatched: {new Date(order.dispatchedAt).toLocaleString()}
                                </div>
                              )}
                              {safeTrackUrl && (
                                <a
                                  href={safeTrackUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-[#1D4ED8] font-bold underline pt-1"
                                >
                                  <span>Track Shipment With Carrier</span>
                                  <ExternalLink size={12} />
                                </a>
                              )}
                            </div>
                          )}

                          {/* Customer Payment Reference / Proof Form */}
                          {order.paymentReference && !canSubmitProof && (
                            <div className="border border-gray-200 p-3 space-y-1">
                              <div className="font-bold">
                                Submitted Reference:{' '}
                                <span className="font-mono-num">{order.paymentReference}</span>
                              </div>
                              {safeProofLink && (
                                <a
                                  href={safeProofLink}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-[#1D4ED8] underline inline-flex items-center gap-1"
                                >
                                  <span>View Receipt Link</span>
                                  <ExternalLink size={11} />
                                </a>
                              )}
                            </div>
                          )}

                          {canSubmitProof && (
                            <form
                              onSubmit={(e) => handleSubmitProof(e, order.id)}
                              className="bg-[#F8F9FA] border border-gray-200 p-3.5 space-y-2.5"
                            >
                              <div className="font-bold uppercase text-[#0D0F12] flex items-center gap-1.5">
                                <CreditCard size={14} className="text-[#1D4ED8]" />
                                <span>Submit Payment Confirmation / Transaction ID</span>
                              </div>
                              <p className="text-[11px] text-gray-600">
                                Already paid via Payoneer link or Bank Transfer? Enter your transaction reference below for Admin verification. Never enter card numbers or bank passwords.
                              </p>
                              <div className="grid sm:grid-cols-2 gap-2">
                                <select
                                  value={proofMethod}
                                  onChange={(e) =>
                                    setProofMethod(e.target.value as PaymentMethodType)
                                  }
                                  className="min-h-[44px] border border-gray-300 bg-white px-2.5 py-2 text-xs"
                                >
                                  <option value="payoneer_link">Payoneer Invoice Link</option>
                                  <option value="bank_transfer">Bank / Wire Transfer</option>
                                  <option value="card_gateway">Card Payment Link</option>
                                  <option value="manual_other">Other Approved Method</option>
                                </select>
                                <input
                                  type="text"
                                  required
                                  minLength={3}
                                  value={proofRef}
                                  onChange={(e) => setProofRef(e.target.value)}
                                  placeholder="Transaction / Reference ID *"
                                  className="min-h-[44px] border border-gray-300 bg-white px-2.5 py-2 text-xs font-mono-num"
                                />
                              </div>
                              <input
                                type="url"
                                value={proofUrl}
                                onChange={(e) => setProofUrl(e.target.value)}
                                placeholder="Optional Receipt Image / PDF Link (https://...)"
                                className="w-full min-h-[44px] border border-gray-300 bg-white px-2.5 py-2 text-xs"
                              />
                              <input
                                type="text"
                                value={proofNote}
                                onChange={(e) => setProofNote(e.target.value)}
                                placeholder="Optional sender note (transfer date, bank name)"
                                className="w-full min-h-[44px] border border-gray-300 bg-white px-2.5 py-2 text-xs"
                              />
                              {proofFeedback?.orderId === order.id && (
                                <div
                                  className={`p-2.5 border text-[11px] space-y-1.5 ${
                                    proofFeedback.isError
                                      ? 'bg-red-50 border-red-200 text-red-700'
                                      : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                                  }`}
                                >
                                  <div className="font-semibold">{proofFeedback.message}</div>
                                  {proofFeedback.whatsappShareUrl && (
                                    <a
                                      href={proofFeedback.whatsappShareUrl}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="inline-flex items-center gap-1 text-emerald-800 font-bold underline"
                                    >
                                      <MessageCircle size={12} />
                                      <span>Notify Admin via WhatsApp</span>
                                    </a>
                                  )}
                                </div>
                              )}
                              <button
                                type="submit"
                                disabled={proofSubmitting}
                                className="min-h-[44px] bg-[#0D0F12] hover:bg-[#1D4ED8] text-white px-4 py-2 text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
                              >
                                {proofSubmitting
                                  ? 'Submitting Reference...'
                                  : 'Submit Payment Proof for Review'}
                              </button>
                            </form>
                          )}

                          {/* Line Items */}
                          <div className="space-y-1.5">
                            {order.items.map((item, idx) => (
                              <div
                                key={idx}
                                className="flex justify-between text-gray-700"
                              >
                                <span>
                                  {item.name} ({item.selectedSize}/{item.selectedColor}) ×{' '}
                                  {item.quantity}
                                </span>
                                <span className="font-mono-num font-semibold">
                                  {formatPrice(item.unitPrice * item.quantity)}
                                </span>
                              </div>
                            ))}
                          </div>

                          {/* Status History */}
                          {order.statusHistory && order.statusHistory.length > 0 && (
                            <details className="border-t border-gray-100 pt-2">
                              <summary className="cursor-pointer font-bold uppercase text-gray-500">
                                Order Status History ({order.statusHistory.length})
                              </summary>
                              <div className="mt-2 space-y-1.5 text-[11px] text-gray-600">
                                {[...order.statusHistory].reverse().map((h, i) => (
                                  <div key={i} className="flex flex-wrap justify-between gap-2">
                                    <span>
                                      <strong>{h.orderStatus}</strong>
                                      {h.paymentStatus ? ` · ${h.paymentStatus}` : ''}
                                      {h.note ? ` — ${h.note}` : ''}
                                    </span>
                                    <span className="font-mono-num text-gray-400">
                                      {new Date(h.changedAt).toLocaleString()}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </details>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Custom Manufacturing, Wholesale Quotes & Samples */}
        <div className="bg-white border border-gray-200 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h2 className="font-display text-2xl font-extrabold uppercase tracking-tight flex items-center gap-2">
              <Factory size={20} className="text-[#1D4ED8]" />
              <span>Manufacturing Quotes, Samples &amp; Bulk RFQs ({myMfgRequests.length})</span>
            </h2>
            <div className="flex flex-wrap gap-2">
              <Link
                to="/custom-manufacturing"
                className="bg-[#0D0F12] hover:bg-[#1D4ED8] text-white px-4 py-2 text-xs font-bold uppercase tracking-wider"
              >
                New Custom Quote
              </Link>
              <Link
                to="/request-sample"
                className="border border-gray-300 hover:border-[#0D0F12] px-4 py-2 text-xs font-bold uppercase tracking-wider"
              >
                Request Sample
              </Link>
            </div>
          </div>

          {myMfgRequests.length === 0 ? (
            <p className="text-sm text-gray-500">
              No custom clothing manufacturing or wholesale quote requests found for {user.email}. Use the Custom Manufacturing or Wholesale Orders studio to submit design files and sizing specs.
            </p>
          ) : (
            <div className="space-y-4">
              {myMfgRequests.map((req: ManufacturingRequest) => {
                const isOpen = expandedMfgId === req.id;
                const reqQc = qualityInspections.filter((q) => q.requestId === req.id);
                const quoteAcceptStatus = req.quotation ? canAcceptQuotation(req.quotation) : null;
                const prodIdx = req.production
                  ? PRODUCTION_STAGES.indexOf(req.production.currentStage)
                  : -1;
                const customMeas = formatCustomMeasurements(req.customMeasurements);

                return (
                  <div key={req.id} className="border border-gray-200 p-4 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono-num text-sm font-bold text-[#0D0F12]">
                          {req.requestNumber}
                        </span>
                        <span className="ml-2 font-bold text-gray-800">{req.productName}</span>
                        <span className="ml-2 text-gray-500">
                          · {req.requiredQuantity} {req.quantityLabel || 'pcs'}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 bg-[#F8F9FA] border border-gray-300 font-bold uppercase">
                          {req.status.replace(/_/g, ' ')}
                        </span>
                        <button
                          type="button"
                          onClick={() => setExpandedMfgId(isOpen ? null : req.id)}
                          className="min-h-[36px] px-2 font-bold text-[#1D4ED8] hover:underline cursor-pointer"
                        >
                          {isOpen ? 'Hide' : 'Quote, Sample & QC Details'}
                        </button>
                      </div>
                    </div>

                    {isOpen && (
                      <div className="mt-4 pt-4 border-t border-gray-100 space-y-4">
                        <div className="grid sm:grid-cols-3 gap-2 bg-[#F8F9FA] border border-gray-200 p-3">
                          <div>
                            <span className="text-[10px] uppercase text-gray-500 block">
                              Assigned Manufacturer
                            </span>
                            <strong>{req.assignedSellerName || 'Admin Sourcing Review'}</strong>
                          </div>
                          <div>
                            <span className="text-[10px] uppercase text-gray-500 block">
                              Category &amp; Type
                            </span>
                            <strong>
                              {req.productCategory} ({req.requestKind.replace(/_/g, ' ')})
                            </strong>
                          </div>
                          <div>
                            <span className="text-[10px] uppercase text-gray-500 block">
                              Target Delivery &amp; Sizes
                            </span>
                            <strong>
                              {req.requiredDeliveryDate || 'Standard'} · {req.sizeBreakdown}
                            </strong>
                          </div>
                        </div>

                        {customMeas && (
                          <div className="text-gray-700">
                            <strong>Custom Measurements:</strong> {customMeas}
                          </div>
                        )}

                        {mfgNotice?.reqId === req.id && (
                          <div
                            className={`p-3 border space-y-1 ${
                              mfgNotice.isError
                                ? 'bg-red-50 border-red-300 text-red-800'
                                : 'bg-emerald-50 border-emerald-300 text-emerald-900'
                            }`}
                          >
                            <div className="font-semibold">{mfgNotice.msg}</div>
                            {mfgNotice.whatsappUrl && (
                              <a
                                href={mfgNotice.whatsappUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 font-bold underline"
                              >
                                <MessageCircle size={12} />
                                <span>Follow Up on WhatsApp</span>
                              </a>
                            )}
                          </div>
                        )}

                        {/* Quotation Breakdown & Customer Approval */}
                        {req.quotation && (
                          <div className="border border-blue-200 bg-blue-50/40 p-4 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="font-bold uppercase text-[#0D0F12]">
                                Formal Manufacturing Quotation
                              </div>
                              <span className="px-2 py-0.5 bg-white border border-blue-200 font-bold uppercase text-[#1D4ED8]">
                                {req.quotation.customerDecision || 'pending'}
                              </span>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 font-mono-num">
                              <div>
                                <span className="text-[10px] uppercase text-gray-500 block">Unit USD</span>
                                <strong>{formatPrice(req.quotation.unitPriceUsd)}</strong>
                              </div>
                              <div>
                                <span className="text-[10px] uppercase text-gray-500 block">MOQ</span>
                                <strong>{req.quotation.moq}</strong>
                              </div>
                              <div>
                                <span className="text-[10px] uppercase text-gray-500 block">Sample Fee</span>
                                <strong>{formatPrice(req.quotation.sampleCostUsd)}</strong>
                              </div>
                              <div>
                                <span className="text-[10px] uppercase text-gray-500 block">Customization</span>
                                <strong>{formatPrice(req.quotation.customizationCostUsd)}</strong>
                              </div>
                              <div>
                                <span className="text-[10px] uppercase text-gray-500 block">Packaging &amp; Ship</span>
                                <strong>
                                  {formatPrice(
                                    req.quotation.packagingCostUsd + req.quotation.shippingEstimateUsd
                                  )}
                                </strong>
                              </div>
                              <div>
                                <span className="text-[10px] uppercase text-gray-500 block">Total Estimate</span>
                                <strong className="text-[#1D4ED8]">
                                  {formatPrice(req.quotation.totalEstimatedUsd)}
                                </strong>
                              </div>
                            </div>

                            <div className="text-gray-700 space-y-1">
                              <div>
                                <strong>Lead Time:</strong> {req.quotation.productionTimeEstimate} ·{' '}
                                <strong>Valid Until:</strong>{' '}
                                {new Date(req.quotation.expiryDate).toLocaleDateString()}
                              </div>
                              {req.quotation.termsAndConditions && (
                                <div>
                                  <strong>Terms:</strong> {req.quotation.termsAndConditions}
                                </div>
                              )}
                            </div>

                            {req.linkedOrderNumber && (
                              <div className="bg-emerald-50 border border-emerald-200 p-2.5 text-emerald-900 font-semibold">
                                Formal Unpaid Order Created:{' '}
                                <span className="font-mono-num font-bold">{req.linkedOrderNumber}</span>{' '}
                                — view it in your Order History above to submit payment once Admin verifies and issues the payment invoice link.
                              </div>
                            )}

                            {(!req.quotation.customerDecision ||
                              req.quotation.customerDecision === 'pending') && (
                              <div className="space-y-2 pt-1">
                                {!quoteAcceptStatus?.ok && (
                                  <p className="text-red-700 font-semibold">
                                    {quoteAcceptStatus?.reason}
                                  </p>
                                )}
                                <input
                                  type="text"
                                  value={quoteDecisionNotes[req.id] || ''}
                                  onChange={(e) =>
                                    setQuoteDecisionNotes((prev) => ({
                                      ...prev,
                                      [req.id]: e.target.value,
                                    }))
                                  }
                                  placeholder="Optional acceptance / revision note..."
                                  className="w-full min-h-[40px] border border-gray-300 bg-white px-2.5"
                                />
                                <div className="flex flex-wrap gap-2">
                                  <button
                                    type="button"
                                    disabled={!quoteAcceptStatus?.ok || mfgBusyId === req.id}
                                    onClick={async () => {
                                      setMfgBusyId(req.id);
                                      try {
                                        const res = await respondToQuotationCustomer(
                                          req.id,
                                          'accepted',
                                          quoteDecisionNotes[req.id]
                                        );
                                        setMfgNotice({
                                          reqId: req.id,
                                          msg: res.order
                                            ? `Quotation accepted! Unpaid order ${res.order.orderNumber} created in Order History.`
                                            : 'Quotation accepted!',
                                          whatsappUrl: res.whatsappShareUrl,
                                        });
                                      } catch (err) {
                                        setMfgNotice({
                                          reqId: req.id,
                                          msg:
                                            err instanceof Error
                                              ? err.message
                                              : 'Unable to accept quote.',
                                          isError: true,
                                        });
                                      } finally {
                                        setMfgBusyId(null);
                                      }
                                    }}
                                    className="min-h-[44px] bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2 font-bold uppercase tracking-wider cursor-pointer disabled:opacity-40"
                                  >
                                    Accept Quote &amp; Create Unpaid Order
                                  </button>
                                  <button
                                    type="button"
                                    disabled={mfgBusyId === req.id}
                                    onClick={async () => {
                                      setMfgBusyId(req.id);
                                      try {
                                        const res = await respondToQuotationCustomer(
                                          req.id,
                                          'rejected',
                                          quoteDecisionNotes[req.id] || 'Customer requested revision.'
                                        );
                                        setMfgNotice({
                                          reqId: req.id,
                                          msg: 'Quotation declined. Factory & Admin have been notified.',
                                          whatsappUrl: res.whatsappShareUrl,
                                        });
                                      } finally {
                                        setMfgBusyId(null);
                                      }
                                    }}
                                    className="min-h-[44px] border border-red-300 bg-white text-red-700 hover:bg-red-50 px-4 py-2 font-bold uppercase cursor-pointer"
                                  >
                                    Decline / Request Revision
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Sample Order Tracking & Buyer Feedback */}
                        {req.sampleOrder && (
                          <div className="border border-gray-200 bg-[#F8F9FA] p-3.5 space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2 font-bold uppercase">
                              <span className="flex items-center gap-1.5">
                                <Package size={14} className="text-[#1D4ED8]" />
                                Sample Status: {req.sampleOrder.stage}
                              </span>
                              {typeof req.sampleOrder.samplePriceUsd === 'number' && (
                                <span className="font-mono-num">
                                  Sample Fee: {formatPrice(req.sampleOrder.samplePriceUsd)}
                                </span>
                              )}
                            </div>
                            {(req.sampleOrder.sampleCarrier || req.sampleOrder.sampleTrackingNumber) && (
                              <div>
                                Sample Courier: <strong>{req.sampleOrder.sampleCarrier || 'Express'}</strong>{' '}
                                {req.sampleOrder.sampleTrackingNumber
                                  ? `· AWB ${req.sampleOrder.sampleTrackingNumber}`
                                  : ''}
                              </div>
                            )}
                            <div className="flex flex-col sm:flex-row gap-2 pt-1">
                              <input
                                type="text"
                                value={
                                  sampleFeedbackInputs[req.id] ??
                                  req.sampleOrder.customerFeedback ??
                                  ''
                                }
                                onChange={(e) =>
                                  setSampleFeedbackInputs((prev) => ({
                                    ...prev,
                                    [req.id]: e.target.value,
                                  }))
                                }
                                placeholder="Enter fit, stitch, or print feedback on received sample..."
                                className="flex-1 min-h-[40px] border border-gray-300 bg-white px-2.5"
                              />
                              <button
                                type="button"
                                disabled={mfgBusyId === req.id}
                                onClick={async () => {
                                  const text = (sampleFeedbackInputs[req.id] || '').trim();
                                  if (!text) return;
                                  setMfgBusyId(req.id);
                                  try {
                                    await updateSampleOrder(req.id, { customerFeedback: text });
                                    setMfgNotice({
                                      reqId: req.id,
                                      msg: 'Sample feedback shared with Admin & assigned factory.',
                                    });
                                  } finally {
                                    setMfgBusyId(null);
                                  }
                                }}
                                className="min-h-[40px] bg-[#0D0F12] text-white px-4 font-bold uppercase cursor-pointer"
                              >
                                Send Sample Feedback
                              </button>
                            </div>
                          </div>
                        )}

                        {/* 9-Step Production Timeline */}
                        {req.production && (
                          <div className="space-y-2">
                            <div className="flex flex-wrap justify-between font-bold uppercase text-[#0D0F12]">
                              <span>
                                9-Stage Production Progress: {req.production.currentStage}
                              </span>
                              {req.production.estimatedCompletionDate && (
                                <span className="font-mono-num text-[#1D4ED8]">
                                  Est. Completion:{' '}
                                  {new Date(
                                    req.production.estimatedCompletionDate
                                  ).toLocaleDateString()}
                                </span>
                              )}
                            </div>
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                              {PRODUCTION_STAGES.map((st, idx) => {
                                const done = prodIdx >= idx;
                                return (
                                  <div
                                    key={st}
                                    className={`p-2 border flex items-center gap-1.5 ${
                                      done
                                        ? 'bg-emerald-50 border-emerald-300 text-emerald-900 font-bold'
                                        : 'bg-white border-gray-200 text-gray-400'
                                    }`}
                                  >
                                    {done ? <CheckCircle2 size={12} /> : <Clock size={12} />}
                                    <span className="truncate text-[11px]">
                                      {idx + 1}. {st}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                            {req.production.publicUpdateNote && (
                              <div className="bg-blue-50 border border-blue-200 p-2.5 text-blue-900">
                                <strong>Latest Production Update:</strong>{' '}
                                {req.production.publicUpdateNote}
                              </div>
                            )}
                          </div>
                        )}

                        {/* 10-Point Quality Control Reports */}
                        {reqQc.length > 0 && (
                          <div className="border border-gray-200 p-3.5 space-y-2.5 bg-white">
                            <div className="font-bold uppercase text-[#0D0F12] flex items-center gap-1.5">
                              <ClipboardCheck size={14} className="text-emerald-700" />
                              <span>10-Point Quality Control Reports ({reqQc.length})</span>
                            </div>
                            {reqQc.map((qc) => (
                              <div key={qc.id} className="border border-gray-200 p-3 space-y-2">
                                <div className="flex flex-wrap justify-between gap-2">
                                  <span
                                    className={`px-2 py-0.5 font-bold uppercase ${
                                      qc.passedOverall
                                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                        : 'bg-amber-50 text-amber-800 border border-amber-200'
                                    }`}
                                  >
                                    {qc.passedOverall
                                      ? 'QC PASSED (10/10 POINTS)'
                                      : 'CORRECTION FLAGGED'}
                                  </span>
                                  <span className="text-gray-500">
                                    Inspector: {qc.inspectorName} ·{' '}
                                    {new Date(qc.createdAt).toLocaleDateString()}
                                  </span>
                                </div>
                                <div className="grid sm:grid-cols-2 gap-1 text-[11px]">
                                  {qc.checklist.map((pt, idx) => (
                                    <div key={pt.key} className="flex justify-between gap-2 bg-[#F8F9FA] px-2 py-1">
                                      <span className="truncate">
                                        {idx + 1}. {pt.label}
                                      </span>
                                      <strong
                                        className={
                                          pt.status === 'pass'
                                            ? 'text-emerald-700'
                                            : pt.status === 'fail'
                                            ? 'text-red-700'
                                            : 'text-amber-700'
                                        }
                                      >
                                        {pt.status.replace(/_/g, ' ')}
                                      </strong>
                                    </div>
                                  ))}
                                </div>
                                {qc.defectsFound && (
                                  <p className="text-amber-800">
                                    <strong>Defects Found:</strong> {qc.defectsFound}
                                  </p>
                                )}
                                {qc.correctiveAction && (
                                  <p className="text-gray-700">
                                    <strong>Corrective Action:</strong> {qc.correctiveAction}
                                  </p>
                                )}
                              </div>
                            ))}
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

        {/* Saved Wishlist */}
        <div className="bg-white border border-gray-200 p-6">
          <h2 className="font-display text-2xl font-extrabold uppercase tracking-tight mb-4 flex items-center gap-2">
            <Heart size={18} className="text-rose-500" />
            <span>Saved Wishlist ({wishlistProducts.length})</span>
          </h2>
          {wishlistProducts.length === 0 ? (
            <p className="text-sm text-gray-500">
              No saved products yet. Click the heart icon on any product card to bookmark items here.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {wishlistProducts.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}
        </div>

        {/* Recently Viewed */}
        {recentlyViewedProducts.length > 0 && (
          <div className="bg-white border border-gray-200 p-6">
            <h2 className="font-display text-2xl font-extrabold uppercase tracking-tight mb-4">
              Recently Viewed ({recentlyViewedProducts.length})
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {recentlyViewedProducts.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Account;
