import React, { useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, Clock, ShieldCheck, Store } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { signInWithGooglePopup, signOutAccount } from '../services/authUtils';
import SEO from '../components/SEO';

export const SellerLogin: React.FC = () => {
  const { user, authReady, sellers, logSecurityEvent } = useStore();
  const navigate = useNavigate();
  const loggedBlockedRef = useRef<string | null>(null);

  const matchedSeller = sellers.find((s) => user && s.ownerUid === user.uid);

  useEffect(() => {
    if (
      matchedSeller &&
      (matchedSeller.status === 'suspended' || matchedSeller.status === 'rejected') &&
      loggedBlockedRef.current !== matchedSeller.id
    ) {
      loggedBlockedRef.current = matchedSeller.id;
      void logSecurityEvent({
        eventType: 'failed_login',
        severity: 'high',
        summary: `Restricted seller (${matchedSeller.status}) attempted portal access: ${matchedSeller.shopName}`,
        targetType: 'seller',
        targetId: matchedSeller.id,
        metadataSummary: user?.email || undefined,
      });
    }
  }, [matchedSeller, user?.email, logSecurityEvent]);

  return (
    <div className="bg-[#F8F9FA] min-h-screen py-16 px-4">
      <SEO title="Seller Portal Login — W LORD MARKET" canonicalPath="/seller-login" noindex />
      <div className="max-w-md mx-auto bg-white border border-gray-200 p-8 text-center">
        <Store size={36} className="mx-auto text-[#1D4ED8] mb-4" />
        <h1 className="font-display text-3xl font-extrabold uppercase tracking-tight mb-2">
          Seller Portal
        </h1>

        {!authReady ? (
          <p className="text-sm text-gray-500 py-4">Verifying session...</p>
        ) : !user || !user.emailVerified ? (
          <>
            <p className="text-sm text-gray-600 mb-6">
              Sign in with the Google account linked to your W LORD MARKET seller storefront.
            </p>
            <button
              type="button"
              onClick={() => signInWithGooglePopup()}
              className="w-full bg-[#0D0F12] hover:bg-[#1D4ED8] text-white py-3.5 text-xs font-bold uppercase tracking-widest cursor-pointer mb-4"
            >
              Sign In with Google
            </button>
            <p className="text-xs text-gray-500">
              Need a store?{' '}
              <Link to="/register-seller" className="text-[#1D4ED8] underline">
                Register as a Seller
              </Link>
            </p>
          </>
        ) : !matchedSeller ? (
          <div className="space-y-4">
            <p className="text-sm text-gray-600">
              No seller store is registered under <strong>{user.email}</strong>.
            </p>
            <Link
              to="/register-seller"
              className="block w-full bg-[#1D4ED8] text-white py-3 text-xs font-bold uppercase tracking-widest"
            >
              Apply for a Seller Account
            </Link>
            <button
              type="button"
              onClick={() => signOutAccount()}
              className="text-xs text-gray-500 underline cursor-pointer"
            >
              Switch Google Account
            </button>
          </div>
        ) : matchedSeller.status === 'pending' ? (
          <div className="bg-amber-50 border border-amber-200 p-5 text-left space-y-3">
            <div className="flex items-center gap-2 text-amber-800 font-bold text-sm">
              <Clock size={18} />
              <span>Pending Admin Approval</span>
            </div>
            <p className="text-xs text-amber-900">
              Your storefront <strong>{matchedSeller.shopName}</strong> is under review by W LORD MARKET Administration. Once activated, you will gain full access to add products and fulfill orders.
            </p>
          </div>
        ) : matchedSeller.status === 'suspended' || matchedSeller.status === 'rejected' ? (
          <div className="bg-red-50 border border-red-200 p-5 text-left space-y-3">
            <div className="flex items-center gap-2 text-red-800 font-bold text-sm">
              <AlertTriangle size={18} />
              <span>Account {matchedSeller.status.toUpperCase()}</span>
            </div>
            <p className="text-xs text-red-900">
              Access to <strong>{matchedSeller.shopName}</strong> is currently restricted. Contact W LORD MARKET support for account review.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="bg-emerald-50 border border-emerald-200 p-4 text-emerald-900 text-xs flex items-center justify-center gap-2 font-bold">
              <ShieldCheck size={16} />
              <span>{matchedSeller.shopName} — Verified Active</span>
            </div>
            <button
              type="button"
              onClick={() => navigate('/seller-panel')}
              className="w-full bg-[#0D0F12] hover:bg-[#1D4ED8] text-white py-3.5 text-xs font-bold uppercase tracking-widest cursor-pointer"
            >
              Enter Seller Panel
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default SellerLogin;
