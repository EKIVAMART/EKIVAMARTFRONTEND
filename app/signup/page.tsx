import SignupEntry from './SignupEntry';

export const metadata = { title: 'Create an account | EkivaMart' };
export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ referralCode?: string | string[] }>;
}) {
  const { referralCode } = await searchParams;
  const code =
    (Array.isArray(referralCode) ? referralCode[0] : referralCode) ?? '';
  return <SignupEntry key={code} code={code} />;
}
