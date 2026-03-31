/**
 * NotDumb Notification Service
 *
 * All notifications fire Make inbound webhooks.
 * Make scenarios handle delivery via Gmail and WhatsApp Business API.
 *
 * Every function fails gracefully — never throws, never breaks the app.
 * All sent notifications are logged to the Supabase notifications_log table.
 */

import { supabase } from './externalServices';
import { Estudiante, ClasePublicada, ListaEsperaEntry, Compra } from '../types';

// ─── MAKE WEBHOOK URLS ────────────────────────────────────────────────────────

const WEBHOOKS = {
  bienvenida:              import.meta.env.VITE_MAKE_WEBHOOK_BIENVENIDA               || '',
  confirmacionReserva:     import.meta.env.VITE_MAKE_WEBHOOK_CONFIRMACION_RESERVA     || '',
  confirmacionPrueba:      import.meta.env.VITE_MAKE_WEBHOOK_CONFIRMACION_PRUEBA      || '',
  cancelacion:             import.meta.env.VITE_MAKE_WEBHOOK_CANCELACION              || '',
  creditosBajos:           import.meta.env.VITE_MAKE_WEBHOOK_CREDITOS_BAJOS           || '',
  listaEspera:             import.meta.env.VITE_MAKE_WEBHOOK_LISTA_ESPERA             || '',
  plazaDisponible:         import.meta.env.VITE_MAKE_WEBHOOK_PLAZA_DISPONIBLE         || '',
  compra:                  import.meta.env.VITE_MAKE_WEBHOOK_COMPRA                   || '',
  claseCancelada:          import.meta.env.VITE_MAKE_WEBHOOK_CLASE_CANCELADA          || '',
  faltaAsistencia:         import.meta.env.VITE_MAKE_WEBHOOK_FALTA_ASISTENCIA         || '',
  solicitudPlanificador:   import.meta.env.VITE_MAKE_WEBHOOK_SOLICITUD_PLANIFICADOR   || '',
  solicitudPrueba:         import.meta.env.VITE_MAKE_WEBHOOK_SOLICITUD_PRUEBA         || '',
  clasePublicada:          import.meta.env.VITE_MAKE_WEBHOOK_CLASE_PUBLICADA          || '',
  crearClase:              import.meta.env.VITE_MAKE_WEBHOOK_CREAR_CLASE              || '',
} as const;

// ─── HELPERS ─────────────────────────────────────────────────────────────────

async function postWebhook(url: string, data: Record<string, unknown>): Promise<boolean> {
  if (!url) {
    console.warn('[Notifications] Webhook URL not configured, skipping.');
    return false;
  }
  try {
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!resp.ok) {
      console.error('[Notifications] Webhook POST failed:', resp.status, await resp.text());
      return false;
    }
    console.log('[Notifications] Webhook fired:', url.split('/').pop());
    return true;
  } catch (err) {
    console.error('[Notifications] Webhook error:', err);
    return false;
  }
}

async function log(
  estudianteId: number | string | null,
  tipo: string,
  canal: 'email' | 'whatsapp' | 'webhook' | 'both',
  asunto: string | null,
  exitoso: boolean,
  errorMsg?: string
): Promise<void> {
  if (!supabase) return;
  try {
    await supabase.from('notifications_log').insert({
      estudiante_id: estudianteId ? String(estudianteId) : null,
      tipo,
      canal,
      asunto,
      exitoso,
      error_msg: errorMsg || null,
    });
  } catch { /* never break the app on log failure */ }
}

function slotToHumano(slot: string): string {
  const [dia, hora] = slot.split('-');
  return `${dia} a las ${hora}`;
}

// ─── STUDENT NOTIFICATIONS ───────────────────────────────────────────────────

/** Nuevo alumno registrado → bienvenida email + tutor */
export async function bienvenidaNuevoAlumno(estudiante: Estudiante): Promise<void> {
  try {
    const ok = await postWebhook(WEBHOOKS.bienvenida, {
      nombre:        estudiante.nombre,
      email:         estudiante.email,
      telefono:      estudiante.telefono,
      creditos:      estudiante.creditos,
      tutor_nombre:  estudiante.tutorNombre || null,
      tutor_email_1: estudiante.tutorEmail  || null,
      tutor_email_2: estudiante.tutorEmail2 || null,
      es_menor:      estudiante.menorEdad,
      link_app:      null,
      link_video:    null,
    });
    await log(estudiante.id, 'bienvenidaNuevoAlumno', 'webhook', null, ok);
  } catch (err) {
    console.error('[Notifications] bienvenidaNuevoAlumno error:', err);
  }
}

