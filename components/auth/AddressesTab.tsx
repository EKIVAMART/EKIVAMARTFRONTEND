'use client';

import React, { useState, useEffect } from 'react';
import { Plus, Trash2, Edit3, Loader2, Home } from '@/components/ui/platform-icons';
import { userAddressApi, SavedAddressItem, SavedAddressPayload } from '@/lib/api';
import toast from 'react-hot-toast';

import { DeliveryLocationPicker } from '@/components/DeliveryLocationPicker';
import { refreshCoverage, locationError } from '@/lib/delivery-coverage';

type Address = SavedAddressItem & Partial<Record<'name' | 'street' | 'address' | 'zip' | 'zipCode' | 'phone', string>>;
type AddressTabProps = { initialAddress?: Address; onSaved?(): void; onCancel?(): void };

function addressFields(address?: Address): SavedAddressPayload {
  return {
    fullName: address?.fullName || address?.name || '',
    addressLine1: address?.addressLine1 || address?.street || address?.address || '',
    addressLine2: address?.addressLine2 || '',
    lga: address?.lga || '',
    town: address?.town || '',
    state: address?.state || '',
    postalCode: address?.postalCode || address?.zip || address?.zipCode || '',
    country: address?.country || 'Nigeria',
    phoneNumber: address?.phoneNumber || address?.phone || '',
  };
}

function errorMessage(error: unknown, fallback: string) {
  return error && typeof error === 'object' && 'message' in error && typeof error.message === 'string'
    ? error.message : fallback;
}

export function AddressesTab(props: AddressTabProps = {}) {
  return <AddressEditor key={props.initialAddress?.id} {...props} />;
}

