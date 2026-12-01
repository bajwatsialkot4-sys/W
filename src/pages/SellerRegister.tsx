import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, Store } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { sanitizeShowName, signInWithGooglePopup } from '../services/authUtils';
import SEO from '../components/SEO';

export const SellerRegister: React.FC = () => {
  const { user, sellers, registerSeller } = useStore();
  const navigate = useNavigate();

  const existingSeller = sellers.find((s) => user && s.ownerUid === user.uid);

  const [shopName, setShopName] = useState('');
  const [showName, setShowName] = useState('');
  const [fullName, setFullName] = useState(user?.displayName || '');
  const [businessType, setBusinessType] = useState('Apparel Manufacturer');
  const [country, setCountry] = useState('Pakistan');
  const [city, setCity] = useState('Sialkot');
  const [whatsapp, setWhatsapp] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [paymentDetails, setPaymentDetails] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [created, setCreated] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await registerSeller({
        shopName,
        showName: showName || sanitizeShowName(shopName),
        fullName,
        businessType,
        country,
        city,
        whatsapp,
        contactNumber,
        paymentDetails,
      });
      setCreated(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-[#F8F9FA] min-h-screen py-12 px-4">
      <SEO title="Register Seller Store — W LORD MARKET" canonicalPath="/register-seller" />
      <div className="max-w-2xl mx-auto bg-white border border-gray-200 p-8">
        <div className="flex items-center gap-3 mb-2">
          <Store size={24} className="text-[#1D4ED8]" />
          <h1 className="font-display text-3xl font-extrabold uppercase tracking-tight">
            Apply to Sell on W LORD MARKET
          </h1>
        </div>
        <p className="text-sm text-gray-600 mb-6">
          Open a factory or independent apparel storefront. New seller applications enter Pending status until reviewed and approved by an Administrator.
        </p>

        {!user || !user.emailVerified ? (
          <div className="bg-[#F8F9FA] border border-gray-200 p-6 text-center space-y-4">
            <p className="text-sm text-gray-700">
              Authenticate with Google first so your store ownership and payout ledger are verified.
            </p>
            <button
              type="button"
              onClick={() => signInWithGooglePopup()}
              className="bg-[#0D0F12] hover:bg-[#1D4ED8] text-white px-6 py-3 text-xs font-bold uppercase tracking-widest cursor-pointer"
            >
              Sign In with Google to Continue
            </button>
          </div>
        ) : existingSeller || created ? (
          <div className="border border-emerald-200 bg-emerald-50 p-6 space-y-4">
            <div className="flex items-center gap-2 text-emerald-800 font-bold text-base">
              <CheckCircle2 size={20} />
              <span>Seller Application Recorded</span>
            </div>
            <p className="text-sm text-emerald-900">
              Store{' '}
              <strong>{existingSeller?.shopName || shopName}</strong> is currently{' '}
              <strong className="uppercase">{existingSeller?.status || 'pending'}</strong>.
              Once approved by an Administrator, you can publish products and manage orders inside the Seller Panel.
            </p>
            <button
              type="button"
              onClick={() => navigate('/seller-login')}
              className="bg-[#0D0F12] text-white px-5 py-2.5 text-xs font-bold uppercase tracking-widest cursor-pointer"
            >
              Go to Seller Portal
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider mb-1">
                  Shop / Brand Name *
                </label>
                <input
                  type="text"
                  required
                  value={shopName}
                  onChange={(e) => {
                    setShopName(e.target.value);
                    if (!showName) {
                      setShowName(sanitizeShowName(e.target.value));
                    }
                  }}
                  placeholder="e.g. Apex Athletics SKT"
                  className="w-full border border-gray-300 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider mb-1">
                  Public Store Handle *
                </label>
                <input
                  type="text"
                  required
                  value={showName}
                  onChange={(e) => setShowName(sanitizeShowName(e.target.value))}
                  placeholder="apex-athletics-skt"
                  className="w-full border border-gray-300 px-3.5 py-2.5 text-sm font-mono-num"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider mb-1">
                  Owner Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full border border-gray-300 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider mb-1">
                  Business Type
                </label>
                <select
                  value={businessType}
                  onChange={(e) => setBusinessType(e.target.value)}
                  className="w-full border border-gray-300 px-3.5 py-2.5 text-sm bg-white"
                >
                  <option value="Apparel Manufacturer">Apparel Manufacturer</option>
                  <option value="Sportswear Factory">Sportswear Factory</option>
                  <option value="Leatherwear Atelier">Leatherwear Atelier</option>
                  <option value="Independent Brand">Independent Brand</option>
                </select>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <input
                type="text"
                required
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                placeholder="Country"
                className="w-full border border-gray-300 px-3.5 py-2.5 text-sm"
              />
              <input
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="City"
                className="w-full border border-gray-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <input
                type="tel"
                required
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="WhatsApp (+92...)"
                className="w-full border border-gray-300 px-3.5 py-2.5 text-sm"
              />
              <input
                type="tel"
                value={contactNumber}
                onChange={(e) => setContactNumber(e.target.value)}
                placeholder="Secondary Phone"
                className="w-full border border-gray-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider mb-1">
                Private Payout Details (Payoneer / Bank — Visible Only to You &amp; Admin)
              </label>
              <textarea
                rows={3}
                value={paymentDetails}
                onChange={(e) => setPaymentDetails(e.target.value)}
                placeholder="Payoneer email or IBAN bank settlement info"
                className="w-full border border-gray-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            {error && <p className="text-xs text-red-600 font-semibold">{error}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-[#1D4ED8] hover:bg-blue-700 text-white py-3.5 text-xs font-bold uppercase tracking-widest cursor-pointer"
            >
              {submitting ? 'Submitting Application...' : 'Submit Seller Application'}
            </button>

            <p className="text-xs text-center text-gray-500">
              Already applied?{' '}
              <Link to="/seller-login" className="text-[#1D4ED8] underline">
                Open Seller Login
              </Link>
            </p>
          </form>
        )}
      </div>
    </div>
  );
};

export default SellerRegister;
