import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Check,
  CreditCard,
  Database,
  DollarSign,
  Download,
  Edit2,
  ExternalLink,
  Factory,
  FileCheck2,
  Globe,
  HardDrive,
  LogOut,
  MessageCircle,
  Package,
  Plus,
  RotateCcw,
  Send,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Store,
  Trash2,
  TrendingUp,
  Truck,
  Upload,
  Users,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { CATEGORIES, DEFAULT_MARKETPLACE_SETTINGS } from '../data/catalog';
import backupVersionsData from '../../BACKUP_VERSIONS.json';
import {
  signInWithGooglePopup,
  signOutAccount,
  sanitizeSafeUrl,
} from '../services/authUtils';
import {
  ADMIN_ORDER_STATUS_OPTIONS,
  clampGoldCommissionRate,
  GOLD_COMMISSION_RANGE,
  isOrderPaidRevenue,
  isOrderPendingPayment,
  isProductPubliclyVisible,
  normalizeOrderStatusForTimeline,
} from '../services/commissionUtils';
import {
  BackupRestoreReport,
  BackupVerificationReport,
  BackupVersionEntry,
  exportFullFirestoreBackup,
  generateSafeEnvChecklistTemplate,
  MarketplaceDatabaseBackup,
  RESTORE_CONFIRMATION_PHRASE,
  restoreBackupToFirestore,
  triggerJsonDownload,
  triggerTextDownload,
  verifyBackupArchive,
} from '../services/backupUtils';
import { buildGoogleMerchantXmlFeed } from '../services/marketingUtils';
import {
  HomepageSectionConfig,
  Order,
  OrderStatus,
  PaymentMethodType,
  PaymentStatus,
  Product,
  SocialLinksConfig,
} from '../types/marketplace';
import AdminFinancialDashboard from '../components/AdminFinancialDashboard';
import AdminSellerControlCenter from '../components/AdminSellerControlCenter';
import AdminManufacturingHub from '../components/AdminManufacturingHub';
import ProductImage from '../components/ProductImage';
import SEO from '../components/SEO';

type AdminTab =
  | 'overview'
  | 'products'
  | 'orders'
  | 'manufacturing'
  | 'shipping'
  | 'finance'
  | 'sellers'
  | 'customers'
  | 'settings'
  | 'analytics'
  | 'backup';

const DB_BACKUP_HISTORY_KEY = 'wlord_db_backup_history_v1';

interface DbBackupHistoryItem {
  name: string;
  createdAt: string;
  totalRecords: number;
  productsCount: number;
  ordersCount: number;
  sellersCount: number;
}