function AddressEditor({ initialAddress, onSaved, onCancel }: AddressTabProps) {
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const [loadError, setLoadError] = useState('');
  const [isAdding, setIsAdding] = useState(Boolean(initialAddress));
  const [editingAddress, setEditingAddress] = useState<Address | null>(initialAddress ?? null);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState(() => addressFields(initialAddress));

  useEffect(() => {
    let current = true;
    async function fetchAddresses() {
      try {
        const res = await userAddressApi.list();
        if (!res?.success) throw new Error(res?.message || 'Could not load your addresses.');
        const legacyItems = (res as { items?: Address[] }).items;
        const items = [res.data, res.data?.items, res.data?.data, legacyItems].find(Array.isArray);
        if (current) setAddresses(items || []);
      } catch (error) {
        if (current) setLoadError(errorMessage(error, 'Could not load your addresses.'));
      } finally {
        if (current) setLoading(false);
      }
    }
    void fetchAddresses();
    return () => { current = false; };
  }, [revision]);

  function loadAddresses() {
    setLoading(true);
    setLoadError('');
    setRevision(value => value + 1);
  }

  function handleOpenEdit(address?: Address) {
    setEditingAddress(address ?? null);
    setFormData(addressFields(address));
    setIsAdding(true);
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this address?')) return;
    const deleteToast = toast.loading('Deleting address...');
    try {
      const res = await userAddressApi.delete(id);
      if (res?.success) {
        toast.success('Address deleted successfully', { id: deleteToast });
        setAddresses((prev) => prev.filter((a) => a.id !== id));
      } else {
        toast.error(res?.message || 'Failed to delete address', { id: deleteToast });
      }
    } catch (err) {
      toast.error(errorMessage(err, 'Failed to delete address'), { id: deleteToast });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.fullName || !formData.lga?.trim() || !formData.town?.trim() || !formData.state || !formData.phoneNumber) {
      toast.error('Please fill in all required address fields.');
      return;
    }

    const payload = { ...formData, addressLine1: formData.addressLine1?.trim() || undefined, postalCode: formData.postalCode?.trim() || undefined, town: formData.town.trim(), lga: formData.lga.trim() };
    setSaving(true);
    const saveToast = toast.loading(editingAddress ? 'Updating address...' : 'Saving address...');

    try {
      if (editingAddress) {
        const res = await userAddressApi.update(editingAddress.id, payload);
        if (res?.success) {
          toast.success('Address updated successfully', { id: saveToast });
          setIsAdding(false);
          loadAddresses();
          onSaved?.();
        } else {
          toast.error(res?.message || 'Failed to update address', { id: saveToast });
        }
      } else {
        const res = await userAddressApi.create(payload);
        if (res?.success) {
          toast.success('Address saved to profile', { id: saveToast });
          setIsAdding(false);
          loadAddresses();
          onSaved?.();
        } else {
          toast.error(res?.message || 'Failed to save address', { id: saveToast });
        }
      }
    } catch (err) {
      const message = errorMessage(err, 'Error saving address');
      if (locationError(message)) refreshCoverage();
      toast.error(message, { id: saveToast });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h4 className="account-panel-heading text-lg font-bold text-gray-800">
            Saved addresses
          </h4>
        </div>
        {!isAdding && (
          <button
            onClick={() => handleOpenEdit()}
            className="px-3 py-1.5 min-h-11 bg-[#183d27] text-white rounded-lg text-xs font-bold flex items-center gap-1 hover:opacity-90 transition shadow-xs"
          >
            <Plus size={14} /> Add address
          </button>
        )}
      </div>

      {isAdding ? (
        <form onSubmit={handleSubmit} className="bg-white p-4 rounded-xl border border-gray-200 space-y-3">
          <div className="flex items-center justify-between border-b pb-2">
            <span className="text-xs font-bold text-[#183d27]">
              {editingAddress ? 'Edit address' : 'Add a shipping address'}
            </span>
            <button
              type="button"
              onClick={() => { setIsAdding(false); onCancel?.(); }}
              className="text-xs text-gray-400 hover:text-gray-600 font-semibold"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="saved-address-name" className="text-[11px] font-bold text-gray-600 block mb-1">Full name *</label>
              <input id="saved-address-name"
                type="text"
                required
                value={formData.fullName}
                onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                placeholder="Jane Doe"
                className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-[#183d27]"
              />
            </div>
            <div>
              <label htmlFor="saved-address-phone" className="text-[11px] font-bold text-gray-600 block mb-1">Phone number *</label>
              <input id="saved-address-phone"
                type="tel"
                required
                value={formData.phoneNumber}
                onChange={(e) => setFormData({ ...formData, phoneNumber: e.target.value })}
                placeholder="+2348012345678"
                className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-[#183d27]"
              />
            </div>
          </div>

          <DeliveryLocationPicker value={formData} onChange={location => setFormData(prev => ({ ...prev, ...location }))}
            street={formData.addressLine1} onStreet={addressLine1 => setFormData(prev => ({ ...prev, addressLine1 }))}/>
          <div>
            <label htmlFor="saved-address-line2" className="text-[11px] font-bold text-gray-600 block mb-1">Address line 2 (optional)</label>
            <input id="saved-address-line2"
              type="text"
              value={formData.addressLine2 || ''}
              onChange={(e) => setFormData({ ...formData, addressLine2: e.target.value })}
              placeholder="Suite 4B"
              className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-[#183d27]"
            />
          </div>

          <label className="block text-xs font-semibold text-slate-700">Postal code (optional)
            <input className="mt-1 block w-full rounded-lg border px-3 py-2" value={formData.postalCode ?? ''} onChange={e => setFormData({ ...formData, postalCode: e.target.value })}/>
          </label>
          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => { setIsAdding(false); onCancel?.(); }}
              className="px-3 py-1.5 border border-gray-200 text-gray-600 text-xs font-semibold rounded-lg hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-1.5 min-h-11 bg-[#183d27] text-white text-xs font-bold rounded-lg hover:opacity-90 disabled:opacity-50"
            >
              {saving ? 'Saving...' : editingAddress ? 'Update Address' : 'Save Address'}
            </button>
          </div>
        </form>
      ) : loading ? (
        <div className="flex items-center justify-center py-8 text-gray-400 gap-2">
          <Loader2 className="animate-spin" size={20} />
          <span className="text-xs">Loading addresses...</span>
        </div>
      ) : loadError ? (
        <div role="alert" className="space-y-2 py-4">
          <p>{loadError}</p><button type="button" onClick={loadAddresses} className="min-h-11 underline">Try again</button>
        </div>
      ) : addresses.length === 0 ? (
        <div className="bg-gray-50 p-6 rounded-lg text-center border border-gray-200">
          <Home className="mx-auto text-gray-300 mb-2" size={32} />
          <p className="text-xs text-gray-500 font-medium">No saved addresses yet.</p>
          <button
            onClick={() => handleOpenEdit()}
            className="mt-3 text-xs font-bold text-[#228b22] hover:underline"
          >
            + Add your first address
          </button>
        </div>
      ) : (
        <ul className="divide-y divide-[#e2e7e1] border-y border-[#e2e7e1]">
          {addresses.map(addr => {
            const address = addressFields(addr);
            return (
              <li key={addr.id} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 py-4">
                <div className="min-w-0 flex-1 text-sm text-[#526056]">
                  <div className="mb-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <strong className="text-base text-[#202820]">{address.fullName || 'Address'}</strong>
                    {addr.isDefault && <span className="text-xs font-semibold text-[#316542]">Default</span>}
                    {(!addr.lga || !addr.town) && <span className="text-xs">Please update</span>}
                  </div>
                  <p>{[address.addressLine1, address.addressLine2].filter(Boolean).join(', ')}</p>
                  <p>{[addr.town || addr.city, addr.lga, addr.state].filter(Boolean).join(', ')} {addr.postalCode}</p>
                  <p>{addr.country}</p>
                  {address.phoneNumber && <p className="mt-2">{address.phoneNumber}</p>}
                </div>
                <div className="flex items-center">
                  <button type="button" onClick={() => handleOpenEdit(addr)} title="Edit address"
                    aria-label={'Edit address for ' + address.fullName}
                    className="grid min-h-11 min-w-11 place-items-center rounded-md text-[#183d27] hover:bg-[#f3f6ee]">
                    <Edit3 size={17} aria-hidden="true" />
                  </button>
                  <button type="button" onClick={() => handleDelete(addr.id)} title="Delete address"
                    aria-label={'Delete address for ' + address.fullName}
                    className="grid min-h-11 min-w-11 place-items-center rounded-md text-gray-600 hover:bg-red-50 hover:text-red-700">
                    <Trash2 size={17} aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
