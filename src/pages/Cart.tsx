import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  MessageCircle,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Truck,
} from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
import { useStore } from '../context/StoreContext';
import { db } from '../services/firebase';
import { INTERNATIONAL_DESTINATIONS } from '../services/marketingUtils';
import { CustomerProfile, Order, PaymentMethodType } from '../types/marketplace';
import ProductImage from '../components/ProductImage';
import SEO from '../components/SEO';

const PAYMENT_METHOD_OPTIONS: Array<{
  id: PaymentMethodType;
  label: string;
  desc: string;
}> = [
  {
    id: 'payoneer_link',
    label: 'Payoneer Invoice Link (Recommended)',
    desc: 'Receive an official Admin-verified Payoneer invoice link after stock & shipping check.',
  },
  {
    id: 'bank_transfer',
    label: 'International Bank / Wire Transfer',
    desc: 'Settle via verified SWIFT / local bank instructions issued by Administration.',
  },
  {
    id: 'card_gateway',
    label: 'Card Payment Request (Pending Admin Link)',
    desc: 'Request a hosted card checkout link once your order is reviewed. Zero card data collected here.',
  },
];

export const Cart: React.FC = () => {
  const {
    user,
    cart,
    products,
    settings,
    cartSubtotal,
    getShippingFeeForCountry,
    formatPrice,
    updateCartQuantity,
    updateCartOptions,
    removeFromCart,
    placeOrder,
    trackAnalyticsEvent,
    t,
  } = useStore();

  const [customerName, setCustomerName] = useState(user?.displayName || '');
  const [customerEmail, setCustomerEmail] = useState(user?.email || '');
  const [customerPhone, setCustomerPhone] = useState('');
  const [country, setCountry] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodType>('payoneer_link');

  const shippingCost = getShippingFeeForCountry(country);
  const cartTotal = cartSubtotal + shippingCost;

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmedResult, setConfirmedResult] = useState<{
    order: Order;
    whatsappShareUrl?: string;
  } | null>(null);
  const checkoutTrackedRef = useRef(false);

  useEffect(() => {
    if (cart.length > 0 && !checkoutTrackedRef.current) {
      checkoutTrackedRef.current = true;
      void trackAnalyticsEvent('checkout_start', '/cart', {
        value: Number(cartTotal.toFixed(2)),
      });
    }
  }, [cart.length, cartTotal, trackAnalyticsEvent]);

  useEffect(() => {
    if (user && user.emailVerified) {
      if (!customerName && user.displayName) setCustomerName(user.displayName);
      if (!customerEmail && user.email) setCustomerEmail(user.email);
      getDoc(doc(db, 'customers', user.uid))
        .then((snap) => {
          if (snap.exists()) {
            const p = snap.data() as CustomerProfile;
            if (p.fullName) setCustomerName(p.fullName);
            if (p.email) setCustomerEmail(p.email);
            if (p.phone) setCustomerPhone(p.phone);
            if (p.country) setCountry(p.country);
            if (p.city) setCity(p.city);
            if (p.address) setAddress(p.address);
            if (p.postalCode) setPostalCode(p.postalCode);
          }
        })
        .catch(() => {});
    }
  }, [user]);

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    for (const item of cart) {
      const catalogProd = products.find((p) => p.id === item.productId);
      if (catalogProd) {
        if (catalogProd.stock <= 0) {
          setErrorMsg(`"${item.name}" is currently out of stock. Please remove it to proceed.`);
          return;
        }
        if (item.quantity > catalogProd.stock) {
          setErrorMsg(
            `Only ${catalogProd.stock} unit(s) of "${item.name}" are currently in stock.`
          );
          return;
        }
      }
    }

    setSubmitting(true);
    try {
      const result = await placeOrder({
        customerName,
        customerEmail,
        customerPhone,
        country,
        city,
        address,
        postalCode,
        paymentMethod,
      });
      setConfirmedResult(result);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to complete order. Please check your details.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedResult) {
    const { order, whatsappShareUrl } = confirmedResult;
    return (
      <div className="bg-[#F8F9FA] min-h-screen py-12 px-4">
        <SEO title="Order Confirmed — W LORD MARKET" canonicalPath="/cart" noindex />
        <div className="max-w-2xl mx-auto bg-white border border-gray-200 p-8 sm:p-10">
          <div className="flex items-center gap-3 text-emerald-700 mb-4">
            <CheckCircle2 size={28} />
            <h1 className="font-display text-3xl font-extrabold uppercase tracking-tight">
              {t.orderConfirmedTitle}
            </h1>
          </div>

          <p className="text-sm text-gray-600 mb-6">{t.orderConfirmedNote}</p>

          <div className="bg-[#F8F9FA] border border-gray-200 p-5 space-y-2 text-sm mb-6">
            <div className="flex justify-between">
              <span className="text-gray-500">Order ID:</span>
              <span className="font-mono-num font-bold text-[#0D0F12]">
                {order.orderNumber}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Order Status:</span>
              <span className="font-bold text-[#1D4ED8]">{order.orderStatus}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Payment Status:</span>
              <span className="font-bold text-[#B45309]">{order.paymentStatus}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Subtotal:</span>
              <span className="font-mono-num">{formatPrice(order.subtotal ?? order.total)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Shipping ({order.country}):</span>
              <span className="font-mono-num">
                {(order.shippingCost || 0) === 0 ? t.free : formatPrice(order.shippingCost || 0)}
              </span>
            </div>
            <div className="flex justify-between pt-2 border-t border-gray-200">
              <span className="font-bold text-[#0D0F12]">Total (USD):</span>
              <span className="font-mono-num font-bold">{formatPrice(order.total)}</span>
            </div>
          </div>

          <div className="border border-gray-200 p-4 text-xs text-gray-600 space-y-1.5 mb-6">
            <div>
              <span className="font-bold text-[#0D0F12]">Next Step — Payment Verification: </span>
              Our team verifies stock &amp; shipping and releases your payment invoice link or bank instructions. Submit your transaction reference in{' '}
              <Link to="/account" className="text-[#1D4ED8] font-bold underline">
                My Account
              </Link>{' '}
              after paying.
            </div>
            <div>
              <span className="font-bold text-[#0D0F12]">Email Notification Status: </span>
              {order.emailNotificationStatus}
            </div>
            <div>
              <span className="font-bold text-[#0D0F12]">WhatsApp Dispatch Status: </span>
              {order.whatsappNotificationStatus}
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            {whatsappShareUrl && (
              <a
                href={whatsappShareUrl}
                target="_blank"
                rel="noreferrer"
                className="min-h-[44px] inline-flex items-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white px-5 py-3 text-xs font-bold uppercase tracking-widest"
              >
                <MessageCircle size={15} />
                <span>Send Order Summary on WhatsApp</span>
              </a>
            )}
            <Link
              to={`/track-order?order=${encodeURIComponent(order.orderNumber)}`}
              className="min-h-[44px] inline-flex items-center gap-2 bg-[#0D0F12] hover:bg-[#1D4ED8] text-white px-5 py-3 text-xs font-bold uppercase tracking-widest"
            >
              Track Order Status
            </Link>
            <Link
              to="/account"
              className="min-h-[44px] inline-flex items-center gap-2 border border-[#1D4ED8] text-[#1D4ED8] px-5 py-3 text-xs font-bold uppercase tracking-widest"
            >
              Submit Payment Proof
            </Link>
            <Link
              to="/products"
              className="min-h-[44px] inline-flex items-center gap-2 border border-gray-300 px-5 py-3 text-xs font-bold uppercase tracking-widest text-[#0D0F12]"
            >
              {t.continueShopping}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const remainingForFreeShipping = Math.max(
    0,
    settings.freeShippingThreshold - cartSubtotal
  );

  return (
    <div className="bg-[#F8F9FA] min-h-screen py-10 px-4">
      <SEO title="Shopping Cart & Checkout — W LORD MARKET" canonicalPath="/cart" noindex />
      <div className="max-w-7xl mx-auto">
        <h1 className="font-display text-4xl font-extrabold uppercase tracking-tight mb-6">
          {t.cartTitle}
        </h1>

        {cart.length === 0 ? (
          <div className="bg-white border border-gray-200 p-12 text-center">
            <ShoppingBag size={36} className="mx-auto text-gray-300 mb-4" />
            <p className="text-base font-bold text-[#0D0F12] mb-2">{t.emptyCart}</p>
            <p className="text-xs text-gray-500 mb-6">
              Explore our factory-direct hoodies, tracksuits, leather jackets, and football kits.
            </p>
            <Link
              to="/products"
              className="inline-block bg-[#0D0F12] hover:bg-[#1D4ED8] text-white px-6 py-3 text-xs font-bold uppercase tracking-widest"
            >
              {t.continueShopping}
            </Link>
          </div>
        ) : (
          <div className="grid lg:grid-cols-12 gap-8 items-start">
            {/* Cart Items */}
            <div className="lg:col-span-7 space-y-4">
              {/* Free shipping bar */}
              <div className="bg-white border border-gray-200 p-4 flex items-center gap-3 text-xs">
                <Truck size={18} className="text-[#1D4ED8] shrink-0" />
                {remainingForFreeShipping <= 0 ? (
                  <span className="font-bold text-emerald-700">
                    {t.freeShippingUnlocked}
                  </span>
                ) : (
                  <span className="text-gray-700">
                    {t.freeShippingProgress}{' '}
                    <span className="font-mono-num font-bold text-[#0D0F12]">
                      ({formatPrice(remainingForFreeShipping)} remaining)
                    </span>
                  </span>
                )}
              </div>

              {cart.map((item) => {
                const catalogProd = products.find((p) => p.id === item.productId);
                const sizes = catalogProd?.sizes || [item.selectedSize];
                const colors = catalogProd?.colors || [item.selectedColor];
                const unitPrice =
                  typeof item.salePrice === 'number' &&
                  item.salePrice > 0 &&
                  item.salePrice < item.price
                    ? item.salePrice
                    : item.price;

                return (
                  <div
                    key={`${item.productId}-${item.selectedSize}-${item.selectedColor}`}
                    className="bg-white border border-gray-200 p-4 flex gap-4 items-start"
                  >
                    <Link
                      to={`/products/${item.productId}`}
                      className="w-24 h-28 bg-gray-100 border border-gray-200 shrink-0 overflow-hidden"
                    >
                      <ProductImage
                        src={item.image}
                        alt={item.name}
                        className="w-full h-full object-cover"
                      />
                    </Link>

                    <div className="flex-grow min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <Link
                            to={`/products/${item.productId}`}
                            className="font-bold text-sm text-[#0D0F12] hover:text-[#1D4ED8]"
                          >
                            {item.name}
                          </Link>
                          <div className="text-[11px] text-gray-500 mt-0.5">
                            Seller: {item.sellerName}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            removeFromCart(
                              item.productId,
                              item.selectedSize,
                              item.selectedColor
                            )
                          }
                          aria-label="Remove item"
                          className="text-gray-400 hover:text-red-600 p-1 cursor-pointer"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mt-3">
                        <select
                          aria-label="Size"
                          value={item.selectedSize}
                          onChange={(e) =>
                            updateCartOptions(
                              item.productId,
                              item.selectedSize,
                              item.selectedColor,
                              e.target.value,
                              item.selectedColor
                            )
                          }
                          className="border border-gray-300 px-2 py-1.5 text-xs bg-white"
                        >
                          {sizes.map((s) => (
                            <option key={s} value={s}>
                              Size: {s}
                            </option>
                          ))}
                        </select>

                        <select
                          aria-label="Color"
                          value={item.selectedColor}
                          onChange={(e) =>
                            updateCartOptions(
                              item.productId,
                              item.selectedSize,
                              item.selectedColor,
                              item.selectedSize,
                              e.target.value
                            )
                          }
                          className="border border-gray-300 px-2 py-1.5 text-xs bg-white"
                        >
                          {colors.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>

                        <div className="inline-flex items-center border border-gray-300 justify-between">
                          <button
                            type="button"
                            onClick={() =>
                              updateCartQuantity(
                                item.productId,
                                item.selectedSize,
                                item.selectedColor,
                                item.quantity - 1
                              )
                            }
                            className="px-2.5 py-1 text-xs font-bold hover:bg-gray-100 cursor-pointer"
                          >
                            −
                          </button>
                          <span className="font-mono-num text-xs font-bold">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            disabled={
                              catalogProd
                                ? item.quantity >= catalogProd.stock || catalogProd.stock <= 0
                                : false
                            }
                            onClick={() => {
                              const maxStock = catalogProd ? catalogProd.stock : 999;
                              updateCartQuantity(
                                item.productId,
                                item.selectedSize,
                                item.selectedColor,
                                Math.min(maxStock, item.quantity + 1)
                              );
                            }}
                            className="px-2.5 py-1 text-xs font-bold hover:bg-gray-100 cursor-pointer disabled:opacity-40"
                          >
                            +
                          </button>
                        </div>
                      </div>

                      {catalogProd && catalogProd.stock <= 0 && (
                        <p className="text-[11px] font-semibold text-red-600 mt-2">
                          Out of stock — remove this item to checkout.
                        </p>
                      )}

                      <div className="mt-3 text-right font-mono-num text-sm font-bold">
                        {formatPrice(unitPrice * item.quantity)}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Order Review & Checkout Form */}
            <div className="lg:col-span-5 bg-white border border-gray-200 p-6 space-y-6">
              <div>
                <h2 className="font-display text-2xl font-extrabold uppercase tracking-tight mb-4">
                  Order Review
                </h2>
                <div className="space-y-2.5 text-sm border-b border-gray-200 pb-4">
                  <div className="flex justify-between">
                    <span className="text-gray-600">{t.subtotal}</span>
                    <span className="font-mono-num font-semibold">
                      {formatPrice(cartSubtotal)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">
                      {t.shipping}{country.trim() ? ` (${country.trim()})` : ''}
                    </span>
                    <span className="font-mono-num font-semibold">
                      {shippingCost === 0 ? (
                        <span className="text-emerald-700 font-bold">{t.free}</span>
                      ) : (
                        formatPrice(shippingCost)
                      )}
                    </span>
                  </div>
                  <div className="flex justify-between text-base font-bold pt-2 border-t border-gray-100">
                    <span>{t.total}</span>
                    <span className="font-mono-num">{formatPrice(cartTotal)}</span>
                  </div>
                  <p className="text-[11px] text-gray-500">{t.noHiddenFees}</p>
                </div>
              </div>

              <form onSubmit={handleCheckoutSubmit} className="space-y-3.5">
                <h3 className="text-xs font-bold uppercase tracking-widest text-[#0D0F12]">
                  {t.checkoutTitle}
                </h3>

                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder={t.fullName}
                  className="w-full min-h-[44px] border border-gray-300 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0D0F12]"
                />

                <div className="grid sm:grid-cols-2 gap-3">
                  <input
                    type="email"
                    required
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder={t.email}
                    className="w-full min-h-[44px] border border-gray-300 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0D0F12]"
                  />
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder={t.phone}
                    className="w-full min-h-[44px] border border-gray-300 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0D0F12]"
                  />
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <input
                      type="text"
                      required
                      list="wlord-country-list"
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      placeholder={`${t.country} (e.g. United States, UK, Pakistan)`}
                      className="w-full min-h-[44px] border border-gray-300 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0D0F12]"
                    />
                    <datalist id="wlord-country-list">
                      {INTERNATIONAL_DESTINATIONS.map((c) => (
                        <option key={c} value={c} />
                      ))}
                    </datalist>
                  </div>
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder={t.city}
                    className="w-full min-h-[44px] border border-gray-300 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0D0F12]"
                  />
                </div>

                <input
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder={t.address}
                  className="w-full min-h-[44px] border border-gray-300 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0D0F12]"
                />

                <input
                  type="text"
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  placeholder={`${t.postalCode} (Optional)`}
                  className="w-full min-h-[44px] border border-gray-300 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0D0F12]"
                />

                <div className="space-y-2 pt-1">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#0D0F12]">
                    Preferred Payment Method (Verified Manual Release)
                  </div>
                  <div className="space-y-2">
                    {PAYMENT_METHOD_OPTIONS.map((opt) => (
                      <label
                        key={opt.id}
                        className={`flex items-start gap-2.5 p-3 border text-xs cursor-pointer ${
                          paymentMethod === opt.id
                            ? 'border-[#1D4ED8] bg-blue-50/40'
                            : 'border-gray-200 bg-white'
                        }`}
                      >
                        <input
                          type="radio"
                          name="paymentMethod"
                          value={opt.id}
                          checked={paymentMethod === opt.id}
                          onChange={() => setPaymentMethod(opt.id)}
                          className="mt-0.5"
                        />
                        <div>
                          <div className="font-bold text-[#0D0F12]">{opt.label}</div>
                          <div className="text-[11px] text-gray-600">{opt.desc}</div>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="bg-[#F8F9FA] border border-gray-200 p-3 text-[11px] text-gray-600 flex items-start gap-2">
                  <ShieldCheck size={15} className="text-[#1D4ED8] shrink-0 mt-0.5" />
                  <span>{settings.payoneerWorkflowNote}</span>
                </div>

                {errorMsg && (
                  <p className="text-xs text-red-600 font-semibold">{errorMsg}</p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[48px] bg-[#1D4ED8] hover:bg-blue-700 text-white py-4 text-xs font-bold uppercase tracking-widest transition-colors cursor-pointer disabled:opacity-50"
                >
                  {submitting ? 'Validating & Submitting Order...' : t.completeOrder}
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Cart;