export const Admin: React.FC = () => {
  const {
    user,
    authReady,
    isAdmin,
    products,
    sellers,
    orders,
    customers,
    inquiries,
    analyticsEvents,
    manufacturingRequests,
    settings,
    formatPrice,
    addOrUpdateProduct,
    deleteProduct,
    seedCatalogToCloud,
    updateOrderAdmin,
    verifyOrderPaymentAdmin,
    updateOrderShippingAdmin,
    issueOrderRefundAdmin,
    deleteOrderAdmin,
    updateMarketplaceSettings,
  } = useStore();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [notice, setNotice] = useState('');

  // Product editor state
  const [editId, setEditId] = useState<string | null>(null);
  const [pName, setPName] = useState('');
  const [pCat, setPCat] = useState(CATEGORIES[0].id);
  const [pPrice, setPPrice] = useState('55');
  const [pSalePrice, setPSalePrice] = useState('');
  const [pWholesalePrice, setPWholesalePrice] = useState('');
  const [pMinOrderQty, setPMinOrderQty] = useState('1');
  const [pStock, setPStock] = useState('150');
  const [pSellerId, setPSellerId] = useState('wlord-official');
  const [pSizes, setPSizes] = useState('S, M, L, XL, 2XL');
  const [pColors, setPColors] = useState('Black, Navy, White');
  const [pMaterial, setPMaterial] = useState('');
  const [pCustomOptions, setPCustomOptions] = useState('');
  const [pDesc, setPDesc] = useState('');
  const [pImages, setPImages] = useState('');
  const [pFeatured, setPFeatured] = useState(false);
  const [pTrending, setPTrending] = useState(false);
  const [pNewArrival, setPNewArrival] = useState(true);
  const [pBestSeller, setPBestSeller] = useState(false);
  const [pGoldSeller, setPGoldSeller] = useState(false);
  const [bulkImportText, setBulkImportText] = useState('');
  const [adminProductSearch, setAdminProductSearch] = useState('');
  const [adminProductPage, setAdminProductPage] = useState(1);
  const [isSyncingCatalog, setIsSyncingCatalog] = useState(false);

  // Order detail modal/inline editor state
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('all');
  const [paymentMethodDraft, setPaymentMethodDraft] = useState<PaymentMethodType>('payoneer_link');
  const [paymentLinkDraft, setPaymentLinkDraft] = useState('');
  const [paymentNotesDraft, setPaymentNotesDraft] = useState('');
  const [paymentRefDraft, setPaymentRefDraft] = useState('');
  const [internalNotesDraft, setInternalNotesDraft] = useState('');
  const [discountDraft, setDiscountDraft] = useState('0');
  const [refundDraft, setRefundDraft] = useState('0');
  const [carrierDraft, setCarrierDraft] = useState('');
  const [trackingNumDraft, setTrackingNumDraft] = useState('');
  const [trackingUrlDraft, setTrackingUrlDraft] = useState('');
  const [shippingExpenseDraft, setShippingExpenseDraft] = useState('0');
  const [shippingNotesDraft, setShippingNotesDraft] = useState('');
  const [adminNoteDraft, setAdminNoteDraft] = useState('');
  const [lastWhatsappShareUrl, setLastWhatsappShareUrl] = useState<string | undefined>(undefined);

  // Shipping Dispatch tab state
  const [shippingQueueFilter, setShippingQueueFilter] = useState<
    'awaiting_dispatch' | 'ready' | 'shipped' | 'delivered'
  >('awaiting_dispatch');
  const [dispatchEdits, setDispatchEdits] = useState<
    Record<
      string,
      {
        carrier: string;
        trackingNumber: string;
        trackingUrl: string;
        shippingExpense: string;
        shippingNotes: string;
      }
    >
  >({});
  const [newCountryName, setNewCountryName] = useState('');
  const [newCountryRate, setNewCountryRate] = useState('');

  // Inquiries filter
  const [inquiryFilter, setInquiryFilter] = useState<'all' | 'wholesale' | 'contact' | 'newsletter'>('all');

  // Website settings draft
  const [settingsDraft, setSettingsDraft] = useState(() => ({
    ...DEFAULT_MARKETPLACE_SETTINGS,
    ...settings,
    countryShippingRates:
      settings.countryShippingRates || DEFAULT_MARKETPLACE_SETTINGS.countryShippingRates || {},
    homepageSections: {
      ...DEFAULT_MARKETPLACE_SETTINGS.homepageSections!,
      ...(settings.homepageSections || {}),
    },
    socialLinks: {
      ...DEFAULT_MARKETPLACE_SETTINGS.socialLinks!,
      ...(settings.socialLinks || {}),
    },
  }));

  // Backup & Recovery state
  const [isExportingBackup, setIsExportingBackup] = useState(false);
  const [lastDbBackup, setLastDbBackup] = useState<MarketplaceDatabaseBackup | null>(null);
  const [dbBackupHistory, setDbBackupHistory] = useState<DbBackupHistoryItem[]>(() => {
    try {
      const saved = localStorage.getItem(DB_BACKUP_HISTORY_KEY);
      return saved ? (JSON.parse(saved) as DbBackupHistoryItem[]) : [];
    } catch {
      return [];
    }
  });
  const [verifyFileName, setVerifyFileName] = useState('');
  const [verificationReport, setVerificationReport] =
    useState<BackupVerificationReport | null>(null);
  const [restoreAcknowledged, setRestoreAcknowledged] = useState(false);
  const [restoreIncludeAnalytics, setRestoreIncludeAnalytics] = useState(false);
  const [restoreConfirmInput, setRestoreConfirmInput] = useState('');
  const [isRestoringBackup, setIsRestoringBackup] = useState(false);
  const [lastRestoreReport, setLastRestoreReport] = useState<BackupRestoreReport | null>(null);
  const [backupError, setBackupError] = useState('');

  const sourceBackupVersions = (backupVersionsData || []) as BackupVersionEntry[];

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (orderStatusFilter === 'pending_payment' && !isOrderPendingPayment(o)) return false;
      if (orderStatusFilter === 'paid' && !isOrderPaidRevenue(o)) return false;
      if (
        orderStatusFilter === 'ready_ship' &&
        normalizeOrderStatusForTimeline(o.orderStatus) !== 'Ready for Shipment'
      ) {
        return false;
      }
      if (
        orderStatusFilter === 'shipped' &&
        !['Shipped', 'Delivered'].includes(normalizeOrderStatusForTimeline(o.orderStatus))
      ) {
        return false;
      }
      if (
        orderStatusFilter === 'cancelled' &&
        o.orderStatus !== 'Cancelled' &&
        o.orderStatus !== 'Refunded'
      ) {
        return false;
      }
      if (!q) return true;
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerEmail.toLowerCase().includes(q) ||
        (o.paymentReference || '').toLowerCase().includes(q) ||
        (o.trackingNumber || '').toLowerCase().includes(q)
      );
    });
  }, [orders, orderSearch, orderStatusFilter]);

  const shippingQueueOrders = useMemo(() => {
    return orders.filter((o) => {
      if (o.orderStatus === 'Cancelled' || o.orderStatus === 'Refunded') return false;
      const norm = normalizeOrderStatusForTimeline(o.orderStatus);
      if (shippingQueueFilter === 'awaiting_dispatch') {
        return (
          norm === 'Payment Confirmed' ||
          norm === 'Processing' ||
          norm === 'Ready for Shipment'
        );
      }
      if (shippingQueueFilter === 'ready') return norm === 'Ready for Shipment';
      if (shippingQueueFilter === 'shipped') return norm === 'Shipped';
      return norm === 'Delivered';
    });
  }, [orders, shippingQueueFilter]);

  const adminFilteredProducts = useMemo(() => {
    const q = adminProductSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.sku || '').toLowerCase().includes(q) ||
        (p.sellerName || '').toLowerCase().includes(q)
    );
  }, [products, adminProductSearch]);

  const ADMIN_ITEMS_PER_PAGE = 30;
  const adminTotalPages = Math.max(1, Math.ceil(adminFilteredProducts.length / ADMIN_ITEMS_PER_PAGE));
  const safeAdminPage = Math.min(adminProductPage, adminTotalPages);
  const adminPaginatedProducts = useMemo(() => {
    const start = (safeAdminPage - 1) * ADMIN_ITEMS_PER_PAGE;
    return adminFilteredProducts.slice(start, start + ADMIN_ITEMS_PER_PAGE);
  }, [adminFilteredProducts, safeAdminPage]);

  const productViewCounts = useMemo(() => {
    const counts = new Map<string, number>();
    analyticsEvents.forEach((evt) => {
      if (evt.eventType === 'product_view' && evt.productId) {
        counts.set(evt.productId, (counts.get(evt.productId) || 0) + 1);
      }
    });
    return counts;
  }, [analyticsEvents]);

  const filteredInquiries = useMemo(() => {
    if (inquiryFilter === 'all') return inquiries;
    return inquiries.filter((i) => i.type === inquiryFilter);
  }, [inquiries, inquiryFilter]);

  const funnelStats = useMemo(() => {
    const pageViews = analyticsEvents.filter((e) => e.eventType === 'page_view').length;
    const productViews = analyticsEvents.filter((e) => e.eventType === 'product_view').length;
    const addToCart = analyticsEvents.filter((e) => e.eventType === 'add_to_cart').length;
    const checkoutStarts = analyticsEvents.filter((e) => e.eventType === 'checkout_start').length;
    const orderCompletes = analyticsEvents.filter((e) => e.eventType === 'order_complete').length;
    const paidOrders = orders.filter((o) => isOrderPaidRevenue(o)).length;
    const conversionRate =
      pageViews > 0 ? Number(((orderCompletes / pageViews) * 100).toFixed(2)) : 0;
    return {
      pageViews,
      productViews,
      addToCart,
      checkoutStarts,
      orderCompletes,
      paidOrders,
      conversionRate,
    };
  }, [analyticsEvents, orders]);

  const trafficSources = useMemo(() => {
    const map = new Map<string, { source: string; events: number; conversions: number }>();
    analyticsEvents.forEach((evt) => {
      const sourceLabel = evt.utmSource
        ? `${evt.utmSource}${evt.utmMedium ? ` / ${evt.utmMedium}` : ''}${
            evt.utmCampaign ? ` (${evt.utmCampaign})` : ''
          }`
        : evt.referrer || 'direct';
      const current = map.get(sourceLabel) || { source: sourceLabel, events: 0, conversions: 0 };
      current.events += 1;
      if (evt.eventType === 'order_complete') {
        current.conversions += 1;
      }
      map.set(sourceLabel, current);
    });
    return Array.from(map.values()).sort((a, b) => b.events - a.events);
  }, [analyticsEvents]);

  if (!authReady) {
    return <div className="p-16 text-center text-sm text-gray-500">Checking credentials...</div>;
  }

  if (!isAdmin) {
    return (
      <div className="bg-[#F8F9FA] min-h-screen py-16 px-4">
        <SEO title="Admin Control Gate — W LORD MARKET" canonicalPath="/admin" noindex />
        <div className="max-w-md mx-auto bg-white border border-gray-200 p-8 text-center">
          <ShieldCheck size={40} className="mx-auto text-[#1D4ED8] mb-4" />
          <h1 className="font-display text-3xl font-extrabold uppercase tracking-tight mb-2">
            W LORD MARKET Admin
          </h1>
          {user ? (
            <div className="space-y-4">
              <p className="text-xs text-red-600 font-semibold">
                Access Denied for {user.email}. Administrator privileges required.
              </p>
              <button
                type="button"
                onClick={() => signOutAccount()}
                className="w-full bg-[#0D0F12] text-white py-3 text-xs font-bold uppercase tracking-widest cursor-pointer"
              >
                Sign Out &amp; Switch Account
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-sm text-gray-600">
                Sign in with the verified Administrator Google account to manage inventory, orders, sellers, payouts, and global settings.
              </p>
              <button
                type="button"
                onClick={() => signInWithGooglePopup()}
                className="w-full bg-[#0D0F12] hover:bg-[#1D4ED8] text-white py-3.5 text-xs font-bold uppercase tracking-widest cursor-pointer"
              >
                Admin Login with Google
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  const notify = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 4000);
  };

  const resetProductEditor = () => {
    setEditId(null);
    setPName('');
    setPCat(CATEGORIES[0].id);
    setPPrice('55');
    setPSalePrice('');
    setPWholesalePrice('');
    setPMinOrderQty('1');
    setPStock('150');
    setPSellerId('wlord-official');
    setPMaterial('');
    setPCustomOptions('');
    setPDesc('');
    setPImages('');
    setPFeatured(false);
    setPTrending(false);
    setPNewArrival(true);
    setPBestSeller(false);
    setPGoldSeller(false);
  };

  const loadProductForEdit = (p: Product) => {
    setEditId(p.id);
    setPName(p.name);
    setPCat(p.category);
    setPPrice(String(p.price));
    setPSalePrice(p.salePrice ? String(p.salePrice) : '');
    setPWholesalePrice(p.wholesalePrice ? String(p.wholesalePrice) : '');
    setPMinOrderQty(p.minOrderQty ? String(p.minOrderQty) : '1');
    setPStock(String(p.stock));
    setPSellerId(p.sellerId);
    setPSizes((p.sizes || ['S', 'M', 'L', 'XL']).join(', '));
    setPColors((p.colors || ['Black', 'White']).join(', '));
    setPMaterial(p.material || '');
    setPCustomOptions(p.customizationOptions || '');
    setPDesc(p.description || '');
    setPImages([p.image, ...(p.images || [])].filter(Boolean).join('\n'));
    setPFeatured(Boolean(p.featured));
    setPTrending(Boolean(p.isTrending));
    setPNewArrival(Boolean(p.isNewArrival));
    setPBestSeller(Boolean(p.isBestSeller));
    setPGoldSeller(Boolean(p.isGoldSeller));
  };

  const handleProductSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pName.trim().length < 2) {
      notify('Product name must be at least 2 characters.');
      return;
    }
    const urls = pImages
      .split(/[\n,]+/)
      .map((u) => sanitizeSafeUrl(u, true))
      .filter(Boolean);
    if (urls.length === 0) {
      notify('Please enter at least one valid https:// or http:// image URL.');
      return;
    }

    const assignedSeller = sellers.find((s) => s.id === pSellerId);
    await addOrUpdateProduct({
      ...(editId ? { id: editId } : {}),
      name: pName,
      category: pCat,
      price: Number(pPrice),
      salePrice: pSalePrice ? Number(pSalePrice) : undefined,
      wholesalePrice: pWholesalePrice ? Number(pWholesalePrice) : undefined,
      minOrderQty: pMinOrderQty ? Math.max(1, Number(pMinOrderQty)) : undefined,
      stock: Number(pStock),
      sizes: pSizes
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean),
      colors: pColors
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean),
      material: pMaterial,
      customizationOptions: pCustomOptions,
      description: pDesc,
      image: urls[0],
      images: urls,
      sellerId: assignedSeller?.id || 'wlord-official',
      sellerOwnerUid: assignedSeller?.ownerUid || 'wlord-official',
      sellerName: assignedSeller?.shopName || 'W LORD MARKET Official',
      status: 'active',
      approvalStatus: 'approved',
      featured: pFeatured,
      isTrending: pTrending,
      isNewArrival: pNewArrival,
      isBestSeller: pBestSeller,
      isGoldSeller: pGoldSeller,
    });
    notify(editId ? 'Product updated in Firestore.' : 'Product created in Firestore.');
    resetProductEditor();
  };

  const handleBulkAdminImport = async () => {
    const lines = bulkImportText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    let count = 0;
    for (const line of lines) {
      const parts = line.split('|').map((x) => x.trim());
      if (parts.length >= 4) {
        const [name, cat, priceRaw, url] = parts;
        const priceNum = Number(priceRaw);
        const safeUrl = sanitizeSafeUrl(url);
        if (name.trim().length >= 2 && safeUrl && !isNaN(priceNum)) {
          await addOrUpdateProduct({
            name,
            category: cat,
            price: priceNum,
            stock: 200,
            image: safeUrl,
            images: [safeUrl],
            sizes: ['S', 'M', 'L', 'XL', '2XL'],
            colors: ['Black', 'White', 'Navy'],
            sellerId: 'wlord-official',
            sellerOwnerUid: 'wlord-official',
            sellerName: 'W LORD MARKET Official',
            status: 'active',
            approvalStatus: 'approved',
            featured: true,
            isGoldSeller: true,
          });
          count++;
        }
      }
    }
    notify(`Bulk imported ${count} product(s).`);
    if (count > 0) setBulkImportText('');
  };

  const openOrderEditor = (o: Order) => {
    setSelectedOrder(o);
    setPaymentMethodDraft(o.paymentMethod || 'payoneer_link');
    setPaymentLinkDraft(o.paymentLink || '');
    setPaymentNotesDraft(o.paymentInstructions || '');
    setPaymentRefDraft(o.paymentReference || '');
    setInternalNotesDraft(o.internalNotes || '');
    setDiscountDraft(String(o.discount || 0));
    setRefundDraft(String(o.refundAmount || 0));
    setCarrierDraft(o.shippingCarrier || '');
    setTrackingNumDraft(o.trackingNumber || '');
    setTrackingUrlDraft(o.trackingUrl || '');
    setShippingExpenseDraft(String(o.shippingExpense || 0));
    setShippingNotesDraft(o.shippingNotes || '');
    setAdminNoteDraft('');
    setLastWhatsappShareUrl(undefined);
  };

  const handleSaveOrderDetails = async (notifyInvoice = false) => {
    if (!selectedOrder) return;
    const rawLink = paymentLinkDraft.trim();
    const safeLink = rawLink ? sanitizeSafeUrl(rawLink) : '';
    if (rawLink && !safeLink) {
      notify('Invalid payment link: only https:// or http:// links are permitted.');
      return;
    }
    const rawTrack = trackingUrlDraft.trim();
    const safeTrack = rawTrack ? sanitizeSafeUrl(rawTrack) : '';
    if (rawTrack && !safeTrack) {
      notify('Invalid carrier tracking URL: only https:// or http:// links are permitted.');
      return;
    }
    const subtotalVal = Number(selectedOrder.subtotal ?? selectedOrder.total);
    const shippingVal = Number(selectedOrder.shippingCost || 0);
    const cleanDiscount = Math.max(0, Math.min(subtotalVal, Number(discountDraft) || 0));
    const recomputedTotal = Math.max(
      0,
      Number((subtotalVal - cleanDiscount + shippingVal).toFixed(2))
    );
    const res = await updateOrderAdmin(
      selectedOrder.id,
      {
        paymentMethod: paymentMethodDraft,
        paymentLink: safeLink,
        paymentInstructions: paymentNotesDraft.trim(),
        paymentReference: paymentRefDraft.trim(),
        internalNotes: internalNotesDraft.trim(),
        discount: cleanDiscount,
        total: recomputedTotal,
        shippingCarrier: carrierDraft.trim(),
        trackingNumber: trackingNumDraft.trim(),
        trackingUrl: safeTrack,
        shippingExpense: Math.max(0, Number(shippingExpenseDraft) || 0),
        shippingNotes: shippingNotesDraft.trim(),
        ...(notifyInvoice && safeLink && selectedOrder.paymentStatus !== 'Payment Confirmed' && selectedOrder.paymentStatus !== 'Paid'
          ? { orderStatus: 'Awaiting Payment' as OrderStatus, paymentStatus: 'Awaiting Payment' as PaymentStatus }
          : {}),
      },
      {
        note: adminNoteDraft.trim() || (notifyInvoice ? 'Admin issued invoice & payment instructions' : 'Admin updated order details'),
        notifyStage: notifyInvoice ? 'awaitingPayment' : undefined,
      }
    );
    if (res && res.whatsappShareUrl) {
      setLastWhatsappShareUrl(res.whatsappShareUrl);
    }
    notify(
      notifyInvoice
        ? `Updated & dispatched notification for ${selectedOrder.orderNumber}.`
        : `Saved order updates for ${selectedOrder.orderNumber}.`
    );
    if (!notifyInvoice) setSelectedOrder(null);
  };

  const confirmedPaidRevenue = orders
    .filter((o) => isOrderPaidRevenue(o))
    .reduce((acc, o) => acc + (o.total || 0), 0);
  const pendingOrdersVolume = orders
    .filter((o) => isOrderPendingPayment(o))
    .reduce((acc, o) => acc + (o.total || 0), 0);
  const totalRevenue = orders
    .filter((o) => o.orderStatus !== 'Cancelled' && o.orderStatus !== 'Refunded')
    .reduce((acc, o) => acc + (o.total || 0), 0);

  return (
    <div className="bg-[#F8F9FA] min-h-screen py-8 px-4">
      <SEO title="Admin Control Panel — W LORD MARKET" canonicalPath="/admin" noindex />
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Top Bar */}
        <div className="bg-[#0D0F12] text-white p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-widest text-[#60A5FA]">
              Administrator Console · {user?.email}
            </span>
            <h1 className="font-display text-3xl font-extrabold uppercase tracking-tight">
              W LORD MARKET Control Center
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={isSyncingCatalog}
              onClick={async () => {
                setIsSyncingCatalog(true);
                try {
                  const count = await seedCatalogToCloud();
                  notify(`Synchronized ${count} catalog items & settings to Cloud Firestore.`);
                } finally {
                  setIsSyncingCatalog(false);
                }
              }}
              className="inline-flex items-center gap-1.5 bg-[#1D4ED8] hover:bg-blue-600 text-white px-4 py-2 text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
            >
              <Database size={14} />
              <span>{isSyncingCatalog ? 'Syncing Catalog...' : 'Sync Seeded Catalog to Cloud'}</span>
            </button>
            <button
              type="button"
              onClick={() => signOutAccount()}
              className="inline-flex items-center gap-1.5 border border-white/30 px-4 py-2 text-xs font-bold uppercase tracking-wider hover:bg-white hover:text-[#0D0F12] cursor-pointer"
            >
              <LogOut size={14} />
              <span>Sign Out</span>
            </button>
          </div>
        </div>

        {notice && (
          <div className="bg-emerald-50 border border-emerald-300 text-emerald-900 px-4 py-3 text-xs font-bold flex items-center gap-2">
            <Check size={15} />
            <span>{notice}</span>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="bg-white border border-gray-200 flex overflow-x-auto">
          {[
            { id: 'overview', label: 'Overview', icon: Package },
            { id: 'orders', label: `Orders & Pay (${orders.length})`, icon: ShoppingCart },
            {
              id: 'manufacturing',
              label: `Manufacturing (${manufacturingRequests.length})`,
              icon: Factory,
            },
            { id: 'shipping', label: 'Shipping', icon: Truck },
            { id: 'finance', label: 'Financials', icon: DollarSign },
            { id: 'products', label: `Products (${products.length})`, icon: Plus },
            { id: 'sellers', label: `Sellers (${sellers.length})`, icon: Store },
            { id: 'customers', label: `Customers (${customers.length + inquiries.length})`, icon: Users },
            { id: 'settings', label: 'Settings', icon: Settings },
            { id: 'analytics', label: 'Analytics', icon: BarChart3 },
            { id: 'backup', label: 'Backup', icon: HardDrive },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id as AdminTab);
                  if (item.id === 'settings') {
                    setSettingsDraft({
                      ...DEFAULT_MARKETPLACE_SETTINGS,
                      ...settings,
                      countryShippingRates:
                        settings.countryShippingRates ||
                        DEFAULT_MARKETPLACE_SETTINGS.countryShippingRates ||
                        {},
                      homepageSections: {
                        ...DEFAULT_MARKETPLACE_SETTINGS.homepageSections!,
                        ...(settings.homepageSections || {}),
                      },
                      socialLinks: {
                        ...DEFAULT_MARKETPLACE_SETTINGS.socialLinks!,
                        ...(settings.socialLinks || {}),
                      },
                    });
                  }
                }}
                className={`min-h-[46px] px-4 sm:px-5 py-3 text-xs font-bold uppercase tracking-wider whitespace-nowrap flex items-center gap-2 border-b-2 cursor-pointer ${
                  tab === item.id
                    ? 'border-[#1D4ED8] text-[#1D4ED8] bg-blue-50/40'
                    : 'border-transparent text-gray-600 hover:text-[#0D0F12]'
                }`}
              >
                <Icon size={14} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* OVERVIEW */}
        {tab === 'overview' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-gray-200 p-5">
              <div className="text-xs font-bold uppercase text-gray-500 mb-1">
                Confirmed Paid Revenue
              </div>
              <div className="font-mono-num text-3xl font-bold text-emerald-700">
                {formatPrice(confirmedPaidRevenue)}
              </div>
              <div className="text-xs text-gray-500 mt-1">
                Gross Volume: <span className="font-mono-num">{formatPrice(totalRevenue)}</span> ({orders.length} orders)
              </div>
            </div>
            <div className="bg-white border border-gray-200 p-5">
              <div className="text-xs font-bold uppercase text-gray-500 mb-1">
                Pending Payment Verification
              </div>
              <div className="font-mono-num text-3xl font-bold text-[#B45309]">
                {orders.filter((o) => isOrderPendingPayment(o)).length}
              </div>
              <div className="text-xs text-gray-500 mt-1">
                Pending Value: <span className="font-mono-num">{formatPrice(pendingOrdersVolume)}</span>
              </div>
            </div>
            <div className="bg-white border border-gray-200 p-5">
              <div className="text-xs font-bold uppercase text-gray-500 mb-1">
                Active Sellers
              </div>
              <div className="font-mono-num text-3xl font-bold">
                {sellers.filter((s) => s.status === 'active').length}
              </div>
              <div className="text-xs text-gray-500 mt-1">
                {sellers.filter((s) => s.status === 'pending').length} pending approval
              </div>
            </div>
            <div className="bg-white border border-gray-200 p-5">
              <div className="text-xs font-bold uppercase text-gray-500 mb-1">
                Inquiries &amp; Newsletter
              </div>
              <div className="font-mono-num text-3xl font-bold">{inquiries.length}</div>
              <div className="text-xs text-gray-500 mt-1">Stored messages</div>
            </div>
          </div>
        )}

        {/* PRODUCTS */}
        {tab === 'products' && (
          <div className="grid lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 space-y-6">
              <form
                onSubmit={handleProductSave}
                className="bg-white border border-gray-200 p-6 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-2xl font-extrabold uppercase">
                    {editId ? 'Edit Listing' : 'Create Product'}
                  </h2>
                  {editId && (
                    <button
                      type="button"
                      onClick={resetProductEditor}
                      className="text-xs text-[#1D4ED8] underline cursor-pointer"
                    >
                      New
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

                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={pCat}
                    onChange={(e) => setPCat(e.target.value)}
                    className="border border-gray-300 px-3 py-2 text-sm bg-white"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  <select
                    value={pSellerId}
                    onChange={(e) => setPSellerId(e.target.value)}
                    className="border border-gray-300 px-3 py-2 text-sm bg-white"
                  >
                    {sellers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.shopName}
                      </option>
                    ))}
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
                  placeholder="Sizes (comma separated)"
                  className="w-full border border-gray-300 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  value={pColors}
                  onChange={(e) => setPColors(e.target.value)}
                  placeholder="Colors (comma separated)"
                  className="w-full border border-gray-300 px-3 py-2 text-sm"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={pWholesalePrice}
                    onChange={(e) => setPWholesalePrice(e.target.value)}
                    placeholder="Wholesale Unit USD"
                    className="border border-gray-300 px-3 py-2 text-sm font-mono-num"
                  />
                  <input
                    type="number"
                    min="1"
                    value={pMinOrderQty}
                    onChange={(e) => setPMinOrderQty(e.target.value)}
                    placeholder="Min Order Qty (MOQ)"
                    className="border border-gray-300 px-3 py-2 text-sm font-mono-num"
                  />
                </div>
                <input
                  type="text"
                  value={pMaterial}
                  onChange={(e) => setPMaterial(e.target.value)}
                  placeholder="Material & GSM"
                  className="w-full border border-gray-300 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  value={pCustomOptions}
                  onChange={(e) => setPCustomOptions(e.target.value)}
                  placeholder="Customization options (embroidery, sublimation, labels)"
                  className="w-full border border-gray-300 px-3 py-2 text-sm"
                />
                <textarea
                  rows={2}
                  value={pDesc}
                  onChange={(e) => setPDesc(e.target.value)}
                  placeholder="Description"
                  className="w-full border border-gray-300 px-3 py-2 text-sm"
                />
                <textarea
                  rows={3}
                  required
                  value={pImages}
                  onChange={(e) => setPImages(e.target.value)}
                  placeholder="Cloudinary Image URLs (one per line)"
                  className="w-full border border-gray-300 px-3 py-2 text-xs font-mono-num"
                />

                <div className="grid grid-cols-2 gap-2 text-xs pt-1">
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={pFeatured}
                      onChange={(e) => setPFeatured(e.target.checked)}
                    />
                    <span>Featured</span>
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={pGoldSeller}
                      onChange={(e) => setPGoldSeller(e.target.checked)}
                    />
                    <span>Gold Seller Tag</span>
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={pTrending}
                      onChange={(e) => setPTrending(e.target.checked)}
                    />
                    <span>Trending</span>
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={pNewArrival}
                      onChange={(e) => setPNewArrival(e.target.checked)}
                    />
                    <span>New Arrival</span>
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={pBestSeller}
                      onChange={(e) => setPBestSeller(e.target.checked)}
                    />
                    <span>Best Seller</span>
                  </label>
                </div>

                <button
                  type="submit"
                  className="w-full bg-[#0D0F12] hover:bg-[#1D4ED8] text-white py-3 text-xs font-bold uppercase tracking-widest cursor-pointer"
                >
                  {editId ? 'Update Product' : 'Publish Product'}
                </button>
              </form>

              <div className="bg-white border border-gray-200 p-5 space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider">
                  Bulk Product Importer
                </div>
                <p className="text-[11px] text-gray-500">
                  <code>Name | Category | PriceUSD | CloudinaryURL</code>
                </p>
                <textarea
                  rows={4}
                  value={bulkImportText}
                  onChange={(e) => setBulkImportText(e.target.value)}
                  className="w-full border border-gray-300 px-3 py-2 text-xs font-mono-num"
                />
                <button
                  type="button"
                  onClick={handleBulkAdminImport}
                  className="bg-[#1D4ED8] text-white px-4 py-2 text-xs font-bold uppercase tracking-wider cursor-pointer"
                >
                  Run Bulk Import
                </button>
              </div>
            </div>

            <div className="lg:col-span-7 bg-white border border-gray-200 p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <h2 className="font-display text-2xl font-extrabold uppercase">
                  Catalog Inventory ({adminFilteredProducts.length})
                </h2>
                <input
                  type="text"
                  value={adminProductSearch}
                  onChange={(e) => {
                    setAdminProductSearch(e.target.value);
                    setAdminProductPage(1);
                  }}
                  placeholder="Filter by name, category, SKU..."
                  className="border border-gray-300 px-3 py-1.5 text-xs bg-white w-full sm:w-56 focus:outline-none focus:border-[#0D0F12]"
                />
              </div>
              <div className="divide-y divide-gray-200 max-h-[760px] overflow-y-auto">
                {adminPaginatedProducts.map((p) => (
                  <div
                    key={p.id}
                    className="py-3 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-12 h-14 bg-gray-100 border border-gray-200 shrink-0 overflow-hidden">
                        <ProductImage src={p.image} alt={p.name} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold truncate">{p.name}</div>
                        <div className="text-[11px] text-gray-500">
                          {p.category} · {p.sellerName} · Stock {p.stock}
                        </div>
                        <div className="flex items-center gap-2 text-xs font-mono-num font-bold">
                          <span>{formatPrice(p.price)}</span>
                          {p.isGoldSeller && (
                            <span className="text-[10px] text-[#B45309] uppercase">
                              Gold
                            </span>
                          )}
                          {p.featured && (
                            <span className="text-[10px] text-[#1D4ED8] uppercase">
                              Featured
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => loadProductForEdit(p)}
                        className="p-2 border border-gray-300 hover:bg-gray-100 cursor-pointer"
                        aria-label="Edit"
                      >
                        <Edit2 size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteProduct(p.id);
                          notify(`Deleted product ${p.name}`);
                        }}
                        className="p-2 border border-red-200 text-red-600 hover:bg-red-50 cursor-pointer"
                        aria-label="Delete"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              {adminTotalPages > 1 && (
                <div className="pt-4 mt-4 border-t border-gray-200 flex items-center justify-between text-xs">
                  <span className="font-mono-num text-gray-600">
                    Page {safeAdminPage} / {adminTotalPages}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setAdminProductPage((p) => Math.max(1, p - 1))}
                      disabled={safeAdminPage <= 1}
                      className="border border-gray-300 px-3 py-1 font-bold uppercase disabled:opacity-40 cursor-pointer"
                    >
                      Prev
                    </button>
                    <button
                      type="button"
                      onClick={() => setAdminProductPage((p) => Math.min(adminTotalPages, p + 1))}
                      disabled={safeAdminPage >= adminTotalPages}
                      className="border border-gray-300 px-3 py-1 font-bold uppercase disabled:opacity-40 cursor-pointer"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ORDERS */}
        {tab === 'orders' && (
          <div className="space-y-6">
            <div className="bg-white border border-gray-200 p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-2xl font-extrabold uppercase">
                  Orders &amp; Payment Verification
                </h2>
                <input
                  type="text"
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="Search Order #, Name, Email, Payment Ref..."
                  className="min-h-[44px] border border-gray-300 px-3 py-2 text-sm w-full sm:w-80"
                />
              </div>
              <div className="flex flex-wrap gap-2 text-xs font-bold uppercase">
                {[
                  ['all', `All (${orders.length})`],
                  ['pending_payment', 'Needs Payment Check'],
                  ['paid', 'Paid'],
                  ['ready_ship', 'Ready to Ship'],
                  ['shipped', 'Shipped / Delivered'],
                  ['cancelled', 'Cancelled / Refunded'],
                ].map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setOrderStatusFilter(key)}
                    className={`min-h-[40px] px-3 py-1.5 border cursor-pointer ${
                      orderStatusFilter === key
                        ? 'bg-[#0D0F12] text-white border-[#0D0F12]'
                        : 'bg-white text-gray-700 border-gray-300'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {selectedOrder && (
              <div className="bg-white border-2 border-[#1D4ED8] p-5 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-[#1D4ED8]">
                      Order Management &amp; Payment Verification
                    </span>
                    <h3 className="font-display text-2xl font-extrabold uppercase">
                      {selectedOrder.orderNumber} — {selectedOrder.customerName}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedOrder(null)}
                    className="min-h-[44px] px-4 border border-gray-300 text-xs font-bold uppercase cursor-pointer"
                  >
                    Close
                  </button>
                </div>

                {/* Buyer, Items & Submitted Payment Proof */}
                <div className="grid md:grid-cols-2 gap-4 text-xs bg-[#F8F9FA] p-4 border border-gray-200">
                  <div className="space-y-1">
                    <div className="font-bold uppercase text-gray-500">
                      Customer &amp; Shipping Address
                    </div>
                    <p className="font-bold text-sm">{selectedOrder.customerName}</p>
                    <p>{selectedOrder.customerEmail}</p>
                    <p>{selectedOrder.customerPhone}</p>
                    <p>
                      {selectedOrder.address}, {selectedOrder.city}, {selectedOrder.country}{' '}
                      {selectedOrder.postalCode}
                    </p>
                    <div className="pt-2 font-mono-num space-y-0.5 text-[11px]">
                      <div>Subtotal: {formatPrice(selectedOrder.subtotal ?? selectedOrder.total)}</div>
                      <div>Shipping: {formatPrice(selectedOrder.shippingCost || 0)}</div>
                      {(selectedOrder.discount || 0) > 0 && (
                        <div>Discount: −{formatPrice(selectedOrder.discount || 0)}</div>
                      )}
                      <div className="font-bold text-sm text-[#0D0F12]">
                        Total: {formatPrice(selectedOrder.total)}
                      </div>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <div className="font-bold uppercase text-gray-500">Ordered Items</div>
                    {selectedOrder.items.map((i, idx) => (
                      <div key={idx} className="flex justify-between gap-2">
                        <span>
                          {i.name} ({i.selectedSize}/{i.selectedColor}) × {i.quantity} ·{' '}
                          <em className="text-gray-500">{i.sellerName}</em>
                        </span>
                        <span className="font-mono-num font-bold">
                          {formatPrice(i.unitPrice * i.quantity)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Customer Submitted Proof Verification Box */}
                <div className="border border-blue-200 bg-blue-50/40 p-4 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-bold uppercase text-[#0D0F12] flex items-center gap-1.5">
                      <CreditCard size={15} className="text-[#1D4ED8]" />
                      <span>Payment Proof &amp; Manual Verification</span>
                    </div>
                    <span className="font-bold uppercase px-2 py-0.5 bg-white border border-gray-300">
                      {selectedOrder.paymentStatus}
                    </span>
                  </div>
                  <div className="grid sm:grid-cols-3 gap-2">
                    <div>
                      <span className="text-gray-500 block">Method</span>
                      <strong>{selectedOrder.paymentMethod || 'payoneer_link'}</strong>
                    </div>
                    <div>
                      <span className="text-gray-500 block">Customer Transaction Ref</span>
                      <strong className="font-mono-num">
                        {selectedOrder.paymentReference || 'Not submitted yet'}
                      </strong>
                    </div>
                    <div>
                      <span className="text-gray-500 block">Proof Link / Note</span>
                      {(() => {
                        const safeProof = sanitizeSafeUrl(selectedOrder.paymentProofUrl, true);
                        return safeProof ? (
                          <a
                            href={safeProof}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[#1D4ED8] font-bold underline inline-flex items-center gap-1"
                          >
                            <span>View Uploaded Receipt</span>
                            <ExternalLink size={11} />
                          </a>
                        ) : (
                          <span>{selectedOrder.paymentProofNote || 'None'}</span>
                        );
                      })()}
                    </div>
                  </div>
                  {selectedOrder.paymentVerifiedBy && (
                    <div className="text-[11px] text-emerald-800 font-semibold">
                      Verified by {selectedOrder.paymentVerifiedBy} at{' '}
                      {selectedOrder.paymentVerifiedAt
                        ? new Date(selectedOrder.paymentVerifiedAt).toLocaleString()
                        : '—'}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await verifyOrderPaymentAdmin(
                          selectedOrder.id,
                          'confirm',
                          adminNoteDraft
                        );
                        if (res.whatsappShareUrl) setLastWhatsappShareUrl(res.whatsappShareUrl);
                        notify(`Payment CONFIRMED for ${selectedOrder.orderNumber}.`);
                      }}
                      className="min-h-[44px] bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2 text-xs font-bold uppercase tracking-wider cursor-pointer"
                    >
                      Confirm Payment Received
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await verifyOrderPaymentAdmin(
                          selectedOrder.id,
                          'reject',
                          adminNoteDraft || 'Transaction reference could not be matched.'
                        );
                        if (res.whatsappShareUrl) setLastWhatsappShareUrl(res.whatsappShareUrl);
                        notify(`Payment proof REJECTED for ${selectedOrder.orderNumber}.`);
                      }}
                      className="min-h-[44px] border border-red-300 bg-white text-red-700 hover:bg-red-50 px-4 py-2 text-xs font-bold uppercase tracking-wider cursor-pointer"
                    >
                      Reject Proof / Request Retry
                    </button>
                  </div>
                </div>

                {/* Payment Link, Instructions & Adjustments */}
                <div className="grid md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold uppercase mb-1">
                      Payment Method
                    </label>
                    <select
                      value={paymentMethodDraft}
                      onChange={(e) => setPaymentMethodDraft(e.target.value as PaymentMethodType)}
                      className="w-full min-h-[44px] border border-gray-300 px-3 py-2 text-sm bg-white"
                    >
                      <option value="payoneer_link">Payoneer Link</option>
                      <option value="bank_transfer">Bank Transfer</option>
                      <option value="card_gateway">Card Payment Link</option>
                      <option value="manual_other">Other</option>
                    </select>
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-bold uppercase mb-1">
                      Payoneer / Approved Payment Link (https://)
                    </label>
                    <input
                      type="url"
                      value={paymentLinkDraft}
                      onChange={(e) => setPaymentLinkDraft(e.target.value)}
                      placeholder="https://payoneer.com/..."
                      className="w-full min-h-[44px] border border-gray-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="grid md:grid-cols-3 gap-3">
                  <div className="md:col-span-2">
                    <label className="block text-xs font-bold uppercase mb-1">
                      Payment Instructions (Shown to Customer)
                    </label>
                    <input
                      type="text"
                      value={paymentNotesDraft}
                      onChange={(e) => setPaymentNotesDraft(e.target.value)}
                      placeholder="Invoice verified. Complete payment via link."
                      className="w-full min-h-[44px] border border-gray-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase mb-1">
                      Discount USD
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={discountDraft}
                      onChange={(e) => setDiscountDraft(e.target.value)}
                      className="w-full min-h-[44px] border border-gray-300 px-3 py-2 text-sm font-mono-num"
                    />
                  </div>
                </div>

                <div className="grid md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold uppercase mb-1">
                      Payment Reference Override
                    </label>
                    <input
                      type="text"
                      value={paymentRefDraft}
                      onChange={(e) => setPaymentRefDraft(e.target.value)}
                      placeholder="Transaction reference"
                      className="w-full min-h-[44px] border border-gray-300 px-3 py-2 text-sm font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase mb-1">
                      Internal Admin Notes
                    </label>
                    <input
                      type="text"
                      value={internalNotesDraft}
                      onChange={(e) => setInternalNotesDraft(e.target.value)}
                      placeholder="Factory batch, verification memo..."
                      className="w-full min-h-[44px] border border-gray-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                {/* Quick Shipping Fields */}
                <div className="grid md:grid-cols-4 gap-3 bg-[#F8F9FA] border border-gray-200 p-3.5">
                  <div>
                    <label className="block text-[11px] font-bold uppercase mb-1">Carrier</label>
                    <input
                      type="text"
                      value={carrierDraft}
                      onChange={(e) => setCarrierDraft(e.target.value)}
                      placeholder="DHL / FedEx / UPS"
                      className="w-full min-h-[44px] border border-gray-300 bg-white px-2.5 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase mb-1">Tracking #</label>
                    <input
                      type="text"
                      value={trackingNumDraft}
                      onChange={(e) => setTrackingNumDraft(e.target.value)}
                      placeholder="AWB123456"
                      className="w-full min-h-[44px] border border-gray-300 bg-white px-2.5 py-2 text-xs font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase mb-1">Tracking URL</label>
                    <input
                      type="url"
                      value={trackingUrlDraft}
                      onChange={(e) => setTrackingUrlDraft(e.target.value)}
                      placeholder="https://..."
                      className="w-full min-h-[44px] border border-gray-300 bg-white px-2.5 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase mb-1">Shipping Cost Exp. USD</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={shippingExpenseDraft}
                      onChange={(e) => setShippingExpenseDraft(e.target.value)}
                      className="w-full min-h-[44px] border border-gray-300 bg-white px-2.5 py-2 text-xs font-mono-num"
                    />
                  </div>
                </div>

                {/* Action Note + Save & Refund Controls */}
                <div className="grid md:grid-cols-12 gap-3 items-end">
                  <div className="md:col-span-5">
                    <label className="block text-[11px] font-bold uppercase mb-1">
                      Audit Log Note (Optional)
                    </label>
                    <input
                      type="text"
                      value={adminNoteDraft}
                      onChange={(e) => setAdminNoteDraft(e.target.value)}
                      placeholder="Reason for status/payment/refund action"
                      className="w-full min-h-[44px] border border-gray-300 px-3 py-2 text-xs"
                    />
                  </div>
                  <div className="md:col-span-7 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleSaveOrderDetails(false)}
                      className="min-h-[44px] bg-[#0D0F12] text-white px-4 py-2 text-xs font-bold uppercase tracking-wider cursor-pointer"
                    >
                      Save Changes
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveOrderDetails(true)}
                      className="min-h-[44px] inline-flex items-center gap-1.5 bg-[#1D4ED8] text-white px-4 py-2 text-xs font-bold uppercase tracking-wider cursor-pointer"
                    >
                      <Send size={13} />
                      <span>Save &amp; Email Invoice Link</span>
                    </button>
                    {lastWhatsappShareUrl && (
                      <a
                        href={lastWhatsappShareUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="min-h-[44px] inline-flex items-center gap-1.5 bg-emerald-700 text-white px-4 py-2 text-xs font-bold uppercase tracking-wider"
                      >
                        <MessageCircle size={13} />
                        <span>Send via WhatsApp</span>
                      </a>
                    )}
                  </div>
                </div>

                {/* Refund Recorder */}
                <div className="border-t border-gray-200 pt-3 flex flex-wrap items-end gap-3 text-xs">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-red-700 mb-1">
                      Record Refund Amount (USD)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max={selectedOrder.total}
                      step="0.01"
                      value={refundDraft}
                      onChange={(e) => setRefundDraft(e.target.value)}
                      className="min-h-[44px] border border-red-300 px-3 py-2 text-xs font-mono-num w-36"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const amt = Number(refundDraft) || selectedOrder.total;
                      await issueOrderRefundAdmin(selectedOrder.id, amt, adminNoteDraft);
                      notify(`Refund of ${formatPrice(amt)} recorded on ${selectedOrder.orderNumber}.`);
                      setSelectedOrder(null);
                    }}
                    className="min-h-[44px] border border-red-600 text-red-700 hover:bg-red-50 px-4 py-2 text-xs font-bold uppercase tracking-wider cursor-pointer"
                  >
                    Mark Refunded &amp; Adjust Seller Split
                  </button>
                </div>

                {/* Audit History */}
                {selectedOrder.statusHistory && selectedOrder.statusHistory.length > 0 && (
                  <details className="border-t border-gray-200 pt-3 text-xs">
                    <summary className="cursor-pointer font-bold uppercase text-gray-600">
                      Order Audit Status History ({selectedOrder.statusHistory.length})
                    </summary>
                    <div className="mt-2 space-y-1.5 text-[11px] text-gray-700">
                      {[...selectedOrder.statusHistory].reverse().map((h, i) => (
                        <div key={i} className="flex flex-wrap justify-between gap-2 bg-[#F8F9FA] p-2 border border-gray-100">
                          <span>
                            <strong>{h.orderStatus}</strong> ({h.paymentStatus}) — {h.note || 'Status changed'}{' '}
                            <span className="text-gray-400">by {h.changedByEmail || h.changedByUid}</span>
                          </span>
                          <span className="font-mono-num text-gray-500">
                            {new Date(h.changedAt).toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  </details>
                )}
              </div>
            )}

            {/* Mobile Android Stacked Order Cards */}
            <div className="md:hidden space-y-3">
              {filteredOrders.map((o) => (
                <div key={o.id} className="bg-white border border-gray-200 p-4 space-y-3 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-mono-num text-sm font-bold text-[#0D0F12]">
                        {o.orderNumber}
                      </div>
                      <div className="text-[11px] text-gray-500">
                        {new Date(o.createdAt).toLocaleDateString()} · {o.city}, {o.country}
                      </div>
                    </div>
                    <div className="font-mono-num text-sm font-bold">{formatPrice(o.total)}</div>
                  </div>
                  <div>
                    <div className="font-bold">{o.customerName}</div>
                    <div className="text-gray-500 truncate">{o.customerEmail}</div>
                    {o.paymentReference && (
                      <div className="text-[11px] text-[#1D4ED8] font-mono-num mt-0.5">
                        Ref: {o.paymentReference}
                      </div>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={o.orderStatus}
                      onChange={(e) =>
                        updateOrderAdmin(o.id, {
                          orderStatus: e.target.value as OrderStatus,
                        })
                      }
                      className="min-h-[44px] border border-gray-300 px-2 py-1.5 bg-white font-semibold"
                    >
                      {ADMIN_ORDER_STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                    <select
                      value={o.paymentStatus}
                      onChange={(e) =>
                        updateOrderAdmin(o.id, {
                          paymentStatus: e.target.value as PaymentStatus,
                        })
                      }
                      className="min-h-[44px] border border-gray-300 px-2 py-1.5 bg-white font-semibold"
                    >
                      {[
                        'Awaiting Review',
                        'Awaiting Payment',
                        'Payment Submitted',
                        'Payment Under Review',
                        'Payment Confirmed',
                        'Paid',
                        'Payment Rejected',
                        'Payment Failed',
                        'Refunded',
                      ].map((ps) => (
                        <option key={ps} value={ps}>
                          {ps}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => openOrderEditor(o)}
                      className="flex-1 min-h-[44px] bg-[#0D0F12] text-white px-3 py-2 text-xs font-bold uppercase cursor-pointer"
                    >
                      Review / Verify / Track
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteOrderAdmin(o.id)}
                      className="min-h-[44px] border border-red-300 text-red-600 px-3 py-2 text-xs font-bold uppercase cursor-pointer"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Orders Table */}
            <div className="hidden md:block bg-white border border-gray-200 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F8F9FA] border-b border-gray-200">
                  <tr>
                    <th className="p-3.5 uppercase">Order ID</th>
                    <th className="p-3.5 uppercase">Customer</th>
                    <th className="p-3.5 uppercase">Total</th>
                    <th className="p-3.5 uppercase">Order Status</th>
                    <th className="p-3.5 uppercase">Payment Status</th>
                    <th className="p-3.5 uppercase text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredOrders.map((o) => (
                    <tr key={o.id} className="hover:bg-gray-50">
                      <td className="p-3.5">
                        <div className="font-mono-num font-bold">{o.orderNumber}</div>
                        <div className="text-[11px] text-gray-400">
                          {new Date(o.createdAt).toLocaleDateString()}
                        </div>
                        {o.trackingNumber && (
                          <div className="text-[10px] text-emerald-700 font-mono-num">
                            {o.shippingCarrier || 'AWB'}: {o.trackingNumber}
                          </div>
                        )}
                      </td>
                      <td className="p-3.5">
                        <div className="font-bold">{o.customerName}</div>
                        <div className="text-gray-500">{o.customerEmail}</div>
                        <div className="text-[11px] text-gray-400">
                          {o.city}, {o.country}
                        </div>
                        {o.paymentReference && (
                          <div className="text-[10px] text-[#1D4ED8] font-mono-num">
                            Ref: {o.paymentReference}
                          </div>
                        )}
                      </td>
                      <td className="p-3.5 font-mono-num font-bold">
                        {formatPrice(o.total)}
                      </td>
                      <td className="p-3.5">
                        <select
                          value={o.orderStatus}
                          onChange={(e) =>
                            updateOrderAdmin(o.id, {
                              orderStatus: e.target.value as OrderStatus,
                            })
                          }
                          className="border border-gray-300 px-2 py-1.5 bg-white font-semibold"
                        >
                          {ADMIN_ORDER_STATUS_OPTIONS.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="p-3.5">
                        <select
                          value={o.paymentStatus}
                          onChange={(e) =>
                            updateOrderAdmin(o.id, {
                              paymentStatus: e.target.value as PaymentStatus,
                            })
                          }
                          className="border border-gray-300 px-2 py-1.5 bg-white font-semibold"
                        >
                          {[
                            'Awaiting Review',
                            'Awaiting Payment',
                            'Payment Submitted',
                            'Payment Under Review',
                            'Payment Confirmed',
                            'Paid',
                            'Payment Rejected',
                            'Payment Failed',
                            'Refunded',
                          ].map((ps) => (
                            <option key={ps} value={ps}>
                              {ps}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="p-3.5 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openOrderEditor(o)}
                          className="bg-[#0D0F12] text-white px-3 py-1.5 text-[11px] font-bold uppercase cursor-pointer"
                        >
                          Review / Verify
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteOrderAdmin(o.id)}
                          className="text-red-600 hover:underline px-2 py-1.5 text-[11px] font-bold uppercase cursor-pointer"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* SHIPPING & DISPATCH */}
        {tab === 'shipping' && (
          <div className="space-y-6">
            <div className="bg-white border border-gray-200 p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-extrabold uppercase">
                  International Shipping &amp; Carrier Dispatch
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Assign couriers, AWB tracking numbers, tracking links, and shipping expense costs directly from desktop or Android.
                </p>
              </div>
              <div className="flex flex-wrap gap-2 text-xs font-bold uppercase">
                {[
                  ['awaiting_dispatch', 'Awaiting Dispatch'],
                  ['ready', 'Ready for Shipment'],
                  ['shipped', 'Shipped'],
                  ['delivered', 'Delivered'],
                ].map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() =>
                      setShippingQueueFilter(key as typeof shippingQueueFilter)
                    }
                    className={`min-h-[40px] px-3 py-1.5 border cursor-pointer ${
                      shippingQueueFilter === key
                        ? 'bg-[#0D0F12] text-white border-[#0D0F12]'
                        : 'bg-white text-gray-700 border-gray-300'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {shippingQueueOrders.length === 0 ? (
              <div className="bg-white border border-gray-200 p-8 text-center text-sm text-gray-500">
                No orders currently in this dispatch queue.
              </div>
            ) : (
              <div className="space-y-4">
                {shippingQueueOrders.map((o) => {
                  const edit = dispatchEdits[o.id] || {
                    carrier: o.shippingCarrier || '',
                    trackingNumber: o.trackingNumber || '',
                    trackingUrl: o.trackingUrl || '',
                    shippingExpense: String(o.shippingExpense || 0),
                    shippingNotes: o.shippingNotes || '',
                  };
                  const setEditField = (patch: Partial<typeof edit>) =>
                    setDispatchEdits((prev) => ({
                      ...prev,
                      [o.id]: { ...edit, ...patch },
                    }));
                  return (
                    <div
                      key={o.id}
                      className="bg-white border border-gray-200 p-4 sm:p-5 space-y-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-3">
                        <div>
                          <span className="font-mono-num text-sm font-bold text-[#0D0F12]">
                            {o.orderNumber}
                          </span>
                          <span className="text-gray-500 ml-2">
                            {o.customerName} · {o.address}, {o.city}, {o.country}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 bg-[#F8F9FA] border border-gray-300 font-bold uppercase">
                            {o.orderStatus}
                          </span>
                          <span className="px-2 py-0.5 bg-blue-50 border border-blue-200 font-bold uppercase text-[#1D4ED8]">
                            {o.paymentStatus}
                          </span>
                        </div>
                      </div>

                      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <input
                          type="text"
                          value={edit.carrier}
                          onChange={(e) => setEditField({ carrier: e.target.value })}
                          placeholder="Shipping Carrier (DHL, FedEx, Skynet)"
                          className="min-h-[44px] border border-gray-300 px-3 py-2"
                        />
                        <input
                          type="text"
                          value={edit.trackingNumber}
                          onChange={(e) => setEditField({ trackingNumber: e.target.value })}
                          placeholder="Tracking / AWB Number"
                          className="min-h-[44px] border border-gray-300 px-3 py-2 font-mono-num"
                        />
                        <input
                          type="url"
                          value={edit.trackingUrl}
                          onChange={(e) => setEditField({ trackingUrl: e.target.value })}
                          placeholder="Carrier Tracking URL (https://...)"
                          className="min-h-[44px] border border-gray-300 px-3 py-2"
                        />
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={edit.shippingExpense}
                          onChange={(e) => setEditField({ shippingExpense: e.target.value })}
                          placeholder="Actual Courier Expense USD"
                          className="min-h-[44px] border border-gray-300 px-3 py-2 font-mono-num"
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <input
                          type="text"
                          value={edit.shippingNotes}
                          onChange={(e) => setEditField({ shippingNotes: e.target.value })}
                          placeholder="Dispatch / Customs notes..."
                          className="flex-1 min-w-[220px] min-h-[44px] border border-gray-300 px-3 py-2"
                        />
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={async () => {
                              await updateOrderShippingAdmin(o.id, {
                                shippingCarrier: edit.carrier,
                                trackingNumber: edit.trackingNumber,
                                trackingUrl: edit.trackingUrl,
                                shippingExpense: Number(edit.shippingExpense) || 0,
                                shippingNotes: edit.shippingNotes,
                                orderStatus: 'Shipped',
                                notifyCustomer: true,
                              });
                              notify(`Marked ${o.orderNumber} Shipped & triggered notification.`);
                            }}
                            className="min-h-[44px] bg-[#1D4ED8] text-white px-4 py-2 text-xs font-bold uppercase cursor-pointer"
                          >
                            Save &amp; Mark Shipped
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await updateOrderShippingAdmin(o.id, {
                                shippingCarrier: edit.carrier,
                                trackingNumber: edit.trackingNumber,
                                trackingUrl: edit.trackingUrl,
                                shippingExpense: Number(edit.shippingExpense) || 0,
                                shippingNotes: edit.shippingNotes,
                                orderStatus: 'Delivered',
                                notifyCustomer: true,
                              });
                              notify(`Marked ${o.orderNumber} Delivered.`);
                            }}
                            className="min-h-[44px] bg-emerald-700 text-white px-4 py-2 text-xs font-bold uppercase cursor-pointer"
                          >
                            Mark Delivered
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* MANUFACTURING & WHOLESALE HUB */}
        {tab === 'manufacturing' && <AdminManufacturingHub onNotify={notify} />}

        {/* FINANCIAL DASHBOARD */}
        {tab === 'finance' && <AdminFinancialDashboard onNotify={notify} />}

        {/* SELLERS */}
        {tab === 'sellers' && <AdminSellerControlCenter onNotify={notify} />}

        {/* CUSTOMERS & INQUIRIES */}
        {tab === 'customers' && (
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="bg-white border border-gray-200 p-6">
              <h2 className="font-display text-2xl font-extrabold uppercase mb-4">
                Registered Customers ({customers.length})
              </h2>
              <div className="divide-y divide-gray-100 text-xs">
                {customers.map((c) => (
                  <div key={c.uid} className="py-3">
                    <div className="font-bold text-sm">{c.fullName}</div>
                    <div className="text-gray-500">{c.email}</div>
                    <div className="text-gray-400">
                      {c.city}, {c.country} · {c.phone}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border border-gray-200 p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <h2 className="font-display text-2xl font-extrabold uppercase">
                  Inquiries, Wholesale &amp; Newsletter ({filteredInquiries.length})
                </h2>
                <div className="flex flex-wrap gap-1.5 text-[11px] font-bold uppercase">
                  {(['all', 'wholesale', 'contact', 'newsletter'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setInquiryFilter(f)}
                      className={`px-2.5 py-1 border cursor-pointer ${
                        inquiryFilter === f
                          ? 'bg-[#0D0F12] text-white border-[#0D0F12]'
                          : 'bg-white text-gray-600 border-gray-300 hover:border-[#0D0F12]'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>
              <div className="divide-y divide-gray-100 text-xs max-h-[600px] overflow-y-auto">
                {filteredInquiries.length === 0 ? (
                  <p className="py-6 text-gray-500">No inquiries matching this filter yet.</p>
                ) : (
                  filteredInquiries.map((inq) => (
                    <div key={inq.id} className="py-3 space-y-1">
                      <div className="flex justify-between">
                        <span
                          className={`font-bold uppercase ${
                            inq.type === 'wholesale' ? 'text-[#B45309]' : 'text-[#1D4ED8]'
                          }`}
                        >
                          {inq.type}
                        </span>
                        <span className="text-gray-400">
                          {new Date(inq.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <div className="font-semibold">
                        {inq.name ? `${inq.name} · ` : ''}
                        {inq.email}
                        {inq.country ? ` · ${inq.country}` : ''}
                      </div>
                      {(inq.productType || inq.quantity || inq.sizeRequirements) && (
                        <div className="text-[11px] bg-[#F8F9FA] border border-gray-200 px-2.5 py-1.5 text-gray-700 space-y-0.5">
                          {inq.productType && (
                            <div>
                              <strong>Product:</strong> {inq.productType}{' '}
                              {inq.quantity ? `· Qty: ${inq.quantity}` : ''}
                            </div>
                          )}
                          {inq.sizeRequirements && (
                            <div>
                              <strong>Sizes:</strong> {inq.sizeRequirements}
                            </div>
                          )}
                          {inq.customizationDetails && (
                            <div>
                              <strong>Custom Specs:</strong> {inq.customizationDetails}
                            </div>
                          )}
                        </div>
                      )}
                      {inq.consentMarketing !== undefined && (
                        <div className="text-[10px] text-gray-500 uppercase">
                          Marketing Consent: {inq.consentMarketing ? 'Opted In' : 'Not Opted In'}
                        </div>
                      )}
                      {inq.subject && <div className="font-bold">{inq.subject}</div>}
                      {inq.message && <p className="text-gray-600">{inq.message}</p>}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* SETTINGS */}
        {tab === 'settings' && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await updateMarketplaceSettings(settingsDraft);
              notify('Website settings updated in Firestore.');
            }}
            className="bg-white border border-gray-200 p-6 space-y-6"
          >
            <h2 className="font-display text-2xl font-extrabold uppercase">
              Global Marketplace Configuration
            </h2>

            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase mb-1">
                  Free Shipping Threshold (USD)
                </label>
                <input
                  type="number"
                  value={settingsDraft.freeShippingThreshold}
                  onChange={(e) =>
                    setSettingsDraft({
                      ...settingsDraft,
                      freeShippingThreshold: Number(e.target.value),
                    })
                  }
                  className="w-full border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase mb-1">
                  Standard International Shipping Fee (USD)
                </label>
                <input
                  type="number"
                  value={settingsDraft.standardShippingFee}
                  onChange={(e) =>
                    setSettingsDraft({
                      ...settingsDraft,
                      standardShippingFee: Number(e.target.value),
                    })
                  }
                  className="w-full border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            {/* Country-Specific Shipping Rates */}
            <div className="border border-gray-200 bg-[#F8F9FA] p-4 space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-[#0D0F12]">
                Shipping Fee by Destination Country (USD — Free at ${settingsDraft.freeShippingThreshold}+)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
                {Object.entries(settingsDraft.countryShippingRates || {}).map(
                  ([countryKey, feeVal]) => (
                    <div
                      key={countryKey}
                      className="flex items-center gap-2 bg-white border border-gray-200 p-2"
                    >
                      <span className="font-bold flex-1 truncate">{countryKey}</span>
                      <input
                        type="number"
                        min="0"
                        step="0.5"
                        value={feeVal}
                        onChange={(e) =>
                          setSettingsDraft({
                            ...settingsDraft,
                            countryShippingRates: {
                              ...(settingsDraft.countryShippingRates || {}),
                              [countryKey]: Number(e.target.value),
                            },
                          })
                        }
                        className="w-20 border border-gray-300 px-2 py-1 font-mono-num text-right"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const next = { ...(settingsDraft.countryShippingRates || {}) };
                          delete next[countryKey];
                          setSettingsDraft({ ...settingsDraft, countryShippingRates: next });
                        }}
                        className="text-red-600 px-2 py-1 font-bold uppercase cursor-pointer"
                      >
                        ×
                      </button>
                    </div>
                  )
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={newCountryName}
                  onChange={(e) => setNewCountryName(e.target.value)}
                  placeholder="Country name (e.g. Australia)"
                  className="min-h-[40px] border border-gray-300 bg-white px-3 py-1.5 text-xs"
                />
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  value={newCountryRate}
                  onChange={(e) => setNewCountryRate(e.target.value)}
                  placeholder="Fee USD"
                  className="min-h-[40px] w-28 border border-gray-300 bg-white px-3 py-1.5 text-xs font-mono-num"
                />
                <button
                  type="button"
                  onClick={() => {
                    const cleanName = newCountryName.trim();
                    const feeNum = Number(newCountryRate);
                    if (!cleanName || !Number.isFinite(feeNum) || feeNum < 0) return;
                    setSettingsDraft({
                      ...settingsDraft,
                      countryShippingRates: {
                        ...(settingsDraft.countryShippingRates || {}),
                        [cleanName]: feeNum,
                      },
                    });
                    setNewCountryName('');
                    setNewCountryRate('');
                  }}
                  className="min-h-[40px] bg-[#0D0F12] text-white px-4 py-1.5 text-xs font-bold uppercase cursor-pointer"
                >
                  Add Country Rate
                </button>
              </div>
            </div>

            <div className="grid md:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase mb-1">
                  New Seller Commission (%)
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={settingsDraft.commissionRates.standard}
                  onChange={(e) =>
                    setSettingsDraft({
                      ...settingsDraft,
                      commissionRates: {
                        ...settingsDraft.commissionRates,
                        standard: Number(e.target.value),
                      },
                    })
                  }
                  className="w-full border border-gray-300 px-3 py-2 text-sm font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase mb-1">
                  Standard Seller Commission (%)
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={settingsDraft.commissionRates.seller}
                  onChange={(e) =>
                    setSettingsDraft({
                      ...settingsDraft,
                      commissionRates: {
                        ...settingsDraft.commissionRates,
                        seller: Number(e.target.value),
                      },
                    })
                  }
                  className="w-full border border-gray-300 px-3 py-2 text-sm font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase mb-1">
                  Gold Seller ({GOLD_COMMISSION_RANGE.min}%–{GOLD_COMMISSION_RANGE.max}%)
                </label>
                <input
                  type="number"
                  step="0.5"
                  min={GOLD_COMMISSION_RANGE.min}
                  max={GOLD_COMMISSION_RANGE.max}
                  value={settingsDraft.commissionRates.gold}
                  onChange={(e) =>
                    setSettingsDraft({
                      ...settingsDraft,
                      commissionRates: {
                        ...settingsDraft.commissionRates,
                        gold: clampGoldCommissionRate(Number(e.target.value)),
                      },
                    })
                  }
                  className="w-full border border-gray-300 px-3 py-2 text-sm font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase mb-1">
                  Seller Product Approval Policy
                </label>
                <select
                  value={settingsDraft.productApprovalPolicy || 'admin_review'}
                  onChange={(e) =>
                    setSettingsDraft({
                      ...settingsDraft,
                      productApprovalPolicy: e.target.value as
                        | 'admin_review'
                        | 'auto_approve_active',
                    })
                  }
                  className="w-full border border-gray-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="admin_review">Admin Review Required</option>
                  <option value="auto_approve_active">Auto-Approve Active Sellers</option>
                </select>
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase mb-1">
                  Top Announcement Banner
                </label>
                <input
                  type="text"
                  value={settingsDraft.promoBannerText}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, promoBannerText: e.target.value })
                  }
                  className="w-full border border-gray-300 px-3 py-2 text-sm"
                />
                <label className="inline-flex items-center gap-2 text-xs font-semibold mt-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settingsDraft.promoBannerEnabled !== false}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        promoBannerEnabled: e.target.checked,
                      })
                    }
                  />
                  <span>Show Top Announcement Banner Storewide</span>
                </label>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase mb-1">
                  Homepage Hero Headline
                </label>
                <input
                  type="text"
                  value={settingsDraft.heroHeadline}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, heroHeadline: e.target.value })
                  }
                  className="w-full border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase mb-1">
                  Campaign Banner Text (Homepage Strip)
                </label>
                <input
                  type="text"
                  value={settingsDraft.campaignBannerText || ''}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, campaignBannerText: e.target.value })
                  }
                  placeholder="Explore Wholesale Hoodies, Custom Football Kits & Export-Grade Apparel"
                  className="w-full border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase mb-1">
                  Global Marketing Sub-Headline
                </label>
                <input
                  type="text"
                  value={settingsDraft.marketingHeadline || ''}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, marketingHeadline: e.target.value })
                  }
                  className="w-full border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase mb-1">
                  Default SEO Meta Title
                </label>
                <input
                  type="text"
                  value={settingsDraft.seoDefaultTitle || ''}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, seoDefaultTitle: e.target.value })
                  }
                  className="w-full border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase mb-1">
                  Google Search Console Verification Token
                </label>
                <input
                  type="text"
                  value={settingsDraft.googleSearchConsoleVerification || ''}
                  onChange={(e) =>
                    setSettingsDraft({
                      ...settingsDraft,
                      googleSearchConsoleVerification: e.target.value,
                    })
                  }
                  placeholder="Paste content token from Google Search Console HTML tag"
                  className="w-full border border-gray-300 px-3 py-2 text-sm font-mono-num"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase mb-1">
                Default SEO Meta Description
              </label>
              <textarea
                rows={2}
                value={settingsDraft.seoDefaultDescription || ''}
                onChange={(e) =>
                  setSettingsDraft({ ...settingsDraft, seoDefaultDescription: e.target.value })
                }
                className="w-full border border-gray-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="grid md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase mb-1">Support Email</label>
                <input
                  type="email"
                  value={settingsDraft.supportEmail}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, supportEmail: e.target.value })
                  }
                  className="w-full border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase mb-1">
                  Support WhatsApp
                </label>
                <input
                  type="text"
                  value={settingsDraft.supportWhatsapp}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, supportWhatsapp: e.target.value })
                  }
                  className="w-full border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase mb-1">
                  GA4 Measurement ID
                </label>
                <input
                  type="text"
                  value={settingsDraft.analyticsMeasurementId}
                  onChange={(e) =>
                    setSettingsDraft({
                      ...settingsDraft,
                      analyticsMeasurementId: e.target.value,
                    })
                  }
                  placeholder="G-XXXXXXXXXX"
                  className="w-full border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider mb-2">
                Homepage Sales &amp; Showcase Section Visibility
              </h3>
              <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
                {(
                  [
                    ['featured', 'Featured Products'],
                    ['goldSellers', 'Gold Seller Showcase'],
                    ['trending', 'Trending Products'],
                    ['newArrivals', 'New Arrivals'],
                    ['bestSellers', 'Best Sellers'],
                    ['sportswear', 'Team Sportswear'],
                    ['wholesale', 'Wholesale & OEM'],
                    ['specialOffers', 'Special Offers / Sale'],
                    ['customManufacturing', 'Custom Manufacturing'],
                    ['internationalShipping', 'International Shipping'],
                  ] as Array<[keyof HomepageSectionConfig, string]>
                ).map(([key, label]) => {
                  const sectionsState = {
                    ...DEFAULT_MARKETPLACE_SETTINGS.homepageSections!,
                    ...(settingsDraft.homepageSections || {}),
                  };
                  return (
                    <label
                      key={key}
                      className="flex items-center gap-2 border border-gray-200 px-3 py-2 bg-[#F8F9FA] cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={sectionsState[key]}
                        onChange={(e) =>
                          setSettingsDraft({
                            ...settingsDraft,
                            homepageSections: {
                              ...sectionsState,
                              [key]: e.target.checked,
                            },
                          })
                        }
                      />
                      <span className="font-semibold">{label}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider mb-2">
                Verified Social Media Profiles (Leave empty to hide)
              </h3>
              <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
                {(
                  [
                    ['facebook', 'Facebook URL'],
                    ['instagram', 'Instagram URL'],
                    ['tiktok', 'TikTok URL'],
                    ['youtube', 'YouTube URL'],
                    ['pinterest', 'Pinterest URL'],
                  ] as Array<[keyof SocialLinksConfig, string]>
                ).map(([key, label]) => {
                  const socialState = {
                    ...DEFAULT_MARKETPLACE_SETTINGS.socialLinks!,
                    ...(settingsDraft.socialLinks || {}),
                  };
                  return (
                    <div key={key}>
                      <label className="block text-[11px] font-bold uppercase text-gray-500 mb-1">
                        {label}
                      </label>
                      <input
                        type="url"
                        value={socialState[key] || ''}
                        onChange={(e) =>
                          setSettingsDraft({
                            ...settingsDraft,
                            socialLinks: {
                              ...socialState,
                              [key]: e.target.value,
                            },
                          })
                        }
                        placeholder="https://..."
                        className="w-full border border-gray-300 px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider mb-2">
                Configured Currencies
              </h3>
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {settingsDraft.currencies.map((cur, idx) => (
                  <div key={cur.code} className="border border-gray-200 p-3 text-xs space-y-2">
                    <div className="flex items-center justify-between font-bold">
                      <span>
                        {cur.code} ({cur.symbol.trim()})
                      </span>
                      <input
                        type="checkbox"
                        checked={cur.enabled}
                        onChange={(e) => {
                          const next = [...settingsDraft.currencies];
                          next[idx] = { ...cur, enabled: e.target.checked };
                          setSettingsDraft({ ...settingsDraft, currencies: next });
                        }}
                      />
                    </div>
                    <input
                      type="number"
                      step="0.01"
                      value={cur.rate}
                      onChange={(e) => {
                        const next = [...settingsDraft.currencies];
                        next[idx] = { ...cur, rate: Number(e.target.value) };
                        setSettingsDraft({ ...settingsDraft, currencies: next });
                      }}
                      className="w-full border border-gray-300 px-2 py-1 font-mono-num"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-[#F8F9FA] border border-gray-200 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
                    <Globe size={14} className="text-[#1D4ED8]" />
                    <span>Google Search Console, GA4 &amp; Merchant Center Feed Readiness</span>
                  </div>
                  <p className="text-[11px] text-gray-600 mt-1">
                    Sitemap: <code>https://www.wlordmarket.com/sitemap.xml</code> · Robots:{' '}
                    <code>https://www.wlordmarket.com/robots.txt</code>. Export your Google Merchant
                    Center RSS 2.0 XML product feed directly from active catalog products below.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const visibleProducts = products.filter((p) =>
                      isProductPubliclyVisible(p, sellers)
                    );
                    const xml = buildGoogleMerchantXmlFeed(visibleProducts);
                    triggerTextDownload('wlordmarket-google-merchant.xml', xml);
                    notify(
                      `Exported Google Merchant XML feed for ${visibleProducts.length} active approved listings.`
                    );
                  }}
                  className="inline-flex items-center gap-1.5 bg-[#0D0F12] hover:bg-[#1D4ED8] text-white px-4 py-2 text-xs font-bold uppercase tracking-wider cursor-pointer"
                >
                  <Download size={13} />
                  <span>Download Google Merchant Feed (.xml)</span>
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="bg-[#0D0F12] hover:bg-[#1D4ED8] text-white px-6 py-3 text-xs font-bold uppercase tracking-widest cursor-pointer"
            >
              Save Marketplace Settings
            </button>
          </form>
        )}

        {/* ANALYTICS */}
        {tab === 'analytics' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              <div className="bg-white border border-gray-200 p-5">
                <div className="text-[11px] font-bold uppercase text-gray-500 mb-1">
                  Page Views
                </div>
                <div className="font-mono-num text-2xl font-bold">{funnelStats.pageViews}</div>
              </div>
              <div className="bg-white border border-gray-200 p-5">
                <div className="text-[11px] font-bold uppercase text-gray-500 mb-1">
                  Product Views
                </div>
                <div className="font-mono-num text-2xl font-bold">{funnelStats.productViews}</div>
              </div>
              <div className="bg-white border border-gray-200 p-5">
                <div className="text-[11px] font-bold uppercase text-gray-500 mb-1">
                  Add To Cart
                </div>
                <div className="font-mono-num text-2xl font-bold">{funnelStats.addToCart}</div>
              </div>
              <div className="bg-white border border-gray-200 p-5">
                <div className="text-[11px] font-bold uppercase text-gray-500 mb-1">
                  Checkout Start
                </div>
                <div className="font-mono-num text-2xl font-bold">{funnelStats.checkoutStarts}</div>
              </div>
              <div className="bg-white border border-gray-200 p-5">
                <div className="text-[11px] font-bold uppercase text-gray-500 mb-1">
                  Completed / Paid
                </div>
                <div className="font-mono-num text-2xl font-bold text-emerald-700">
                  {funnelStats.orderCompletes} / {funnelStats.paidOrders}
                </div>
              </div>
              <div className="bg-white border border-gray-200 p-5">
                <div className="text-[11px] font-bold uppercase text-gray-500 mb-1">
                  Conversion Rate
                </div>
                <div className="font-mono-num text-2xl font-bold text-[#1D4ED8] flex items-center gap-1">
                  <TrendingUp size={18} />
                  <span>{funnelStats.conversionRate}%</span>
                </div>
              </div>
            </div>

            <div className="grid lg:grid-cols-2 gap-6">
              <div className="bg-white border border-gray-200 p-6">
                <h3 className="font-display text-2xl font-extrabold uppercase mb-4">
                  Top Viewed Catalog Listings (Real Telemetry)
                </h3>
                {productViewCounts.size === 0 ? (
                  <p className="text-sm text-gray-500">
                    No real-time product views recorded in the current telemetry log yet.
                  </p>
                ) : (
                  <div className="divide-y divide-gray-100 text-xs">
                    {Array.from(productViewCounts.entries())
                      .sort((a, b) => b[1] - a[1])
                      .slice(0, 15)
                      .map(([pid, views]) => {
                        const prod = products.find((p) => p.id === pid);
                        return (
                          <div key={pid} className="py-2.5 flex justify-between">
                            <span className="font-bold">{prod?.name || pid}</span>
                            <span className="font-mono-num font-bold text-[#1D4ED8]">
                              {views} views
                            </span>
                          </div>
                        );
                      })}
                  </div>
                )}
              </div>

              <div className="bg-white border border-gray-200 p-6">
                <h3 className="font-display text-2xl font-extrabold uppercase mb-4">
                  Traffic Sources &amp; UTM Attribution
                </h3>
                {trafficSources.length === 0 ? (
                  <p className="text-sm text-gray-500">
                    No UTM campaign or referrer events recorded yet. Share campaign links with{' '}
                    <code>?utm_source=...</code> to track attribution.
                  </p>
                ) : (
                  <div className="divide-y divide-gray-100 text-xs">
                    {trafficSources.slice(0, 15).map((src) => (
                      <div key={src.source} className="py-2.5 flex justify-between items-center">
                        <span className="font-semibold truncate max-w-[260px]">{src.source}</span>
                        <span className="font-mono-num text-gray-600">
                          {src.events} events ·{' '}
                          <strong className="text-emerald-700">{src.conversions} orders</strong>
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* BACKUP & RECOVERY */}
        {tab === 'backup' && (
          <div className="space-y-6">
            {backupError && (
              <div className="bg-red-50 border border-red-300 text-red-900 px-4 py-3 text-xs font-semibold flex items-start gap-2">
                <AlertTriangle size={16} className="shrink-0 mt-0.5" />
                <span>{backupError}</span>
              </div>
            )}

            {/* Live Database Export & Safe Env Checklist */}
            <div className="grid lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 bg-white border border-gray-200 p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-widest text-[#1D4ED8]">
                      Firestore Disaster Recovery
                    </span>
                    <h2 className="font-display text-2xl font-extrabold uppercase">
                      Live Database Backup Export
                    </h2>
                  </div>
                  <span className="text-[11px] font-mono-num bg-gray-100 border border-gray-200 px-2.5 py-1 text-gray-700">
                    Admin: {user?.email}
                  </span>
                </div>

                <p className="text-xs text-gray-600 leading-relaxed">
                  Source code ZIP archives do not contain live Firestore database records. Use this tool to export every live Firestore collection—including products, sellers, private seller contacts, orders, tracking hashes, commissions, payouts, customers, reviews, inquiries, and active settings—into a verified JSON backup file.
                </p>

                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    disabled={isExportingBackup}
                    onClick={async () => {
                      setBackupError('');
                      setIsExportingBackup(true);
                      try {
                        const backup = await exportFullFirestoreBackup({
                          currentSettings: settings,
                        });
                        const jsonText = JSON.stringify(backup, null, 2);
                        const verifyRes = verifyBackupArchive(jsonText);
                        if (!verifyRes.valid) {
                          setBackupError(
                            `Export completed with verification warnings: ${verifyRes.errors.join(' ')}`
                          );
                        }
                        const dateSlug = backup.createdAt.slice(0, 10);
                        const timeSlug = backup.createdAt.slice(11, 16).replace(':', '');
                        const filename = `W_LORD_MARKET_DB_Backup_${dateSlug}_${timeSlug}.json`;
                        triggerJsonDownload(filename, jsonText);
                        setLastDbBackup(backup);

                        const historyItem: DbBackupHistoryItem = {
                          name: backup.backupName,
                          createdAt: backup.createdAt,
                          totalRecords: verifyRes.summary?.totalRecords || 0,
                          productsCount: backup.counts.products,
                          ordersCount: backup.counts.orders,
                          sellersCount: backup.counts.sellers,
                        };
                        const nextHistory = [historyItem, ...dbBackupHistory].slice(0, 10);
                        setDbBackupHistory(nextHistory);
                        try {
                          localStorage.setItem(DB_BACKUP_HISTORY_KEY, JSON.stringify(nextHistory));
                        } catch {
                          // Ignore localStorage quota limits
                        }
                        notify(`Exported verified live database backup: ${filename}`);
                      } catch (err) {
                        setBackupError(
                          err instanceof Error ? err.message : 'Failed to export Firestore database.'
                        );
                      } finally {
                        setIsExportingBackup(false);
                      }
                    }}
                    className="inline-flex items-center gap-2 bg-[#0D0F12] hover:bg-[#1D4ED8] text-white px-5 py-3 text-xs font-bold uppercase tracking-widest cursor-pointer disabled:opacity-50"
                  >
                    <Download size={15} />
                    <span>
                      {isExportingBackup
                        ? 'Exporting Live Firestore...'
                        : 'Export Full Live Firestore Database (.json)'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const md = generateSafeEnvChecklistTemplate(settings);
                      triggerTextDownload('W_LORD_MARKET_ENV_CHECKLIST.md', md);
                      notify('Downloaded safe environment checklist template (no private secrets).');
                    }}
                    className="inline-flex items-center gap-2 border border-gray-300 hover:border-[#0D0F12] text-[#0D0F12] px-4 py-3 text-xs font-bold uppercase tracking-wider cursor-pointer"
                  >
                    <FileCheck2 size={15} />
                    <span>Download Env Checklist (.md)</span>
                  </button>
                </div>

                {lastDbBackup && (
                  <div className="border-t border-gray-200 pt-4 space-y-3">
                    <div className="text-xs font-bold uppercase text-emerald-700 flex items-center gap-1.5">
                      <Check size={14} />
                      <span>Last Export Snapshot ({lastDbBackup.createdAt.slice(0, 19).replace('T', ' ')} UTC)</span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                      {[
                        ['Products (Cloud)', lastDbBackup.counts.products],
                        ['Sellers', lastDbBackup.counts.sellers],
                        ['Private Contacts', lastDbBackup.counts.sellerPrivateContacts],
                        ['Orders', lastDbBackup.counts.orders],
                        ['Seller Orders', lastDbBackup.counts.sellerOrders],
                        ['Payouts', lastDbBackup.counts.sellerPayouts],
                        ['Customers', lastDbBackup.counts.customers],
                        ['Reviews & Inquiries', lastDbBackup.counts.reviews + lastDbBackup.counts.inquiries],
                      ].map(([label, val]) => (
                        <div key={String(label)} className="bg-[#F8F9FA] border border-gray-200 p-2.5">
                          <div className="text-[10px] uppercase text-gray-500 font-semibold">{label}</div>
                          <div className="font-mono-num text-base font-bold text-[#0D0F12]">{val}</div>
                        </div>
                      ))}
                    </div>
                    {lastDbBackup.warnings.length > 0 && (
                      <div className="bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 space-y-1">
                        {lastDbBackup.warnings.map((w, idx) => (
                          <p key={idx}>• {w}</p>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Safe Deployment & Recovery Reference */}
              <div className="lg:col-span-5 bg-white border border-gray-200 p-6 space-y-4">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-widest text-[#1D4ED8]">
                    Hosting &amp; CLI Recovery
                  </span>
                  <h2 className="font-display text-2xl font-extrabold uppercase">
                    Cloudflare, Vercel &amp; Source ZIP
                  </h2>
                </div>

                <div className="bg-[#0D0F12] text-gray-100 p-3.5 text-xs font-mono-num space-y-1">
                  <div className="text-[#60A5FA] uppercase text-[10px] font-bold">
                    Create &amp; Verify Non-Overwriting Source ZIP
                  </div>
                  <div>npm run backup</div>
                  <div>npm run backup:verify</div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="border border-gray-200 p-3 space-y-1">
                    <div className="font-bold uppercase text-[#0D0F12]">Cloudflare Pages</div>
                    <p className="text-gray-600">Branch: <span className="font-mono-num font-semibold">main</span></p>
                    <p className="text-gray-600">Root: <span className="font-mono-num font-semibold">/</span></p>
                    <p className="text-gray-600">Build: <span className="font-mono-num font-semibold">npm run build</span></p>
                    <p className="text-gray-600">Output: <span className="font-mono-num font-semibold">dist</span></p>
                    <p className="text-[11px] text-gray-500">SPA: public/_redirects included</p>
                  </div>
                  <div className="border border-gray-200 p-3 space-y-1">
                    <div className="font-bold uppercase text-[#0D0F12]">Vercel</div>
                    <p className="text-gray-600">Branch: <span className="font-mono-num font-semibold">main</span></p>
                    <p className="text-gray-600">Root: <span className="font-mono-num font-semibold">./</span></p>
                    <p className="text-gray-600">Build: <span className="font-mono-num font-semibold">npm run build</span></p>
                    <p className="text-gray-600">Output: <span className="font-mono-num font-semibold">dist</span></p>
                    <p className="text-[11px] text-gray-500">SPA: vercel.json included</p>
                  </div>
                </div>

                <p className="text-[11px] text-gray-600 leading-relaxed">
                  See <span className="font-mono-num font-semibold">W_LORD_MARKET_RECOVERY_GUIDE.md</span> for step-by-step Android phone instructions (GitHub upload, Cloudflare/Vercel setup, <span className="font-semibold">wlordmarket.com</span> domain linking, and Firebase Auth domain allowlisting).
                </p>
              </div>
            </div>

            {/* Verify & Guarded Non-Destructive Restore */}
            <div className="bg-white border border-gray-200 p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-widest text-[#B45309]">
                    Explicit Admin Confirmation Required
                  </span>
                  <h2 className="font-display text-2xl font-extrabold uppercase">
                    Verify &amp; Restore Database Backup (.json)
                  </h2>
                </div>
                <label className="inline-flex items-center gap-2 bg-[#1D4ED8] hover:bg-blue-700 text-white px-4 py-2.5 text-xs font-bold uppercase tracking-wider cursor-pointer">
                  <Upload size={14} />
                  <span>Select Backup JSON File</span>
                  <input
                    type="file"
                    accept=".json,application/json"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setBackupError('');
                      setLastRestoreReport(null);
                      setRestoreAcknowledged(false);
                      setRestoreConfirmInput('');
                      setVerifyFileName(file.name);
                      try {
                        const text = await file.text();
                        const report = verifyBackupArchive(text);
                        setVerificationReport(report);
                      } catch (err) {
                        setVerificationReport(null);
                        setBackupError(
                          err instanceof Error ? err.message : 'Unable to read selected backup file.'
                        );
                      }
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>

              {!verificationReport && (
                <p className="text-xs text-gray-600">
                  Upload any exported <span className="font-mono-num">W_LORD_MARKET_DB_Backup_*.json</span> file to validate schema integrity, scan for leaked credentials, and preview exact collection counts before restoring. Restores merge safely without wiping existing unrelated live records.
                </p>
              )}

              {verificationReport && (
                <div className="space-y-4 border-t border-gray-200 pt-4">
                  <div
                    className={`p-4 border text-xs flex flex-wrap items-center justify-between gap-2 ${
                      verificationReport.valid
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                        : 'bg-red-50 border-red-300 text-red-900'
                    }`}
                  >
                    <div className="font-bold uppercase tracking-wider flex items-center gap-2">
                      {verificationReport.valid ? <Check size={16} /> : <AlertTriangle size={16} />}
                      <span>
                        {verifyFileName} — {verificationReport.valid ? 'VERIFIED SAFE TO RESTORE' : 'VERIFICATION FAILED'}
                      </span>
                    </div>
                    <div className="font-mono-num">
                      Secret Scan:{' '}
                      {verificationReport.secretFindings.length === 0
                        ? 'CLEAN'
                        : `FLAGGED (${verificationReport.secretFindings.join(', ')})`}
                    </div>
                  </div>

                  {verificationReport.errors.length > 0 && (
                    <div className="bg-red-50 border border-red-200 p-3 text-xs text-red-900 space-y-1">
                      {verificationReport.errors.map((err, i) => (
                        <p key={i}>• {err}</p>
                      ))}
                    </div>
                  )}

                  {verificationReport.warnings.length > 0 && (
                    <div className="bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 space-y-1">
                      {verificationReport.warnings.map((w, i) => (
                        <p key={i}>• {w}</p>
                      ))}
                    </div>
                  )}

                  {verificationReport.summary && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 text-xs">
                      {[
                        ['Total Records', verificationReport.summary.totalRecords],
                        ['Products', verificationReport.summary.productsCount],
                        ['Sellers', verificationReport.summary.sellersCount],
                        ['Priv. Contacts', verificationReport.summary.sellerPrivateCount],
                        ['Orders', verificationReport.summary.ordersCount],
                        ['Customers', verificationReport.summary.customersCount],
                        ['Reviews', verificationReport.summary.reviewsCount],
                        ['Inquiries', verificationReport.summary.inquiriesCount],
                      ].map(([lbl, num]) => (
                        <div key={String(lbl)} className="bg-[#F8F9FA] border border-gray-200 p-2.5">
                          <div className="text-[10px] uppercase text-gray-500 font-semibold">{lbl}</div>
                          <div className="font-mono-num text-base font-bold">{num}</div>
                        </div>
                      ))}
                    </div>
                  )}

                  {verificationReport.valid && verificationReport.parsedArchive && (
                    <div className="bg-[#F8F9FA] border border-gray-300 p-4 space-y-3">
                      <label className="flex items-start gap-2.5 text-xs text-gray-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={restoreAcknowledged}
                          onChange={(e) => setRestoreAcknowledged(e.target.checked)}
                          className="mt-0.5"
                        />
                        <span>
                          I have inspected the backup summary above and confirm I want to merge these verified records into live Firestore. Unrelated newer live records will not be deleted.
                        </span>
                      </label>

                      <label className="flex items-center gap-2.5 text-xs text-gray-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={restoreIncludeAnalytics}
                          onChange={(e) => setRestoreIncludeAnalytics(e.target.checked)}
                        />
                        <span>
                          Include historical analytics telemetry ({verificationReport.summary?.analyticsCount || 0} events, skips duplicates)
                        </span>
                      </label>

                      <div className="grid sm:grid-cols-12 gap-3 items-end">
                        <div className="sm:col-span-7">
                          <label className="block text-[11px] font-bold uppercase text-gray-700 mb-1">
                            Type <span className="font-mono-num text-[#0D0F12]">{RESTORE_CONFIRMATION_PHRASE}</span> to confirm:
                          </label>
                          <input
                            type="text"
                            value={restoreConfirmInput}
                            onChange={(e) => setRestoreConfirmInput(e.target.value)}
                            placeholder={RESTORE_CONFIRMATION_PHRASE}
                            className="w-full bg-white border border-gray-300 px-3 py-2 text-xs font-mono-num"
                          />
                        </div>
                        <div className="sm:col-span-5">
                          <button
                            type="button"
                            disabled={
                              isRestoringBackup ||
                              !restoreAcknowledged ||
                              restoreConfirmInput.trim() !== RESTORE_CONFIRMATION_PHRASE
                            }
                            onClick={async () => {
                              if (!verificationReport.parsedArchive) return;
                              setBackupError('');
                              setIsRestoringBackup(true);
                              try {
                                const report = await restoreBackupToFirestore(
                                  verificationReport.parsedArchive,
                                  {
                                    confirmationPhrase: restoreConfirmInput,
                                    includeAnalytics: restoreIncludeAnalytics,
                                  }
                                );
                                setLastRestoreReport(report);
                                setRestoreAcknowledged(false);
                                setRestoreConfirmInput('');
                                notify('Verified backup safely restored into Cloud Firestore.');
                              } catch (err) {
                                setBackupError(
                                  err instanceof Error ? err.message : 'Database restore failed.'
                                );
                              } finally {
                                setIsRestoringBackup(false);
                              }
                            }}
                            className="w-full inline-flex items-center justify-center gap-2 bg-[#B45309] hover:bg-[#92400E] text-white px-4 py-2.5 text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            <RotateCcw size={14} />
                            <span>
                              {isRestoringBackup
                                ? 'Restoring to Firestore...'
                                : 'Execute Safe Firestore Restore'}
                            </span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {lastRestoreReport && (
                    <div className="bg-emerald-50 border border-emerald-300 p-4 text-xs text-emerald-950 space-y-2">
                      <div className="font-bold uppercase">
                        Restore Complete ({lastRestoreReport.restoredAt.slice(0, 19).replace('T', ' ')} UTC)
                      </div>
                      <p>
                        Restored {lastRestoreReport.restoredCounts.products} products,{' '}
                        {lastRestoreReport.restoredCounts.sellers} sellers,{' '}
                        {lastRestoreReport.restoredCounts.sellerPrivateContacts} seller private contacts,{' '}
                        {lastRestoreReport.restoredCounts.orders} orders,{' '}
                        {lastRestoreReport.restoredCounts.orderTracking} tracking records,{' '}
                        {lastRestoreReport.restoredCounts.sellerOrders} seller splits,{' '}
                        {lastRestoreReport.restoredCounts.sellerPayouts} payouts,{' '}
                        {lastRestoreReport.restoredCounts.customers} customer profiles,{' '}
                        {lastRestoreReport.restoredCounts.reviews} reviews,{' '}
                        {lastRestoreReport.restoredCounts.inquiries} new inquiries, and marketplace settings.
                      </p>
                      {lastRestoreReport.warnings.map((w, idx) => (
                        <p key={idx} className="text-emerald-800">• {w}</p>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Backup Version History Ledger */}
            <div className="grid lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 bg-white border border-gray-200 p-6 space-y-3">
                <h3 className="font-display text-2xl font-extrabold uppercase">
                  Source Code Backup Version Registry
                </h3>
                {sourceBackupVersions.length === 0 ? (
                  <p className="text-xs text-gray-500">
                    No source ZIP builds recorded yet in BACKUP_VERSIONS.json. Run{' '}
                    <span className="font-mono-num font-bold">npm run backup &amp;&amp; npm run backup:verify</span>.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {[...sourceBackupVersions].reverse().map((v) => (
                      <div key={v.backupLabel} className="border border-gray-200 p-3.5 text-xs space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-sm text-[#0D0F12]">{v.backupLabel}</span>
                          <span
                            className={`px-2 py-0.5 text-[10px] font-bold uppercase ${
                              v.buildStatus === 'Verified Passed'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {v.buildStatus}
                          </span>
                        </div>
                        <div className="text-gray-600 font-mono-num text-[11px] break-all">
                          Archive: {v.archiveFile} ({v.fileCount} files · {(v.zipSizeBytes / 1024).toFixed(1)} KB)
                        </div>
                        <div className="grid sm:grid-cols-2 gap-1 text-[11px] text-gray-600">
                          <div>Date: {v.createdAt.slice(0, 19).replace('T', ' ')} UTC</div>
                          <div>Version: {v.projectVersion} · Git: {v.gitCommitId}</div>
                        </div>
                        <div className="text-gray-700">{v.changesIncluded}</div>
                        <div className="font-mono-num text-[10px] text-gray-500 break-all">
                          SHA-256: {v.sha256}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="lg:col-span-5 bg-white border border-gray-200 p-6 space-y-3">
                <h3 className="font-display text-2xl font-extrabold uppercase">
                  Recent Live DB Exports (Browser Log)
                </h3>
                {dbBackupHistory.length === 0 ? (
                  <p className="text-xs text-gray-500">
                    Click &quot;Export Full Live Firestore Database (.json)&quot; to create and log your first live database snapshot.
                  </p>
                ) : (
                  <div className="divide-y divide-gray-100 text-xs">
                    {dbBackupHistory.map((item, idx) => (
                      <div key={`${item.createdAt}-${idx}`} className="py-2.5 space-y-0.5">
                        <div className="font-bold text-[#0D0F12]">{item.name}</div>
                        <div className="text-[11px] text-gray-500 font-mono-num">
                          {item.createdAt.slice(0, 19).replace('T', ' ')} UTC · {item.totalRecords} records
                        </div>
                        <div className="text-[11px] text-gray-600">
                          {item.productsCount} products · {item.sellersCount} sellers · {item.ordersCount} orders
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Admin;
