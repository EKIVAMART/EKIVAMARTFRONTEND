'use client';
import { useState } from 'react';
import Link from 'next/link';
import { SignupModal } from '@/components/auth/SignupModal';
import { useHydrated } from '@/lib/hooks/use-hydrated';
import { useAppSelector } from '@/lib/hooks';
import '@/components/ambassador/ambassador.css';

export default function SignupEntry({ code }: { code: string }) {
  const [open, setOpen] = useState(true);
  const hydrated = useHydrated();
  const authenticated = useAppSelector((state) => state.auth.isAuthenticated);
  const signedIn = hydrated && authenticated;
  return (
    <section className="am">
      <div className="am-wrap">
        <div className="am-panel am-stack">
          <h1>{signedIn ? 'Your EkivaMart account' : 'Join EkivaMart'}</h1>
          {signedIn ? (
            <p>
              You’re already signed in. Referral codes apply when a new shopper
              creates an account by email.
            </p>
          ) : (
            <div>
              <button className="am-primary" onClick={() => setOpen(true)}>
                Create an account
              </button>
            </div>
          )}
          <Link className="am-link" href="/ambassador">
            Student Ambassador programme
          </Link>
        </div>
      </div>
      {hydrated && !signedIn && (
        <SignupModal
          initialCode={code}
          isOpen={open}
          onClose={() => setOpen(false)}
          onSwitchToLogin={() => {
            setOpen(false);
            window.dispatchEvent(new Event('ekivamart:sign-in'));
          }}
        />
      )}
    </section>
  );
}
