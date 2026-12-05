import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Check,
  DollarSign,
  Eye,
  FileCheck2,
  Package,
  RotateCcw,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  clampCommissionRate,
  clampGoldCommissionRate,
  getSellerTierLabel,
  GOLD_COMMISSION_RANGE,
  isSellerInactive2Months,
} from '../services/commissionUtils';
import {
  resolveSellerVerificationLevel,
  SELLER_VERIFICATION_LEVELS,
} from '../services/securityUtils';
import {
  Seller,
  SellerPrivate,
  SellerStatus,
  SellerTier,
  SellerVerificationLevel,
  SupportTicketStatus,
} from '../types/marketplace';
import ProductImage from './ProductImage';

interface AdminSellerControlCenterProps {
  onNotify: (message: string) => void;
}

type SellerSubTab =
  | 'directory'
  | 'product_approvals'
  | 'payouts'
  | 'wholesale_quotes'
  | 'commission_policy'
  | 'audit_log';

export const AdminSellerControlCenter: React.FC<AdminSellerControlCenterProps> = ({
  onNotify,
}) => {
  const {
    sellers,
    products,
    sellerOrders,
    sellerPayouts,
    inquiries,
    adminAuditLogs,
    settings,
    formatPrice,
    getCommissionRateForSeller,
    getSellerFinancials,
    getSellerPrivateContact,
    updateSellerAdmin,
    deleteSellerAdmin,
    approveOrRejectProductAdmin,
    recordSellerPayoutAdmin,
    updateSellerPayoutStatusAdmin,
    updateSellerOrderFinancialAdmin,
    updateMarketplaceSettings,
    replyToInquiryAdmin,
  } = useStore();

  const [subTab, setSubTab] = useState<SellerSubTab>('directory');
  const [statusFilter, setStatusFilter] = useState<
    'all' | SellerStatus | 'inactive_60d'
  >('all');
  const [sellerSearch, setSellerSearch] = useState('');

  // Seller Inspector modal state
  const [inspectedSeller, setInspectedSeller] = useState<Seller | null>(null);
  const [inspectedPrivate, setInspectedPrivate] = useState<SellerPrivate | null>(null);
  const [customRateDraft, setCustomRateDraft] = useState('');
  const [rankDraft, setRankDraft] = useState('50');
  const [verificationLevelDraft, setVerificationLevelDraft] =
    useState<SellerVerificationLevel>('New Seller');
  const [verificationNoteDraft, setVerificationNoteDraft] = useState('');
  const [refundInputs, setRefundInputs] = useState<Record<string, string>>({});

  // Delete confirmation modal state
  const [deleteTarget, setDeleteTarget] = useState<Seller | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');

  // Payout form state
  const [payoutSellerId, setPayoutSellerId] = useState(sellers[0]?.id || '');
  const [payoutAmount, setPayoutAmount] = useState('');
  const [payoutMethod, setPayoutMethod] = useState('Payoneer / Bank Transfer');
  const [payoutRef, setPayoutRef] = useState('');
  const [payoutNote, setPayoutNote] = useState('');
  const [payoutStatusDraft, setPayoutStatusDraft] = useState<'Paid' | 'Pending'>('Paid');

  // Commission & policy form state
  const [newSellerRate, setNewSellerRate] = useState(
    String(settings.commissionRates.standard)
  );
  const [standardSellerRate, setStandardSellerRate] = useState(
    String(settings.commissionRates.seller)
  );
  const [goldSellerRate, setGoldSellerRate] = useState(
    String(settings.commissionRates.gold)
  );
  const [approvalPolicy, setApprovalPolicy] = useState<
    'admin_review' | 'auto_approve_active'
  >(settings.productApprovalPolicy || 'admin_review');

  // Wholesale quote reply state
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const pendingProducts = useMemo(
    () =>
      products.filter(
        (p) => p.approvalStatus === 'pending' || p.approvalStatus === 'rejected'
      ),
    [products]
  );

  const wholesaleInquiries = useMemo(
    () => inquiries.filter((i) => i.type === 'wholesale'),
    [inquiries]
  );

  const filteredSellers = useMemo(() => {
    const q = sellerSearch.trim().toLowerCase();
    return sellers.filter((s) => {
      if (statusFilter === 'inactive_60d') {
        if (!isSellerInactive2Months(s)) return false;
      } else if (statusFilter !== 'all' && s.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        s.shopName.toLowerCase().includes(q) ||
        s.showName.toLowerCase().includes(q) ||
        (s.country || '').toLowerCase().includes(q) ||
        (s.city || '').toLowerCase().includes(q) ||
        (s.businessType || '').toLowerCase().includes(q)
      );
    });
  }, [sellers, statusFilter, sellerSearch]);

  const openInspector = async (seller: Seller) => {
    setInspectedSeller(seller);
    setCustomRateDraft(
      typeof seller.customCommissionRate === 'number'
        ? String(seller.customCommissionRate)
        : ''
    );
    setRankDraft(String(seller.rank || 50));
    setVerificationLevelDraft(resolveSellerVerificationLevel(seller));
    setVerificationNoteDraft('');
    setInspectedPrivate(null);
    const priv = await getSellerPrivateContact(seller.id);
    setInspectedPrivate(priv);
  };

  const handleSaveCommissionPolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    const standard = clampCommissionRate(Number(newSellerRate), 0, 50);
    const sellerRate = clampCommissionRate(Number(standardSellerRate), 0, 50);
    const gold = clampGoldCommissionRate(Number(goldSellerRate));
    setGoldSellerRate(String(gold));
    await updateMarketplaceSettings({
      commissionRates: {
        standard,
        seller: sellerRate,
        gold,
      },
      productApprovalPolicy: approvalPolicy,
    });
    onNotify(
      `Saved marketplace rates (${standard}% / ${sellerRate}% / ${gold}%) and policy (${approvalPolicy}).`
    );
  };

  const handleCreatePayout = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetSeller = sellers.find((s) => s.id === payoutSellerId);
    const amt = Number(payoutAmount);
    if (!targetSeller || !Number.isFinite(amt) || amt <= 0) return;
    await recordSellerPayoutAdmin({
      seller: targetSeller,
      amount: amt,
      method: payoutMethod,
      reference: payoutRef,
      note: payoutNote,
      status: payoutStatusDraft,
    });
    onNotify(
      `Recorded ${payoutStatusDraft} payout of ${formatPrice(amt)} for ${targetSeller.shopName}.`
    );
    setPayoutAmount('');
    setPayoutRef('');
    setPayoutNote('');
  };

  return (
    <div className="space-y-6">
      {/* Summary Header & Sub-Navigation */}
      <div className="bg-white border border-gray-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-extrabold uppercase">
              Global Seller Control Center
            </h2>
            <p className="text-xs text-gray-500">
              Review seller applications, verify product listings, assign New/Standard/Gold tiers, configure commission rates, manage payouts, and monitor inactive stores.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs font-mono-num">
            <span className="border border-amber-300 bg-amber-50 text-amber-900 px-3 py-1.5 font-bold">
              {sellers.filter((s) => s.status === 'pending').length} Pending Sellers
            </span>
            <span className="border border-blue-200 bg-blue-50 text-[#1D4ED8] px-3 py-1.5 font-bold">
              {pendingProducts.filter((p) => p.approvalStatus === 'pending').length} Pending Products
            </span>
            <span className="border border-gray-200 bg-[#F8F9FA] text-gray-800 px-3 py-1.5 font-bold">
              {sellers.filter((s) => isSellerInactive2Months(s)).length} Inactive &gt;60d
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 border-t border-gray-100 pt-3">
          {[
            { id: 'directory', label: `Seller Directory (${sellers.length})` },
            { id: 'product_approvals', label: `Product Approvals (${pendingProducts.length})` },
            { id: 'payouts', label: `Payout Ledger (${sellerPayouts.length})` },
            { id: 'wholesale_quotes', label: `Wholesale Quotes (${wholesaleInquiries.length})` },
            { id: 'commission_policy', label: 'Commission & Policy' },
            { id: 'audit_log', label: `Audit Log (${adminAuditLogs.length})` },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSubTab(item.id as SellerSubTab)}
              className={`min-h-[40px] px-3.5 py-2 text-xs font-bold uppercase tracking-wider border cursor-pointer ${
                subTab === item.id
                  ? 'bg-[#0D0F12] text-white border-[#0D0F12]'
                  : 'bg-white text-gray-700 border-gray-300 hover:border-[#0D0F12]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* SUBTAB 1: SELLER DIRECTORY */}
      {subTab === 'directory' && (
        <div className="space-y-4">
          <div className="bg-white border border-gray-200 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5 text-[11px] font-bold uppercase">
              {(
                [
                  ['all', 'All'],
                  ['pending', 'Pending'],
                  ['active', 'Approved'],
                  ['suspended', 'Suspended'],
                  ['rejected', 'Rejected'],
                  ['inactive_60d', 'Inactive >60d'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStatusFilter(key)}
                  className={`px-3 py-1.5 border cursor-pointer ${
                    statusFilter === key
                      ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                      : 'bg-white text-gray-600 border-gray-300 hover:border-[#0D0F12]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <input
              type="text"
              value={sellerSearch}
              onChange={(e) => setSellerSearch(e.target.value)}
              placeholder="Search seller, country, city..."
              className="border border-gray-300 px-3 py-2 text-xs w-full sm:w-64"
            />
          </div>

          <div className="grid gap-4">
            {filteredSellers.length === 0 ? (
              <div className="bg-white border border-gray-200 p-8 text-center text-sm text-gray-500">
                No sellers match the selected filter.
              </div>
            ) : (
              filteredSellers.map((s) => {
                const fin = getSellerFinancials(s.id);
                const inactive = isSellerInactive2Months(s);
                const rate = getCommissionRateForSeller(s.id);
                const storeProductsCount = products.filter((p) => p.sellerId === s.id).length;

                return (
                  <div
                    key={s.id}
                    className="bg-white border border-gray-200 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-xl font-extrabold uppercase">
                          {s.shopName}
                        </span>
                        <span className="text-xs font-mono-num text-gray-400">
                          /{s.showName}
                        </span>
                        <span
                          className={`px-2 py-0.5 text-[10px] font-bold uppercase ${
                            s.status === 'active'
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : s.status === 'pending'
                              ? 'bg-amber-50 text-amber-800 border border-amber-200'
                              : 'bg-red-50 text-red-700 border border-red-200'
                          }`}
                        >
                          {s.status}
                        </span>
                        <span
                          className={`px-2 py-0.5 text-[10px] font-bold uppercase ${
                            s.isGoldSeller || s.tier === 'gold'
                              ? 'bg-[#0D0F12] text-[#FBBF24]'
                              : 'bg-gray-100 text-gray-700'
                          }`}
                        >
                          {getSellerTierLabel(s.tier)} ({rate}%)
                        </span>
                        <span
                          className={`px-2 py-0.5 text-[10px] font-bold uppercase ${
                            resolveSellerVerificationLevel(s) === 'Verified Seller'
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : 'bg-blue-50 text-[#1D4ED8] border border-blue-200'
                          }`}
                        >
                          {resolveSellerVerificationLevel(s)}
                        </span>
                        {inactive && (
                          <span className="inline-flex items-center gap-1 bg-amber-50 border border-amber-300 text-amber-800 px-2 py-0.5 text-[10px] font-bold uppercase">
                            <AlertTriangle size={11} /> Inactive &gt; 60d
                          </span>
                        )}
                      </div>

                      <div className="text-xs text-gray-600">
                        {s.businessType || 'Seller'} · {s.city}, {s.country} ·{' '}
                        {storeProductsCount} listings · Gross:{' '}
                        <strong className="font-mono-num">{formatPrice(fin.grossSales)}</strong> ·
                        Available Balance:{' '}
                        <strong className="font-mono-num text-emerald-700">
                          {formatPrice(fin.availableBalance)}
                        </strong>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <select
                        value={s.status}
                        onChange={(e) =>
                          updateSellerAdmin(s.id, {
                            status: e.target.value as SellerStatus,
                          })
                        }
                        className="min-h-[38px] border border-gray-300 px-2.5 py-1.5 bg-white font-semibold"
                      >
                        <option value="pending">Pending</option>
                        <option value="active">Approved (Active)</option>
                        <option value="suspended">Suspended</option>
                        <option value="rejected">Rejected</option>
                      </select>

                      <select
                        value={s.tier}
                        onChange={(e) => {
                          const newTier = e.target.value as SellerTier;
                          updateSellerAdmin(s.id, {
                            tier: newTier,
                            isGoldSeller: newTier === 'gold',
                          });
                        }}
                        className="min-h-[38px] border border-gray-300 px-2.5 py-1.5 bg-white font-semibold"
                      >
                        <option value="standard">New Seller</option>
                        <option value="seller">Standard Seller</option>
                        <option value="gold">Gold Seller</option>
                      </select>

                      <button
                        type="button"
                        onClick={() => openInspector(s)}
                        className="min-h-[38px] inline-flex items-center gap-1 bg-[#0D0F12] text-white px-3 py-1.5 font-bold uppercase cursor-pointer"
                      >
                        <Eye size={12} /> Review
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setPayoutSellerId(s.id);
                          setPayoutAmount(String(fin.availableBalance || ''));
                          setSubTab('payouts');
                        }}
                        className="min-h-[38px] inline-flex items-center gap-1 bg-emerald-700 text-white px-3 py-1.5 font-bold uppercase cursor-pointer"
                      >
                        <DollarSign size={12} /> Payout
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setDeleteTarget(s);
                          setDeleteConfirmText('');
                        }}
                        className="min-h-[38px] border border-red-200 text-red-600 px-3 py-1.5 font-bold uppercase cursor-pointer hover:bg-red-50"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* SUBTAB 2: PRODUCT APPROVALS QUEUE */}
      {subTab === 'product_approvals' && (
        <div className="bg-white border border-gray-200 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-xl font-extrabold uppercase">
                Product Review Queue ({pendingProducts.length})
              </h3>
              <p className="text-xs text-gray-500">
                Current policy: <strong>{approvalPolicy === 'admin_review' ? 'Admin Review Required' : 'Auto-Approve Active Sellers'}</strong>. Pending or rejected items are hidden from public buyers.
              </p>
            </div>
          </div>

          {pendingProducts.length === 0 ? (
            <p className="text-sm text-gray-500 py-8">
              All seller product submissions have been reviewed.
            </p>
          ) : (
            <div className="divide-y divide-gray-200">
              {pendingProducts.map((p) => (
                <div
                  key={p.id}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-14 h-16 bg-gray-100 border border-gray-200 shrink-0 overflow-hidden">
                      <ProductImage src={p.image} alt={p.name} />
                    </div>
                    <div className="min-w-0 space-y-0.5 text-xs">
                      <div className="font-bold text-sm text-[#0D0F12] truncate">{p.name}</div>
                      <div className="text-gray-500">
                        Seller: <strong>{p.sellerName || p.sellerId}</strong> · {p.category} ·{' '}
                        {formatPrice(p.price)}
                        {p.wholesalePrice
                          ? ` · Wholesale: ${formatPrice(p.wholesalePrice)} (MOQ ${p.minOrderQty || 1}+)`
                          : ''}
                      </div>
                      <div className="text-[11px] uppercase font-bold text-amber-700">
                        Status: {p.approvalStatus || 'pending'}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs shrink-0">
                    <button
                      type="button"
                      onClick={() => approveOrRejectProductAdmin(p.id, 'approved')}
                      className="min-h-[38px] inline-flex items-center gap-1 bg-emerald-700 text-white px-3.5 py-1.5 font-bold uppercase cursor-pointer"
                    >
                      <Check size={13} /> Approve
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        approveOrRejectProductAdmin(p.id, 'rejected')
                      }
                      className="min-h-[38px] inline-flex items-center gap-1 border border-red-300 text-red-700 px-3.5 py-1.5 font-bold uppercase cursor-pointer hover:bg-red-50"
                    >
                      <X size={13} /> Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 3: PAYOUTS LEDGER */}
      {subTab === 'payouts' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleCreatePayout}
            className="lg:col-span-4 bg-white border border-gray-200 p-5 space-y-3"
          >
            <h3 className="font-display text-xl font-extrabold uppercase">
              Create Seller Payout
            </h3>
            <div>
              <label className="block text-[11px] font-bold uppercase text-gray-500 mb-1">
                Seller
              </label>
              <select
                value={payoutSellerId}
                onChange={(e) => {
                  setPayoutSellerId(e.target.value);
                  const fin = getSellerFinancials(e.target.value);
                  setPayoutAmount(String(fin.availableBalance || ''));
                }}
                className="w-full min-h-[42px] border border-gray-300 px-3 py-2 text-xs bg-white"
              >
                {sellers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.shopName} (Avail: {formatPrice(getSellerFinancials(s.id).availableBalance)})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-bold uppercase text-gray-500 mb-1">
                  Amount (USD) *
                </label>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={payoutAmount}
                  onChange={(e) => setPayoutAmount(e.target.value)}
                  className="w-full min-h-[42px] border border-gray-300 px-3 py-2 text-sm font-mono-num"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-gray-500 mb-1">
                  Initial Status
                </label>
                <select
                  value={payoutStatusDraft}
                  onChange={(e) => setPayoutStatusDraft(e.target.value as 'Paid' | 'Pending')}
                  className="w-full min-h-[42px] border border-gray-300 px-3 py-2 text-xs bg-white"
                >
                  <option value="Paid">Paid</option>
                  <option value="Pending">Pending Approval</option>
                </select>
              </div>
            </div>
            <input
              type="text"
              required
              value={payoutMethod}
              onChange={(e) => setPayoutMethod(e.target.value)}
              placeholder="Method (Payoneer / Wire / IBAN)"
              className="w-full min-h-[42px] border border-gray-300 px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={payoutRef}
              onChange={(e) => setPayoutRef(e.target.value)}
              placeholder="Transaction Reference"
              className="w-full min-h-[42px] border border-gray-300 px-3 py-2 text-xs font-mono-num"
            />
            <input
              type="text"
              value={payoutNote}
              onChange={(e) => setPayoutNote(e.target.value)}
              placeholder="Settlement note"
              className="w-full min-h-[42px] border border-gray-300 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="w-full min-h-[44px] bg-emerald-700 hover:bg-emerald-800 text-white py-2.5 text-xs font-bold uppercase tracking-widest cursor-pointer"
            >
              Record Payout Entry
            </button>
          </form>

          <div className="lg:col-span-8 bg-white border border-gray-200 p-5 space-y-3">
            <h3 className="font-display text-xl font-extrabold uppercase">
              Marketplace Payout Ledger ({sellerPayouts.length})
            </h3>
            {sellerPayouts.length === 0 ? (
              <p className="text-sm text-gray-500 py-6">No payouts recorded yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F8F9FA] border-b border-gray-200">
                    <tr>
                      <th className="p-3 uppercase">Seller</th>
                      <th className="p-3 uppercase">Amount</th>
                      <th className="p-3 uppercase">Method / Ref</th>
                      <th className="p-3 uppercase">Status</th>
                      <th className="p-3 uppercase text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {sellerPayouts.map((pay) => (
                      <tr key={pay.id}>
                        <td className="p-3">
                          <div className="font-bold">{pay.sellerName || pay.sellerId}</div>
                          <div className="text-[11px] text-gray-400">
                            {new Date(pay.createdAt).toLocaleDateString()}
                          </div>
                        </td>
                        <td className="p-3 font-mono-num font-bold">
                          {formatPrice(pay.amount)}
                        </td>
                        <td className="p-3">
                          <div>{pay.method}</div>
                          <div className="text-[11px] font-mono-num text-gray-500">
                            {pay.reference || '—'}
                          </div>
                        </td>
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
                        <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                          {pay.status !== 'Paid' && (
                            <button
                              type="button"
                              onClick={() => updateSellerPayoutStatusAdmin(pay.id, 'Paid')}
                              className="bg-emerald-700 text-white px-2.5 py-1 text-[10px] font-bold uppercase cursor-pointer"
                            >
                              Mark Paid
                            </button>
                          )}
                          {pay.status !== 'Reversed' && (
                            <button
                              type="button"
                              onClick={() => updateSellerPayoutStatusAdmin(pay.id, 'Reversed')}
                              className="border border-red-200 text-red-600 px-2.5 py-1 text-[10px] font-bold uppercase cursor-pointer hover:bg-red-50"
                            >
                              <RotateCcw size={10} className="inline mr-1" />
                              Reverse
                            </button>
                          )}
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

      {/* SUBTAB 4: WHOLESALE QUOTES */}
      {subTab === 'wholesale_quotes' && (
        <div className="bg-white border border-gray-200 p-6 space-y-4">
          <h3 className="font-display text-xl font-extrabold uppercase">
            Wholesale &amp; Custom Manufacturing Inquiries ({wholesaleInquiries.length})
          </h3>
          {wholesaleInquiries.length === 0 ? (
            <p className="text-sm text-gray-500 py-6">No wholesale quote inquiries submitted yet.</p>
          ) : (
            <div className="divide-y divide-gray-200">
              {wholesaleInquiries.map((inq) => (
                <div key={inq.id} className="py-4 space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm text-[#0D0F12]">
                        {inq.name || inq.email}
                      </span>
                      <span className="text-gray-500">{inq.email}</span>
                      {inq.country && (
                        <span className="bg-gray-100 px-2 py-0.5 font-semibold">
                          {inq.country}
                        </span>
                      )}
                      {inq.sellerName && (
                        <span className="bg-blue-50 text-[#1D4ED8] border border-blue-200 px-2 py-0.5 font-bold">
                          Target Seller: {inq.sellerName}
                        </span>
                      )}
                    </div>
                    <span className="text-gray-400">
                      {new Date(inq.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <div className="bg-[#F8F9FA] border border-gray-200 p-3 space-y-1">
                    <div>
                      <strong>Category / Product:</strong> {inq.productType || 'Custom Apparel'} ·{' '}
                      <strong>Qty:</strong> {inq.quantity || 'TBD'}
                    </div>
                    {inq.customizationDetails && (
                      <div>
                        <strong>Customization:</strong> {inq.customizationDetails}
                      </div>
                    )}
                    {inq.message && <p className="text-gray-700">{inq.message}</p>}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <input
                      type="text"
                      value={replyDrafts[inq.id] ?? inq.adminReply ?? ''}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({ ...prev, [inq.id]: e.target.value }))
                      }
                      placeholder="Internal/buyer quote response note..."
                      className="flex-1 min-w-[220px] border border-gray-300 px-3 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        const text = (replyDrafts[inq.id] ?? inq.adminReply ?? '').trim();
                        if (!text) return;
                        await replyToInquiryAdmin(inq.id, {
                          supportStatus: 'resolved' as SupportTicketStatus,
                          adminReply: text,
                        });
                        onNotify(`Recorded wholesale response for ${inq.email}.`);
                      }}
                      className="bg-[#0D0F12] text-white px-3.5 py-1.5 text-[11px] font-bold uppercase cursor-pointer"
                    >
                      Save Quote Reply
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 5: COMMISSION & APPROVAL POLICY */}
      {subTab === 'commission_policy' && (
        <form
          onSubmit={handleSaveCommissionPolicy}
          className="bg-white border border-gray-200 p-6 max-w-3xl space-y-5"
        >
          <div>
            <h3 className="font-display text-2xl font-extrabold uppercase">
              Commission Tiers &amp; Product Approval Policy
            </h3>
            <p className="text-xs text-gray-500">
              Platform fees are applied automatically at checkout order-split creation and can be overridden per seller in the Seller Inspector.
            </p>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase mb-1">
                New Seller Tier (%)
              </label>
              <input
                type="number"
                step="0.5"
                min="0"
                max="50"
                value={newSellerRate}
                onChange={(e) => setNewSellerRate(e.target.value)}
                className="w-full min-h-[44px] border border-gray-300 px-3 py-2 text-sm font-mono-num"
              />
              <span className="text-[11px] text-gray-500">Default starting tier (3%)</span>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase mb-1">
                Standard Seller Tier (%)
              </label>
              <input
                type="number"
                step="0.5"
                min="0"
                max="50"
                value={standardSellerRate}
                onChange={(e) => setStandardSellerRate(e.target.value)}
                className="w-full min-h-[44px] border border-gray-300 px-3 py-2 text-sm font-mono-num"
              />
              <span className="text-[11px] text-gray-500">Standard verified level (4%)</span>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase mb-1">
                Gold Seller Tier ({GOLD_COMMISSION_RANGE.min}%–{GOLD_COMMISSION_RANGE.max}%)
              </label>
              <input
                type="number"
                step="0.5"
                min={GOLD_COMMISSION_RANGE.min}
                max={GOLD_COMMISSION_RANGE.max}
                value={goldSellerRate}
                onChange={(e) => setGoldSellerRate(e.target.value)}
                className="w-full min-h-[44px] border border-gray-300 px-3 py-2 text-sm font-mono-num"
              />
              <span className="text-[11px] text-gray-500">Configurable within 5%–8%</span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase mb-2">
              Seller Product Publishing Policy
            </label>
            <div className="grid sm:grid-cols-2 gap-3 text-xs">
              <label className="border border-gray-200 p-3.5 flex items-start gap-2.5 cursor-pointer bg-[#F8F9FA]">
                <input
                  type="radio"
                  name="approvalPolicy"
                  checked={approvalPolicy === 'admin_review'}
                  onChange={() => setApprovalPolicy('admin_review')}
                  className="mt-0.5"
                />
                <div>
                  <div className="font-bold uppercase text-[#0D0F12]">
                    Admin Review Required (Default)
                  </div>
                  <p className="text-gray-600 mt-0.5">
                    New seller listings remain Pending until approved in Product Approvals.
                  </p>
                </div>
              </label>

              <label className="border border-gray-200 p-3.5 flex items-start gap-2.5 cursor-pointer bg-[#F8F9FA]">
                <input
                  type="radio"
                  name="approvalPolicy"
                  checked={approvalPolicy === 'auto_approve_active'}
                  onChange={() => setApprovalPolicy('auto_approve_active')}
                  className="mt-0.5"
                />
                <div>
                  <div className="font-bold uppercase text-[#0D0F12]">
                    Auto-Approve Active Sellers
                  </div>
                  <p className="text-gray-600 mt-0.5">
                    Approved active storefronts can publish live listings immediately.
                  </p>
                </div>
              </label>
            </div>
          </div>

          <button
            type="submit"
            className="min-h-[44px] bg-[#0D0F12] hover:bg-[#1D4ED8] text-white px-6 py-3 text-xs font-bold uppercase tracking-widest cursor-pointer"
          >
            Save Commission &amp; Policy Settings
          </button>
        </form>
      )}

      {/* SUBTAB 6: ADMIN AUDIT LOG */}
      {subTab === 'audit_log' && (
        <div className="bg-white border border-gray-200 p-6 space-y-3">
          <h3 className="font-display text-xl font-extrabold uppercase">
            Immutable Admin Action Audit Log ({adminAuditLogs.length})
          </h3>
          {adminAuditLogs.length === 0 ? (
            <p className="text-sm text-gray-500 py-6">No admin audit logs recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F8F9FA] border-b border-gray-200">
                  <tr>
                    <th className="p-3 uppercase">Timestamp</th>
                    <th className="p-3 uppercase">Action</th>
                    <th className="p-3 uppercase">Target</th>
                    <th className="p-3 uppercase">Details</th>
                    <th className="p-3 uppercase">Admin</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {adminAuditLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="p-3 font-mono-num whitespace-nowrap">
                        {log.createdAt.slice(0, 19).replace('T', ' ')}
                      </td>
                      <td className="p-3 font-bold uppercase text-[#1D4ED8]">{log.action}</td>
                      <td className="p-3 font-semibold">{log.targetLabel || log.targetId}</td>
                      <td className="p-3 text-gray-600">{log.details || '—'}</td>
                      <td className="p-3 text-gray-500">{log.actorEmail}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* SELLER INSPECTOR MODAL */}
      {inspectedSeller && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white border border-gray-300 max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-gray-200 pb-4">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-widest text-[#1D4ED8]">
                  Seller Verification &amp; Financial Inspector
                </div>
                <h3 className="font-display text-2xl font-extrabold uppercase">
                  {inspectedSeller.shopName}
                </h3>
                <p className="text-xs text-gray-500">
                  {inspectedSeller.fullName} · {inspectedSeller.businessType} ·{' '}
                  {inspectedSeller.city}, {inspectedSeller.country}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectedSeller(null)}
                className="p-2 border border-gray-300 hover:bg-gray-100 cursor-pointer"
                aria-label="Close inspector"
              >
                <X size={16} />
              </button>
            </div>

            {inspectedSeller.description && (
              <div className="bg-[#F8F9FA] border border-gray-200 p-4 text-xs text-gray-700 space-y-1">
                <div className="font-bold uppercase text-[#0D0F12]">Business Description</div>
                <p>{inspectedSeller.description}</p>
                {inspectedSeller.websiteUrl && (
                  <p>
                    Website:{' '}
                    <a
                      href={inspectedSeller.websiteUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#1D4ED8] underline"
                    >
                      {inspectedSeller.websiteUrl}
                    </a>
                  </p>
                )}
              </div>
            )}

            {/* Private Contact & Verification Vault */}
            <div className="bg-blue-50/50 border border-blue-200 p-4 text-xs space-y-1.5">
              <div className="font-bold uppercase text-[#1D4ED8] flex items-center gap-1.5">
                <FileCheck2 size={14} />
                <span>Private Contact, Verification Docs &amp; Payout Details</span>
              </div>
              {inspectedPrivate ? (
                <>
                  <div>Email: <strong>{inspectedPrivate.email}</strong></div>
                  <div>WhatsApp: <strong>{inspectedPrivate.whatsapp || '—'}</strong> · Phone: <strong>{inspectedPrivate.contactNumber || '—'}</strong></div>
                  <div>Payout Info: <strong>{inspectedPrivate.paymentDetails || '—'}</strong></div>
                  <div>
                    Business Document:{' '}
                    {inspectedPrivate.businessDocumentUrl ? (
                      <a
                        href={inspectedPrivate.businessDocumentUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[#1D4ED8] underline font-semibold"
                      >
                        Open Verification Document
                      </a>
                    ) : (
                      'None uploaded'
                    )}{' '}
                    {inspectedPrivate.businessDocumentNote
                      ? `(${inspectedPrivate.businessDocumentNote})`
                      : ''}
                  </div>
                </>
              ) : (
                <p className="text-gray-500">Loading private contact vault...</p>
              )}
            </div>

            {/* Commission Override, Rank, & Permissions */}
            <div className="grid sm:grid-cols-3 gap-3 text-xs border border-gray-200 p-4">
              <div>
                <label className="block font-bold uppercase text-gray-600 mb-1">
                  Custom Commission Override (%)
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="50"
                    value={customRateDraft}
                    onChange={(e) => setCustomRateDraft(e.target.value)}
                    placeholder="Blank = Tier Default"
                    className="w-full border border-gray-300 px-2.5 py-1.5 font-mono-num"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      const val = customRateDraft.trim()
                        ? clampCommissionRate(Number(customRateDraft))
                        : undefined;
                      await updateSellerAdmin(inspectedSeller.id, {
                        customCommissionRate: val,
                      });
                      onNotify(`Updated commission override for ${inspectedSeller.shopName}.`);
                    }}
                    className="bg-[#0D0F12] text-white px-3 font-bold uppercase cursor-pointer"
                  >
                    Save
                  </button>
                </div>
              </div>

              <div>
                <label className="block font-bold uppercase text-gray-600 mb-1">
                  Directory Rank (#)
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    min="1"
                    max="999"
                    value={rankDraft}
                    onChange={(e) => setRankDraft(e.target.value)}
                    className="w-full border border-gray-300 px-2.5 py-1.5 font-mono-num"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      await updateSellerAdmin(inspectedSeller.id, {
                        rank: Math.max(1, Number(rankDraft) || 50),
                      });
                      onNotify(`Updated rank for ${inspectedSeller.shopName}.`);
                    }}
                    className="bg-[#0D0F12] text-white px-3 font-bold uppercase cursor-pointer"
                  >
                    Set
                  </button>
                </div>
              </div>

              <div className="flex flex-col justify-end gap-2">
                <label className="flex items-center gap-2 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(inspectedSeller.allowCustomerEmailView)}
                    onChange={async (e) => {
                      const checked = e.target.checked;
                      await updateSellerAdmin(inspectedSeller.id, {
                        allowCustomerEmailView: checked,
                      });
                      setInspectedSeller((prev) =>
                        prev ? { ...prev, allowCustomerEmailView: checked } : null
                      );
                      onNotify('Updated customer email authorization flag.');
                    }}
                  />
                  <span>Authorize Customer Email View</span>
                </label>
                <button
                  type="button"
                  onClick={async () => {
                    const nextGold = !inspectedSeller.isGoldSeller;
                    await updateSellerAdmin(inspectedSeller.id, {
                      isGoldSeller: nextGold,
                      tier: nextGold ? 'gold' : 'seller',
                    });
                    setInspectedSeller((prev) =>
                      prev
                        ? { ...prev, isGoldSeller: nextGold, tier: nextGold ? 'gold' : 'seller' }
                        : null
                    );
                    onNotify(`Gold Seller status ${nextGold ? 'enabled' : 'removed'}.`);
                  }}
                  className="inline-flex items-center justify-center gap-1 border border-[#B45309] text-[#B45309] px-3 py-1.5 font-bold uppercase cursor-pointer hover:bg-amber-50"
                >
                  <Award size={13} />
                  <span>
                    {inspectedSeller.isGoldSeller ? 'Remove Gold Badge' : 'Promote to Gold Seller'}
                  </span>
                </button>
              </div>
            </div>

            {/* 5-Stage Admin Seller Verification & Audit Trail */}
            <div className="border border-gray-200 p-4 space-y-3 text-xs">
              <div className="font-bold uppercase text-[#0D0F12] flex items-center gap-1.5">
                <ShieldCheck size={14} className="text-emerald-700" />
                <span>5-Stage Seller Verification Stage</span>
              </div>
              <div className="grid sm:grid-cols-3 gap-2">
                <select
                  value={verificationLevelDraft}
                  onChange={(e) => setVerificationLevelDraft(e.target.value as SellerVerificationLevel)}
                  className="border border-gray-300 px-2.5 py-2 bg-white font-semibold"
                >
                  {SELLER_VERIFICATION_LEVELS.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={verificationNoteDraft}
                  onChange={(e) => setVerificationNoteDraft(e.target.value)}
                  placeholder="Admin verification note (optional)"
                  className="border border-gray-300 px-2.5 py-2 sm:col-span-2"
                />
              </div>
              <button
                type="button"
                onClick={async () => {
                  const updates: Partial<Seller> = {
                    verificationLevel: verificationLevelDraft,
                    ...(verificationLevelDraft === 'Verified Seller'
                      ? { status: 'active' as SellerStatus }
                      : verificationLevelDraft === 'Suspended Seller'
                      ? {
                          status: 'suspended' as SellerStatus,
                          ...(verificationNoteDraft.trim()
                            ? { suspensionReason: verificationNoteDraft.trim() }
                            : {}),
                        }
                      : {}),
                  };
                  await updateSellerAdmin(inspectedSeller.id, updates, {
                    verificationNote: verificationNoteDraft.trim() || undefined,
                  });
                  setInspectedSeller((prev) =>
                    prev ? { ...prev, ...updates } : null
                  );
                  onNotify(`Updated verification stage to ${verificationLevelDraft}.`);
                }}
                className="bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2 font-bold uppercase cursor-pointer"
              >
                Save Verification Stage
              </button>

              {Array.isArray(inspectedSeller.verificationHistory) &&
                inspectedSeller.verificationHistory.length > 0 && (
                  <div className="bg-[#F8F9FA] border border-gray-200 p-3 space-y-1.5 max-h-36 overflow-y-auto">
                    <div className="font-bold uppercase text-[10px] text-gray-500">
                      Verification History
                    </div>
                    {inspectedSeller.verificationHistory.map((h, idx) => (
                      <div key={idx} className="text-[11px] text-gray-700">
                        <strong className="text-[#0D0F12]">{h.level}</strong> ·{' '}
                        {new Date(h.changedAt).toLocaleString()} ({h.actorEmail || h.actorUid || 'Admin'})
                        {h.note ? ` — ${h.note}` : ''}
                      </div>
                    ))}
                  </div>
                )}
            </div>

            {/* Seller Order Splits & Refund Adjustment */}
            <div className="space-y-2 text-xs">
              <div className="font-bold uppercase text-[#0D0F12] flex items-center gap-1.5">
                <Package size={14} className="text-[#1D4ED8]" />
                <span>Seller Orders &amp; Refund Adjustments</span>
              </div>
              {sellerOrders.filter((so) => so.sellerId === inspectedSeller.id).length === 0 ? (
                <p className="text-gray-500">No orders recorded for this seller yet.</p>
              ) : (
                <div className="divide-y divide-gray-200 border border-gray-200">
                  {sellerOrders
                    .filter((so) => so.sellerId === inspectedSeller.id)
                    .map((so) => (
                      <div
                        key={so.id}
                        className="p-3 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div>
                          <div className="font-mono-num font-bold">
                            {so.orderNumber} · Gross {formatPrice(so.grossAmount)} · Net Seller{' '}
                            <span className="text-emerald-700">
                              {formatPrice(so.sellerEarnings)}
                            </span>
                          </div>
                          <div className="text-[11px] text-gray-500">
                            Fee {so.commissionRate}% ({formatPrice(so.adminEarnings)}) · Refund Adj:{' '}
                            {formatPrice(so.refundAdjustment || 0)}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={refundInputs[so.id] ?? String(so.refundAdjustment || 0)}
                            onChange={(e) =>
                              setRefundInputs((prev) => ({ ...prev, [so.id]: e.target.value }))
                            }
                            className="w-24 border border-gray-300 px-2 py-1 font-mono-num"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              const adj = Number(
                                refundInputs[so.id] ?? so.refundAdjustment ?? 0
                              );
                              await updateSellerOrderFinancialAdmin(so.id, adj);
                              onNotify(`Applied refund adjustment to ${so.orderNumber}.`);
                            }}
                            className="bg-[#0D0F12] text-white px-2.5 py-1 text-[10px] font-bold uppercase cursor-pointer"
                          >
                            Apply Refund
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* DELETE SELLER CONFIRMATION MODAL */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white border-2 border-red-600 max-w-md w-full p-6 space-y-4 text-xs">
            <div className="flex items-center gap-2 text-red-700 font-bold text-sm uppercase">
              <ShieldCheck size={18} />
              <span>Confirm Storefront Deletion</span>
            </div>
            <p className="text-gray-700 leading-relaxed">
              Deleting <strong>{deleteTarget.shopName}</strong> removes their storefront listing while safely preserving historical orders and payout records. Type{' '}
              <strong className="font-mono-num text-[#0D0F12]">DELETE</strong> below to confirm.
            </p>
            <input
              type="text"
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              placeholder="Type DELETE"
              className="w-full min-h-[42px] border border-gray-300 px-3 py-2 font-mono-num"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="border border-gray-300 px-4 py-2 font-bold uppercase cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteConfirmText.trim() !== 'DELETE'}
                onClick={async () => {
                  await deleteSellerAdmin(deleteTarget.id);
                  onNotify(`Deleted storefront ${deleteTarget.shopName} (historical records preserved).`);
                  setDeleteTarget(null);
                }}
                className="inline-flex items-center gap-1 bg-red-600 text-white px-4 py-2 font-bold uppercase cursor-pointer disabled:opacity-40"
              >
                <Trash2 size={13} /> Delete Storefront
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminSellerControlCenter;
