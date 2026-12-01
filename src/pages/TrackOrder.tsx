import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PackageSearch, CheckCircle2, Clock } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { OrderTracking } from '../types/marketplace';
import SEO from '../components/SEO';

const STATUS_TIMELINE = [
  'Order Received',
  'Under Review',
  'Confirmed',
  'Awaiting Payment',
  'Paid',
  'Processing',
  'Shipped',
  'Delivered',
];

export const TrackOrder: React.FC = () => {
  const { trackOrderByNumberAndEmail, formatPrice, t } = useStore();
  const [searchParams] = useSearchParams();

  const [orderNumber, setOrderNumber] = useState(searchParams.get('order') || '');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<OrderTracking | null>(null);

  useEffect(() => {
    const q = searchParams.get('order');
    if (q) setOrderNumber(q);
  }, [searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setResult(null);
    setLoading(true);
    try {
      const found = await trackOrderByNumberAndEmail(orderNumber, email);
      if (!found) {
        setError(
          'No matching order found for that Order ID and Email combination. Please verify both fields.'
        );
      } else {
        setResult(found);
      }
    } catch {
      setError('Unable to verify order right now. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const activeStepIndex = result
    ? STATUS_TIMELINE.indexOf(result.orderStatus)
    : -1;

  return (
    <div className="bg-[#F8F9FA] min-h-screen py-12 px-4">
      <SEO title="Track Order — W LORD MARKET" canonicalPath="/track-order" />
      <div className="max-w-2xl mx-auto">
        <div className="bg-white border border-gray-200 p-8 mb-6">
          <div className="flex items-center gap-3 mb-2">
            <PackageSearch size={24} className="text-[#1D4ED8]" />
            <h1 className="font-display text-3xl font-extrabold uppercase tracking-tight">
              {t.trackOrderTitle}
            </h1>
          </div>
          <p className="text-sm text-gray-500 mb-6">{t.trackOrderSub}</p>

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
                placeholder="e.g. WLM-4X9A2K1B"
                className="w-full border border-gray-300 px-4 py-3 text-sm font-mono-num uppercase focus:outline-none focus:border-[#0D0F12]"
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
                placeholder="Email used at checkout"
                className="w-full border border-gray-300 px-4 py-3 text-sm focus:outline-none focus:border-[#0D0F12]"
              />
            </div>

            {error && <p className="text-xs text-red-600 font-semibold">{error}</p>}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#0D0F12] hover:bg-[#1D4ED8] text-white py-3.5 text-xs font-bold uppercase tracking-widest transition-colors cursor-pointer"
            >
              {loading ? 'Checking...' : t.trackButton}
            </button>
          </form>
        </div>

        {result && (
          <div className="bg-white border border-gray-200 p-8 space-y-6">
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

            {result.orderStatus === 'Cancelled' ? (
              <div className="p-4 bg-red-50 border border-red-200 text-xs text-red-700 font-semibold">
                This order has been marked Cancelled. Contact support if you have questions.
              </div>
            ) : (
              <div className="space-y-3">
                <h2 className="text-xs font-bold uppercase tracking-widest text-gray-500">
                  Fulfillment Progress
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {STATUS_TIMELINE.map((stage, idx) => {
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
      </div>
    </div>
  );
};

export default TrackOrder;
