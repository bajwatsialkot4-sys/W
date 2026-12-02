import React, { useMemo, useState } from 'react';
import { Download, Filter, RotateCcw } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { triggerTextDownload } from '../services/backupUtils';
import {
  calculateAdminFinancialReport,
  CANONICAL_ORDER_STATUSES,
  generateFinancialCsv,
  isOrderPaidRevenue,
  summarizeSellerFinancials,
} from '../services/commissionUtils';

interface AdminFinancialDashboardProps {
  onNotify: (msg: string) => void;
}

export const AdminFinancialDashboard: React.FC<AdminFinancialDashboardProps> = ({
  onNotify,
}) => {
  const { orders, sellerOrders, sellerPayouts, sellers, formatPrice } = useStore();

  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sellerId, setSellerId] = useState('');
  const [country, setCountry] = useState('');
  const [orderStatus, setOrderStatus] = useState('');

  const availableCountries = useMemo(() => {
    const set = new Set<string>();
    orders.forEach((o) => {
      if (o.country?.trim()) set.add(o.country.trim());
    });
    return Array.from(set).sort();
  }, [orders]);

  const report = useMemo(
    () =>
      calculateAdminFinancialReport(orders, sellerOrders, sellerPayouts, {
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
        sellerId: sellerId || undefined,
        country: country || undefined,
        orderStatus: orderStatus || undefined,
      }),
    [orders, sellerOrders, sellerPayouts, dateFrom, dateTo, sellerId, country, orderStatus]
  );

  const sellerSummaries = useMemo(() => {
    return sellers
      .map((s) => ({
        seller: s,
        summary: summarizeSellerFinancials(s.id, sellerOrders, sellerPayouts),
      }))
      .filter((row) => row.summary.ordersCount > 0 || row.summary.paidOut > 0)
      .sort((a, b) => b.summary.availableBalance - a.summary.availableBalance);
  }, [sellers, sellerOrders, sellerPayouts]);

  const handleExportCsv = () => {
    const csv = generateFinancialCsv(report.filteredOrders, sellerOrders);
    const stamp = new Date().toISOString().slice(0, 10);
    const filename = `W_LORD_MARKET_Financial_Report_${stamp}.csv`;
    triggerTextDownload(filename, csv);
    onNotify(`Exported CSV report (${report.filteredOrders.length} orders) to ${filename}.`);
  };

  const handleResetFilters = () => {
    setDateFrom('');
    setDateTo('');
    setSellerId('');
    setCountry('');
    setOrderStatus('');
  };

  return (
    <div className="space-y-6">
      {/* Header & Export */}
      <div className="bg-white border border-gray-200 p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-[#1D4ED8]">
            Verified Revenue · Commissions · Expenses
          </span>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-tight">
            Financial Reporting &amp; Reconciliation
          </h2>
          <p className="text-xs text-gray-500 mt-1">
            Paid Revenue, Platform Commission, and Payable Seller Earnings only recognize orders with Admin-verified{' '}
            <strong>Payment Confirmed / Paid</strong> status.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          className="min-h-[44px] inline-flex items-center gap-2 bg-[#0D0F12] hover:bg-[#1D4ED8] text-white px-5 py-2.5 text-xs font-bold uppercase tracking-widest cursor-pointer"
        >
          <Download size={14} />
          <span>Export Financial Report (CSV)</span>
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white border border-gray-200 p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-[#0D0F12] flex items-center gap-1.5">
            <Filter size={14} className="text-[#1D4ED8]" />
            <span>Filter Ledger</span>
          </span>
          {(dateFrom || dateTo || sellerId || country || orderStatus) && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="min-h-[36px] inline-flex items-center gap-1 text-xs font-bold text-[#1D4ED8] hover:underline cursor-pointer"
            >
              <RotateCcw size={12} />
              <span>Clear Filters</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          <div>
            <label className="block text-[10px] font-bold uppercase text-gray-500 mb-1">
              From Date
            </label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full min-h-[44px] border border-gray-300 px-3 py-2 bg-white"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase text-gray-500 mb-1">
              To Date
            </label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full min-h-[44px] border border-gray-300 px-3 py-2 bg-white"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase text-gray-500 mb-1">
              Seller / Manufacturer
            </label>
            <select
              value={sellerId}
              onChange={(e) => setSellerId(e.target.value)}
              className="w-full min-h-[44px] border border-gray-300 px-3 py-2 bg-white"
            >
              <option value="">All Sellers</option>
              {sellers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.shopName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase text-gray-500 mb-1">
              Country
            </label>
            <select
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="w-full min-h-[44px] border border-gray-300 px-3 py-2 bg-white"
            >
              <option value="">All Countries</option>
              {availableCountries.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase text-gray-500 mb-1">
              Order Status
            </label>
            <select
              value={orderStatus}
              onChange={(e) => setOrderStatus(e.target.value)}
              className="w-full min-h-[44px] border border-gray-300 px-3 py-2 bg-white"
            >
              <option value="">All Statuses</option>
              {CANONICAL_ORDER_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* KPI Metrics Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-gray-200 p-4 sm:p-5">
          <div className="text-[11px] font-bold uppercase text-gray-500 mb-1">
            Total Filtered Orders
          </div>
          <div className="font-mono-num text-2xl sm:text-3xl font-bold text-[#0D0F12]">
            {report.totalOrders}
          </div>
          <div className="text-[11px] text-gray-500 mt-1">
            Gross Volume: <span className="font-mono-num">{formatPrice(report.totalSalesGross)}</span>
          </div>
        </div>

        <div className="bg-white border border-gray-200 p-4 sm:p-5">
          <div className="text-[11px] font-bold uppercase text-gray-500 mb-1">
            Confirmed Paid Sales
          </div>
          <div className="font-mono-num text-2xl sm:text-3xl font-bold text-emerald-700">
            {formatPrice(report.paidSalesTotal)}
          </div>
          <div className="text-[11px] text-gray-500 mt-1">
            {report.paidOrdersCount} paid order(s)
          </div>
        </div>

        <div className="bg-white border border-gray-200 p-4 sm:p-5">
          <div className="text-[11px] font-bold uppercase text-gray-500 mb-1">
            Pending / Unpaid Orders
          </div>
          <div className="font-mono-num text-2xl sm:text-3xl font-bold text-[#B45309]">
            {formatPrice(report.pendingPaymentsTotal)}
          </div>
          <div className="text-[11px] text-gray-500 mt-1">
            {report.unpaidOrdersCount} unpaid ({report.pendingPaymentsCount} awaiting payment)
          </div>
        </div>

        <div className="bg-white border border-gray-200 p-4 sm:p-5">
          <div className="text-[11px] font-bold uppercase text-gray-500 mb-1">
            Refunds Issued
          </div>
          <div className="font-mono-num text-2xl sm:text-3xl font-bold text-red-700">
            {formatPrice(report.refundsTotal)}
          </div>
          <div className="text-[11px] text-gray-500 mt-1">
            {report.refundedOrdersCount} refunded order(s)
          </div>
        </div>

        <div className="bg-white border border-gray-200 p-4 sm:p-5">
          <div className="text-[11px] font-bold uppercase text-gray-500 mb-1">
            Commission Earned
          </div>
          <div className="font-mono-num text-2xl sm:text-3xl font-bold text-[#1D4ED8]">
            {formatPrice(report.marketplaceCommissionEarned)}
          </div>
          <div className="text-[11px] text-gray-500 mt-1">
            On verified paid sales only
          </div>
        </div>

        <div className="bg-white border border-gray-200 p-4 sm:p-5">
          <div className="text-[11px] font-bold uppercase text-gray-500 mb-1">
            Seller Net Payable
          </div>
          <div className="font-mono-num text-2xl sm:text-3xl font-bold text-[#0D0F12]">
            {formatPrice(report.sellerNetEarningsTotal)}
          </div>
          <div className="text-[11px] text-gray-500 mt-1">
            Balances Due: <span className="font-mono-num font-bold text-[#B45309]">{formatPrice(report.sellerBalancesDueTotal)}</span>
          </div>
        </div>

        <div className="bg-white border border-gray-200 p-4 sm:p-5">
          <div className="text-[11px] font-bold uppercase text-gray-500 mb-1">
            Shipping Charged / Expense
          </div>
          <div className="font-mono-num text-2xl sm:text-3xl font-bold text-[#0D0F12]">
            {formatPrice(report.shippingExpensesTotal)}
          </div>
          <div className="text-[11px] text-gray-500 mt-1">
            Collected from buyers: <span className="font-mono-num">{formatPrice(report.shippingChargedTotal)}</span>
          </div>
        </div>

        <div className="bg-[#0D0F12] text-white p-4 sm:p-5">
          <div className="text-[11px] font-bold uppercase text-[#60A5FA] mb-1">
            Marketplace Net Revenue
          </div>
          <div className="font-mono-num text-2xl sm:text-3xl font-bold">
            {formatPrice(report.netRevenue)}
          </div>
          <div className="text-[11px] text-gray-400 mt-1">
            Paid Sales − Refunds − Seller Net − Shipping Exp.
          </div>
        </div>
      </div>

      {/* Seller Settlement Balances */}
      {sellerSummaries.length > 0 && (
        <div className="bg-white border border-gray-200 p-5 space-y-3">
          <h3 className="font-display text-xl font-extrabold uppercase">
            Seller Settlement Balances
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8F9FA] border-b border-gray-200">
                <tr>
                  <th className="p-3 uppercase">Seller</th>
                  <th className="p-3 uppercase">Orders</th>
                  <th className="p-3 uppercase">Gross</th>
                  <th className="p-3 uppercase">Commission</th>
                  <th className="p-3 uppercase">Net Earnings</th>
                  <th className="p-3 uppercase">Paid Out</th>
                  <th className="p-3 uppercase">Balance Due</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 font-mono-num">
                {sellerSummaries.map(({ seller, summary }) => (
                  <tr key={seller.id}>
                    <td className="p-3 font-sans font-bold text-[#0D0F12]">{seller.shopName}</td>
                    <td className="p-3">{summary.ordersCount}</td>
                    <td className="p-3">{formatPrice(summary.grossSales)}</td>
                    <td className="p-3 text-[#1D4ED8]">{formatPrice(summary.adminCommission)}</td>
                    <td className="p-3 text-emerald-700">{formatPrice(summary.sellerEarnings)}</td>
                    <td className="p-3">{formatPrice(summary.paidOut)}</td>
                    <td className="p-3 font-bold text-[#B45309]">
                      {formatPrice(summary.availableBalance)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Filtered Financial Ledger */}
      <div className="bg-white border border-gray-200">
        <div className="p-4 sm:p-5 border-b border-gray-200 flex items-center justify-between">
          <h3 className="font-display text-xl font-extrabold uppercase">
            Filtered Order Financial Ledger ({report.filteredOrders.length})
          </h3>
        </div>

        {report.filteredOrders.length === 0 ? (
          <p className="p-6 text-sm text-gray-500">No orders match your selected filters.</p>
        ) : (
          <>
            {/* Mobile Stacked Cards */}
            <div className="md:hidden divide-y divide-gray-200">
              {report.filteredOrders.map((o) => {
                const paid = isOrderPaidRevenue(o);
                return (
                  <div key={o.id} className="p-4 space-y-1.5 text-xs">
                    <div className="flex justify-between font-bold">
                      <span className="font-mono-num">{o.orderNumber}</span>
                      <span className="font-mono-num">{formatPrice(o.total)}</span>
                    </div>
                    <div className="text-gray-600">
                      {o.customerName} · {o.country || 'N/A'} ·{' '}
                      {new Date(o.createdAt).toLocaleDateString()}
                    </div>
                    <div className="flex flex-wrap gap-2 text-[11px]">
                      <span className="border border-gray-300 px-2 py-0.5 font-bold uppercase">
                        {o.orderStatus}
                      </span>
                      <span
                        className={`border px-2 py-0.5 font-bold uppercase ${
                          paid
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                            : 'bg-amber-50 border-amber-300 text-amber-800'
                        }`}
                      >
                        {o.paymentStatus}
                      </span>
                    </div>
                    <div className="text-[11px] text-gray-500 font-mono-num">
                      Shipping Exp: {formatPrice(o.shippingExpense || 0)}
                      {(o.refundAmount || 0) > 0 ? ` · Refund: ${formatPrice(o.refundAmount || 0)}` : ''}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Ledger Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F8F9FA] border-b border-gray-200">
                  <tr>
                    <th className="p-3.5 uppercase">Order #</th>
                    <th className="p-3.5 uppercase">Date</th>
                    <th className="p-3.5 uppercase">Buyer / Country</th>
                    <th className="p-3.5 uppercase">Order Status</th>
                    <th className="p-3.5 uppercase">Payment Status</th>
                    <th className="p-3.5 uppercase">Total</th>
                    <th className="p-3.5 uppercase">Ship Exp.</th>
                    <th className="p-3.5 uppercase">Refund</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {report.filteredOrders.map((o) => {
                    const paid = isOrderPaidRevenue(o);
                    return (
                      <tr key={o.id} className="hover:bg-gray-50">
                        <td className="p-3.5 font-mono-num font-bold">{o.orderNumber}</td>
                        <td className="p-3.5 font-mono-num text-gray-500">
                          {new Date(o.createdAt).toLocaleDateString()}
                        </td>
                        <td className="p-3.5">
                          <div className="font-semibold">{o.customerName}</div>
                          <div className="text-[11px] text-gray-500">{o.country || '—'}</div>
                        </td>
                        <td className="p-3.5 font-semibold">{o.orderStatus}</td>
                        <td className="p-3.5">
                          <span
                            className={`px-2 py-0.5 text-[10px] font-bold uppercase border ${
                              paid
                                ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                                : 'bg-amber-50 border-amber-300 text-amber-800'
                            }`}
                          >
                            {o.paymentStatus}
                          </span>
                        </td>
                        <td className="p-3.5 font-mono-num font-bold">{formatPrice(o.total)}</td>
                        <td className="p-3.5 font-mono-num">
                          {formatPrice(o.shippingExpense || 0)}
                        </td>
                        <td className="p-3.5 font-mono-num text-red-700">
                          {(o.refundAmount || 0) > 0 ? formatPrice(o.refundAmount || 0) : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default AdminFinancialDashboard;
