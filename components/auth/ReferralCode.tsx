'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ambassadorApi } from '@/lib/api-ambassador';
import { codeHint, money, normalizeCode } from '@/lib/referrals';
import { useResource } from '@/components/ambassador/shared';

export function ReferralCode({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  const [result, setResult] = useState<{ code: string; text: string }>();
  const program = useResource(ambassadorApi.program);
  const code = normalizeCode(value);
  useEffect(() => {
    if (!code) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const status = await ambassadorApi.validate(code, controller.signal);
        if (!controller.signal.aborted)
          setResult({ code, text: codeHint(status) });
      } catch {
        if (!controller.signal.aborted)
          setResult({
            code,
            text: 'We couldn’t check this code. You can still create your account.',
          });
      }
    }, 650);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [code]);
  const max = Math.max(
    0,
    ...(program.value?.tiers ?? []).map((t) => t.customerDiscount)
  );
  return (
    <div className="space-y-1.5 rounded-xl border border-green-100 bg-green-50/40 p-3">
      <label className="block text-sm font-semibold text-stone-800">
        Referral code (optional)
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          aria-describedby="signup-referral-hint"
          className="mt-1 block w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-base uppercase"
        />
      </label>
      <p
        id="signup-referral-hint"
        role="status"
        className="text-sm text-green-900"
      >
        {code
          ? result?.code === code
            ? result.text
            : 'Checking referral code…'
          : max > 0
            ? 'Save up to ' +
              money(max) +
              ' per eligible unit' +
              (program.value?.oneTimePerCustomer
                ? ' with your one-time referral discount.'
                : '.')
            : 'Enter a code if an ambassador referred you.'}
      </p>
      <Link
        href="/ambassador#how-it-works"
        className="text-sm font-medium text-green-800 underline"
      >
        How referrals work
      </Link>
    </div>
  );
}