/** Reserva confirmada — alumno recurrente */
export async function confirmacionReserva(estudiante: Estudiante, clase: ClasePublicada): Promise<void> {
  try {
    const ok = await postWebhook(WEBHOOKS.confirmacionReserva, {
      nombre:          estudiante.nombre,
      email:           estudiante.email,
      asignatura:      clase.asignatura,
      subtema:         clase.subtema,
      slot:            slotToHumano(clase.slot),
      semana:          clase.semana,
      profesor_nombre: clase.profesor.nombre,
      meet_link:       clase.meetLink || null,
      tutor_email_1:   estudiante.tutorEmail  || null,
      tutor_email_2:   estudiante.tutorEmail2 || null,
      es_menor:        estudiante.menorEdad,
    });
    await log(estudiante.id, 'confirmacionReserva', 'webhook', null, ok);
  } catch (err) {
    console.error('[Notifications] confirmacionReserva error:', err);
  }
}

/** Primera clase de prueba confirmada — nuevo alumno */
export async function confirmacionReservaPrueba(estudiante: Estudiante, clase: ClasePublicada): Promise<void> {
  try {
    const ok = await postWebhook(WEBHOOKS.confirmacionPrueba, {
      nombre:          estudiante.nombre,
      email:           estudiante.email,
      asignatura:      clase.asignatura,
      subtema:         clase.subtema,
      slot:            slotToHumano(clase.slot),
      semana:          clase.semana,
      profesor_nombre: clase.profesor.nombre,
      meet_link:       clase.meetLink || null,
      tutor_email_1:   estudiante.tutorEmail  || null,
      tutor_email_2:   estudiante.tutorEmail2 || null,
      es_menor:        estudiante.menorEdad,
    });
    await log(estudiante.id, 'confirmacionReservaPrueba', 'webhook', null, ok);
  } catch (err) {
    console.error('[Notifications] confirmacionReservaPrueba error:', err);
  }
}

/** Reserva cancelada */
export async function confirmacionCancelacion(
  estudiante: Estudiante,
  clase: ClasePublicada,
  creditoDevuelto: boolean
): Promise<void> {
  try {
    const ok = await postWebhook(WEBHOOKS.cancelacion, {
      nombre:           estudiante.nombre,
      email:            estudiante.email,
      asignatura:       clase.asignatura,
      subtema:          clase.subtema,
      slot:             slotToHumano(clase.slot),
      semana:           clase.semana,
      credito_devuelto: creditoDevuelto,
      tutor_email_1:    estudiante.tutorEmail  || null,
      tutor_email_2:    estudiante.tutorEmail2 || null,
      es_menor:         estudiante.menorEdad,
    });
    await log(estudiante.id, 'confirmacionCancelacion', 'webhook', null, ok);
  } catch (err) {
    console.error('[Notifications] confirmacionCancelacion error:', err);
  }
}

/** Créditos bajos (≤2) → WhatsApp */
export async function alertaCreditosBajos(estudiante: Estudiante): Promise<void> {
  try {
    const ok = await postWebhook(WEBHOOKS.creditosBajos, {
      nombre:        estudiante.nombre,
      email:         estudiante.email,
      telefono:      estudiante.telefono,
      creditos:      estudiante.creditos,
      tutor_email_1: estudiante.tutorEmail  || null,
      tutor_email_2: estudiante.tutorEmail2 || null,
      es_menor:      estudiante.menorEdad,
    });
    await log(estudiante.id, 'alertaCreditosBajos', 'whatsapp', null, ok);
  } catch (err) {
    console.error('[Notifications] alertaCreditosBajos error:', err);
  }
}

