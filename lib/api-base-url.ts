export const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL || "https://ekivamartbackend.onrender.com/api/v1").replace(/\/$/, "");

export function storefrontUrl(path: string) {
  return (typeof window === 'undefined' ? API_BASE_URL : '/api/storefront') + path;
}

export async function getStorefrontJson<T>(path: string): Promise<T> {
  const response = await fetch(storefrontUrl(path), { credentials: 'omit', signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error('The catalogue couldn’t be loaded.');
  return response.json();
}
