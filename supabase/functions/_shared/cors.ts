// Set ALLOWED_ORIGIN in Supabase Dashboard → Edge Functions → Secrets
// Value: https://notdumb-software.vercel.app
const ALLOWED_ORIGIN = Deno.env.get('ALLOWED_ORIGIN') ?? '';

export function getCorsHeaders(requestOrigin: string | null): Record<string, string> {
  const origin =
    ALLOWED_ORIGIN && requestOrigin === ALLOWED_ORIGIN ? ALLOWED_ORIGIN : '';
  return {
    'Access-Control-Allow-Origin':  origin,
    'Access-Control-Allow-Headers': 'authorization, content-type, x-client-info, apikey',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  };
}

// Kept for backwards-compatibility with stripe-webhook (server-to-server, no CORS needed)
export const corsHeaders = getCorsHeaders(null);

export const json = (data: unknown, status = 200, requestOrigin: string | null = null) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { ...getCorsHeaders(requestOrigin), 'Content-Type': 'application/json' },
  });
