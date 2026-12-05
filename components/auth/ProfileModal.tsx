'use client';

import { useId, useRef, useState, type KeyboardEvent } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { CircleHelp, LogOut, MapPin, Monitor, ShieldCheck, UserRound } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/lib/hooks';
import { logout } from '@/lib/features/auth/authSlice';
import { authApi } from '@/lib/api';
import { Modal } from '@/components/ui/Modal';
import { ProfileTab } from './ProfileTab';
import { SecurityTab } from './SecurityTab';
import { SessionsTab } from './SessionsTab';
import { AddressesTab } from './AddressesTab';
import './account.css';

const sections = [
  { id: 'profile', label: 'Profile', icon: UserRound },
  { id: 'addresses', label: 'Addresses', icon: MapPin },
  { id: 'security', label: 'Security', icon: ShieldCheck },
  { id: 'sessions', label: 'Sessions', icon: Monitor },
] as const;

type Section = (typeof sections)[number]['id'];

export function ProfileModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const dispatch = useAppDispatch();
  const user = useAppSelector(state => state.auth.user);
  const [section, setSection] = useState<Section>('profile');
  const [signingOut, setSigningOut] = useState(false);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const id = useId();

  async function signOut() {
    setSigningOut(true);
    try {
      await authApi.logoutCurrentSession();
    } catch (error) {
      console.error('Logout error', error);
    } finally {
      dispatch(logout());
      onClose();
      setSigningOut(false);
    }
  }

  function navigateTabs(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let target: number;
    switch (event.key) {
      case 'Home': target = 0; break;
      case 'End': target = sections.length - 1; break;
      case 'ArrowDown':
      case 'ArrowRight': target = (index + 1) % sections.length; break;
      case 'ArrowUp':
      case 'ArrowLeft': target = (index + sections.length - 1) % sections.length; break;
      default: return;
    }
    event.preventDefault();
    setSection(sections[target].id);
    tabs.current[target]?.focus();
  }

  if (!user) return null;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="My account" size="2xl" className="ek-account-dialog">
      <div className="account-layout">
        <div className="account-rail">
          <Image className="account-brand" src="/brand/ekivamart-logo.svg" alt="EkivaMart" width={76} height={43} />
          <div role="tablist" aria-label="Account settings" className="account-tabs">
            {sections.map(({ id: key, label, icon: Icon }, index) => (
              <button
                key={key}
                ref={node => { tabs.current[index] = node; }}
                type="button"
                role="tab"
                id={id + '-tab-' + key}
                aria-selected={section === key}
                aria-controls={id + '-panel-' + key}
                tabIndex={section === key ? 0 : -1}
                onKeyDown={event => navigateTabs(event, index)}
                onClick={() => setSection(key)}
              >
                <Icon size={18} aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="account-content">
          {sections.map(({ id: key }) => (
            <div key={key} role="tabpanel" hidden={section !== key}
              id={id + '-panel-' + key} aria-labelledby={id + '-tab-' + key} tabIndex={0}>
              {section === key && (
                key === 'profile' ? <ProfileTab onClose={onClose} /> :
                key === 'addresses' ? <AddressesTab /> :
                key === 'security' ? <SecurityTab /> : <SessionsTab onClose={onClose} />
              )}
            </div>
          ))}
        </div>

        <div className="account-utilities">
          <Link href="/support" onClick={onClose}><CircleHelp size={17} aria-hidden="true" />Help centre</Link>
          <button type="button" onClick={signOut} disabled={signingOut}>
            <LogOut size={17} aria-hidden="true" />{signingOut ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
