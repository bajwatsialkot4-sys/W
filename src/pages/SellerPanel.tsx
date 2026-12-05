import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  Award,
  CheckCircle2,
  DollarSign,
  Edit2,
  ExternalLink,
  ImagePlus,
  Minus,
  Package,
  Plus,
  ShieldCheck,
  ShoppingCart,
  Trash2,
  Upload,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { CATEGORIES } from '../data/catalog';
import { getSellerTierLabel } from '../services/commissionUtils';
import { OrderStatus, Product, SellerPrivate } from '../types/marketplace';
import { sanitizeSafeUrl } from '../services/authUtils';
import {
  ALLOWED_QC_PHOTO_EXTENSIONS,
  validateManufacturingFileMetadata,
} from '../services/uploadUtils';
import { resolveSellerVerificationLevel } from '../services/securityUtils';
import ProductImage from '../components/ProductImage';
import { SellerManufacturingPanel } from '../components/SellerManufacturingPanel';
import SEO from '../components/SEO';

const CLOUDINARY_CLOUD_NAME = (import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || '').trim();
const CLOUDINARY_UPLOAD_PRESET = (import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || '').trim();

const BUSINESS_TYPES = [
  'Manufacturer',
  'Wholesaler',
  'Sportswear Supplier',
  'Independent Seller',
];

const SELLER_ALLOWED_ORDER_STATUSES: OrderStatus[] = [
  'New Order',
  'Order Received',
  'Confirmed',
  'Processing',
  'Ready for Shipment',
  'Shipped',
];

