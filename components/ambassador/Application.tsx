'use client';
import { useCallback, useRef, useState } from 'react';
import { parsePhoneNumber } from 'react-phone-number-input';
import { authApi } from '@/lib/api';
import { ambassadorApi } from '@/lib/api-ambassador';
import type { Ambassador } from '@/lib/ambassador-types';
import { errorText, Feedback, Panel, useResource } from './shared';

async function profile() {
  const res = await authApi.getProfile();
  if (!res.success || !res.data)
    throw new Error('Your account information could not be loaded.');
  return res.data as {
    firstName: string;
    lastName: string;
    email: string;
    phoneNumber?: string;
  };
}
export function Application({
  previous,
  onSaved,
}: {
  previous: Ambassador | null;
  onSaved: () => void;
}) {
  const user = useResource(profile);
  const locations = useResource(ambassadorApi.locations);
  const [state, setState] = useState(previous?.state ?? '');
  const [city, setCity] = useState(previous?.city ?? '');
  const [institution, setInstitution] = useState(
    previous?.institutionName ?? ''
  );
  const institutions = useResource(
    useCallback(() => ambassadorApi.institutions(state), [state]),
    Boolean(state)
  );
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState('');
  const cities =
    locations.value?.states.find((s) => s.name === state)?.cities ?? [];
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current || !user.value || !cities.includes(city)) return;
    const form = new FormData(event.currentTarget);
    const phoneInput = String(form.get('phone') ?? '').trim();
    const whatsappInput = String(form.get('whatsapp') ?? '').trim();
    const phone = parsePhoneNumber(phoneInput, 'NG');
    const whatsapp = whatsappInput
      ? parsePhoneNumber(whatsappInput, 'NG')
      : undefined;
    if (!user.value.phoneNumber && !phone?.isValid()) {
      setError('Enter a valid phone number.');
      return;
    }
    if (whatsappInput && !whatsapp?.isValid()) {
      setError('Enter a valid WhatsApp number.');
      return;
    }
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await ambassadorApi.apply({
        state,
        city,
        phoneNumber: user.value.phoneNumber ? undefined : phone?.number,
        whatsappNumber: whatsapp?.number,
        institutionName: institutions.value?.institutions.find(
          (i) => i.name.toLowerCase() === institution.toLowerCase()
        )?.name,
      });
      onSaved();
    } catch (e) {
      setError(errorText(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <Panel title="Application details">
      <Feedback resource={user} />
      <Feedback resource={locations} />
      {user.value && locations.value && (
        <form className="am-stack" onSubmit={submit}>
          <div className="am-grid">
            <label className="am-field">
              Name
              <input
                readOnly
                value={user.value.firstName + ' ' + user.value.lastName}
              />
            </label>
            <label className="am-field">
              Email
              <input readOnly value={user.value.email} />
            </label>
            <label className="am-field">
              Phone number
              <input
                type="tel"
                name="phone"
                required
                defaultValue={user.value.phoneNumber ?? previous?.phoneNumber}
                readOnly={Boolean(user.value.phoneNumber)}
              />
            </label>
            <label className="am-field">
              WhatsApp number (optional)
              <input
                type="tel"
                name="whatsapp"
                placeholder="Defaults to your phone number"
                defaultValue={previous?.whatsappNumber}
              />
            </label>
            <label className="am-field">
              State
              <select
                aria-label="State"
                required
                value={state}
                onChange={(e) => {
                  setState(e.target.value);
                  setCity('');
                  setInstitution('');
                }}
              >
                <option value="">Choose a state</option>
                {locations.value.states.map((s) => (
                  <option key={s.name}>{s.name}</option>
                ))}
              </select>
            </label>
            <label className="am-field">
              City
              <select
                aria-label="City"
                required
                disabled={!state}
                value={city}
                onChange={(e) => setCity(e.target.value)}
              >
                <option value="">Choose a city</option>
                {cities.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className="am-field">
              Institution (optional)
              <select
                aria-label="Institution (optional)"
                disabled={!institutions.value}
                value={
                  institutions.value?.institutions.find(
                    (i) => i.name.toLowerCase() === institution.toLowerCase()
                  )?.name ?? ''
                }
                onChange={(e) => setInstitution(e.target.value)}
              >
                <option value="">Choose an institution</option>
                {institutions.value?.institutions.map((i) => (
                  <option key={i.id}>{i.name}</option>
                ))}
              </select>
            </label>
          </div>
          <Feedback resource={institutions} />
          {error && (
            <div role="alert" className="am-notice">
              {error}{' '}
              <button type="button" className="am-link" onClick={onSaved}>
                Check application status
              </button>
            </div>
          )}
          <div>
            <button
              className="am-primary"
              disabled={busy || !cities.includes(city)}
            >
              {busy ? 'Submitting…' : 'Submit application'}
            </button>
          </div>
        </form>
      )}
    </Panel>
  );
}
