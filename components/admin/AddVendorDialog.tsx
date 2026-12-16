'use client';

import { type FormEvent, useRef, useState } from 'react';
import { Description, Dialog, DialogPanel, DialogTitle } from '@headlessui/react';
import { toast } from 'react-hot-toast';
import { adminVendorApi, type AdminCreateVendorInput, type AdminCreatedVendor } from '@/lib/api-vendor';

interface AddVendorDialogProps {
  onClose: () => void;
  onCreated: (vendor: AdminCreatedVendor) => void;
}

const vendorTypes = {
  individual: 'Individual',
  registered_business: 'Registered business',
  brand: 'Brand',
  reseller: 'Reseller',
  dropshipper: 'Dropshipper',
} satisfies Record<AdminCreateVendorInput['vendorType'], string>;

const textFields = [
  { name: 'storeName', label: 'Store name', type: 'text', minLength: 3, maxLength: 100 },
  { name: 'email', label: 'Seller account email', type: 'email', maxLength: 255 },
  { name: 'firstName', label: 'Seller first name', type: 'text', maxLength: 50 },
  { name: 'lastName', label: 'Seller last name', type: 'text', maxLength: 50 },
] as const;

const controlClass = 'min-h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900';

export default function AddVendorDialog({ onClose, onCreated }: AddVendorDialogProps) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const inFlight = useRef(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (inFlight.current) return;

    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? '').trim();
    const input: AdminCreateVendorInput = {
      storeName: text('storeName'),
      email: text('email'),
      firstName: text('firstName'),
      lastName: text('lastName'),
      vendorType: text('vendorType') as AdminCreateVendorInput['vendorType'],
      sellerVerified: form.has('sellerVerified'),
    };

    inFlight.current = true;
    setSaving(true);
    setError('');
    try {
      const result = await adminVendorApi.createVendor(input);
      if (!result.success || !result.data?.vendorId) {
        throw new Error(result.message || 'Could not add vendor.');
      }
      toast.success(result.data.accountCreated
        ? 'Store activated. The seller can sign up with this email to access it.'
        : 'Store activated. The seller can sign in to access it.');
      onCreated(result.data);
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not add vendor. Please try again.');
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  };

  return (
    <Dialog open onClose={() => { if (!inFlight.current) onClose(); }} className="relative z-[300]">
      <div className="fixed inset-0 overflow-y-auto dashboard-dialog-overlay">
        <div className="flex min-h-full items-center justify-center p-4">
          <DialogPanel className="dashboard-dialog dashboard-dialog--form w-full bg-white">
            <div className="dashboard-dialog-header border-b px-5 py-4">
              <DialogTitle className="text-lg font-semibold text-slate-900">Add vendor</DialogTitle>
            </div>
            <form onSubmit={submit}>
              <div className="space-y-4 px-5 py-4">
                <Description className="text-sm text-slate-600">
                  Adding a vendor activates the store immediately. Sellers use the account email
                  below to sign in, or to sign up if they’re new to EkivaMart.
                </Description>
                <fieldset disabled={saving} className="grid gap-4 sm:grid-cols-2">
                  {textFields.map((field, index) => (
                    <label key={field.name} className="grid gap-1 text-sm font-medium text-slate-700">
                      {field.label}
                      <input {...field} required data-autofocus={index === 0 || undefined} className={controlClass} />
                    </label>
                  ))}
                  <label className="grid gap-1 text-sm font-medium text-slate-700 sm:col-span-2">
                    Vendor type
                    <select name="vendorType" className={controlClass} defaultValue="individual">
                      {Object.entries(vendorTypes).map(([value, label]) => (
                        <option key={value} value={value}>{label}</option>
                      ))}
                    </select>
                  </label>
                  <label className="flex items-start gap-2 text-sm text-slate-700 sm:col-span-2">
                    <input name="sellerVerified" type="checkbox" required className="mt-1 accent-emerald-800" />
                    I’ve verified the seller and they’re ready to sell on EkivaMart.
                  </label>
                </fieldset>
                {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
              </div>
              <div className="dashboard-dialog-footer flex justify-end gap-3 border-t px-5 py-4">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={saving}
                  className="min-h-10 rounded-md border border-slate-300 px-4 text-sm font-medium text-slate-700 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-10 rounded-md bg-emerald-800 px-4 text-sm font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
                >
                  {saving ? 'Adding vendor…' : 'Add vendor'}
                </button>
              </div>
            </form>
          </DialogPanel>
        </div>
      </div>
    </Dialog>
  );
}
