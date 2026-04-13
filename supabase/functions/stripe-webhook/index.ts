/**
 * Edge Function: stripe-webhook
 *
 * Recibe el evento "checkout.session.completed" de Stripe.
 * Lee session.metadata.estudiante_id → añade créditos → crea compra + factura
 * → dispara webhook de Make para confirmación al alumno/tutor.
 *
 * Secrets necesarios en Supabase Dashboard → Edge Functions → Secrets:
 *   STRIPE_SECRET_KEY        — sk_live_...
 *   STRIPE_WEBHOOK_SECRET    — whsec_... (del dashboard de Stripe → Webhooks)
 *   MAKE_WEBHOOK_COMPRA      — URL del webhook de Make para confirmación de compra
 *
 * Registrar en Stripe Dashboard → Developers → Webhooks:
 *   URL:    https://[tu-proyecto].supabase.co/functions/v1/stripe-webhook
 *   Evento: checkout.session.completed
 */

import Stripe from 'https://esm.sh/stripe@14?target=deno';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { corsHeaders, json } from '../_shared/cors.ts';

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY')!, {
  apiVersion: '2023-10-16',
});

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  // ── Verificar firma de Stripe ───────────────────────────────────────────────
  const sig    = req.headers.get('stripe-signature');
  const secret = Deno.env.get('STRIPE_WEBHOOK_SECRET')!;
  const body   = await req.text();

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, sig!, secret);
  } catch (err) {
    console.error('[stripe-webhook] Firma inválida:', err);
    return json({ error: 'Webhook signature inválida' }, 400);
  }

  // ── Supabase (service role — sin RLS) ───────────────────────────────────────
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  );

  // ── Manejar pagos fallidos ──────────────────────────────────────────────────
  if (event.type === 'checkout.session.expired' || event.type === 'payment_intent.payment_failed') {
    const failedObj  = event.data.object as Stripe.Checkout.Session | Stripe.PaymentIntent;
    const meta       = (failedObj as Stripe.Checkout.Session).metadata ?? {};
    const sessionId  = (failedObj as Stripe.Checkout.Session).id ?? `pi-${(failedObj as Stripe.PaymentIntent).id}`;
    const { estudiante_id: eid, pack_id: pid, pack_creditos: pcred, pack_nombre: pnom, pack_precio: ppre } = meta;

    if (eid) {
      const compraId = `stripe-fallido-${sessionId}`;
      await supabase.from('compras').insert({
        id:                       compraId,
        estudiante_id:            eid,
        pack_id:                  pid ?? 'desconocido',
        pack_nombre:              pnom ?? 'Pack',
        pack_creditos:            pcred ? parseInt(pcred) : 0,
        pack_precio:              ppre  ? parseFloat(ppre)  : 0,
        fecha:                    new Date().toISOString(),
        estado:                   'fallido',
        stripe_session_id:        sessionId,
      }).then(() => {}).catch(err => console.error('[stripe-webhook] Error insertando compra fallida:', err));

      const makeUrlFail = Deno.env.get('MAKE_WEBHOOK_COMPRA_FALLIDA') ?? '';
      if (makeUrlFail) {
        const { data: st } = await supabase
          .from('students')
          .select('nombre, email, tutor_email, tutor_email_2, menor_edad')
          .eq('id', eid)
          .single();
        if (st) {
          await fetch(makeUrlFail, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              nombre:        st.nombre,
              email:         st.email,
              pack_nombre:   pnom ?? 'Pack',
              tutor_email_1: st.tutor_email   ?? null,
              tutor_email_2: st.tutor_email_2 ?? null,
              es_menor:      st.menor_edad    ?? false,
            }),
          }).catch(err => console.error('[stripe-webhook] Error Make webhook fallido:', err));
        }
      }
    }

    console.log(`[stripe-webhook] ⚠️ Pago fallido/expirado: ${event.type} · sesión ${sessionId}`);
    return json({ received: true, event: event.type });
  }

  if (event.type !== 'checkout.session.completed') {
    return json({ received: true, skipped: event.type });
  }

  const session = event.data.object as Stripe.Checkout.Session;

  // ── Leer metadata — aquí está el estudiante_id ──────────────────────────────
  const { estudiante_id, pack_id, pack_creditos, pack_nombre, pack_precio } =
    session.metadata ?? {};

  if (!estudiante_id || !pack_creditos) {
    console.error('[stripe-webhook] Metadata incompleta:', session.metadata);
    return json({ error: 'Metadata incompleta en la sesión' }, 400);
  }

  const creditos  = parseInt(pack_creditos);
  const precio    = parseFloat(pack_precio ?? '0');
  const esIlimitado = creditos === -1;

  // ── Buscar estudiante ───────────────────────────────────────────────────────
  const { data: student, error: findErr } = await supabase
    .from('students')
    .select('id, nombre, email, creditos, telefono, tutor_email, tutor_email_2, menor_edad')
    .eq('id', estudiante_id)
    .single();

  if (findErr || !student) {
    console.error('[stripe-webhook] Estudiante no encontrado:', estudiante_id, findErr);
    return json({ error: 'Estudiante no encontrado' }, 404);
  }

  // ── Calcular nuevos créditos ────────────────────────────────────────────────
  const creditosActuales = student.creditos ?? 0;
  const creditosNuevos   = esIlimitado
    ? 999                                   // ilimitado = 999 créditos internamente
    : creditosActuales + creditos;

  // ── Fechas ──────────────────────────────────────────────────────────────────
  const ahora           = new Date();
  const fechaExpiracion = new Date(ahora);
  fechaExpiracion.setDate(fechaExpiracion.getDate() + 30);
  const fechaExpiracionStr = fechaExpiracion.toISOString().split('T')[0];

  // ── Recuperar URL de factura Stripe ─────────────────────────────────────────
  let facturaStripeUrl: string | null = null;
  if (session.invoice) {
    try {
      const inv = await stripe.invoices.retrieve(session.invoice as string);
      facturaStripeUrl = inv.invoice_pdf ?? inv.hosted_invoice_url ?? null;
    } catch (err) {
      console.error('[stripe-webhook] Error recuperando factura Stripe:', err);
    }
  }

  // ── 1. Actualizar créditos del estudiante ───────────────────────────────────
  const { error: updateErr } = await supabase
    .from('students')
    .update({
      creditos:            creditosNuevos,
      estado_membresia:    'activo',
      rol:                 'alumno_recurrente',
      stripe_customer_id:  session.customer as string ?? undefined,
    })
    .eq('id', student.id);

  if (updateErr) {
    console.error('[stripe-webhook] Error actualizando créditos:', updateErr);
    return json({ error: 'Error actualizando créditos' }, 500);
  }

  // ── 2. Crear registro en compras ────────────────────────────────────────────
  const compraId = `stripe-${session.id}`;
  await supabase.from('compras').insert({
    id:                          compraId,
    estudiante_id:               student.id,
    pack_id:                     pack_id ?? 'desconocido',
    pack_nombre:                 pack_nombre ?? 'Pack',
    pack_creditos:               creditos,
    pack_precio:                 precio,
    fecha:                       ahora.toISOString(),
    estado:                      'completado',
    fecha_expiracion:            fechaExpiracionStr,
    stripe_session_id:           session.id,
    stripe_payment_intent_id:    session.payment_intent as string ?? null,
    factura_url:                 facturaStripeUrl,
  });

  // ── 3. Crear factura ────────────────────────────────────────────────────────
  const prefix = 'A';
  const anio   = ahora.getFullYear();
  const { count: facturaCount } = await supabase
    .from('facturas')
    .select('*', { count: 'exact', head: true });
  const n = (facturaCount ?? 0) + 1;
  const facturaId = `${prefix}${anio}-${String(n).padStart(4, '0')}`; // A2026-0001, A2026-0002...
  await supabase.from('facturas').insert({
    id:                       facturaId,
    estudiante_id:            student.id,
    cliente_nombre:           student.nombre,
    descripcion_pack:         pack_nombre ?? 'Pack',
    fecha:                    ahora.toISOString(),
    monto:                    precio,
    estado:                   'pagada',
    metodo_pago:              'tarjeta',
    compra_id:                compraId,
    stripe_payment_intent_id: session.payment_intent as string ?? null,
    url:                      facturaStripeUrl,
  });

  // ── 4. Disparar webhook de Make (confirmación de compra) ────────────────────
  const makeUrl = Deno.env.get('MAKE_WEBHOOK_COMPRA') ?? '';
  if (makeUrl) {
    const expiracionLarga = fechaExpiracion.toLocaleDateString('es-ES', {
      day: 'numeric', month: 'long', year: 'numeric',
    });
    await fetch(makeUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nombre:           student.nombre,
        email:            student.email,
        pack_nombre:      pack_nombre ?? 'Pack',
        pack_creditos:    esIlimitado ? 'Ilimitado' : creditos,
        pack_precio:      precio,
        fecha_expiracion: expiracionLarga,
        factura_url:      facturaStripeUrl,
        tutor_email_1:    student.tutor_email   ?? null,
        tutor_email_2:    student.tutor_email_2 ?? null,
        es_menor:         student.menor_edad    ?? false,
      }),
    }).catch(err => console.error('[stripe-webhook] Error Make webhook:', err));
  }

  console.log(
    `[stripe-webhook] ✅ ${student.nombre} — +${creditos} créditos → total ${creditosNuevos} · Factura ${facturaId}${facturaStripeUrl ? ' · URL ✓' : ''}`
  );

  return json({
    ok:                  true,
    estudiante:          student.nombre,
    creditos_anteriores: creditosActuales,
    creditos_nuevos:     creditosNuevos,
    expira:              fechaExpiracionStr,
    factura_id:          facturaId,
    factura_url:         facturaStripeUrl,
  });
});
