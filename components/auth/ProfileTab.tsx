'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Check, GraduationCap, Pencil, Store } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/lib/hooks';
import { setUser } from '@/lib/features/auth/authSlice';
import { authApi } from '@/lib/api';

export function ProfileTab({ onClose }: { onClose: () => void }) {
  const dispatch = useAppDispatch();
  const user = useAppSelector(state => state.auth.user);
  const [draft, setDraft] = useState<{ firstName: string; lastName: string; photo: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [failedPhoto, setFailedPhoto] = useState('');
  const editButton = useRef<HTMLButtonElement>(null);
  const firstField = useRef<HTMLInputElement>(null);
  const changing = draft !== null;
  const wasChanging = useRef(false);
  useEffect(() => {
    if (changing) firstField.current?.focus();
    else if (wasChanging.current) editButton.current?.focus({ preventScroll: true });
    wasChanging.current = changing;
  }, [changing]);

  if (!user) return null;
  const name = [user.firstName, user.lastName].filter(Boolean).join(' ') || 'Your profile';
  const initials = [user.firstName?.[0], user.lastName?.[0]].join('').toUpperCase() || user.email?.[0]?.toUpperCase();
  const role = user.role?.toLowerCase().replace(/[_-]/g, ' ');
  const photo = user.profilePicture;
  const showPhoto = photo && /^https?:\/\//i.test(photo) && photo !== failedPhoto;

  function beginEdit() {
    if (!user) return;
    setDraft({ firstName: user.firstName || '', lastName: user.lastName || '', photo: user.profilePicture || '' });
    setError('');
    setSaved(false);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!draft || !user || saving) return;
    const firstName = draft.firstName.trim();
    const lastName = draft.lastName.trim();
    const photoUrl = draft.photo.trim();
    if (!firstName || !lastName) {
      setError('Enter your first and last name.');
      return;
    }
    if (photoUrl !== (photo || '') && !/^https:\/\//i.test(photoUrl)) {
      setError('Enter an HTTPS link for your profile photo.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const changes = { firstName, lastName, ...(photoUrl !== (photo || '') && { avatar: photoUrl }) };
      const response = await authApi.updateProfile(changes);
      if (!response?.data) throw new Error('Your changes could not be confirmed. Please try again.');
      dispatch(setUser({ ...user, ...response.data }));
      setDraft(null);
      setSaved(true);
    } catch (err) {
      const message = err && typeof err === 'object' && 'message' in err ? err.message : null;
      setError(typeof message === 'string' ? message : 'Your changes could not be saved. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div className="account-identity">
        <div className="account-avatar" aria-hidden="true">
          {showPhoto ? (
            <Image src={photo} alt="" width={64} height={64} unoptimized
              referrerPolicy="no-referrer" onError={() => setFailedPhoto(photo)} />
          ) : initials}
        </div>
        <div>
          <h3>{name}</h3>
          {role && <p className="account-role">{role} account</p>}
        </div>
      </div>

      <section className="account-details" aria-labelledby="account-personal-details">
        <div className="account-section-head">
          <h4 id="account-personal-details">Personal details</h4>
          {!draft && <button ref={editButton} className="account-edit" type="button" onClick={beginEdit}>
            <Pencil size={15} aria-hidden="true" />Edit profile
          </button>}
        </div>
        {draft ? (
          <form onSubmit={submit} className="account-edit-form">
            <div className="account-names">
              <label>First name<input ref={firstField} autoComplete="given-name" required maxLength={50}
                value={draft.firstName} onChange={e => setDraft({ ...draft, firstName: e.target.value })} /></label>
              <label>Last name<input autoComplete="family-name" required maxLength={50}
                value={draft.lastName} onChange={e => setDraft({ ...draft, lastName: e.target.value })} /></label>
            </div>
            <label>Profile photo link {!photo && <small>(optional)</small>}<input type="url" inputMode="url" autoComplete="url"
              placeholder="https://" value={draft.photo} required={Boolean(photo)}
              onChange={e => setDraft({ ...draft, photo: e.target.value })} /></label>
            {error && <p className="account-error" role="alert">{error}</p>}
            <div className="account-actions">
              <button className="account-primary" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button>
              <button className="account-edit" type="button" disabled={saving}
                onClick={() => { setDraft(null); setError(''); }}>Cancel</button>
            </div>
          </form>
        ) : (
          <dl className="account-facts">
            <div><dt>First name</dt><dd>{user.firstName || '—'}</dd></div>
            <div><dt>Last name</dt><dd>{user.lastName || '—'}</dd></div>
            <div className="account-email"><dt>Email address</dt><dd>
              {user.email}
              {user.isEmailVerified && <span className="account-verified"><Check size={15} aria-hidden="true" />Verified</span>}
            </dd></div>
          </dl>
        )}
        {saved && <p className="account-saved" role="status">Profile updated.</p>}
      </section>

      <div className="account-links">
        <Link className="account-programme" href="/ambassador" onClick={onClose}>
          <GraduationCap size={26} strokeWidth={1.6} aria-hidden="true" />
          <span><strong>Student Ambassador programme</strong><small>Applications, referrals and earnings</small></span>
          <ArrowRight size={19} aria-hidden="true" />
        </Link>
        {role === 'vendor' && <Link className="account-vendor-link" href="/vendor/dashboard" onClick={onClose}>
          <Store size={18} aria-hidden="true" />Vendor dashboard<ArrowRight size={17} aria-hidden="true" />
        </Link>}
      </div>
    </>
  );
}
