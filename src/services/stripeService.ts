/**
 * NotDumb Stripe Service
 *
 * Redirects to Stripe Checkout via a Supabase Edge Function.
 * On return, detects ?payment=success|cancelled and routes accordingly.
 *
 * Edge Function needed: supabase/functions/create-checkout-session/index.ts
 * (template below in comments)
 */

import { CreditPack } from '../types';

const EDGE_FUNCTION_URL = 'https://krqauauxsdletwsukvus.supabase.co/functions/v1/create-checkout-session';
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

// Debug on app load — visible in browser console
console.log('[Stripe] Edge function URL:', EDGE_FUNCTION_URL);
console.log('[Stripe] Anon key present:', SUPABASE_ANON_KEY.length > 0, '— length:', SUPABASE_ANON_KEY.length);

// ─── CHECKOUT ────────────────────────────────────────────────────────────────

export async function redirectToCheckout(
  pack: CreditPack,
  estudianteId: string,
  stripeCustomerId?: string | null
): Promise<void> {
  const payload = {
    pack_id:            pack.id,
    pack_nombre:        pack.nombre,
    pack_precio:        pack.precio,
    pack_creditos:      pack.creditos,
    estudiante_id:      estudianteId,
    stripe_customer_id: stripeCustomerId || null,
    success_url:        `${window.location.origin}?payment=success`,
    cancel_url:         `${window.location.origin}?payment=cancelled`,
  };

  console.log('[Stripe] → create-checkout-session payload:', payload);

  try {
    const resp = await fetch(EDGE_FUNCTION_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
      },
      body: JSON.stringify(payload),
    });

    console.log('[Stripe] ← response status:', resp.status, resp.statusText);

    if (!resp.ok) {
      const errText = await resp.text();
      console.error('[Stripe] ← error body:', errText);
      alert(`Error al iniciar el pago (${resp.status}): ${errText}`);
      return;
    }

    const data = await resp.json();
    console.log('[Stripe] ← success data:', data);

    if (data.url) {
      window.location.href = data.url;
    } else {
      console.error('[Stripe] ← no URL in response:', data);
      alert('Error: no se recibió URL de Stripe.');
    }
  } catch (err) {
    console.error('[Stripe] redirectToCheckout network error:', err);
    alert('Error de conexión al procesar el pago.');
  }
}

// ─── RETURN DETECTION ────────────────────────────────────────────────────────

/** Call at app startup. Returns 'success' | 'cancelled' | null and cleans the URL. */
export function detectStripeReturn(): 'success' | 'cancelled' | null {
  const params = new URLSearchParams(window.location.search);
  const payment = params.get('payment');
  if (payment === 'success' || payment === 'cancelled') {
    params.delete('payment');
    const clean = params.toString();
    const newUrl = clean
      ? `${window.location.pathname}?${clean}`
      : window.location.pathname;
    window.history.replaceState({}, '', newUrl);
    return payment as 'success' | 'cancelled';
  }
  return null;
}

/*
 * ─── SUPABASE EDGE FUNCTION TEMPLATE ────────────────────────────────────────
 * Deploy at: supabase/functions/create-checkout-session/index.ts
 *
 * import Stripe from 'https://esm.sh/stripe@14?target=deno';
 * import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
 * import { corsHeaders } from '../_shared/cors.ts';
 *
 * const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY')!, { apiVersion: '2023-10-16' });
 *
 * Deno.serve(async (req) => {
 *   if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
 *   const { pack_id, pack_nombre, pack_precio, pack_creditos, estudiante_id,
 *           stripe_customer_id, success_url, cancel_url } = await req.json();
 *
 *   let customerId = stripe_customer_id;
 *   if (!customerId) {
 *     // Look up existing customer by metadata or create new one
 *     const supabase = createClient(
 *       Deno.env.get('SUPABASE_URL')!,
 *       Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
 *     );
 *     const { data: student } = await supabase.from('students').select('email, nombre').eq('id', estudiante_id).single();
 *     const customer = await stripe.customers.create({
 *       email: student?.email,
 *       name: student?.nombre,
 *       metadata: { estudiante_id: String(estudiante_id) },
 *     });
 *     customerId = customer.id;
 *     await supabase.from('students').update({ stripe_customer_id: customerId }).eq('id', estudiante_id);
 *   }
 *
 *   const session = await stripe.checkout.sessions.create({
 *     customer: customerId,
 *     payment_method_types: ['card'],
 *     line_items: [{ price_data: {
 *       currency: 'eur',
 *       product_data: { name: pack_nombre, metadata: { pack_id, pack_creditos: String(pack_creditos) } },
 *       unit_amount: Math.round(pack_precio * 100),
 *     }, quantity: 1 }],
 *     mode: 'payment',
 *     success_url,
 *     cancel_url,
 *     metadata: { estudiante_id: String(estudiante_id), pack_id, pack_creditos: String(pack_creditos) },
 *   });
 *
 *   return new Response(JSON.stringify({ url: session.url }), {
 *     headers: { ...corsHeaders, 'Content-Type': 'application/json' },
 *   });
 * });
 *
 * ─── STRIPE WEBHOOK EDGE FUNCTION TEMPLATE ──────────────────────────────────
 * Deploy at: supabase/functions/stripe-webhook/index.ts
 * Register at: https://dashboard.stripe.com/webhooks
 * Event: checkout.session.completed
 *
 * Deno.serve(async (req) => {
 *   const sig = req.headers.get('stripe-signature')!;
 *   const body = await req.text();
 *   const event = stripe.webhooks.constructEvent(body, sig, Deno.env.get('STRIPE_WEBHOOK_SECRET')!);
 *
 *   if (event.type === 'checkout.session.completed') {
 *     const session = event.data.object as Stripe.Checkout.Session;
 *     const { estudiante_id, pack_id, pack_creditos } = session.metadata!;
 *     const creditos = parseInt(pack_creditos);
 *     const supabase = createClient(...);
 *
 *     // Add credits to student
 *     const { data: student } = await supabase.from('students').select('creditos').eq('id', estudiante_id).single();
 *     const newCredits = (student?.creditos || 0) + (creditos === -1 ? 999 : creditos);
 *     await supabase.from('students').update({ creditos: newCredits }).eq('id', estudiante_id);
 *
 *     // Save purchase record
 *     await supabase.from('compras').insert({
 *       estudiante_id,
 *       pack_id,
 *       stripe_session_id: session.id,
 *       stripe_payment_intent_id: session.payment_intent,
 *       estado: 'completado',
 *       fecha_expiracion: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
 *     });
 *   }
 *   return new Response(JSON.stringify({ received: true }));
 * });
 */
