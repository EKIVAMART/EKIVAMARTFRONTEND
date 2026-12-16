'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useHydrated } from '@/lib/hooks/use-hydrated';
import { useAppSelector } from '@/lib/hooks';
import { ambassadorApi } from '@/lib/api-ambassador';
import { Program } from './Program';
import { ProgramGuide } from './ProgramGuide';
import { Application } from './Application';
import { Dashboard } from './Dashboard';
import { Feedback, Panel, Status, useResource } from './shared';
import { date } from '@/lib/referrals';

function Membership() {
  const application = useResource(ambassadorApi.application);
  const [reapply, setReapply] = useState(false);
  const record = application.value;
  if (record === undefined)
    return (
      <Panel title="Your application">
        <Feedback resource={application} />
      </Panel>
    );
  if (record?.status === 'APPROVED' || record?.status === 'SUSPENDED')
    return (
      <Dashboard initial={record} refreshApplication={application.reload} />
    );
  if (record && !(record.status === 'REJECTED' && reapply))
    return (
      <section className="am-panel am-review-state">
        <header className="am-account-head">
          <div>
            <p className="am-kicker">Ambassador Program</p>
            <h1>
              {record.status === 'PENDING'
                ? 'Application under review'
                : 'Application declined'}
            </h1>
          </div>
        </header>
        <div className="am-stack">
          <div>
            <Status value={record.status} />{' '}
            <span className="am-muted">Applied {date(record.appliedAt)}</span>
          </div>
          <p>
            {record.status === 'PENDING'
              ? 'We’ll email you and send an in-app notification when your application is approved.'
              : record.rejectionReason || 'Your application was declined.'}
          </p>
          <div className="am-actions">
            {record.status === 'REJECTED' && (
              <button className="am-primary" onClick={() => setReapply(true)}>
                Apply again
              </button>
            )}
            <button className="am-secondary" onClick={application.reload}>
              Refresh status
            </button>
          </div>
        </div>
      </section>
    );
  return (
    <>
      <header className="am-account-head">
        <div>
          <p className="am-kicker">Ambassador Program</p>
          <h1>Ambassador application</h1>
        </div>
      </header>
      <Application
        previous={record}
        onSaved={() => {
          setReapply(false);
          application.reload();
        }}
      />
    </>
  );
}
export default function AmbassadorHome() {
  const user = useAppSelector((s) => s.auth.user);
  const hydrated = useHydrated();
  const authenticated = useAppSelector((s) => s.auth.isAuthenticated);
  const signedIn = hydrated && authenticated;
  const [guideOpen, setGuideOpen] = useState(false);
  useEffect(() => {
    const reveal = () => {
      if (window.location.hash === '#how-it-works') setGuideOpen(true);
    };
    reveal();
    window.addEventListener('hashchange', reveal);
    return () => window.removeEventListener('hashchange', reveal);
  }, []);
  return (
    <div className="am">
      <div className="am-wrap">
        {signedIn ? (
          <Membership key={user?.id ?? 'session'} />
        ) : (
          <header className="am-join">
            <div className="am-join-copy">
              <p className="am-kicker">EkivaMart referrals</p>
              <h1>Ambassador Program</h1>
              <p>
                Introduce your campus and community to EkivaMart. Earn rewards
                on eligible purchases until each shopper uses their discount.
              </p>
              <ApplicationActions />
              <a className="am-join-guide-link" href="#how-it-works">See how referrals work</a>
            </div>
            <div className="am-join-image">
              <Image src="/images/collections/campus-ambassadors.webp" fill priority
                sizes="(max-width: 740px) 94vw, (max-width: 1200px) 43vw, 560px"
                alt="Two university students looking at a phone together on campus" />
            </div>
          </header>
        )}
        <Panel title="What we expect from ambassadors">
          <p>
            As an EkivaMart Ambassador, you’re required to regularly post videos
            promoting EkivaMart on popular social media platforms and tag
            EkivaMart’s official account in each post. We review tagged posts
            regularly to make sure ambassadors are meeting this requirement.
          </p>
        </Panel>
        {signedIn ? (
          <details
            id="how-it-works"
            className="am-guide"
            open={guideOpen}
            onToggle={(event) => setGuideOpen(event.currentTarget.open)}
          >
            <summary>How referrals work</summary>
            <Program />
          </details>
        ) : (
          <>
            <ProgramGuide />
            <section className="am-join-next" aria-labelledby="am-apply-title">
              <h2 id="am-apply-title">Ready to apply?</h2>
              <ApplicationActions />
            </section>
          </>
        )}
      </div>
    </div>
  );
}

function ApplicationActions() {
  return (
    <div className="am-actions">
      <button type="button" className="am-primary" onClick={() => window.dispatchEvent(new Event('ekivamart:sign-in'))}>
        Sign in to apply
      </button>
      <Link className="am-secondary" href="/signup">Create an account</Link>
    </div>
  );
}
