'use client';
import { CurrencyNgn as PlatformCurrencyNgn } from '@/components/ui/platform-icons';

import React, { useState, useEffect, useRef } from 'react';
import {
  DollarSign, TrendingUp, Clock, CheckCircle2, AlertCircle, RefreshCw,
  ArrowUpRight, CreditCard, ChevronLeft, ChevronRight, Filter, ShieldCheck, ArrowDownLeft, X
} from '@/components/ui/platform-icons';
import { motion } from 'framer-motion';
import VendorBankAccounts from './VendorBankAccounts';
import type { VendorBankAccount } from '@/lib/api-vendor';
import { withdrawalAmount } from '@/lib/referrals';
import { vendorEarningsApi } from '@/lib/api';
import { toast } from 'react-hot-toast';

const NairaIcon = ({ size = 20, className = '' }: { size?: number; className?: string }) => (
  <PlatformCurrencyNgn className={className} size={size} aria-hidden="true" />
);

const fmt = (n?: number) => typeof n === 'number' && Number.isFinite(n)
  ? new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', minimumFractionDigits: 0 }).format(n)
  : '—';

const formatDate = (dateStr?: string) => {
  if (!dateStr) return 'N/A';
  try {
    return new Date(dateStr).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return dateStr;
  }
};

type EarningsStatusFilter = 'all' | 'pending' | 'available' | 'refunded';
type Withdrawal = { id: string; amount: number; reference: string; status: string; bankAccount: string; requestedAt: string; failureReason?: string };


