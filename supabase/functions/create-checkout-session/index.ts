/**
 * Edge Function: create-checkout-session
 *
 * Crea una sesión de pago en Stripe y devuelve la URL al frontend.
 * El estudiante_id viaja en session.metadata para que el webhook
 * sepa a quién acreditar los créditos tras el pago.
 *
 * Secrets necesarios en Supabase Dashboard → Edge Functions → Secrets:
 *   STRIPE_SECRET_KEY   — sk_live_... (o sk_test_... para pruebas)
 */

import Stripe from 'https://esm.sh/stripe@14?target=deno';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { corsHeaders, json } from '../_shared/cors.ts';

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY')!, {
  apiVersion: '2023-10-16',
});

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  // ── Parse body ──────────────────────────────────────────────────────────────
  let body: {
    pack_id:            string;
    pack_nombre:        string;
    pack_precio:        number;
    pack_creditos:      number;
    estudiante_id:      number;
    stripe_customer_id: string | null;
    success_url:        string;
    cancel_url:         string;
  };

  try {
    body = await req.json();
  } catch {
    return json({ error: 'JSON inválido' }, 400);
  }

  const {
    pack_id, pack_nombre, pack_precio, pack_creditos,
    estudiante_id, stripe_customer_id, success_url, cancel_url,
  } = body;

  if (!pack_id || !pack_precio || !pack_creditos || !estudiante_id) {
    return json({ error: 'Faltan campos obligatorios' }, 400);
  }

  // ── Obtener o crear cliente Stripe ──────────────────────────────────────────
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  );

  let customerId = stripe_customer_id ?? undefined;

  if (!customerId) {
    // Buscar email del estudiante para crear el cliente en Stripe
    const { data: student } = await supabase
      .from('students')
      .select('email, nombre')
      .eq('id', estudiante_id)
      .single();

    const customer = await stripe.customers.create({
      email:    student?.email,
      name:     student?.nombre,
      metadata: { estudiante_id: String(estudiante_id) },
    });
    customerId = customer.id;

    // Guardar stripe_customer_id en Supabase para futuras compras
    await supabase
      .from('students')
      .update({ stripe_customer_id: customerId })
      .eq('id', estudiante_id);
  }

  // ── Crear sesión de Checkout ────────────────────────────────────────────────
  const session = await stripe.checkout.sessions.create({
    customer:             customerId,
    payment_method_types: ['card'],
    line_items: [{
      price_data: {
        currency:     'eur',
        product_data: {
          name:        pack_nombre,
          description: `${pack_creditos === -1 ? 'Ilimitado' : pack_creditos} créditos de clase · notDumb`,
        },
        unit_amount: Math.round(pack_precio * 100),   // Stripe usa céntimos
      },
      quantity: 1,
    }],
    mode:             'payment',
    invoice_creation: { enabled: true },
    success_url: `${success_url}&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url,
    // ← Aquí viaja el estudiante_id para el webhook de Stripe
    metadata: {
      estudiante_id:  String(estudiante_id),
      pack_id,
      pack_creditos:  String(pack_creditos),
      pack_nombre,
      pack_precio:    String(pack_precio),
    },
  });

  return json({ url: session.url });
});
