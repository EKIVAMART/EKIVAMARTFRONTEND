export const dynamic = 'force-dynamic';

export function GET() {
  const fingerprints = (process.env.EKIVAMART_ANDROID_SHA256_FINGERPRINTS || '')
    .split(',')
    .map((v) => v.trim().toUpperCase());
  if (!fingerprints.every((v) => /^(?:[A-F0-9]{2}:){31}[A-F0-9]{2}$/.test(v)))
    return new Response(null, { status: 404 });
  return Response.json([
    {
      relation: ['delegate_permission/common.handle_all_urls'],
      target: {
        namespace: 'android_app',
        package_name: 'com.ekivamart.app',
        sha256_cert_fingerprints: fingerprints,
      },
    },
  ]);
}
