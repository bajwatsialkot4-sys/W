import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { Heart, LogOut, Package, Save, User, ExternalLink } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { db } from '../services/firebase';
import { signInWithGooglePopup, signOutAccount, sanitizeSafeUrl } from '../services/authUtils';
import { isProductPubliclyVisible } from '../services/commissionUtils';
import { CustomerProfile } from '../types/marketplace';
import ProductCard from '../components/ProductCard';
import SEO from '../components/SEO';

export const Account: React.FC = () => {
  const {
    user,
    authReady,
    orders,
    products,
    sellers,
    wishlist,
    recentlyViewed,
    saveCustomerProfile,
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
                        <div className="flex items-center gap-3">
                          <span className="font-mono-num text-sm font-bold">
                            {formatPrice(order.total)}
                          </span>
                          <span className="bg-[#F8F9FA] border border-gray-300 px-2.5 py-0.5 text-[11px] font-bold uppercase">
                            {order.orderStatus}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedOrderId(open ? null : order.id)
                            }
                            className="text-xs font-bold text-[#1D4ED8] hover:underline cursor-pointer"
                          >
                            {open ? 'Hide' : 'Details'}
                          </button>
                        </div>
                      </div>

                      {open && (
                        <div className="mt-4 pt-4 border-t border-gray-100 space-y-3 text-xs">
                          <div>
                            <span className="font-bold">Payment Status: </span>
                            <span>{order.paymentStatus}</span>
                          </div>
                          {order.paymentInstructions && (
                            <div className="bg-blue-50 border border-blue-200 p-3 text-blue-900">
                              <span className="font-bold block mb-1">
                                Admin Payment Instructions:
                              </span>
                              {order.paymentInstructions}
                            </div>
                          )}
                          {(() => {
                            const safePaymentLink = sanitizeSafeUrl(order.paymentLink);
                            if (!safePaymentLink) return null;
                            return (
                              <a
                                href={safePaymentLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 bg-[#1D4ED8] text-white px-4 py-2 text-xs font-bold uppercase tracking-wider"
                              >
                                <span>Proceed to Approved Payment Link</span>
                                <ExternalLink size={13} />
                              </a>
                            );
                          })()}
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
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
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
