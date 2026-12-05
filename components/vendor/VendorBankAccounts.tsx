import { useState, type Dispatch, type SetStateAction } from 'react';
import toast from 'react-hot-toast';
import FieldDropdown from '@/components/ui/FieldDropdown';
import { CreditCard, Info, Trash2 } from 'lucide-react';
import { ambassadorApi } from '@/lib/api-ambassador';
import { vendorApi, type VendorBankAccount } from '@/lib/api-vendor';
import { Feedback, useResource } from '@/components/ambassador/shared';

const MAX_BANK_ACCOUNTS = 2;

export default function VendorBankAccounts({
  bankAccountsList,
  setBankAccountsList,
}: {
  bankAccountsList: VendorBankAccount[];
  setBankAccountsList: Dispatch<SetStateAction<VendorBankAccount[]>>;
}) {
  const [accountNumber, setAccountNumber] = useState('');
  const banks = useResource(ambassadorApi.banks);
  const [preview, setPreview] = useState<{
    bankCode: string;
    accountNumber: string;
    accountName: string;
  }>();
  const [savingBank, setSavingBank] = useState(false);
  const [bankName, setBankName] = useState('');
  const [bankCode, setBankCode] = useState('');
  const [accountType, setAccountType] = useState<'savings' | 'current'>(
    'savings'
  );
  const [bankSearchText, setBankSearchText] = useState('');
  const [isBankDropdownOpen, setIsBankDropdownOpen] = useState(false);
  const handleAddBank = async () => {
    if (bankAccountsList.length >= MAX_BANK_ACCOUNTS) {
      toast.error(`Maximum of ${MAX_BANK_ACCOUNTS} bank accounts allowed`);
      return;
    }

    if (!accountNumber || accountNumber.length !== 10) {
      toast.error('Account number must be 10 digits');
      return;
    }
    if (!bankName || !bankCode) {
      toast.error('Please select a bank');
      return;
    }

    if (savingBank) return;
    setSavingBank(true);
    try {
      if (
        !preview ||
        preview.bankCode !== bankCode ||
        preview.accountNumber !== accountNumber
      ) {
        const result = await ambassadorApi.resolveBank('vendor', bankCode, accountNumber);
        setPreview({
          bankCode,
          accountNumber,
          accountName: result.accountName,
        });
        return;
      }
      const res = await vendorApi.addBankAccount({
        accountNumber,
        bankName,
        bankCode,
        accountType,
      });

      if (res.success && res.data) {
        setBankAccountsList((prev) => [...prev, res.data!]);
        setAccountNumber('');
        setPreview(undefined);
        setBankName('');
        setBankCode('');
        setBankSearchText('');
        toast.success('Bank account linked successfully!');
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to add bank account');
    } finally {
      setSavingBank(false);
    }
  };

  const handleDeleteBank = async (bankId: string) => {
    try {
      const res = await vendorApi.deleteBankAccount(bankId);
      if (res.success) {
        setBankAccountsList((prev) => prev.filter((a) => a.id !== bankId));
        toast.success('Bank account removed');
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to remove bank account');
    }
  };

  const handleSetPrimaryBank = async (bankId: string) => {
    try {
      const res = await vendorApi.setPrimaryBankAccount(bankId);
      if (res.success) {
        setBankAccountsList((prev) =>
          prev.map((a) => ({ ...a, isPrimary: a.id === bankId }))
        );
        toast.success('Primary account updated');
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to update primary bank account');
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-2xl font-extrabold text-[#228b22] flex items-center gap-2">
          <CreditCard className="w-6 h-6 text-[#228b22]" />
          Add Bank Account
        </h2>
        <p className="text-sm text-slate-500">
          Choose the account where you want to receive vendor transfers.
        </p>
        {bankAccountsList.length >= MAX_BANK_ACCOUNTS && (
          <div className="mt-2 p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-700 text-xs font-medium flex items-center gap-2">
            <Info size={14} />
            Maximum of {MAX_BANK_ACCOUNTS} bank accounts linked. You cannot add
            more.
          </div>
        )}
      </div>

      <div
        className={`bg-slate-50 border border-slate-100 rounded-2xl p-6 space-y-4 ${
          bankAccountsList.length >= MAX_BANK_ACCOUNTS
            ? 'opacity-50 pointer-events-none'
            : ''
        }`}
      >
        <h3 className="font-extrabold text-sm text-slate-700">
          Link Bank Account
        </h3>

        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4 items-start">
          <div className="relative">
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Bank Name
            </label>
            <input
              type="text"
              placeholder="Search Bank..."
              value={bankSearchText}
              onChange={(e) => {
                setBankSearchText(e.target.value);
                setBankCode('');
                setBankName('');
                setIsBankDropdownOpen(true);
              }}
              onFocus={() => setIsBankDropdownOpen(true)}
              onKeyDown={(event) => {
                if (event.key === 'Escape') setIsBankDropdownOpen(false);
              }}
              className="w-full bg-white border-2 border-slate-200 hover:border-slate-300 focus:border-[#228b22] focus:ring-2 focus:ring-brand-500/10 rounded-xl px-4 py-3 text-sm outline-none text-slate-800 font-medium"
              disabled={bankAccountsList.length >= MAX_BANK_ACCOUNTS}
            />
            {isBankDropdownOpen && (
              <FieldDropdown className="z-30 rounded-xl border border-slate-200 bg-white shadow-lg">
                {(banks.value?.banks ?? [])
                  .filter((b) =>
                    b.name.toLowerCase().includes(bankSearchText.toLowerCase())
                  )
                  .map((bank) => (
                    <button
                      type="button"
                      key={bank.code}
                      onClick={() => {
                        setBankName(bank.name);
                        setBankCode(bank.code);
                        setBankSearchText(bank.name);
                        setIsBankDropdownOpen(false);
                      }}
                      className="w-full text-left px-4 py-2.5 text-xs hover:bg-brand-50 text-slate-700 font-medium border-b border-slate-50 last:border-0"
                    >
                      {bank.name}
                    </button>
                  ))}
              </FieldDropdown>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Account Number
            </label>
            <input
              type="text"
              maxLength={10}
              value={accountNumber}
              onChange={(e) =>
                setAccountNumber(e.target.value.replace(/\D/g, ''))
              }
              placeholder="10-digit NUBAN"
              className="w-full bg-white border-2 border-slate-200 hover:border-slate-300 focus:border-[#228b22] focus:ring-2 focus:ring-brand-500/10 rounded-xl px-4 py-3 text-sm outline-none text-slate-800 font-medium"
              disabled={bankAccountsList.length >= MAX_BANK_ACCOUNTS}
            />
            <p className="text-[10px] text-slate-400 mt-1">
              Enter exactly 10 digits
            </p>
          </div>

          <div aria-live="polite">
            <Feedback resource={banks} />
            {preview?.bankCode === bankCode &&
              preview?.accountNumber === accountNumber && (
                <p>
                  Verified account holder ·{' '}
                  <strong>{preview.accountName}</strong>
                </p>
              )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Account Type
            </label>
            <select
              aria-label="Account type"
              value={accountType}
              disabled={savingBank}
              onChange={(event) =>
                setAccountType(event.target.value as 'current' | 'savings')
              }
            >
              <option value="savings">Savings</option>
              <option value="current">Current</option>
            </select>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleAddBank}
            disabled={
              savingBank || bankAccountsList.length >= MAX_BANK_ACCOUNTS
            }
            className="bg-[#228b22] hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed text-white font-extrabold text-xs px-6 py-2.5 rounded-xl transition-all"
          >
            {preview?.bankCode === bankCode &&
            preview?.accountNumber === accountNumber
              ? 'Confirm and save account'
              : 'Verify account'}
          </button>
        </div>
      </div>

      <div className="space-y-3">
        <h3 className="font-extrabold text-sm text-slate-700">
          Linked Accounts ({bankAccountsList.length}/{MAX_BANK_ACCOUNTS})
        </h3>
        {bankAccountsList.length === 0 ? (
          <p className="text-xs text-slate-400 italic">
            No bank accounts linked yet.
          </p>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {bankAccountsList.map((acc) => (
              <div
                key={acc.id}
                className="border border-slate-200 rounded-2xl p-5 bg-white shadow-sm flex justify-between items-start relative overflow-hidden"
              >
                {acc.isPrimary && (
                  <div className="absolute right-0 top-0 bg-green-500 text-white text-[9px] font-black uppercase px-2 py-0.5 rounded-bl-lg">
                    Primary
                  </div>
                )}

                <div className="space-y-1">
                  <p className="text-xs font-extrabold text-slate-700">
                    {acc.bankName}
                  </p>
                  <p className="text-[10px] text-slate-400 tracking-wider">
                    Number: ••••{acc.accountNumber.slice(-4)}
                  </p>
                  <p className="text-xs font-bold text-slate-800">
                    {acc.accountName}
                  </p>

                  {!acc.isPrimary && (
                    <button
                      type="button"
                      onClick={() => handleSetPrimaryBank(acc.id)}
                      className="text-[10px] font-bold text-brand-600 hover:text-brand-700 hover:underline mt-2 block"
                    >
                      Make Primary
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => handleDeleteBank(acc.id)}
                  className="text-red-500 hover:text-red-700 transition-colors p-1"
                  title="Delete account"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
