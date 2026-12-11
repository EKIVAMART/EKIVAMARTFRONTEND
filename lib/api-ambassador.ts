import type { AxiosRequestConfig } from 'axios';
import http from './axios';
import { normalizeApiError, type ApiError } from './api-error';
import { getStorefrontJson } from './api-base-url';
import type { ApiResponse } from './api';
import type {
  Ambassador,
  AmbassadorOverview,
  AmbassadorPage,
  ApplicationInput,
  CodeValidation,
  LedgerEntry,
  PayoutAccount,
  Referral,
  ReferralProgram,
  Withdrawal,
} from './ambassador-types';
import type { PriceTier } from './referrals';

export type Query = Record<string, string | number | undefined>;
export async function data<T>(config: AxiosRequestConfig) {
  try {
    const res = await http.request<ApiResponse<T>>(config);
    if (!res.data?.success || res.data.data === undefined)
      throw new Error(
        res.data?.message || 'The service returned an incomplete response.'
      );
    return res.data.data;
  } catch (error) {
    throw normalizeApiError(error);
  }
}
const get = <T>(url: string, params?: Query) =>
  data<T>({ url, params, requireAuth: true });
const me = '/ambassadors/me';
export const ambassadorApi = {
  program: async () => {
    const response =
      await getStorefrontJson<ApiResponse<ReferralProgram>>(
        '/referrals/program'
      );
    if (!response.success || !Array.isArray(response.data?.tiers))
      throw new Error('Current discount rates are unavailable.');
    return response.data;
  },
  validate: (code: string, signal: AbortSignal) =>
    data<CodeValidation>({
      url: '/referrals/validate',
      params: { code },
      signal,
    }),
  banks: async () => {
    const list = await data<{ banks: { name: string; code: string }[] }>({ url: '/ambassadors/banks' }).catch((error: unknown) => {
      if ((error as { statusCode?: number } | null)?.statusCode === 404) {
        throw new Error('The bank list is currently unavailable. Please try again later.');
      }
      throw error;
    });
    if (!Array.isArray(list?.banks) || !list.banks.length ||
        !list.banks.every(bank => typeof bank?.code === 'string' && bank.code.trim() &&
          typeof bank.name === 'string' && bank.name.trim())) {
      throw new Error('The bank list is unavailable. Please try again.');
    }
    return list;
  },
  resolveBank: async (role: 'ambassador' | 'vendor', bankCode: string, accountNumber: string) => {
    const url = role === 'ambassador'
      ? me + '/payout-account/resolve'
      : '/vendor/application/bank-accounts/resolve';
    const preview = await data<{ accountName: string; bankCode?: string; accountNumber?: string }>({
      method: 'post',
      url,
      data: { bankCode, accountNumber },
      requireAuth: true,
    });
    const accountName = typeof preview?.accountName === 'string' ? preview.accountName.trim() : '';
    if (!accountName || (preview.bankCode != null && preview.bankCode !== bankCode) ||
        (preview.accountNumber != null && (typeof preview.accountNumber !== 'string' ||
          !preview.accountNumber.endsWith(accountNumber.slice(-4)) ||
          (/^\d{10}$/.test(preview.accountNumber) && preview.accountNumber !== accountNumber)))) {
      throw new Error('The account holder could not be verified. Check the bank and account number and try again.');
    }
    return { accountName };
  },
  locations: () =>
    data<{ states: { name: string; cities: string[] }[] }>({
      url: '/ambassadors/locations',
    }),
  institutions: (state: string) =>
    data<{ institutions: { id: string; name: string; city: string }[] }>({
      url: '/ambassadors/institutions',
      params: { state },
    }),
  application: () =>
    get<Ambassador | null>('/ambassadors/applications/me').catch((error: ApiError) => {
      if (error.statusCode === 404) {
        throw { ...error, message: 'Ambassador applications are temporarily unavailable.' };
      }
      throw error;
    }),
  profile: () => get<Ambassador>(me),
  apply: (body: ApplicationInput) =>
    data<Ambassador>({
      method: 'post',
      url: '/ambassadors/applications',
      data: body,
      requireAuth: true,
    }),
  overview: () => get<AmbassadorOverview>(me + '/overview'),
  referrals: (page: number, status: string) =>
    get<AmbassadorPage<Referral>>(me + '/referrals', {
      page,
      limit: 20,
      status: status || undefined,
    }),
  earnings: (page: number, type: string) =>
    get<AmbassadorPage<LedgerEntry>>(me + '/earnings', {
      page,
      limit: 20,
      type: type || undefined,
    }),
  account: () => get<PayoutAccount | null>(me + '/payout-account'),
  saveAccount: (bankCode: string, accountNumber: string) =>
    data<{ accountName: string }>({
      method: 'put',
      url: me + '/payout-account',
      data: { bankCode, accountNumber },
      requireAuth: true,
    }),
  settings: () => get<{ minimumWithdrawal: number }>(me + '/settings'),
  withdrawals: (page: number, status = '', limit = 20) =>
    get<AmbassadorPage<Withdrawal>>(me + '/withdrawals', {
      page,
      limit,
      status: status || undefined,
    }),
  withdraw: (amount: number, id?: string) =>
    data<Withdrawal>({
      method: id ? 'patch' : 'post',
      url: me + '/withdrawals' + (id ? '/' + encodeURIComponent(id) : ''),
      data: { amount },
      requireAuth: true,
    }),
};

export const adminReferralPaths = {
  Applications: '/admin/ambassadors/applications',
  Ambassadors: '/admin/ambassadors',
  Referrals: '/admin/referral-program/referrals',
  Rewards: '/admin/referral-program/rewards',
  Transactions: '/admin/referral-program/transactions',
  Withdrawals: '/admin/referral-program/withdrawals',
  'Flagged activity': '/admin/referral-program/suspicious',
  'Price history': '/admin/referral-program/tiers/history',
};
export type AdminRow = Record<string, unknown>;
export const staffApi = {
  list: (section: keyof typeof adminReferralPaths, params: Query) =>
    get<AmbassadorPage<AdminRow>>(adminReferralPaths[section], params),
  ambassador: (id: string) =>
    get<AdminRow>('/admin/ambassadors/' + encodeURIComponent(id)),
  action: (
    withdrawal: boolean,
    id: string,
    action: string,
    body?: Record<string, string>
  ) =>
    data<unknown>({
      method: 'post',
      url:
        (withdrawal
          ? adminReferralPaths.Withdrawals
          : adminReferralPaths.Ambassadors) +
        '/' +
        encodeURIComponent(id) +
        '/' +
        action,
      data: body,
      requireAuth: true,
    }),
  tiers: () =>
    get<{ tiers: PriceTier[]; unlockThreshold?: number } | PriceTier[]>('/admin/referral-program/tiers'),
  saveTiers: (tiers: PriceTier[], unlockThreshold?: number) =>
    data<unknown>({
      method: 'put',
      url: '/admin/referral-program/tiers',
      data: unlockThreshold === undefined ? { tiers } : { tiers, unlockThreshold },
      requireAuth: true,
    }),
  report: (period: string, from: string) =>
    get<AdminRow>('/admin/referral-program/reports', { period, from }),
  csv: async (period: string, from: string) =>
    (
      await http.get<Blob>('/admin/referral-program/reports', {
        params: { period, from, format: 'csv' },
        responseType: 'blob',
        requireAuth: true,
      })
    ).data,
};
