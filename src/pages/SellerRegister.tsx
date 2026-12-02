import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Building2, CheckCircle2, FileText, Globe, Store } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { CATEGORIES } from '../data/catalog';
import { INTERNATIONAL_DESTINATIONS } from '../services/marketingUtils';
import { sanitizeShowName, signInWithGooglePopup } from '../services/authUtils';
import SEO from '../components/SEO';

const BUSINESS_TYPES = [
  'Manufacturer',
  'Wholesaler',
  'Sportswear Supplier',
  'Independent Seller',
];

export const SellerRegister: React.FC = () => {
  const { user, sellers, registerSeller } = useStore();
  const navigate = useNavigate();

  const existingSeller = sellers.find((s) => user && s.ownerUid === user.uid);

  const [shopName, setShopName] = useState('');
  const [showName, setShowName] = useState('');
  const [fullName, setFullName] = useState(user?.displayName || '');
  const [businessType, setBusinessType] = useState(BUSINESS_TYPES[0]);
  const [countryChoice, setCountryChoice] = useState('Pakistan');
  const [customCountry, setCustomCountry] = useState('');
  const [city, setCity] = useState('Sialkot');
  const [selectedCategories, setSelectedCategories] = useState<string[]>([
    'hoodies',
    'sportswear',
  ]);
  const [description, setDescription] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [businessExperience, setBusinessExperience] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [customManufacturingOffered, setCustomManufacturingOffered] = useState(true);
  const [minOrderQtyDefault, setMinOrderQtyDefault] = useState('25');
  const [customizationCapabilities, setCustomizationCapabilities] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [paymentDetails, setPaymentDetails] = useState('');
  const [businessDocumentUrl, setBusinessDocumentUrl] = useState('');
  const [businessDocumentNote, setBusinessDocumentNote] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [created, setCreated] = useState(false);

  const effectiveCountry =
    countryChoice === 'Other' ? customCountry.trim() || 'Other' : countryChoice;

  const toggleCategory = (catId: string) => {
    setSelectedCategories((prev) =>
      prev.includes(catId) ? prev.filter((id) => id !== catId) : [...prev, catId]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (selectedCategories.length === 0) {
      setError('Please select at least one primary product category.');
      return;
    }
    setSubmitting(true);
    try {
      await registerSeller({
        shopName,
        showName: showName || sanitizeShowName(shopName),
        fullName,
        businessType,
        country: effectiveCountry,
        city,
        description,
        productCategories: selectedCategories,
        websiteUrl,
        businessExperience,
        logoUrl,
        minOrderQtyDefault: minOrderQtyDefault ? Number(minOrderQtyDefault) : undefined,
        customManufacturingOffered,
        customizationCapabilities,
        whatsapp,
        contactNumber,
        paymentDetails,
        businessDocumentUrl,
        businessDocumentNote,
      });
      setCreated(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-[#F8F9FA] min-h-screen py-10 sm:py-12 px-4">
      <SEO
        title="Become a Global Seller & Manufacturer — W LORD MARKET"
        description="Apply to join W LORD MARKET as a verified clothing manufacturer, wholesaler, sportswear supplier, or independent apparel seller."
        canonicalPath="/register-seller"
      />
      <div className="max-w-3xl mx-auto bg-white border border-gray-200 p-6 sm:p-8">
        <div className="flex items-center gap-3 mb-2">
          <Store size={24} className="text-[#1D4ED8] shrink-0" />
          <h1 className="font-display text-3xl font-extrabold uppercase tracking-tight">
            Global Seller &amp; Manufacturer Registration
          </h1>
        </div>
        <p className="text-sm text-gray-600 mb-6">
          Open a manufacturer, wholesale, sportswear supplier, or independent apparel storefront on W LORD MARKET. New applications remain{' '}
          <strong className="text-[#0D0F12]">Pending</strong> until reviewed and approved by an Administrator.
        </p>

        {!user || !user.emailVerified ? (
          <div className="bg-[#F8F9FA] border border-gray-200 p-6 text-center space-y-4">
            <p className="text-sm text-gray-700">
              Sign in with Google first so your verified email, storefront ownership, and settlement ledger are securely bound to your account.
            </p>
            <button
              type="button"
              onClick={() => signInWithGooglePopup()}
              className="min-h-[44px] bg-[#0D0F12] hover:bg-[#1D4ED8] text-white px-6 py-3 text-xs font-bold uppercase tracking-widest cursor-pointer"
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
              Once approved by an Administrator, your storefront goes live and you can publish retail &amp; wholesale products inside the Seller Panel.
            </p>
            <button
              type="button"
              onClick={() => navigate('/seller-login')}
              className="min-h-[44px] bg-[#0D0F12] text-white px-5 py-2.5 text-xs font-bold uppercase tracking-widest cursor-pointer"
            >
              Go to Seller Portal
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Section 1: Identity & Location */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#1D4ED8] border-b border-gray-200 pb-2">
                <Building2 size={15} />
                <span>1. Business Identity &amp; Origin</span>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Owner or Export Director"
                    className="w-full min-h-[44px] border border-gray-300 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider mb-1">
                    Verified Account Email
                  </label>
                  <input
                    type="email"
                    readOnly
                    value={user.email || ''}
                    className="w-full min-h-[44px] border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-sm text-gray-600"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider mb-1">
                    Business / Store Name *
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
                    className="w-full min-h-[44px] border border-gray-300 px-3.5 py-2.5 text-sm"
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
                    className="w-full min-h-[44px] border border-gray-300 px-3.5 py-2.5 text-sm font-mono-num"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider mb-1">
                    Business Type *
                  </label>
                  <select
                    value={businessType}
                    onChange={(e) => setBusinessType(e.target.value)}
                    className="w-full min-h-[44px] border border-gray-300 px-3.5 py-2.5 text-sm bg-white"
                  >
                    {BUSINESS_TYPES.map((bt) => (
                      <option key={bt} value={bt}>
                        {bt}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider mb-1">
                    Country *
                  </label>
                  <select
                    value={countryChoice}
                    onChange={(e) => setCountryChoice(e.target.value)}
                    className="w-full min-h-[44px] border border-gray-300 px-3.5 py-2.5 text-sm bg-white"
                  >
                    {INTERNATIONAL_DESTINATIONS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                    <option value="Other">Other Country</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider mb-1">
                    City *
                  </label>
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g. Sialkot, Manchester, New York"
                    className="w-full min-h-[44px] border border-gray-300 px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              {countryChoice === 'Other' && (
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider mb-1">
                    Specify Country *
                  </label>
                  <input
                    type="text"
                    required
                    value={customCountry}
                    onChange={(e) => setCustomCountry(e.target.value)}
                    placeholder="Enter country name"
                    className="w-full min-h-[44px] border border-gray-300 px-3.5 py-2.5 text-sm"
                  />
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider mb-1">
                    WhatsApp / Primary Phone *
                  </label>
                  <input
                    type="tel"
                    required
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="+92 300 0000000"
                    className="w-full min-h-[44px] border border-gray-300 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider mb-1">
                    Secondary Phone
                  </label>
                  <input
                    type="tel"
                    value={contactNumber}
                    onChange={(e) => setContactNumber(e.target.value)}
                    placeholder="Office or factory desk line"
                    className="w-full min-h-[44px] border border-gray-300 px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>
            </div>

            {/* Section 2: Categories & Capabilities */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#1D4ED8] border-b border-gray-200 pb-2">
                <Globe size={15} />
                <span>2. Catalog Categories, Wholesale &amp; Profile</span>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider mb-2">
                  Product Categories You Supply *
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                  {CATEGORIES.map((cat) => {
                    const checked = selectedCategories.includes(cat.id);
                    return (
                      <label
                        key={cat.id}
                        className={`min-h-[44px] flex items-center gap-2 px-3 py-2 border cursor-pointer ${
                          checked
                            ? 'bg-[#0D0F12] text-white border-[#0D0F12]'
                            : 'bg-white text-gray-700 border-gray-300 hover:border-[#0D0F12]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleCategory(cat.id)}
                          className="accent-[#1D4ED8]"
                        />
                        <span className="font-semibold truncate">{cat.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider mb-1">
                  Business Description *
                </label>
                <textarea
                  rows={3}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe your manufacturing unit, fabric expertise (GSM fleece, sublimation, full-grain leather), quality controls, and target export markets..."
                  className="w-full border border-gray-300 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider mb-1">
                    Business Experience *
                  </label>
                  <input
                    type="text"
                    required
                    value={businessExperience}
                    onChange={(e) => setBusinessExperience(e.target.value)}
                    placeholder="e.g. 8 years OEM export"
                    className="w-full min-h-[44px] border border-gray-300 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider mb-1">
                    Website / Social Link
                  </label>
                  <input
                    type="url"
                    value={websiteUrl}
                    onChange={(e) => setWebsiteUrl(e.target.value)}
                    placeholder="https://instagram.com/..."
                    className="w-full min-h-[44px] border border-gray-300 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider mb-1">
                    Store Logo URL (Optional)
                  </label>
                  <input
                    type="url"
                    value={logoUrl}
                    onChange={(e) => setLogoUrl(e.target.value)}
                    placeholder="https://res.cloudinary.com/..."
                    className="w-full min-h-[44px] border border-gray-300 px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div className="bg-[#F8F9FA] border border-gray-200 p-4 space-y-3">
                <label className="flex items-center gap-2.5 text-xs font-bold uppercase tracking-wider cursor-pointer">
                  <input
                    type="checkbox"
                    checked={customManufacturingOffered}
                    onChange={(e) => setCustomManufacturingOffered(e.target.checked)}
                    className="accent-[#1D4ED8]"
                  />
                  <span>We accept Wholesale / Custom OEM Manufacturing orders</span>
                </label>

                {customManufacturingOffered && (
                  <div className="grid sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-gray-600 mb-1">
                        Default MOQ (Units)
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={minOrderQtyDefault}
                        onChange={(e) => setMinOrderQtyDefault(e.target.value)}
                        className="w-full min-h-[44px] border border-gray-300 bg-white px-3 py-2 text-sm font-mono-num"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-bold uppercase text-gray-600 mb-1">
                        Customization Capabilities
                      </label>
                      <input
                        type="text"
                        value={customizationCapabilities}
                        onChange={(e) => setCustomizationCapabilities(e.target.value)}
                        placeholder="Screen printing, embroidery, sublimation, custom woven neck labels"
                        className="w-full min-h-[44px] border border-gray-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Section 3: Private Payout & Optional Business Verification Documents */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#1D4ED8] border-b border-gray-200 pb-2">
                <FileText size={15} />
                <span>3. Private Payout &amp; Optional Verification Docs (Admin Only)</span>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider mb-1">
                    Business Document / Certificate Link (Optional)
                  </label>
                  <input
                    type="url"
                    value={businessDocumentUrl}
                    onChange={(e) => setBusinessDocumentUrl(e.target.value)}
                    placeholder="https://... (Chamber cert, factory license, PDF)"
                    className="w-full min-h-[44px] border border-gray-300 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider mb-1">
                    Registration / Tax ID Note (Optional)
                  </label>
                  <input
                    type="text"
                    value={businessDocumentNote}
                    onChange={(e) => setBusinessDocumentNote(e.target.value)}
                    placeholder="e.g. Sialkot Chamber ID / NTN / Trade Reg #"
                    className="w-full min-h-[44px] border border-gray-300 px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider mb-1">
                  Private Payout Details (Payoneer / Bank IBAN — Protected)
                </label>
                <textarea
                  rows={2}
                  value={paymentDetails}
                  onChange={(e) => setPaymentDetails(e.target.value)}
                  placeholder="Payoneer email or IBAN bank settlement instructions"
                  className="w-full border border-gray-300 px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>

            {error && <p className="text-xs text-red-600 font-semibold">{error}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[48px] bg-[#1D4ED8] hover:bg-blue-700 text-white py-3.5 text-xs font-bold uppercase tracking-widest cursor-pointer disabled:opacity-50"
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