export const SellerPanel: React.FC = () => {
  const {
    user,
    sellers,
    products,
    sellerOrders,
    sellerPayouts,
    settings,
    formatPrice,
    getCommissionRateForSeller,
    getSellerFinancials,
    addOrUpdateProduct,
    deleteProduct,
    updateSellerOrderStatus,
    getSellerPrivateContact,
    updateSellerProfile,
    touchSellerLastActive,
    manufacturingRequests,
    logSecurityEvent,
  } = useStore();

  const mySeller = sellers.find((s) => user && s.ownerUid === user.uid);
  const [tab, setTab] = useState<
    'overview' | 'products' | 'orders' | 'manufacturing' | 'payouts' | 'settings'
  >('overview');

  // Product editor state
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [pName, setPName] = useState('');
  const [pCategory, setPCategory] = useState(CATEGORIES[0].id);
  const [pSubcategory, setPSubcategory] = useState('');
  const [pSku, setPSku] = useState('');
  const [pPrice, setPPrice] = useState('45');
  const [pSalePrice, setPSalePrice] = useState('');
  const [pWholesalePrice, setPWholesalePrice] = useState('');
  const [pMinOrderQty, setPMinOrderQty] = useState('1');
  const [pStock, setPStock] = useState('100');
  const [pSizes, setPSizes] = useState('S, M, L, XL, 2XL');
  const [pColors, setPColors] = useState('Black, Navy, White');
  const [pMaterial, setPMaterial] = useState('');
  const [pSpecs, setPSpecs] = useState('');
  const [pCustomOptions, setPCustomOptions] = useState('');
  const [pDescription, setPDescription] = useState('');
  const [pImagesList, setPImagesList] = useState<string[]>([]);
  const [newImageUrl, setNewImageUrl] = useState('');
  const [pStatus, setPStatus] = useState<'active' | 'draft'>('active');
  const [savingProduct, setSavingProduct] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [productError, setProductError] = useState('');
  const [productNotice, setProductNotice] = useState('');

  // Bulk JSON/CSV product paste
  const [bulkText, setBulkText] = useState('');
  const [bulkStatus, setBulkStatus] = useState('');

  // Seller Storefront & Private profile state
  const [privateContact, setPrivateContact] = useState<SellerPrivate | null>(null);
  const [shopNameEdit, setShopNameEdit] = useState('');
  const [businessTypeEdit, setBusinessTypeEdit] = useState(BUSINESS_TYPES[0]);
  const [countryEdit, setCountryEdit] = useState('');
  const [cityEdit, setCityEdit] = useState('');
  const [descriptionEdit, setDescriptionEdit] = useState('');
  const [websiteEdit, setWebsiteEdit] = useState('');
  const [experienceEdit, setExperienceEdit] = useState('');
  const [logoEdit, setLogoEdit] = useState('');
  const [categoriesEdit, setCategoriesEdit] = useState<string[]>([]);
  const [customMfgEdit, setCustomMfgEdit] = useState(true);
  const [moqDefaultEdit, setMoqDefaultEdit] = useState('25');
  const [customCapEdit, setCustomCapEdit] = useState('');
  const [whatsappEdit, setWhatsappEdit] = useState('');
  const [contactNumberEdit, setContactNumberEdit] = useState('');
  const [docUrlEdit, setDocUrlEdit] = useState('');
  const [docNoteEdit, setDocNoteEdit] = useState('');
  const [paymentDetailsEdit, setPaymentDetailsEdit] = useState('');
  const [profileNotice, setProfileNotice] = useState('');

  useEffect(() => {
    if (mySeller) {
      setShopNameEdit(mySeller.shopName);
      setBusinessTypeEdit(mySeller.businessType || BUSINESS_TYPES[0]);
      setCountryEdit(mySeller.country || '');
      setCityEdit(mySeller.city || '');
      setDescriptionEdit(mySeller.description || '');
      setWebsiteEdit(mySeller.websiteUrl || '');
      setExperienceEdit(mySeller.businessExperience || '');
      setLogoEdit(mySeller.logoUrl || '');
      setCategoriesEdit(mySeller.productCategories || []);
      setCustomMfgEdit(Boolean(mySeller.customManufacturingOffered));
      setMoqDefaultEdit(mySeller.minOrderQtyDefault ? String(mySeller.minOrderQtyDefault) : '25');
      setCustomCapEdit(mySeller.customizationCapabilities || '');

      if (mySeller.status === 'active') {
        void touchSellerLastActive(mySeller.id);
      }

      getSellerPrivateContact(mySeller.id).then((priv) => {
        if (priv) {
          setPrivateContact(priv);
          setWhatsappEdit(priv.whatsapp || '');
          setContactNumberEdit(priv.contactNumber || '');
          setDocUrlEdit(priv.businessDocumentUrl || '');
          setDocNoteEdit(priv.businessDocumentNote || '');
          setPaymentDetailsEdit(priv.paymentDetails || '');
        }
      });
    }
  }, [mySeller, getSellerPrivateContact, touchSellerLastActive]);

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
          className="inline-flex min-h-[44px] items-center bg-[#0D0F12] text-white px-6 py-3 text-xs font-bold uppercase tracking-widest"
        >
          Go to Seller Login
        </Link>
      </div>
    );
  }

  const myProducts = products.filter((p) => p.sellerId === mySeller.id);
  const myOrders = sellerOrders.filter((so) => so.sellerId === mySeller.id);
  const myAssignedMfgCount = manufacturingRequests.filter(
    (r) => r.assignedSellerId === mySeller.id || (user?.uid && r.assignedSellerOwnerUid === user.uid)
  ).length;
  const myPayouts = sellerPayouts.filter((p) => p.sellerId === mySeller.id);
  const financials = getSellerFinancials(mySeller.id);
  const commissionRate = getCommissionRateForSeller(mySeller.id);
  const tierLabel = getSellerTierLabel(mySeller.tier);
  const policyRequiresReview = settings.productApprovalPolicy !== 'auto_approve_active';

  const startEditProduct = (prod: Product) => {
    setEditingProductId(prod.id);
    setPName(prod.name);
    setPCategory(prod.category);
    setPSubcategory(prod.subcategory || '');
    setPSku(prod.sku || '');
    setPPrice(String(prod.price));
    setPSalePrice(prod.salePrice ? String(prod.salePrice) : '');
    setPWholesalePrice(prod.wholesalePrice ? String(prod.wholesalePrice) : '');
    setPMinOrderQty(prod.minOrderQty ? String(prod.minOrderQty) : '1');
    setPStock(String(prod.stock));
    setPSizes((prod.sizes || ['S', 'M', 'L', 'XL']).join(', '));
    setPColors((prod.colors || ['Black', 'White']).join(', '));
    setPMaterial(prod.material || '');
    setPSpecs(prod.specifications || '');
    setPCustomOptions(prod.customizationOptions || '');
    setPDescription(prod.description || '');
    setPImagesList(Array.from(new Set([prod.image, ...(prod.images || [])].filter(Boolean))));
    setPStatus(prod.status === 'draft' ? 'draft' : 'active');
    setProductNotice('');
    setProductError('');
    setTab('products');
  };

  const resetProductForm = () => {
    setEditingProductId(null);
    setPName('');
    setPSubcategory('');
    setPSku('');
    setPPrice('45');
    setPSalePrice('');
    setPWholesalePrice('');
    setPMinOrderQty('1');
    setPStock('100');
    setPMaterial('');
    setPSpecs('');
    setPCustomOptions('');
    setPDescription('');
    setPImagesList([]);
    setNewImageUrl('');
    setPStatus('active');
    setProductError('');
  };

  const handleAddImageUrl = () => {
    setProductError('');
    const candidates = newImageUrl
      .split(/[\n,]+/)
      .map((u) => sanitizeSafeUrl(u, true))
      .filter(Boolean);
    if (candidates.length === 0) {
      setProductError('Enter a valid https:// or http:// image URL.');
      return;
    }
    setPImagesList((prev) => Array.from(new Set([...prev, ...candidates])).slice(0, 20));
    setNewImageUrl('');
  };

  const handleCloudinaryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const metaCheck = validateManufacturingFileMetadata(
      { name: file.name, type: file.type, size: file.size },
      undefined,
      ALLOWED_QC_PHOTO_EXTENSIONS
    );
    if (!metaCheck.valid) {
      setProductError(metaCheck.error || 'Unsupported or unsafe image file.');
      void logSecurityEvent({
        eventType: 'blocked_file_upload',
        severity: 'medium',
        summary: `Seller product upload rejected: ${metaCheck.error || file.name}`,
        targetType: 'seller',
        targetId: mySeller.id,
        metadataSummary: `${file.name} (${file.type || 'unknown'}, ${file.size} bytes)`,
      });
      e.target.value = '';
      return;
    }

    if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_UPLOAD_PRESET) return;
    setUploadingImage(true);
    setProductError('');
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);
      const res = await fetch(
        `https://api.cloudinary.com/v1_1/${encodeURIComponent(CLOUDINARY_CLOUD_NAME)}/image/upload`,
        { method: 'POST', body: formData }
      );
      const data = await res.json();
      if (!res.ok || !data.secure_url) {
        throw new Error(data.error?.message || 'Cloudinary upload failed.');
      }
      const safeUrl = sanitizeSafeUrl(String(data.secure_url), false);
      if (safeUrl) {
        setPImagesList((prev) => Array.from(new Set([...prev, safeUrl])).slice(0, 20));
      }
    } catch (err) {
      setProductError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  };

  const moveImage = (idx: number, delta: number) => {
    setPImagesList((prev) => {
      const next = [...prev];
      const target = idx + delta;
      if (target < 0 || target >= next.length) return prev;
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setProductError('');
    setProductNotice('');
    if (pName.trim().length < 2) {
      setProductError('Product name must be at least 2 characters.');
      return;
    }
    const pendingInput = newImageUrl
      .split(/[\n,]+/)
      .map((u) => sanitizeSafeUrl(u, true))
      .filter(Boolean);
    const urls = Array.from(new Set([...pImagesList, ...pendingInput])).slice(0, 20);
    if (urls.length === 0) {
      setProductError('Please add at least one valid product image URL.');
      return;
    }

    setSavingProduct(true);
    try {
      const saved = await addOrUpdateProduct({
        ...(editingProductId ? { id: editingProductId } : {}),
        name: pName,
        category: pCategory,
        subcategory: pSubcategory,
        sku: pSku,
        price: Number(pPrice),
        salePrice: pSalePrice ? Number(pSalePrice) : undefined,
        wholesalePrice: pWholesalePrice ? Number(pWholesalePrice) : undefined,
        minOrderQty: pMinOrderQty ? Math.max(1, Number(pMinOrderQty)) : undefined,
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
        specifications: pSpecs,
        customizationOptions: pCustomOptions,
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
      setProductNotice(
        saved.approvalStatus === 'pending'
          ? 'Product saved and submitted for Admin approval before public listing.'
          : 'Product published to your active storefront.'
      );
    } catch (err) {
      setProductError(err instanceof Error ? err.message : 'Unable to save product.');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleQuickStockStep = async (prod: Product, delta: number) => {
    const nextStock = Math.max(0, (prod.stock || 0) + delta);
    await addOrUpdateProduct({
      ...prod,
      stock: nextStock,
    });
  };

  const handleSyncStockFromOrder = async (items: Array<{ productId: string; quantity: number }>) => {
    for (const item of items) {
      const prod = myProducts.find((p) => p.id === item.productId);
      if (prod) {
        await addOrUpdateProduct({
          ...prod,
          stock: Math.max(0, prod.stock - item.quantity),
        });
      }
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
      const parts = line.split('|').map((x) => x.trim());
      if (parts.length >= 4) {
        const [name, category, priceRaw, imageUrl] = parts;
        const priceNum = Number(priceRaw);
        const safeUrl = sanitizeSafeUrl(imageUrl, true);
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
    setBulkStatus(
      `Imported ${count} product(s)${
        policyRequiresReview ? ' (queued for Admin review).' : ' to your storefront.'
      }`
    );
    if (count > 0) setBulkText('');
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileNotice('');
    await updateSellerProfile(
      mySeller.id,
      {
        shopName: shopNameEdit,
        businessType: businessTypeEdit,
        country: countryEdit,
        city: cityEdit,
        description: descriptionEdit,
        websiteUrl: websiteEdit,
        businessExperience: experienceEdit,
        logoUrl: logoEdit,
        productCategories: categoriesEdit,
        customManufacturingOffered: customMfgEdit,
        minOrderQtyDefault: moqDefaultEdit ? Number(moqDefaultEdit) : undefined,
        customizationCapabilities: customCapEdit,
      },
      {
        whatsapp: whatsappEdit,
        contactNumber: contactNumberEdit,
        businessDocumentUrl: docUrlEdit,
        businessDocumentNote: docNoteEdit,
        paymentDetails: paymentDetailsEdit,
      }
    );
    setProfileNotice('Store profile, manufacturing capabilities & private contact updated.');
  };

  return (
    <div className="bg-[#F8F9FA] min-h-screen py-6 sm:py-8 px-4">
      <SEO title={`Seller Panel — ${mySeller.shopName}`} canonicalPath="/seller-panel" noindex />
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="bg-[#0D0F12] text-white p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-widest">
              <span
                className={
                  mySeller.isGoldSeller || mySeller.tier === 'gold'
                    ? 'text-[#FBBF24] inline-flex items-center gap-1'
                    : 'text-[#60A5FA] inline-flex items-center gap-1'
                }
              >
                {mySeller.isGoldSeller ? <Award size={13} /> : <ShieldCheck size={13} />}
                {tierLabel} ({commissionRate}% platform fee)
              </span>
              <span className="text-gray-400">·</span>
              <span className="text-gray-300">
                {mySeller.businessType || 'Seller'} · {mySeller.city}, {mySeller.country}
              </span>
              <span className="text-gray-400">·</span>
              <span className="border border-white/25 px-2 py-0.5 text-[10px] text-emerald-300">
                {resolveSellerVerificationLevel(mySeller)}
              </span>
            </div>
            <h1 className="font-display text-3xl font-extrabold uppercase tracking-tight">
              {mySeller.shopName}
            </h1>
          </div>
          <Link
            to={`/seller/${mySeller.showName}`}
            className="min-h-[44px] inline-flex items-center gap-1.5 border border-white/30 px-4 py-2 text-xs font-bold uppercase tracking-wider hover:bg-white hover:text-[#0D0F12]"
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
            { id: 'manufacturing', label: `Manufacturing & Quotes (${myAssignedMfgCount})` },
            { id: 'payouts', label: `Payouts & Reports (${myPayouts.length})` },
            { id: 'settings', label: 'Store Profile' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as typeof tab)}
              className={`min-h-[46px] px-5 sm:px-6 py-3 text-xs font-bold uppercase tracking-widest whitespace-nowrap cursor-pointer border-b-2 ${
                tab === item.id
                  ? 'border-[#1D4ED8] text-[#1D4ED8] bg-blue-50/40'
                  : 'border-transparent text-gray-600 hover:text-[#0D0F12]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* OVERVIEW */}
        {tab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <div className="bg-white border border-gray-200 p-5">
                <div className="flex items-center justify-between text-xs text-gray-500 uppercase font-bold mb-2">
                  <span>Gross Sales</span>
                  <ShoppingCart size={16} className="text-[#1D4ED8]" />
                </div>
                <div className="font-mono-num text-2xl font-bold">
                  {formatPrice(financials.grossSales)}
                </div>
                <div className="text-[11px] text-gray-500 mt-1">
                  {financials.ordersCount} active order splits
                </div>
              </div>

              <div className="bg-white border border-gray-200 p-5">
                <div className="flex items-center justify-between text-xs text-gray-500 uppercase font-bold mb-2">
                  <span>Commission ({commissionRate}%)</span>
                  <DollarSign size={16} className="text-gray-500" />
                </div>
                <div className="font-mono-num text-2xl font-bold text-[#0D0F12]">
                  {formatPrice(financials.adminCommission)}
                </div>
                {financials.refundAdjustments > 0 && (
                  <div className="text-[11px] text-amber-700 mt-1">
                    Refund deductions: {formatPrice(financials.refundAdjustments)}
                  </div>
                )}
              </div>

              <div className="bg-white border border-gray-200 p-5">
                <div className="flex items-center justify-between text-xs text-gray-500 uppercase font-bold mb-2">
                  <span>Net Earnings</span>
                  <DollarSign size={16} className="text-emerald-700" />
                </div>
                <div className="font-mono-num text-2xl font-bold text-emerald-700">
                  {formatPrice(financials.sellerEarnings)}
                </div>
              </div>

              <div className="bg-white border border-gray-200 p-5">
                <div className="flex items-center justify-between text-xs text-gray-500 uppercase font-bold mb-2">
                  <span>Paid / Pending</span>
                  <Package size={16} className="text-gray-600" />
                </div>
                <div className="font-mono-num text-2xl font-bold">
                  {formatPrice(financials.paidOut)}
                </div>
                {financials.pendingPayouts > 0 && (
                  <div className="text-[11px] text-[#1D4ED8] mt-1">
                    Pending release: {formatPrice(financials.pendingPayouts)}
                  </div>
                )}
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

            <div className="bg-white border border-gray-200 p-5 flex flex-wrap items-center justify-between gap-4 text-xs">
              <div>
                <div className="font-bold uppercase text-[#0D0F12]">
                  Catalog &amp; Approval Status
                </div>
                <p className="text-gray-600 mt-0.5">
                  {myProducts.filter((p) => p.approvalStatus === 'pending').length} product(s) pending Admin review ·{' '}
                  {myProducts.filter((p) => p.stock <= 5).length} low-stock SKU(s). Current marketplace policy:{' '}
                  <strong>{policyRequiresReview ? 'Admin Review Before Public Listing' : 'Auto-Approved for Active Sellers'}</strong>.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTab('products')}
                className="min-h-[44px] bg-[#0D0F12] text-white px-5 py-2.5 text-xs font-bold uppercase tracking-widest cursor-pointer"
              >
                Manage Catalog →
              </button>
            </div>
          </div>
        )}

        {/* PRODUCTS */}
        {tab === 'products' && (
          <div className="grid lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 space-y-6">
              <form
                onSubmit={handleSaveProduct}
                className="bg-white border border-gray-200 p-5 sm:p-6 space-y-3.5"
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

                <p className="text-[11px] text-gray-500">
                  {policyRequiresReview
                    ? 'New or resubmitted listings enter Pending Review until verified by Administration.'
                    : 'Your active seller status allows immediate publishing when status is Active.'}
                </p>

                <input
                  type="text"
                  required
                  minLength={2}
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  placeholder="Product Name *"
                  className="w-full min-h-[44px] border border-gray-300 px-3 py-2 text-sm"
                />

                <div className="grid grid-cols-2 gap-3">
                  <select
                    value={pCategory}
                    onChange={(e) => setPCategory(e.target.value)}
                    className="min-h-[44px] border border-gray-300 px-3 py-2 text-sm bg-white"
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
                    className="min-h-[44px] border border-gray-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="active">Active</option>
                    <option value="draft">Draft</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={pSubcategory}
                    onChange={(e) => setPSubcategory(e.target.value)}
                    placeholder="Subcategory (e.g. Sublimated Kits)"
                    className="min-h-[44px] border border-gray-300 px-3 py-2 text-sm"
                  />
                  <input
                    type="text"
                    value={pSku}
                    onChange={(e) => setPSku(e.target.value)}
                    placeholder="SKU (Auto if blank)"
                    className="min-h-[44px] border border-gray-300 px-3 py-2 text-sm font-mono-num"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-gray-500 mb-1">
                      Retail USD *
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      required
                      value={pPrice}
                      onChange={(e) => setPPrice(e.target.value)}
                      className="w-full min-h-[44px] border border-gray-300 px-2.5 py-2 text-sm font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-gray-500 mb-1">
                      Sale USD
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={pSalePrice}
                      onChange={(e) => setPSalePrice(e.target.value)}
                      className="w-full min-h-[44px] border border-gray-300 px-2.5 py-2 text-sm font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-gray-500 mb-1">
                      Stock *
                    </label>
                    <input
                      type="number"
                      min="0"
                      required
                      value={pStock}
                      onChange={(e) => setPStock(e.target.value)}
                      className="w-full min-h-[44px] border border-gray-300 px-2.5 py-2 text-sm font-mono-num"
                    />
                  </div>
                </div>

                {/* Wholesale & Custom Options */}
                <div className="bg-[#F8F9FA] border border-gray-200 p-3 space-y-2.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#1D4ED8]">
                    Wholesale &amp; Custom Production Specs (Optional)
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-gray-500 mb-1">
                        Wholesale Unit USD
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={pWholesalePrice}
                        onChange={(e) => setPWholesalePrice(e.target.value)}
                        placeholder="e.g. 24.00"
                        className="w-full min-h-[44px] border border-gray-300 bg-white px-2.5 py-2 text-sm font-mono-num"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-gray-500 mb-1">
                        Min Order Qty (MOQ)
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={pMinOrderQty}
                        onChange={(e) => setPMinOrderQty(e.target.value)}
                        className="w-full min-h-[44px] border border-gray-300 bg-white px-2.5 py-2 text-sm font-mono-num"
                      />
                    </div>
                  </div>
                  <input
                    type="text"
                    value={pCustomOptions}
                    onChange={(e) => setPCustomOptions(e.target.value)}
                    placeholder="Customization (e.g. Sublimation, Custom Woven Labels, Embroidery)"
                    className="w-full min-h-[44px] border border-gray-300 bg-white px-3 py-2 text-xs"
                  />
                </div>

                <input
                  type="text"
                  value={pSizes}
                  onChange={(e) => setPSizes(e.target.value)}
                  placeholder="Sizes comma separated (S, M, L, XL)"
                  className="w-full min-h-[44px] border border-gray-300 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  value={pColors}
                  onChange={(e) => setPColors(e.target.value)}
                  placeholder="Colors comma separated"
                  className="w-full min-h-[44px] border border-gray-300 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  value={pMaterial}
                  onChange={(e) => setPMaterial(e.target.value)}
                  placeholder="Fabric / Material GSM"
                  className="w-full min-h-[44px] border border-gray-300 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  value={pSpecs}
                  onChange={(e) => setPSpecs(e.target.value)}
                  placeholder="Specifications (Stitching, fit, packaging)"
                  className="w-full min-h-[44px] border border-gray-300 px-3 py-2 text-sm"
                />
                <textarea
                  rows={3}
                  value={pDescription}
                  onChange={(e) => setPDescription(e.target.value)}
                  placeholder="Product description & export manufacturing details"
                  className="w-full border border-gray-300 px-3 py-2 text-sm"
                />

                {/* Multi-Image Builder */}
                <div className="border border-gray-200 p-3 space-y-2.5 bg-[#F8F9FA]">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#0D0F12]">
                      Product Images ({pImagesList.length}) *
                    </span>
                    {CLOUDINARY_CLOUD_NAME && CLOUDINARY_UPLOAD_PRESET && (
                      <label className="inline-flex items-center gap-1 bg-[#1D4ED8] text-white px-2.5 py-1.5 text-[10px] font-bold uppercase cursor-pointer">
                        <ImagePlus size={12} />
                        <span>{uploadingImage ? 'Uploading...' : 'Upload Photo'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          disabled={uploadingImage}
                          onChange={handleCloudinaryUpload}
                          className="hidden"
                        />
                      </label>
                    )}
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="url"
                      value={newImageUrl}
                      onChange={(e) => setNewImageUrl(e.target.value)}
                      placeholder="https://res.cloudinary.com/..."
                      className="flex-1 min-h-[44px] border border-gray-300 bg-white px-2.5 py-2 text-xs font-mono-num"
                    />
                    <button
                      type="button"
                      onClick={handleAddImageUrl}
                      className="min-h-[44px] bg-[#0D0F12] text-white px-3.5 text-xs font-bold uppercase cursor-pointer"
                    >
                      Add URL
                    </button>
                  </div>

                  {pImagesList.length > 0 && (
                    <div className="space-y-1.5">
                      {pImagesList.map((imgUrl, idx) => (
                        <div
                          key={`${imgUrl}-${idx}`}
                          className="flex items-center gap-2 bg-white border border-gray-200 p-1.5 text-[11px]"
                        >
                          <div className="w-10 h-10 bg-gray-100 shrink-0 overflow-hidden">
                            <ProductImage src={imgUrl} alt={`Preview ${idx + 1}`} />
                          </div>
                          <div className="flex-1 min-w-0 truncate font-mono-num text-gray-600">
                            {idx === 0 && (
                              <span className="text-[#1D4ED8] font-bold uppercase mr-1">[Primary]</span>
                            )}
                            {imgUrl}
                          </div>
                          <button
                            type="button"
                            onClick={() => moveImage(idx, -1)}
                            disabled={idx === 0}
                            className="p-1.5 border border-gray-200 disabled:opacity-30 cursor-pointer"
                            aria-label="Move image up"
                          >
                            <ArrowUp size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveImage(idx, 1)}
                            disabled={idx === pImagesList.length - 1}
                            className="p-1.5 border border-gray-200 disabled:opacity-30 cursor-pointer"
                            aria-label="Move image down"
                          >
                            <ArrowDown size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setPImagesList((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="p-1.5 border border-red-200 text-red-600 cursor-pointer"
                            aria-label="Remove image"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {productError && (
                  <p className="text-xs text-red-600 font-semibold">{productError}</p>
                )}
                {productNotice && (
                  <p className="text-xs text-emerald-700 font-semibold">{productNotice}</p>
                )}

                <button
                  type="submit"
                  disabled={savingProduct}
                  className="w-full min-h-[48px] bg-[#0D0F12] hover:bg-[#1D4ED8] text-white py-3 text-xs font-bold uppercase tracking-widest flex items-center justify-center gap-2 cursor-pointer"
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
                  rows={3}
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
                  className="min-h-[44px] bg-[#1D4ED8] text-white px-4 py-2 text-xs font-bold uppercase tracking-wider cursor-pointer"
                >
                  Import Lines
                </button>
              </div>
            </div>

            <div className="lg:col-span-7 bg-white border border-gray-200 p-5 sm:p-6">
              <h2 className="font-display text-2xl font-extrabold uppercase mb-4">
                Your Store Products ({myProducts.length})
              </h2>
              {myProducts.length === 0 ? (
                <p className="text-sm text-gray-500 py-8">
                  You have not added any products yet. Use the form to create your first retail or wholesale listing.
                </p>
              ) : (
                <div className="divide-y divide-gray-200">
                  {myProducts.map((p) => {
                    const approval = p.approvalStatus || 'approved';
                    return (
                      <div
                        key={p.id}
                        className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-14 h-16 bg-gray-100 border border-gray-200 shrink-0 overflow-hidden">
                            <ProductImage src={p.image} alt={p.name} />
                          </div>
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-bold text-sm truncate">{p.name}</span>
                              <span
                                className={`px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                                  approval === 'approved'
                                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                    : approval === 'rejected'
                                    ? 'bg-red-50 text-red-700 border border-red-200'
                                    : 'bg-amber-50 text-amber-800 border border-amber-200'
                                }`}
                              >
                                {approval === 'approved'
                                  ? 'Approved'
                                  : approval === 'rejected'
                                  ? 'Rejected'
                                  : 'Pending Review'}
                              </span>
                            </div>
                            <div className="text-xs text-gray-500">
                              {p.category} · {p.status} · SKU {p.sku || p.id}
                            </div>
                            <div className="flex flex-wrap items-center gap-3 font-mono-num text-xs font-bold text-[#0D0F12]">
                              <span>Retail: {formatPrice(p.price)}</span>
                              {typeof p.wholesalePrice === 'number' && p.wholesalePrice > 0 && (
                                <span className="text-[#1D4ED8]">
                                  Wholesale: {formatPrice(p.wholesalePrice)} (MOQ {p.minOrderQty || 1}+)
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                          <div className="inline-flex items-center border border-gray-300 bg-[#F8F9FA]">
                            <button
                              type="button"
                              onClick={() => handleQuickStockStep(p, -1)}
                              className="w-10 h-10 flex items-center justify-center hover:bg-gray-200 cursor-pointer"
                              aria-label="Decrease stock"
                            >
                              <Minus size={13} />
                            </button>
                            <span className="px-2.5 text-xs font-mono-num font-bold">
                              {p.stock}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleQuickStockStep(p, 1)}
                              className="w-10 h-10 flex items-center justify-center hover:bg-gray-200 cursor-pointer"
                              aria-label="Increase stock"
                            >
                              <Plus size={13} />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => startEditProduct(p)}
                            className="w-10 h-10 flex items-center justify-center border border-gray-300 hover:bg-gray-100 cursor-pointer"
                            aria-label="Edit"
                          >
                            <Edit2 size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteProduct(p.id)}
                            className="w-10 h-10 flex items-center justify-center border border-red-200 text-red-600 hover:bg-red-50 cursor-pointer"
                            aria-label="Delete"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ORDERS */}
        {tab === 'orders' && (
          <div className="bg-white border border-gray-200 p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-2xl font-extrabold uppercase">
              Authorized Store Order Splits
            </h2>
            <p className="text-xs text-gray-500">
              Only orders containing your products appear here. Customer emails remain protected unless explicitly authorized by Administration.
            </p>
            {myOrders.length === 0 ? (
              <p className="text-sm text-gray-500 py-6">No seller orders recorded yet.</p>
            ) : (
              <div className="space-y-4">
                {myOrders.map((so) => {
                  const statusValue = SELLER_ALLOWED_ORDER_STATUSES.includes(
                    (so.orderStatus || 'New Order') as OrderStatus
                  )
                    ? (so.orderStatus as OrderStatus)
                    : 'Processing';
                  return (
                    <div key={so.id} className="border border-gray-200 p-4 space-y-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-3">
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
                          {(so.shippingCarrier || so.trackingNumber) && (
                            <div className="text-[11px] text-emerald-700 font-semibold mt-0.5">
                              Dispatch: {so.shippingCarrier || 'Courier'}{' '}
                              {so.trackingNumber ? `(#${so.trackingNumber})` : ''}
                            </div>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              updateSellerOrderStatus(so.id, statusValue, {
                                sellerPreparationConfirmed: !so.sellerPreparationConfirmed,
                              })
                            }
                            className={`min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 font-bold uppercase border cursor-pointer ${
                              so.sellerPreparationConfirmed
                                ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                                : 'bg-white border-gray-300 text-gray-700 hover:border-[#0D0F12]'
                            }`}
                          >
                            <CheckCircle2 size={13} />
                            <span>
                              {so.sellerPreparationConfirmed
                                ? 'Prep Confirmed'
                                : 'Confirm Preparation'}
                            </span>
                          </button>

                          <select
                            value={statusValue}
                            onChange={(e) =>
                              updateSellerOrderStatus(so.id, e.target.value as OrderStatus)
                            }
                            className="min-h-[44px] border border-gray-300 px-2.5 py-1.5 font-semibold bg-white"
                          >
                            {SELLER_ALLOWED_ORDER_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {so.items && so.items.length > 0 && (
                        <div className="bg-[#F8F9FA] border border-gray-100 p-2.5 space-y-1">
                          {so.items.map((item, idx) => (
                            <div key={idx} className="flex justify-between gap-2">
                              <span>
                                {item.name} ({item.selectedSize}/{item.selectedColor}) × {item.quantity}
                              </span>
                              <span className="font-mono-num">
                                {formatPrice(item.unitPrice * item.quantity)}
                              </span>
                            </div>
                          ))}
                          <div className="pt-1 flex justify-end">
                            <button
                              type="button"
                              onClick={() => handleSyncStockFromOrder(so.items || [])}
                              className="text-[11px] font-bold uppercase text-[#1D4ED8] hover:underline cursor-pointer"
                            >
                              Deduct Ordered Qty From Inventory
                            </button>
                          </div>
                        </div>
                      )}

                      <div className="flex flex-wrap gap-6 text-gray-600 pt-1">
                        <span>
                          Gross:{' '}
                          <strong className="font-mono-num text-[#0D0F12]">
                            {formatPrice(so.grossAmount)}
                          </strong>
                        </span>
                        {(so.refundAdjustment || 0) > 0 && (
                          <span>
                            Refund Adj.:{' '}
                            <strong className="font-mono-num text-amber-700">
                              −{formatPrice(so.refundAdjustment || 0)}
                            </strong>
                          </span>
                        )}
                        <span>
                          Commission ({so.commissionRate}%):{' '}
                          <strong className="font-mono-num">
                            {formatPrice(so.adminEarnings)}
                          </strong>
                        </span>
                        <span>
                          Net Earnings:{' '}
                          <strong className="font-mono-num text-emerald-700">
                            {formatPrice(so.sellerEarnings)}
                          </strong>
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* MANUFACTURING & QUOTES */}
        {tab === 'manufacturing' && (
          <SellerManufacturingPanel
            seller={mySeller}
            onNotify={(msg) => setProfileNotice(msg)}
          />
        )}

        {/* PAYOUTS & COMMISSION REPORTS */}
        {tab === 'payouts' && (
          <div className="space-y-6">
            <div className="bg-white border border-gray-200 p-5 sm:p-6 space-y-4">
              <h2 className="font-display text-2xl font-extrabold uppercase">
                Payout Ledger ({myPayouts.length})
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
                          <td className="p-3">
                            <span
                              className={`px-2 py-0.5 text-[10px] font-bold uppercase ${
                                pay.status === 'Paid'
                                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                  : pay.status === 'Reversed'
                                  ? 'bg-red-50 text-red-700 border border-red-200'
                                  : 'bg-amber-50 text-amber-800 border border-amber-200'
                              }`}
                            >
                              {pay.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="bg-white border border-gray-200 p-5 sm:p-6 space-y-4">
              <h2 className="font-display text-2xl font-extrabold uppercase">
                Order-by-Order Commission Statement
              </h2>
              {myOrders.length === 0 ? (
                <p className="text-sm text-gray-500">No order commission statements yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#F8F9FA] border-b border-gray-200">
                      <tr>
                        <th className="p-3 uppercase">Order #</th>
                        <th className="p-3 uppercase">Gross Sale</th>
                        <th className="p-3 uppercase">Refund Adj.</th>
                        <th className="p-3 uppercase">Fee Rate</th>
                        <th className="p-3 uppercase">Platform Fee</th>
                        <th className="p-3 uppercase">Net Seller</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 font-mono-num">
                      {myOrders.map((so) => (
                        <tr key={so.id}>
                          <td className="p-3 font-bold">{so.orderNumber}</td>
                          <td className="p-3">{formatPrice(so.grossAmount)}</td>
                          <td className="p-3 text-amber-700">
                            {(so.refundAdjustment || 0) > 0
                              ? `−${formatPrice(so.refundAdjustment || 0)}`
                              : '—'}
                          </td>
                          <td className="p-3">{so.commissionRate}%</td>
                          <td className="p-3">{formatPrice(so.adminEarnings)}</td>
                          <td className="p-3 font-bold text-emerald-700">
                            {formatPrice(so.sellerEarnings)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* STORE PROFILE & SETTINGS */}
        {tab === 'settings' && (
          <form
            onSubmit={handleSaveSettings}
            className="bg-white border border-gray-200 p-5 sm:p-6 max-w-2xl space-y-4"
          >
            <h2 className="font-display text-2xl font-extrabold uppercase">
              Store Profile, Capabilities &amp; Private Payout Vault
            </h2>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase mb-1">Shop Name</label>
                <input
                  type="text"
                  required
                  value={shopNameEdit}
                  onChange={(e) => setShopNameEdit(e.target.value)}
                  className="w-full min-h-[44px] border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase mb-1">Business Type</label>
                <select
                  value={businessTypeEdit}
                  onChange={(e) => setBusinessTypeEdit(e.target.value)}
                  className="w-full min-h-[44px] border border-gray-300 px-3 py-2 text-sm bg-white"
                >
                  {BUSINESS_TYPES.map((bt) => (
                    <option key={bt} value={bt}>
                      {bt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase mb-1">Country</label>
                <input
                  type="text"
                  value={countryEdit}
                  onChange={(e) => setCountryEdit(e.target.value)}
                  className="w-full min-h-[44px] border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase mb-1">City</label>
                <input
                  type="text"
                  value={cityEdit}
                  onChange={(e) => setCityEdit(e.target.value)}
                  className="w-full min-h-[44px] border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase mb-1">Business Description</label>
              <textarea
                rows={3}
                value={descriptionEdit}
                onChange={(e) => setDescriptionEdit(e.target.value)}
                className="w-full border border-gray-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="grid sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold uppercase mb-1">Experience</label>
                <input
                  type="text"
                  value={experienceEdit}
                  onChange={(e) => setExperienceEdit(e.target.value)}
                  className="w-full min-h-[44px] border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase mb-1">Website URL</label>
                <input
                  type="url"
                  value={websiteEdit}
                  onChange={(e) => setWebsiteEdit(e.target.value)}
                  className="w-full min-h-[44px] border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase mb-1">Logo URL</label>
                <input
                  type="url"
                  value={logoEdit}
                  onChange={(e) => setLogoEdit(e.target.value)}
                  className="w-full min-h-[44px] border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="bg-[#F8F9FA] border border-gray-200 p-4 space-y-3">
              <label className="flex items-center gap-2 text-xs font-bold uppercase cursor-pointer">
                <input
                  type="checkbox"
                  checked={customMfgEdit}
                  onChange={(e) => setCustomMfgEdit(e.target.checked)}
                />
                <span>Wholesale &amp; Custom Manufacturing Available</span>
              </label>
              <div className="grid sm:grid-cols-3 gap-3">
                <input
                  type="number"
                  min={1}
                  value={moqDefaultEdit}
                  onChange={(e) => setMoqDefaultEdit(e.target.value)}
                  placeholder="Default MOQ"
                  className="min-h-[44px] border border-gray-300 bg-white px-3 py-2 text-sm font-mono-num"
                />
                <input
                  type="text"
                  value={customCapEdit}
                  onChange={(e) => setCustomCapEdit(e.target.value)}
                  placeholder="Customization capabilities"
                  className="sm:col-span-2 min-h-[44px] border border-gray-300 bg-white px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase mb-1">
                  Private WhatsApp (Protected)
                </label>
                <input
                  type="text"
                  value={whatsappEdit}
                  onChange={(e) => setWhatsappEdit(e.target.value)}
                  className="w-full min-h-[44px] border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase mb-1">
                  Secondary Phone (Protected)
                </label>
                <input
                  type="text"
                  value={contactNumberEdit}
                  onChange={(e) => setContactNumberEdit(e.target.value)}
                  className="w-full min-h-[44px] border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase mb-1">
                  Business Document URL (Private)
                </label>
                <input
                  type="url"
                  value={docUrlEdit}
                  onChange={(e) => setDocUrlEdit(e.target.value)}
                  className="w-full min-h-[44px] border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase mb-1">
                  Document / Registration Note
                </label>
                <input
                  type="text"
                  value={docNoteEdit}
                  onChange={(e) => setDocNoteEdit(e.target.value)}
                  className="w-full min-h-[44px] border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase mb-1">
                Private Payout Account ({privateContact?.email || user.email})
              </label>
              <textarea
                rows={3}
                value={paymentDetailsEdit}
                onChange={(e) => setPaymentDetailsEdit(e.target.value)}
                className="w-full border border-gray-300 px-3 py-2 text-sm"
              />
            </div>

            {profileNotice && (
              <p className="text-xs text-emerald-700 font-semibold">{profileNotice}</p>
            )}
            <button
              type="submit"
              className="min-h-[48px] bg-[#0D0F12] hover:bg-[#1D4ED8] text-white px-6 py-3 text-xs font-bold uppercase tracking-widest cursor-pointer"
            >
              Save Store Changes
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

export default SellerPanel;