/** Alumno apuntado a lista de espera */
export async function confirmacionListaEspera(estudiante: Estudiante, clase: ClasePublicada): Promise<void> {
  try {
    const ok = await postWebhook(WEBHOOKS.listaEspera, {
      nombre:          estudiante.nombre,
      email:           estudiante.email,
      asignatura:      clase.asignatura,
      subtema:         clase.subtema,
      slot:            slotToHumano(clase.slot),
      semana:          clase.semana,
      profesor_nombre: clase.profesor.nombre,
      tutor_email_1:   estudiante.tutorEmail  || null,
      tutor_email_2:   estudiante.tutorEmail2 || null,
      es_menor:        estudiante.menorEdad,
    });
    await log(estudiante.id, 'confirmacionListaEspera', 'webhook', null, ok);
  } catch (err) {
    console.error('[Notifications] confirmacionListaEspera error:', err);
  }
}

/** Plaza disponible para alumno en lista de espera */
export async function plazaDisponible(entry: ListaEsperaEntry, clase: ClasePublicada): Promise<void> {
  try {
    const ok = await postWebhook(WEBHOOKS.plazaDisponible, {
      nombre:          entry.estudianteNombre,
      email:           entry.estudianteEmail,
      telefono:        entry.estudianteTelefono,
      asignatura:      clase.asignatura,
      subtema:         clase.subtema,
      slot:            slotToHumano(clase.slot),
      semana:          clase.semana,
      profesor_nombre: clase.profesor.nombre,
      link_horario:    null,
    });
    await log(entry.estudianteId, 'plazaDisponible', 'whatsapp', null, ok);
  } catch (err) {
    console.error('[Notifications] plazaDisponible error:', err);
  }
}

/** Pack de créditos comprado */
export async function confirmacionCompra(estudiante: Estudiante, compra: Compra): Promise<void> {
  try {
    const expiracion = new Date(compra.fechaExpiracion + 'T12:00:00')
      .toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
    const ok = await postWebhook(WEBHOOKS.compra, {
      nombre:           estudiante.nombre,
      email:            estudiante.email,
      pack_nombre:      compra.pack.nombre,
      pack_creditos:    compra.pack.creditos,
      pack_precio:      compra.pack.precio,
      fecha_expiracion: expiracion,
      factura_url:      compra.facturaUrl || null,
      tutor_email_1:    estudiante.tutorEmail  || null,
      tutor_email_2:    estudiante.tutorEmail2 || null,
      es_menor:         estudiante.menorEdad,
    });
    await log(estudiante.id, 'confirmacionCompra', 'webhook', null, ok);
  } catch (err) {
    console.error('[Notifications] confirmacionCompra error:', err);
  }
}

/** Clase cancelada por NotDumb → un webhook con todos los alumnos */
export async function claseCancelada(
  clase: ClasePublicada,
  alumnos: Pick<Estudiante, 'nombre' | 'email' | 'tutorEmail' | 'tutorEmail2'>[]
): Promise<void> {
  try {
    const ok = await postWebhook(WEBHOOKS.claseCancelada, {
      clase_id:   clase.id,
      asignatura: clase.asignatura,
      subtema:    clase.subtema,
      slot:       clase.slot,
      semana:     clase.semana,
      alumnos:    alumnos.map(a => ({
        nombre:        a.nombre,
        email:         a.email,
        tutor_email:   a.tutorEmail  || null,
        tutor_email_2: a.tutorEmail2 || null,
      })),
    });
    await log(null, 'claseCancelada', 'webhook', null, ok);
  } catch (err) {
    console.error('[Notifications] claseCancelada error:', err);
  }
}

/** Alumno ausente → notificación a tutor */
export async function faltaAsistencia(estudiante: Estudiante, clase: ClasePublicada): Promise<void> {
  try {
    const ok = await postWebhook(WEBHOOKS.faltaAsistencia, {
      nombre:        estudiante.nombre,
      email:         estudiante.email,
      asignatura:    clase.asignatura,
      subtema:       clase.subtema,
      slot:          clase.slot,
      semana:        clase.semana,
      tutor_email:   estudiante.tutorEmail  || null,
      tutor_email_2: estudiante.tutorEmail2 || null,
    });
    await log(estudiante.id, 'faltaAsistencia', 'webhook', null, ok);
  } catch (err) {
    console.error('[Notifications] faltaAsistencia error:', err);
  }
}

