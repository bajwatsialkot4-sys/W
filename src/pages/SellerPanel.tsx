import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  DollarSign,
  Edit2,
  ExternalLink,
  Package,
  Plus,
  ShoppingCart,
  Trash2,
  Upload,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { CATEGORIES } from '../data/catalog';
import { OrderStatus, Product, SellerPrivate } from '../types/marketplace';
import { sanitizeSafeUrl } from '../services/authUtils';
import ProductImage from '../components/ProductImage';
import SEO from '../components/SEO';

export const SellerPanel: React.FC = () => {
  const {
    user,
    sellers,
    products,
    sellerOrders,
    sellerPayouts,
    formatPrice,
    getCommissionRateForSeller,
    getSellerFinancials,
    addOrUpdateProduct,
    deleteProduct,
    updateSellerOrderStatus,
    getSellerPrivateContact,
    updateSellerProfile,
  } = useStore();

  const mySeller = sellers.find((s) => user && s.ownerUid === user.uid);
  const [tab, setTab] = useState<'overview' | 'products' | 'orders' | 'payouts' | 'settings'>(
    'overview'
  );

  // Product editor state
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [pName, setPName] = useState('');
  const [pCategory, setPCategory] = useState(CATEGORIES[0].id);
  const [pPrice, setPPrice] = useState('45');
  const [pSalePrice, setPSalePrice] = useState('');
  const [pStock, setPStock] = useState('100');
  const [pSizes, setPSizes] = useState('S, M, L, XL, 2XL');
  const [pColors, setPColors] = useState('Black, Navy, White');
  const [pMaterial, setPMaterial] = useState('');
  const [pDescription, setPDescription] = useState('');
  const [pImageUrls, setPImageUrls] = useState('');
  const [pStatus, setPStatus] = useState<'active' | 'draft'>('active');
  const [savingProduct, setSavingProduct] = useState(false);
  const [productError, setProductError] = useState('');

  // Bulk JSON/CSV product paste
  const [bulkText, setBulkText] = useState('');
  const [bulkStatus, setBulkStatus] = useState('');

  // Private profile state
  const [privateContact, setPrivateContact] = useState<SellerPrivate | null>(null);
  const [shopNameEdit, setShopNameEdit] = useState('');
  const [whatsappEdit, setWhatsappEdit] = useState('');
  const [paymentDetailsEdit, setPaymentDetailsEdit] = useState('');
  const [profileNotice, setProfileNotice] = useState('');

  useEffect(() => {
    if (mySeller) {
      setShopNameEdit(mySeller.shopName);
      getSellerPrivateContact(mySeller.id).then((priv) => {
        if (priv) {
          setPrivateContact(priv);
          setWhatsappEdit(priv.whatsapp || '');
          setPaymentDetailsEdit(priv.paymentDetails || '');
        }
      });
    }
  }, [mySeller, getSellerPrivateContact]);

  if (!user || !mySeller || mySeller.status !== 'active') {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <h1 className="font-display text-3xl font-extrabold uppercase mb-3">
          Active Seller Account Required
        </h1>
        <p className="text-sm text-gray-600 mb-6">
          Please sign in via Seller Login with an Admin-approved storefront.
        </p>
        <Link
          to="/seller-login"
          className="inline-block bg-[#0D0F12] text-white px-6 py-3 text-xs font-bold uppercase tracking-widest"
        >
          Go to Seller Login
        </Link>
      </div>
    );
  }

  const myProducts = products.filter((p) => p.sellerId === mySeller.id);
  const myOrders = sellerOrders.filter((so) => so.sellerId === mySeller.id);
  const myPayouts = sellerPayouts.filter((p) => p.sellerId === mySeller.id);
  const financials = getSellerFinancials(mySeller.id);
  const commissionRate = getCommissionRateForSeller(mySeller.id);

  const startEditProduct = (prod: Product) => {
    setEditingProductId(prod.id);
    setPName(prod.name);
    setPCategory(prod.category);
    setPPrice(String(prod.price));
    setPSalePrice(prod.salePrice ? String(prod.salePrice) : '');
    setPStock(String(prod.stock));
    setPSizes((prod.sizes || ['S', 'M', 'L', 'XL']).join(', '));
    setPColors((prod.colors || ['Black', 'White']).join(', '));
    setPMaterial(prod.material || '');
    setPDescription(prod.description || '');
    setPImageUrls([prod.image, ...(prod.images || [])].filter(Boolean).join('\n'));
    setPStatus(prod.status === 'draft' ? 'draft' : 'active');
    setTab('products');
  };

  const resetProductForm = () => {
    setEditingProductId(null);
    setPName('');
    setPPrice('45');
    setPSalePrice('');
    setPStock('100');
    setPMaterial('');
    setPDescription('');
    setPImageUrls('');
    setPStatus('active');
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setProductError('');
    if (pName.trim().length < 2) {
      setProductError('Product name must be at least 2 characters.');
      return;
    }
    const urls = pImageUrls
      .split(/[\n,]+/)
      .map((u) => sanitizeSafeUrl(u, true))
      .filter(Boolean);
    if (urls.length === 0) {
      setProductError('Please provide at least one valid https:// or http:// image URL.');
      return;
    }

    setSavingProduct(true);
    try {
      await addOrUpdateProduct({
        ...(editingProductId ? { id: editingProductId } : {}),
        name: pName,
        category: pCategory,
        price: Number(pPrice),
        salePrice: pSalePrice ? Number(pSalePrice) : undefined,
        stock: Number(pStock),
        sizes: pSizes
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        colors: pColors
          .split(',')
          .map((c) => c.trim())
          .filter(Boolean),
        material: pMaterial,
        description: pDescription,
        image: urls[0],
        images: urls,
        sellerId: mySeller.id,
        sellerOwnerUid: mySeller.ownerUid,
        sellerName: mySeller.shopName,
        status: pStatus,
        isGoldSeller: false,
        featured: false,
      });
      resetProductForm();
    } catch (err) {
      setProductError(err instanceof Error ? err.message : 'Unable to save product.');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleBulkImport = async () => {
    setBulkStatus('');
    const lines = bulkText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;

    let count = 0;
    for (const line of lines) {
      // Expected CSV format: Name | Category | Price | ImageURL
      const parts = line.split('|').map((x) => x.trim());
      if (parts.length >= 4) {
        const [name, category, priceRaw, imageUrl] = parts;
        const priceNum = Number(priceRaw);
        const safeUrl = sanitizeSafeUrl(imageUrl);
        if (name.trim().length >= 2 && safeUrl && !isNaN(priceNum)) {
          await addOrUpdateProduct({
            name,
            category,
            price: priceNum,
            stock: 100,
            image: safeUrl,
            images: [safeUrl],
            sizes: ['S', 'M', 'L', 'XL'],
            colors: ['Black', 'White'],
            sellerId: mySeller.id,
            sellerOwnerUid: mySeller.ownerUid,
            sellerName: mySeller.shopName,
            status: 'active',
            featured: false,
            isGoldSeller: false,
          });
          count++;
        }
      }
    }
    setBulkStatus(`Imported ${count} product(s) to your storefront.`);
    if (count > 0) setBulkText('');
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileNotice('');
    await updateSellerProfile(
      mySeller.id,
      { shopName: shopNameEdit },
      {
        whatsapp: whatsappEdit,
        paymentDetails: paymentDetailsEdit,
      }
    );
    setProfileNotice('Store profile & private payout contact updated.');
  };

  return (
    <div className="bg-[#F8F9FA] min-h-screen py-8 px-4">
      <SEO title={`Seller Panel — ${mySeller.shopName}`} canonicalPath="/seller-panel" noindex />
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="bg-[#0D0F12] text-white p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-widest text-[#60A5FA]">
              Seller Dashboard · Tier: {mySeller.tier.toUpperCase()} ({commissionRate}% fee)
            </div>
            <h1 className="font-display text-3xl font-extrabold uppercase tracking-tight">
              {mySeller.shopName}
            </h1>
          </div>
          <Link
            to={`/seller/${mySeller.showName}`}
            className="inline-flex items-center gap-1.5 border border-white/30 px-4 py-2 text-xs font-bold uppercase tracking-wider hover:bg-white hover:text-[#0D0F12]"
          >
            <span>View Public Storefront</span>
            <ExternalLink size={13} />
          </Link>
        </div>

        {/* Navigation Tabs */}
        <div className="bg-white border border-gray-200 flex overflow-x-auto">
          {[
            { id: 'overview', label: 'Overview & Earnings' },
            { id: 'products', label: `Products (${myProducts.length})` },
            { id: 'orders', label: `Orders (${myOrders.length})` },
            { id: 'payouts', label: `Payouts (${myPayouts.length})` },
            { id: 'settings', label: 'Store Settings' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as typeof tab)}
              className={`px-6 py-3.5 text-xs font-bold uppercase tracking-widest whitespace-nowrap cursor-pointer border-b-2 ${
                tab === item.id
                  ? 'border-[#1D4ED8] text-[#1D4ED8] bg-blue-50/40'
                  : 'border-transparent text-gray-600 hover:text-[#0D0F12]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {tab === 'overview' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-gray-200 p-5">
              <div className="flex items-center justify-between text-xs text-gray-500 uppercase font-bold mb-2">
                <span>Gross Order Volume</span>
                <ShoppingCart size={16} className="text-[#1D4ED8]" />
              </div>
              <div className="font-mono-num text-2xl font-bold">
                {formatPrice(financials.grossSales)}
              </div>
              <div className="text-[11px] text-gray-500 mt-1">
                {financials.ordersCount} order splits
              </div>
            </div>

            <div className="bg-white border border-gray-200 p-5">
              <div className="flex items-center justify-between text-xs text-gray-500 uppercase font-bold mb-2">
                <span>Net Seller Earnings</span>
                <DollarSign size={16} className="text-emerald-700" />
              </div>
              <div className="font-mono-num text-2xl font-bold text-emerald-700">
                {formatPrice(financials.sellerEarnings)}
              </div>
              <div className="text-[11px] text-gray-500 mt-1">
                Platform fee ({commissionRate}%): {formatPrice(financials.adminCommission)}
              </div>
            </div>

            <div className="bg-white border border-gray-200 p-5">
              <div className="flex items-center justify-between text-xs text-gray-500 uppercase font-bold mb-2">
                <span>Total Paid Out</span>
                <Package size={16} className="text-gray-600" />
              </div>
              <div className="font-mono-num text-2xl font-bold">
                {formatPrice(financials.paidOut)}
              </div>
            </div>

            <div className="bg-white border border-gray-200 p-5">
              <div className="flex items-center justify-between text-xs text-gray-500 uppercase font-bold mb-2">
                <span>Available Balance</span>
                <DollarSign size={16} className="text-[#B45309]" />
              </div>
              <div className="font-mono-num text-2xl font-bold text-[#B45309]">
                {formatPrice(financials.availableBalance)}
              </div>
            </div>
          </div>
        )}

        {tab === 'products' && (
          <div className="grid lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 space-y-6">
              <form
                onSubmit={handleSaveProduct}
                className="bg-white border border-gray-200 p-6 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-2xl font-extrabold uppercase">
                    {editingProductId ? 'Edit Product' : 'Add Product'}
                  </h2>
                  {editingProductId && (
                    <button
                      type="button"
                      onClick={resetProductForm}
                      className="text-xs text-[#1D4ED8] underline cursor-pointer"
                    >
                      New Product
                    </button>
                  )}
                </div>

                <input
                  type="text"
                  required
                  minLength={2}
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  placeholder="Product Name"
                  className="w-full border border-gray-300 px-3 py-2 text-sm"
                />

                <div className="grid grid-cols-2 gap-3">
                  <select
                    value={pCategory}
                    onChange={(e) => setPCategory(e.target.value)}
                    className="border border-gray-300 px-3 py-2 text-sm bg-white"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  <select
                    value={pStatus}
                    onChange={(e) => setPStatus(e.target.value as 'active' | 'draft')}
                    className="border border-gray-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="active">Active</option>
                    <option value="draft">Draft</option>
                  </select>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={pPrice}
                    onChange={(e) => setPPrice(e.target.value)}
                    placeholder="Price USD"
                    className="border border-gray-300 px-3 py-2 text-sm"
                  />
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={pSalePrice}
                    onChange={(e) => setPSalePrice(e.target.value)}
                    placeholder="Sale USD"
                    className="border border-gray-300 px-3 py-2 text-sm"
                  />
                  <input
                    type="number"
                    min="0"
                    required
                    value={pStock}
                    onChange={(e) => setPStock(e.target.value)}
                    placeholder="Stock"
                    className="border border-gray-300 px-3 py-2 text-sm"
                  />
                </div>

                <input
                  type="text"
                  value={pSizes}
                  onChange={(e) => setPSizes(e.target.value)}
                  placeholder="Sizes comma separated (S, M, L, XL)"
                  className="w-full border border-gray-300 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  value={pColors}
                  onChange={(e) => setPColors(e.target.value)}
                  placeholder="Colors comma separated"
                  className="w-full border border-gray-300 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  value={pMaterial}
                  onChange={(e) => setPMaterial(e.target.value)}
                  placeholder="Fabric / Material GSM"
                  className="w-full border border-gray-300 px-3 py-2 text-sm"
                />
                <textarea
                  rows={3}
                  value={pDescription}
                  onChange={(e) => setPDescription(e.target.value)}
                  placeholder="Product description & manufacturing details"
                  className="w-full border border-gray-300 px-3 py-2 text-sm"
                />
                <textarea
                  rows={3}
                  required
                  value={pImageUrls}
                  onChange={(e) => setPImageUrls(e.target.value)}
                  placeholder="Cloudinary Image URLs (one per line or comma separated)"
                  className="w-full border border-gray-300 px-3 py-2 text-xs font-mono-num"
                />

                {productError && (
                  <p className="text-xs text-red-600 font-semibold">{productError}</p>
                )}

                <button
                  type="submit"
                  disabled={savingProduct}
                  className="w-full bg-[#0D0F12] hover:bg-[#1D4ED8] text-white py-3 text-xs font-bold uppercase tracking-widest flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Plus size={15} />
                  <span>
                    {savingProduct
                      ? 'Saving...'
                      : editingProductId
                      ? 'Update Product'
                      : 'Publish Product'}
                  </span>
                </button>
              </form>

              <div className="bg-white border border-gray-200 p-5 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider">
                  <Upload size={14} className="text-[#1D4ED8]" />
                  <span>Bulk Pipe-Separated Product Upload</span>
                </div>
                <p className="text-[11px] text-gray-500">
                  Format per line: <code>Product Name | category | price | https://res.cloudinary.com/...</code>
                </p>
                <textarea
                  rows={4}
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  placeholder="Training Fleece Hoodie | hoodies | 48 | https://res.cloudinary.com/..."
                  className="w-full border border-gray-300 px-3 py-2 text-xs font-mono-num"
                />
                {bulkStatus && (
                  <p className="text-xs text-emerald-700 font-semibold">{bulkStatus}</p>
                )}
                <button
                  type="button"
                  onClick={handleBulkImport}
                  className="bg-[#1D4ED8] text-white px-4 py-2 text-xs font-bold uppercase tracking-wider cursor-pointer"
                >
                  Import Lines
                </button>
              </div>
            </div>

            <div className="lg:col-span-7 bg-white border border-gray-200 p-6">
              <h2 className="font-display text-2xl font-extrabold uppercase mb-4">
                Your Store Products ({myProducts.length})
              </h2>
              <div className="divide-y divide-gray-200">
                {myProducts.map((p) => (
                  <div
                    key={p.id}
                    className="py-3.5 flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-14 h-16 bg-gray-100 border border-gray-200 shrink-0 overflow-hidden">
                        <ProductImage src={p.image} alt={p.name} />
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-sm truncate">{p.name}</div>
                        <div className="text-xs text-gray-500">
                          {p.category} · Stock: {p.stock} · {p.status}
                        </div>
                        <div className="font-mono-num text-xs font-bold text-[#0D0F12]">
                          {formatPrice(p.price)}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEditProduct(p)}
                        className="p-2 border border-gray-300 hover:bg-gray-100 cursor-pointer"
                        aria-label="Edit"
                      >
                        <Edit2 size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteProduct(p.id)}
                        className="p-2 border border-red-200 text-red-600 hover:bg-red-50 cursor-pointer"
                        aria-label="Delete"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'orders' && (
          <div className="bg-white border border-gray-200 p-6 space-y-4">
            <h2 className="font-display text-2xl font-extrabold uppercase">
              Seller Order Splits
            </h2>
            <p className="text-xs text-gray-500">
              Customer emails remain protected and are only visible if authorized by Administration.
            </p>
            {myOrders.length === 0 ? (
              <p className="text-sm text-gray-500 py-6">No seller orders recorded yet.</p>
            ) : (
              <div className="space-y-3">
                {myOrders.map((so) => (
                  <div key={so.id} className="border border-gray-200 p-4 space-y-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono-num font-bold text-sm">
                          {so.orderNumber}
                        </span>
                        <span className="text-gray-500 ml-3">
                          Buyer: {so.customerName} ({so.shippingCity}, {so.shippingCountry})
                        </span>
                        {so.authorizedCustomerEmail && (
                          <span className="ml-2 text-[#1D4ED8] font-semibold">
                            · {so.authorizedCustomerEmail}
                          </span>
                        )}
                      </div>
                      <select
                        value={so.orderStatus || 'Order Received'}
                        onChange={(e) =>
                          updateSellerOrderStatus(so.id, e.target.value as OrderStatus)
                        }
                        className="border border-gray-300 px-2.5 py-1.5 font-semibold bg-white"
                      >
                        <option value="Order Received">Order Received</option>
                        <option value="Processing">Processing</option>
                        <option value="Shipped">Shipped</option>
                        <option value="Delivered">Delivered</option>
                      </select>
                    </div>
                    <div className="flex flex-wrap gap-6 text-gray-600 pt-1">
                      <span>
                        Gross:{' '}
                        <strong className="font-mono-num text-[#0D0F12]">
                          {formatPrice(so.grossAmount)}
                        </strong>
                      </span>
                      <span>
                        Commission ({so.commissionRate}%):{' '}
                        <strong className="font-mono-num">
                          {formatPrice(so.adminEarnings)}
                        </strong>
                      </span>
                      <span>
                        Your Earnings:{' '}
                        <strong className="font-mono-num text-emerald-700">
                          {formatPrice(so.sellerEarnings)}
                        </strong>
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'payouts' && (
          <div className="bg-white border border-gray-200 p-6 space-y-4">
            <h2 className="font-display text-2xl font-extrabold uppercase">
              Payout History
            </h2>
            {myPayouts.length === 0 ? (
              <p className="text-sm text-gray-500">No payouts recorded yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F8F9FA] border-b border-gray-200">
                    <tr>
                      <th className="p-3 uppercase">Date</th>
                      <th className="p-3 uppercase">Amount</th>
                      <th className="p-3 uppercase">Method</th>
                      <th className="p-3 uppercase">Reference</th>
                      <th className="p-3 uppercase">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {myPayouts.map((pay) => (
                      <tr key={pay.id}>
                        <td className="p-3">{new Date(pay.createdAt).toLocaleDateString()}</td>
                        <td className="p-3 font-mono-num font-bold">
                          {formatPrice(pay.amount)}
                        </td>
                        <td className="p-3">{pay.method}</td>
                        <td className="p-3 font-mono-num">{pay.reference || '—'}</td>
                        <td className="p-3 font-bold">{pay.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {tab === 'settings' && (
          <form
            onSubmit={handleSaveSettings}
            className="bg-white border border-gray-200 p-6 max-w-xl space-y-4"
          >
            <h2 className="font-display text-2xl font-extrabold uppercase">
              Store &amp; Private Contact Info
            </h2>
            <div>
              <label className="block text-xs font-bold uppercase mb-1">Shop Name</label>
              <input
                type="text"
                required
                value={shopNameEdit}
                onChange={(e) => setShopNameEdit(e.target.value)}
                className="w-full border border-gray-300 px-3 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase mb-1">
                Private WhatsApp Number (Stored in isolated contact vault)
              </label>
              <input
                type="text"
                value={whatsappEdit}
                onChange={(e) => setWhatsappEdit(e.target.value)}
                className="w-full border border-gray-300 px-3 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase mb-1">
                Private Payout Account ({privateContact?.email || user.email})
              </label>
              <textarea
                rows={3}
                value={paymentDetailsEdit}
                onChange={(e) => setPaymentDetailsEdit(e.target.value)}
                className="w-full border border-gray-300 px-3 py-2.5 text-sm"
              />
            </div>
            {profileNotice && (
              <p className="text-xs text-emerald-700 font-semibold">{profileNotice}</p>
            )}
            <button
              type="submit"
              className="bg-[#0D0F12] text-white px-6 py-3 text-xs font-bold uppercase tracking-widest cursor-pointer"
            >
              Save Changes
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

export default SellerPanel;
