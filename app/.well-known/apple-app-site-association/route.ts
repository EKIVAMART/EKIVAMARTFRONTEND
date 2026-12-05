export const dynamic = 'force-dynamic';

export function GET() {
  const prefix = process.env.EKIVAMART_APPLE_APP_ID_PREFIX?.trim();
  if (!prefix || !/^[A-Z0-9]{10}$/.test(prefix))
    return new Response(null, { status: 404 });
  return Response.json({
    applinks: {
      details: [
        {
          appIDs: [prefix + '.com.ekivamart.app'],
          components: [{ '/': '/signup' }],
        },
      ],
    },
  });
}