export default function VendorEarningsView() {
  const [withdrawalPage, setWithdrawalPage] = useState(1);
  const [withdrawalStatus, setWithdrawalStatus] = useState('');
  const [withdrawalPages, setWithdrawalPages] = useState(1);
  const [earningsError, setEarningsError] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const [summary, setSummary] = useState<any>(null);
  const [earningsList, setEarningsList] = useState<any[]>([]);
  const [withdrawalsList, setWithdrawalsList] = useState<Withdrawal[]>([]);
  const [bankAccounts, setBankAccounts] = useState<VendorBankAccount[]>([]);
  const [manageAccounts, setManageAccounts] = useState(false);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<EarningsStatusFilter>('all');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);

  // Withdrawal modal state
  const [showWithdrawModal, setShowWithdrawModal] = useState<boolean>(false);
  const [withdrawAmount, setWithdrawAmount] = useState<string>('');
  const [selectedBankId, setSelectedBankId] = useState<string>('');
  const [submittingWithdrawal, setSubmittingWithdrawal] = useState<boolean>(false);
  const [pendingWithdrawalExists, setPendingWithdrawalExists] = useState<boolean>(false);

  const [walletError, setWalletError] = useState('');
  const withdrawalLock = useRef(false);
  const loadVersion = useRef(0);
  const loadEarnings = async (pendingConflict = false) => {
    const version = ++loadVersion.current;
    setLoading(true);
    try {
      const [sumRes, listRes, wdrRes, bankRes, pendingRes] = await Promise.allSettled([
        vendorEarningsApi.getEarningsSummary(),
        vendorEarningsApi.getEarnings({
          page,
          limit: 15,
          status: filterStatus !== 'all' ? filterStatus : undefined,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
        }),
        vendorEarningsApi.getWithdrawals({ page: withdrawalPage, limit: 15, status: withdrawalStatus }),
        vendorEarningsApi.getBankAccounts(),
        vendorEarningsApi.getWithdrawals({page: 1, limit: 1, status: "pending"}),
      ]);

      if (version !== loadVersion.current) return;
      const balances = sumRes.status === 'fulfilled' && sumRes.value?.success ? sumRes.value.data : null;
      setSummary(balances);
      if (listRes.status === 'fulfilled' && listRes.value?.success && listRes.value.data) {
        const d = listRes.value.data;
        const list = Array.isArray(d.earnings) ? d.earnings : Array.isArray(d.items) ? d.items : Array.isArray(d.data) ? d.data : Array.isArray(d) ? d : [];
        setEarningsError(false);
        setEarningsList(list);
        setTotalPages(d.pagination?.totalPages || d.totalPages || 1);
      } else {
        setEarningsList([]);
        setEarningsError(true);
        setTotalPages(1);
      }
      if (wdrRes.status === 'fulfilled' && wdrRes.value?.data) {
        const wdData = wdrRes.value.data;
        const list = Array.isArray(wdData.withdrawals) ? wdData.withdrawals : Array.isArray(wdData.items) ? wdData.items : Array.isArray(wdData) ? wdData : [];
        setWithdrawalsList(list);
        setWithdrawalPages(wdData.pagination?.totalPages || 1);
        setHistoryError('');
      } else {
        setWithdrawalsList([]);
        setHistoryError('Could not load withdrawal history.');
      }
      const pending = pendingRes.status === 'fulfilled' && pendingRes.value?.success
        ? pendingRes.value.data?.withdrawals : undefined;
      const bankData = bankRes.status === 'fulfilled' && bankRes.value?.success ? bankRes.value.data : undefined;
      const accounts = Array.isArray(bankData) ? bankData : bankData?.items;
      setPendingWithdrawalExists(pendingConflict || (Array.isArray(pending) && pending.length > 0));
      setBankAccounts(Array.isArray(accounts) ? accounts : []);
      const ready = Number.isFinite(balances?.availableBalance ?? balances?.available) &&
        Array.isArray(pending) && Array.isArray(accounts);
      setWalletError(ready ? '' : 'Could not confirm your balance, pending withdrawals or payout accounts. Refresh to try again.');
    } catch (err) {
      setWalletError('Could not confirm your wallet data. Refresh to try again.');
    } finally {
      if (version === loadVersion.current) setLoading(false);
    }
  };

  useEffect(() => {
    void loadEarnings();
    return () => { loadVersion.current++; };
  }, [page, filterStatus, startDate, endDate, withdrawalPage, withdrawalStatus]);

  const balance = summary?.availableBalance ?? summary?.available;
  const availableBalance = typeof balance === 'number' ? Math.max(0, balance) : undefined;
  const amountOwed = summary?.amountOwed ?? 0;
  const pendingEscrow = summary?.pendingBalance ?? summary?.pendingEscrow;
  const pendingWithdrawalAmount = summary?.pendingWithdrawalAmount ?? summary?.pendingWithdrawals ?? summary?.processingBalance;
  const totalWithdrawn = summary?.totalWithdrawn ?? summary?.withdrawn;
  const lifetimeEarnings = summary?.lifetimeEarnings ?? summary?.totalEarnings;
  const canWithdraw = !loading && !walletError && (availableBalance ?? 0) >= 5000 && !pendingWithdrawalExists && amountOwed <= 0;
  const selectedAccount = bankAccounts.find(bank => bank.id === selectedBankId);

  const handleWithdrawSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (withdrawalLock.current || !canWithdraw) return;
    const amountNum = withdrawalAmount(withdrawAmount, 5000, availableBalance ?? 0);
    if (amountNum === null) {
      toast.error('Enter an amount between ₦5,000 and your available balance, with up to two decimal places.');
      return;
    }
    if (!selectedAccount) {
      toast.error('Please select a bank account');
      return;
    }

    withdrawalLock.current = true;
    setSubmittingWithdrawal(true);
    let pendingConflict = false;
    const toastId = toast.loading('Submitting withdrawal request...');
    try {
      const res = await vendorEarningsApi.requestWithdrawal({
        amount: amountNum,
        bankAccountId: selectedBankId,
      });

      if (res?.success) {
        toast.success(['Withdrawal requested', res.data?.withdrawalReference, res.data?.estimatedProcessingTime]
          .filter(Boolean).join(' · '), { id: toastId });
        setShowWithdrawModal(false);
        setWithdrawAmount('');
      } else {
        toast.error(res?.message || 'Failed to request withdrawal', { id: toastId });
      }
    } catch (err: any) {
      pendingConflict = err?.statusCode === 409;
      if (pendingConflict) setShowWithdrawModal(false);
      toast.error(err?.message || 'Failed to submit withdrawal request', { id: toastId });
    } finally {
      await loadEarnings(pendingConflict);
      withdrawalLock.current = false;
      setSubmittingWithdrawal(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Page Title & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold text-slate-800 tracking-tight flex items-center gap-2">
            Earnings & Escrow Tracking
          </h2>
          <p className="text-xs text-slate-500 font-medium mt-1">
            Track your balance, payouts and commissions.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            disabled={!canWithdraw || submittingWithdrawal}
            onClick={() => {
              if (!canWithdraw) return;
              setSelectedBankId((bankAccounts.find(bank => bank.isPrimary) ?? bankAccounts[0])?.id ?? '');
              setShowWithdrawModal(true);
            }}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 shadow-sm ${
              canWithdraw
                ? 'bg-[#183d27] text-white hover:opacity-90'
                : 'bg-slate-200 text-slate-400 cursor-not-allowed'
            }`}
          >
            <ArrowDownLeft size={16} />
            Request Withdrawal
          </button>

          <button
            onClick={() => loadEarnings()}
            className="p-2.5 text-slate-600 hover:text-[#228b22] hover:bg-brand-50 border border-slate-200 rounded-xl transition-all flex items-center gap-2 text-xs font-bold"
          >
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>
      </div>

      {walletError && <p role="alert">{walletError}</p>}
      {amountOwed > 0 && (
        <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          You owe {fmt(amountOwed)} for a refunded order. We’ll take it from your next sales.
          Withdrawals are paused until the balance is cleared.
        </p>
      )}
      {pendingWithdrawalExists && <p role="status">You already have a pending withdrawal.</p>}
      {/* Summary Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {/* Available Balance */}
        <div className="bg-white border border-slate-200/70 rounded-lg p-5 text-slate-800 flex flex-col justify-between">
          <div>
            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Available to withdraw</p>
            <p className="text-2xl font-semibold mt-2 tracking-tight">{fmt(availableBalance)}</p>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500 font-medium">
            <span>Minimum withdrawal {fmt(5000)}</span>

          </div>
        </div>

        {/* Pending Escrow */}
        <div className="bg-white border border-slate-200/70 rounded-lg p-5 flex flex-col justify-between hover:border-amber-200 transition-colors">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">On hold</span>
              <div className="w-8 h-8 flex items-center justify-center text-slate-500">
                <Clock size={16} />
              </div>
            </div>
            <p className="text-2xl font-semibold text-slate-800 mt-2 tracking-tight">{fmt(pendingEscrow)}</p>
          </div>
          <p className="text-[10px] text-slate-400 font-medium mt-3">Released after delivery once the return window closes and any refund is resolved.</p>
        </div>

        {/* Pending Withdrawal */}
        <div className="bg-white border border-slate-200/70 rounded-lg p-5 flex flex-col justify-between hover:border-blue-200 transition-colors">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Pending Withdrawal</span>
              <div className="w-8 h-8 flex items-center justify-center text-slate-500">
                <CreditCard size={16} />
              </div>
            </div>
            <p className="text-2xl font-semibold text-slate-800 mt-2 tracking-tight">{fmt(pendingWithdrawalAmount)}</p>
          </div>
          <p className="text-[10px] text-slate-400 font-medium mt-3">Processing request</p>
        </div>

        {/* Total Withdrawn */}
        <div className="bg-white border border-slate-200/70 rounded-lg p-5 flex flex-col justify-between hover:border-emerald-200 transition-colors">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Total Withdrawn</span>
              <div className="w-8 h-8 flex items-center justify-center text-slate-500">
                <CheckCircle2 size={16} />
              </div>
            </div>
            <p className="text-2xl font-semibold text-slate-800 mt-2 tracking-tight">{fmt(totalWithdrawn)}</p>
          </div>
          <p className="text-[10px] text-slate-400 font-medium mt-3">Paid to bank</p>
        </div>

        {/* Lifetime Earnings */}
        <div className="bg-white border border-slate-200/70 rounded-lg p-5 flex flex-col justify-between hover:border-brand-200 transition-colors">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Lifetime Net Earnings</span>
              <div className="w-8 h-8 rounded-lg bg-brand-50 border border-brand-100 flex items-center justify-center text-[#228b22]">
                <TrendingUp size={16} />
              </div>
            </div>
            <p className="text-2xl font-semibold text-slate-800 mt-2 tracking-tight">{fmt(lifetimeEarnings)}</p>
          </div>
          <p className="text-[10px] text-emerald-600 font-bold mt-3 flex items-center gap-1">
            <ArrowUpRight size={13} /> Net store earnings
          </p>
        </div>
      </div>

      <button type="button" className="font-semibold" aria-expanded={manageAccounts} onClick={() => setManageAccounts(!manageAccounts)}>Manage payout accounts</button>
      {manageAccounts && <VendorBankAccounts bankAccountsList={bankAccounts} setBankAccountsList={setBankAccounts} />}
      {/* Transaction Records Table Card */}
      <div className="bg-white border border-slate-200/70 rounded-2xl shadow-xs overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h3 className="font-extrabold text-slate-800 text-sm">Itemized Earnings History</h3>
            <p className="text-xs text-slate-400 font-medium mt-0.5">Order gross amount, commission rate, net earning, and release status.</p>
          </div>

          {/* Status Filter Tabs (Includes Refunded) */}
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl text-xs font-bold text-slate-600 overflow-x-auto">
            {(['all', 'pending', 'available', 'refunded'] as EarningsStatusFilter[]).map((st) => (
              <button
                key={st}
                onClick={() => {
                  setFilterStatus(st);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-lg capitalize transition-all whitespace-nowrap ${
                  filterStatus === st
                    ? 'bg-white text-[#228b22] shadow-xs font-semibold'
                    : 'hover:text-slate-900'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-4 border-b px-6 py-3 text-xs">
          <label>From <input type="date" value={startDate} max={endDate || undefined}
            onChange={event => { setStartDate(event.target.value); setPage(1); }} /></label>
          <label>Through <input type="date" value={endDate} min={startDate || undefined}
            onChange={event => { setEndDate(event.target.value); setPage(1); }} /></label>
        </div>
        {/* Ledger Table */}
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3">
            <div className="w-8 h-8 border-3 border-brand-200 border-t-[#228b22] rounded-full animate-spin" />
            <p className="text-xs font-bold text-slate-400">Loading itemized earnings...</p>
          </div>
        ) : earningsError ? (
          <p role="alert" className="p-6">Could not load earnings history. <button onClick={() => void loadEarnings()}>Retry</button></p>
        ) : earningsList.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-100 text-slate-400 font-bold uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3.5">Date</th>
                  <th className="px-6 py-3.5">Order Ref</th>
                  <th className="px-6 py-3.5 text-right">Gross Amount</th>
                  <th className="px-6 py-3.5 text-right">Commission Rate</th>
                  <th className="px-6 py-3.5 text-right">Commission Amt</th>
                  <th className="px-6 py-3.5 text-right">Gateway Fee</th>
                  <th className="px-6 py-3.5 text-right">Net Earning</th>
                  <th className="px-6 py-3.5 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {earningsList.map((item, idx) => {
                  const status = (item.status || 'available').toLowerCase();
                  const orderRef = item.orderNumber || item.orderReference || (item.orderId ? `#${String(item.orderId).slice(-8)}` : 'N/A');
                  const gross = item.grossAmount ?? item.amount ?? 0;
                  const commRate = item.commissionRate ?? 0;
                  const commissionFallback = (gross * commRate) / 100;
                  const commAmt = item.commissionAmount ?? commissionFallback;
                  const fee = item.gatewayFeeAmount ?? 0;
                  const net = item.netAmount ?? item.netEarning ?? (gross - commAmt - fee);

                  return (
                    <tr key={item.id || idx} className="hover:bg-slate-50/50 transition-colors">
                      <td className="px-6 py-4 font-medium text-slate-500 whitespace-nowrap">
                        {formatDate(item.date || item.createdAt)}
                      </td>
                      <td className="px-6 py-4 font-bold text-slate-800 font-mono">
                        {orderRef}
                      </td>
                      <td className="px-6 py-4 text-right font-medium text-slate-600">
                        {fmt(gross)}
                      </td>
                      <td className="px-6 py-4 text-right text-slate-500 font-medium">
                        {commRate ? `${commRate}%` : '0%'}
                      </td>
                      <td className="px-6 py-4 text-right text-rose-600 font-semibold">
                        -{fmt(commAmt)}
                      </td>
                      <td className="px-6 py-4 text-right text-slate-400 font-medium">
                        {fee ? `-${fmt(fee)}` : '₦0'}
                      </td>
                      <td className="px-6 py-4 text-right font-semibold text-emerald-700 text-sm whitespace-nowrap">
                        {fmt(net)}
                      </td>
                      <td className="px-6 py-4 text-center">
                        <span className={`text-[10px] font-semibold uppercase px-2.5 py-0.5 ek-plain-label border ${
                          status === 'paid' || status === 'available' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                          status === 'pending' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                          status === 'refunded' ? 'bg-rose-50 text-rose-700 border-rose-200' :
                          'bg-brand-50 text-brand-700 border-brand-200'
                        }`}>
                          {status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-16 text-center text-slate-400 text-xs font-medium space-y-2">
            <p>No earnings records matching status filter &quot;{filterStatus}&quot;.</p>
          </div>
        )}

        {/* Pagination Footer */}
        {totalPages > 1 && (
          <div className="p-4 border-t border-slate-100 flex items-center justify-between text-xs">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 border border-slate-200 rounded-lg text-slate-600 disabled:opacity-40 font-bold flex items-center gap-1"
            >
              <ChevronLeft size={14} /> Previous
            </button>
            <span className="font-bold text-slate-500">
              Page {page} of {totalPages}
            </span>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-3 py-1.5 border border-slate-200 rounded-lg text-slate-600 disabled:opacity-40 font-bold flex items-center gap-1"
            >
              Next <ChevronRight size={14} />
            </button>
          </div>
        )}
      </div>

      <section className="bg-white border rounded-2xl p-6 space-y-3">
        <h3 className="font-bold">Withdrawal history</h3>
        <label>Status <select value={withdrawalStatus} onChange={event => { setWithdrawalStatus(event.target.value); setWithdrawalPage(1); }}>
          <option value="">All</option><option value="pending">Pending</option><option value="completed">Completed</option><option value="failed">Failed</option>
        </select></label>
        {historyError && <p role="alert">{historyError} <button onClick={() => void loadEarnings()}>Retry</button></p>}
        {!loading && !historyError && !withdrawalsList.length && <p>No withdrawals for this status.</p>}
        {withdrawalsList.map(row => {
          const destination = bankAccounts.find(bank => bank.id === row.bankAccount);
          return <div key={row.id} className="border-t py-3">
            <strong>{fmt(row.amount)} · {row.status}</strong>
            <p>{destination ? destination.bankName + ' ••••' + destination.accountNumber.slice(-4) : 'Bank account unavailable'}</p>
            <p>{row.reference} · {new Date(row.requestedAt).toLocaleDateString()}</p>
            {row.failureReason && <p>Reason: {row.failureReason}</p>}
          </div>;
        })}
        {withdrawalPages > 1 && <div className="flex gap-4">
          <button disabled={loading || withdrawalPage <= 1} onClick={() => setWithdrawalPage(withdrawalPage - 1)}>Previous</button>
          <span>{withdrawalPage} / {withdrawalPages}</span>
          <button disabled={loading || withdrawalPage >= withdrawalPages} onClick={() => setWithdrawalPage(withdrawalPage + 1)}>Next</button>
        </div>}
      </section>

      {/* REQUEST WITHDRAWAL MODAL */}
      {showWithdrawModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-xl border overflow-hidden">
            <div className="p-6 border-b flex justify-between items-center bg-slate-50/50">
              <h3 className="font-extrabold text-slate-800 text-base flex items-center gap-2">
                <CreditCard size={18} className="text-[#228b22]" />
                Request Earnings Withdrawal
              </h3>
              <button onClick={() => setShowWithdrawModal(false)} className="p-1 hover:bg-slate-100 rounded-full transition">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleWithdrawSubmit} className="p-6 space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">Available for Withdrawal</label>
                <div className="p-3 bg-brand-50 rounded-xl border border-brand-100 flex items-center justify-between">
                  <span className="text-xs font-bold text-brand-700">Withdrawable Balance</span>
                  <span className="text-base font-semibold text-brand-900">{fmt(availableBalance)}</span>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">Withdrawal Amount (NGN) *</label>
                <input
                  type="number"
                  min={5000}
                  step="0.01"
                  max={availableBalance}
                  required
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value)}
                  placeholder="e.g. 25000 (Min ₦5,000)"
                  className="w-full px-4 py-2.5 text-xs font-bold border border-slate-200 rounded-xl outline-none focus:border-[#228b22] focus:ring-2 focus:ring-brand-100"
                />
                <p className="text-[10px] text-slate-400 font-medium mt-1">Minimum amount is ₦5,000. Available balance: {fmt(availableBalance)}.</p>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">Destination Bank Account *</label>
                {bankAccounts.length > 0 ? (
                  <select
                    value={selectedAccount?.id ?? ''}
                    onChange={(e) => setSelectedBankId(e.target.value)}
                    required
                    className="w-full px-4 py-2.5 text-xs font-semibold border border-slate-200 rounded-xl outline-none focus:border-[#228b22]"
                  >
                    <option value="" disabled>Select a payout account</option>
                    {bankAccounts.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.bankName} ••••{(b.accountNumber || '').slice(-4)} ({b.accountName}) {b.isPrimary ? '[Primary]' : ''}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="p-3 bg-amber-50 rounded-xl border border-amber-100 text-xs text-amber-700 font-medium">
                    No bank accounts linked to store yet. Please add a bank account in your store profile settings.
                  </div>
                )}
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t">
                <button
                  type="button"
                  onClick={() => setShowWithdrawModal(false)}
                  className="px-4 py-2 border border-slate-200 text-slate-600 text-xs font-bold rounded-xl hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingWithdrawal || !canWithdraw || !selectedAccount}
                  className="px-5 py-2 bg-[#183d27] text-white text-xs font-bold rounded-xl hover:opacity-90 disabled:opacity-50"
                >
                  {submittingWithdrawal ? 'Submitting...' : 'Confirm Withdrawal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