/** Solicitud de clase planificador — alumno recurrente */
export async function confirmacionSolicitud(estudiante: Estudiante): Promise<void> {
  try {
    const temas = (estudiante.temas || []).map(t => `${t.asignatura} — ${t.tema} (${t.horas}h)`).join(', ');
    const ok = await postWebhook(WEBHOOKS.solicitudPlanificador, {
      nombre:        estudiante.nombre,
      email:         estudiante.email,
      temas,
      tutor_email_1: estudiante.tutorEmail  || null,
      tutor_email_2: estudiante.tutorEmail2 || null,
      es_menor:      estudiante.menorEdad,
    });
    await log(estudiante.id, 'confirmacionSolicitud', 'webhook', null, ok);
  } catch (err) {
    console.error('[Notifications] confirmacionSolicitud error:', err);
  }
}

/** Solicitud de clase de prueba — nuevo alumno */
export async function confirmacionSolicitudPrueba(estudiante: Estudiante): Promise<void> {
  try {
    const ok = await postWebhook(WEBHOOKS.solicitudPrueba, {
      nombre:        estudiante.nombre,
      email:         estudiante.email,
      tutor_nombre:  estudiante.tutorNombre || null,
      tutor_email_1: estudiante.tutorEmail  || null,
      tutor_email_2: estudiante.tutorEmail2 || null,
      es_menor:      estudiante.menorEdad,
    });
    await log(estudiante.id, 'confirmacionSolicitudPrueba', 'webhook', null, ok);
  } catch (err) {
    console.error('[Notifications] confirmacionSolicitudPrueba error:', err);
  }
}

/**
 * Notify a student whose request wasn't scheduled but a class of their subject was published.
 * Requires VITE_MAKE_WEBHOOK_NO_ASIGNADO — does NOT fall back to other webhooks to avoid
 * sending student-notification payloads to the Google Calendar creation endpoint.
 */
export async function notificarNoAsignado(estudiante: Estudiante, asignatura: string, semana: string): Promise<void> {
  try {
    const url = import.meta.env.VITE_MAKE_WEBHOOK_NO_ASIGNADO || '';
    if (!url) {
      console.log('[Notifications] notificarNoAsignado: VITE_MAKE_WEBHOOK_NO_ASIGNADO not set, skipping');
      return;
    }
    const ok = await postWebhook(url, {
      nombre:      estudiante.nombre,
      email:       estudiante.email,
      asignatura,
      semana,
      tutor_email_1: estudiante.tutorEmail   ?? null,
      tutor_email_2: estudiante.tutorEmail2  ?? null,
      es_menor:      estudiante.menorEdad    ?? false,
    });
    await log(estudiante.id, 'notificarNoAsignado', 'webhook', null, ok);
  } catch (err) {
    console.error('[Notifications] notificarNoAsignado error:', err);
  }
}

/**
 * Clase publicada por el admin → Make crea evento Google Calendar + Meet link.
 * Make debe actualizar meet_link en Supabase tras crear el evento.
 */
export async function crearClaseCalendar(clase: ClasePublicada): Promise<void> {
  try {
    if (!clase.id || !clase.slot) {
      console.error('[Notifications] crearClaseCalendar: payload missing clase_id or slot — aborting', clase);
      return;
    }
    const payload = {
      clase_id:        clase.id,
      asignatura:      clase.asignatura,
      tema:            clase.tema,
      subtema:         clase.subtema,
      curso:           clase.curso,
      slot:            clase.slot,
      semana:          clase.semana,
      capacidad_max:   clase.capacidadMax,
      descripcion:     clase.descripcion || null,
      profesor_nombre: clase.profesor.nombre,
      profesor_email:  clase.profesor.email || null,
    };
    console.log('[Notifications] crearClaseCalendar → payload:', JSON.stringify(payload, null, 2));
    console.log('[Notifications] crearClaseCalendar → URL:', WEBHOOKS.crearClase || '⚠️ VITE_MAKE_WEBHOOK_CREAR_CLASE not set');
    const ok = await postWebhook(WEBHOOKS.crearClase, payload);
    await log(null, 'crearClaseCalendar', 'webhook', null, ok);
  } catch (err) {
    console.error('[Notifications] crearClaseCalendar error:', err);
  }
}
