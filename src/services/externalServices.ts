import { createClient } from '@supabase/supabase-js';
import {
  Estudiante, TemaData, Profesor, UserRole,
  ClasePublicada, ReservaClase, ListaEsperaEntry, Compra, ArchivoFicha
} from '../types';

// ─── SUPABASE CLIENT ─────────────────────────────────────────────────────────

const supabaseUrl     = import.meta.env.VITE_SUPABASE_URL     || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

export const supabase = supabaseUrl && supabaseAnonKey
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

if (supabase) console.log('[Supabase] client created ✓');
else          console.warn('[Supabase] not configured — running in localStorage-only mode');

// ─── HELPERS ─────────────────────────────────────────────────────────────────

/**
 * Converts slot ("Lunes-15:00") + semana ISO date (Monday) to UTC ISO strings.
 * Detects Spain's actual UTC offset (CET=+1 in winter, CEST=+2 in summer) via Intl.
 */
export function slotToUTC(slot: string, semana: string): { startTime: string; endTime: string } {
  const dias: Record<string, number> = { Lunes: 0, Martes: 1, 'Miércoles': 2, Jueves: 3, Viernes: 4 };
  const [dia, hora] = slot.split('-');
  const [h, m] = hora.split(':').map(Number);
  const dayOffset = dias[dia] ?? 0;
  const [y, mo, d] = semana.split('-').map(Number);
  // Use noon UTC on that day as reference to detect Spain's offset (avoids midnight edge cases)
  const ref = new Date(Date.UTC(y, mo - 1, d + dayOffset, 12));
  const spainHour = Number(new Intl.DateTimeFormat('en-US', {
    timeZone: 'Europe/Madrid', hour: 'numeric', hour12: false,
  }).format(ref)); // 13 (CET=UTC+1) or 14 (CEST=UTC+2)
  const utcOffset = spainHour - 12; // 1 or 2
  const startUTC = new Date(Date.UTC(y, mo - 1, d + dayOffset, h - utcOffset, m));
  const endUTC   = new Date(startUTC.getTime() + 60 * 60 * 1000);
  return { startTime: startUTC.toISOString(), endTime: endUTC.toISOString() };
}

// ─── ROW MAPPERS ─────────────────────────────────────────────────────────────

function rowToEstudiante(r: Record<string, unknown>): Estudiante {
  return {
    id:                 r.id as string,
    nombre:             r.nombre as string,
    apellidos:          r.apellidos as string | undefined,
    email:              r.email as string,
    password:           r.password as string | undefined,
    curso:              (r.curso as string) ?? '',
    comunidad:          (r.comunidad as string) ?? '',
    provincia:          r.provincia as string | undefined,
    ciudad:             r.ciudad as string | undefined,
    instituto:          r.instituto as string | undefined,
    telefono:           (r.telefono as string) ?? '',
    menorEdad:          (r.menor_edad as boolean) ?? false,
    tutorNombre:        (r.tutor_nombre as string) ?? null,
    tutorEmail:         (r.tutor_email as string) ?? null,
    tutorEmail2:        r.tutor_email_2 as string | null | undefined,
    fechaRegistro:      (r.fecha_registro as string) ?? new Date().toISOString(),
    rol:                (r.rol as UserRole) ?? 'alumno_recurrente',
    creditos:           (r.creditos as number) ?? 0,
    stripe_customer_id: r.stripe_customer_id as string | undefined,
    estadoMembresia:    r.estado_membresia as 'activo' | 'inactivo' | 'pendiente' | undefined,
    // Fields not stored in Supabase — initialized empty on login
    disponibilidad:     [],
    temas:              [],
    reservas:           [],
    esNuevo:            false,
    tienePrueba:        (r.rol as string) === 'alumno_prueba',
    archivosFicha:      ((r.archivos_ficha as ArchivoFicha[]) || []),
  };
}

function rowToReservaClase(r: Record<string, unknown>): ReservaClase {
  return {
    id:               r.id as string,
    estudianteId:     r.estudiante_id as string,
    estudianteNombre: r.estudiante_nombre as string,
    claseId:          r.clase_id as string,
    fecha:            r.fecha as string,
    fechaClase:       (r.fecha_clase as string) ?? '',
    estado:           r.estado as ReservaClase['estado'],
    creditosUsados:   r.creditos_usados as number,
  };
}

function rowToListaEspera(e: Record<string, unknown>): ListaEsperaEntry {
  return {
    id:                   e.id as string,
    estudianteId:         e.estudiante_id as string,
    estudianteNombre:     e.estudiante_nombre as string,
    estudianteEmail:      (e.estudiante_email as string) ?? '',
    estudianteTelefono:   (e.estudiante_telefono as string) ?? '',
    claseId:              e.clase_id as string,
    fechaEntrada:         e.fecha_entrada as string,
    notificado:           (e.notificado as boolean) ?? false,
  };
}

function rowToClasePublicada(c: Record<string, unknown>, profesores: Profesor[]): ClasePublicada {
  const reservas     = ((c.reservas     as Record<string, unknown>[]) || []).map(rowToReservaClase);
  const listaEspera  = ((c.lista_espera as Record<string, unknown>[]) || []).map(rowToListaEspera);
  const prof = profesores.find(p => p.id === (c.profesor_id as number));
  return {
    id:          c.id as string,
    asignatura:  c.asignatura as string,
    tema:        c.tema as string,
    subtema:     c.subtema as string,
    curso:       c.curso as string,
    profesor:    prof || { id: c.profesor_id as number, nombre: c.profesor_nombre as string, materias: [], disponibilidad: [], activo: true, fechaInicio: '' },
    slot:        c.slot as string,
    capacidadMax: c.capacidad_max as number,
    reservas,
    listaEspera,
    estado:      c.estado as ClasePublicada['estado'],
    descripcion: c.descripcion as string | undefined,
    semana:      c.semana as string,
    meetLink:    c.meet_link as string | undefined,
  };
}

// ─── AUTH SERVICE ────────────────────────────────────────────────────────────

export const authService = {

  async signUp(email: string, password: string) {
    if (!supabase) return { user: null, error: 'Supabase not configured' };
    const { data, error } = await supabase.auth.signUp({ email, password });
    console.log('[Auth] signUp response — user:', data.user?.id, '| email_confirmed_at:', data.user?.email_confirmed_at, '| error:', error);
    return { user: data.user, error: error?.message ?? null };
  },

  async signIn(email: string, password: string) {
    if (!supabase) return { user: null, error: 'Supabase not configured' };
    console.log('[Auth] signInWithPassword — sending email:', email, '| password length:', password.length);
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    console.log('[Auth] signIn response — user:', data.user?.id ?? null, '| email_confirmed_at:', data.user?.email_confirmed_at ?? null, '| error code:', error?.status, '| error message:', error?.message ?? null);
    if (error) console.error('[Auth] Full error object:', error);
    return { user: data.user, error: error?.message ?? null };
  },

  async resetPassword(email: string) {
    if (!supabase) return { error: 'Supabase not configured' };
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: 'https://notdumb-software.vercel.app',
    });
    return { error: error?.message ?? null };
  },

  async getSession() {
    if (!supabase) return null;
    const { data } = await supabase.auth.getSession();
    return data.session;
  },

  async signOut() {
    if (!supabase) return;
    await supabase.auth.signOut();
  },

  async updatePassword(newPassword: string) {
    if (!supabase) return { error: 'Supabase not configured' };
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    return { error: error?.message ?? null };
  },

  onPasswordRecovery(callback: () => void) {
    if (!supabase) return () => {};
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') callback();
    });
    return () => data.subscription.unsubscribe();
  },

  async getStudentByEmail(email: string): Promise<Estudiante | null> {
    if (!supabase) return null;
    const { data, error } = await supabase
      .from('students')
      .select('*')
      .ilike('email', email.trim())
      .maybeSingle();
    if (error || !data) return null;
    return rowToEstudiante(data as Record<string, unknown>);
  },
};

// ─── DATABASE SERVICE ─────────────────────────────────────────────────────────

export const databaseService = {

  // ── Students ──────────────────────────────────────────────────────────────

  async loginStudent(email: string, password: string): Promise<Estudiante | null> {
    if (!supabase) return null;
    const { data, error } = await supabase
      .from('students')
      .select('*')
      .eq('email', email.toLowerCase().trim())
      .eq('password', password)
      .maybeSingle();
    if (error) { console.error('[Supabase] loginStudent:', error.message); return null; }
    if (!data) return null;
    return rowToEstudiante(data as Record<string, unknown>);
  },

  async saveStudent(student: Estudiante): Promise<void> {
    if (!supabase) { console.warn('[Supabase] saveStudent: not configured'); return; }

    // Full payload — includes all columns
    const fullPayload = {
      id:                   student.id,
      nombre:               student.nombre,
      email:                student.email,
      curso:                student.curso,
      comunidad:            student.comunidad,
      provincia:            student.provincia || null,
      ciudad:               student.ciudad || null,
      instituto:            student.instituto || null,
      telefono:             student.telefono,
      menor_edad:           student.menorEdad,
      tutor_nombre:         student.tutorNombre,
      tutor_email:          student.tutorEmail,
      tutor_email_2:        student.tutorEmail2 || null,
      fecha_registro:       student.fechaRegistro,
      rol:                  student.rol,
      creditos:             student.creditos,
      stripe_customer_id:   student.stripe_customer_id || null,
      estado_membresia:     student.estadoMembresia || 'inactivo',
    };

    console.log('[Supabase] saveStudent — payload:', fullPayload);

    const { error } = await supabase.from('students').upsert(fullPayload);

    if (!error) {
      console.log('[Supabase] saveStudent OK ✓');
      return;
    }

    console.error('[Supabase] saveStudent error:', error.message);

    // PostgREST schema cache is stale — column exists in DB but API doesn't know yet.
    // Fix: Supabase Dashboard → Settings → API → scroll down → "Reload schema cache"
    if (error.message.includes('Could not find')) {
      console.warn(
        '[Supabase] ⚠️ Schema cache stale! The column exists in the DB but PostgREST cache is outdated.\n' +
        '→ Fix: Supabase Dashboard → Settings → API → "Reload schema cache"\n' +
        '→ Retrying with baseline columns only...'
      );

      // Baseline columns that have existed since table creation
      const basePayload = {
        id:            fullPayload.id,
        nombre:        fullPayload.nombre,
        email:         fullPayload.email,
        curso:         fullPayload.curso,
        comunidad:     fullPayload.comunidad,
        provincia:     fullPayload.provincia,
        ciudad:        fullPayload.ciudad,
        instituto:     fullPayload.instituto,
        telefono:      fullPayload.telefono,
        menor_edad:    fullPayload.menor_edad,
        tutor_nombre:  fullPayload.tutor_nombre,
        tutor_email:   fullPayload.tutor_email,
        tutor_email_2: fullPayload.tutor_email_2,
        fecha_registro: fullPayload.fecha_registro,
        creditos:      fullPayload.creditos,
      };

      const { error: retryError } = await supabase.from('students').upsert(basePayload);
      if (retryError) {
        console.error('[Supabase] saveStudent retry error:', retryError.message);
        throw new Error(retryError.message);
      }
      console.log('[Supabase] saveStudent OK (baseline only — reload schema cache to fix!)');
      return;
    }

    throw new Error(error.message);
  },

  async updateStudentCreditos(estudianteId: string, creditos: number): Promise<void> {
    if (!supabase) return;
    const { error } = await supabase.from('students').update({ creditos }).eq('id', estudianteId);
    if (error) console.error('[Supabase] updateStudentCreditos:', error.message);
  },

  async updateStudentArchivosFicha(studentId: string, archivos: ArchivoFicha[]): Promise<void> {
    if (!supabase) return;
    const { error } = await supabase.from('students').update({ archivos_ficha: archivos }).eq('id', studentId);
    if (error) console.error('[Supabase] updateStudentArchivosFicha:', error.message);
  },

  async updateStudentStripeId(estudianteId: string, stripeCustomerId: string): Promise<void> {
    if (!supabase) return;
    const { error } = await supabase.from('students').update({ stripe_customer_id: stripeCustomerId }).eq('id', estudianteId);
    if (error) console.error('[Supabase] updateStudentStripeId:', error.message);
  },

  async loadStudents(): Promise<Record<string, unknown>[]> {
    if (!supabase) return [];
    const { data, error } = await supabase.from('students').select('*');
    if (error) { console.error('[Supabase] loadStudents:', error.message); return []; }
    return data || [];
  },

  // ── Full admin load: students + availability + requests ───────────────────
  async loadStudentsForAdmin(): Promise<Estudiante[]> {
    if (!supabase) return [];

    const [studentsRes, availRes, reqsRes] = await Promise.all([
      supabase.from('students').select('*'),
      supabase.from('availability').select('*'),
      supabase.from('requests').select('*'),
    ]);

    if (studentsRes.error) console.error('[Admin] loadStudents:', studentsRes.error.message);
    if (availRes.error)    console.error('[Admin] loadAvailability:', availRes.error.message);
    if (reqsRes.error)     console.error('[Admin] loadRequests:', reqsRes.error.message);

    const rows     = studentsRes.data || [];
    const avails   = availRes.data    || [];
    const requests = reqsRes.data     || [];

    return rows.map(row => {
      const est = rowToEstudiante(row as Record<string, unknown>);

      est.disponibilidad = avails
        .filter(a => a.student_id === row.id)
        .map(a => a.slot as string);

      est.temas = requests
        .filter(r => r.student_id === row.id)
        .map(r => ({
          curso:       (r.curso        as string)   || '',
          asignatura:  (r.asignatura   as string)   || '',
          tema:        (r.tema         as string)   || '',
          subtemas:    (r.subtemas     as string[]) || [],
          nota:        (r.nota         as number)   ?? 5,
          horas:       (r.horas        as number)   ?? 1,
          fechaExamen: (r.fecha_examen as string)   || null,
          urgente:     (r.urgente      as boolean)  ?? false,
          tiposClase:  (r.tipos_clase  as string[]) || [],
          comentarios: (r.comentarios  as string)   || '',
          archivos:    (r.archivos     as any[])    || [],
          sinApuntes:  false,
        }));

      return est;
    });
  },

  async getStudentById(id: string): Promise<{ creditos: number; stripe_customer_id?: string; estado_membresia?: string; rol?: string } | null> {
    if (!supabase) return null;
    const { data, error } = await supabase
      .from('students')
      .select('creditos, stripe_customer_id, estado_membresia, rol')
      .eq('id', id)
      .single();
    if (error) { console.error('[Supabase] getStudentById:', error.message); return null; }
    return data;
  },

  // ── Availability ──────────────────────────────────────────────────────────

  async saveAvailability(studentId: string, availability: string[]): Promise<void> {
    if (!supabase) return;
    await supabase.from('availability').delete().eq('student_id', studentId);
    if (availability.length === 0) return;
    const { error } = await supabase.from('availability').insert(
      availability.map(slot => ({ student_id: studentId, slot }))
    );
    if (error) console.error('[Supabase] saveAvailability:', error.message);
  },

  // ── Requests ──────────────────────────────────────────────────────────────

  async saveRequest(studentId: string, request: TemaData): Promise<void> {
    if (!supabase) return;
    console.log('[saveRequest] tema:', request.tema, '| subtemas:', request.subtemas);
    if (!request.tema || request.tema === 'undefined') {
      console.error('[saveRequest] tema inválido, no se guarda:', request);
      return;
    }
    const { error } = await supabase.from('requests').insert({
      student_id:    studentId,
      curso:         request.curso,
      asignatura:    request.asignatura,
      tema:          request.tema,
      subtemas:      request.subtemas,
      nota:          request.nota,
      horas:         request.horas,
      fecha_examen:  request.fechaExamen,
      urgente:       request.urgente,
      tipos_clase:   request.tiposClase,
      comentarios:   request.comentarios,
      archivos:      request.archivos,
    });
    if (error) console.error('[Supabase] saveRequest:', error.message);
  },

  async deleteStudentRequests(studentId: string): Promise<void> {
    if (!supabase) return;
    const { error } = await supabase.from('requests').delete().eq('student_id', studentId);
    if (error) console.error('[Supabase] deleteStudentRequests:', error.message);
  },

  async getLastRequest(studentId: string): Promise<Record<string, unknown> | null> {
    if (!supabase) return null;
    const { data, error } = await supabase
      .from('requests').select('*')
      .eq('student_id', studentId)
      .order('id', { ascending: false })
      .limit(1).maybeSingle();
    if (error) { console.error('[Supabase] getLastRequest:', error.message); return null; }
    return data;
  },

  // ── Profesores ────────────────────────────────────────────────────────────

  async saveProfesores(profesores: Profesor[]): Promise<void> {
    if (!supabase) return;
    for (const p of profesores) {
      const { error } = await supabase.from('profesores').upsert({
        id:           p.id,
        nombre:       p.nombre,
        apellidos:    p.apellidos || null,
        email:        p.email || null,
        telefono:     p.telefono || null,
        materias:     p.materias,
        disponibilidad: p.disponibilidad,
        activo:       p.activo,
        fecha_inicio: p.fechaInicio,
      });
      if (error) console.error('[Supabase] saveProfesores:', error.message);
    }
  },

  async loadProfesores(): Promise<Record<string, unknown>[]> {
    if (!supabase) return [];
    const { data, error } = await supabase.from('profesores').select('*');
    if (error) { console.error('[Supabase] loadProfesores:', error.message); return []; }
    return data || [];
  },

  // ── Published Classes ─────────────────────────────────────────────────────

  async saveClasePublicada(clase: ClasePublicada): Promise<void> {
    if (!supabase) return;
    const { error } = await supabase.from('clases_publicadas').upsert({
      id:           clase.id,
      asignatura:   clase.asignatura,
      tema:         clase.tema,
      subtema:      clase.subtema,
      curso:        clase.curso,
      profesor_id:  clase.profesor.id,
      profesor_nombre: clase.profesor.nombre,
      slot:         clase.slot,
      capacidad_max: clase.capacidadMax,
      estado:       clase.estado,
      descripcion:  clase.descripcion || null,
      semana:       clase.semana,
      meet_link:    clase.meetLink || null,
    });
    if (error) console.error('[Supabase] saveClasePublicada:', error.message);
  },

  async updateClaseEstado(claseId: string, estado: ClasePublicada['estado']): Promise<void> {
    if (!supabase) return;
    const { error } = await supabase.from('clases_publicadas').update({ estado }).eq('id', claseId);
    if (error) console.error('[Supabase] updateClaseEstado:', error.message);
  },

  async updateCapacidadMax(claseId: string, capacidadMax: number): Promise<void> {
    if (!supabase) return;
    const { error } = await supabase.from('clases_publicadas').update({ capacidad_max: capacidadMax }).eq('id', claseId);
    if (error) console.error('[Supabase] updateCapacidadMax:', error.message);
  },

  async deleteClasePublicada(claseId: string): Promise<void> {
    if (!supabase) return;
    const { error } = await supabase.from('clases_publicadas').delete().eq('id', claseId);
    if (error) console.error('[Supabase] deleteClasePublicada:', error.message);
  },

  async loadClasesPublicadas(profesores: Profesor[]): Promise<ClasePublicada[]> {
    if (!supabase) return [];
    // Use separate queries instead of FK relationship joins (avoids needing FK definitions in Supabase)
    const [clasesRes, reservasRes, esperaRes] = await Promise.all([
      supabase.from('clases_publicadas').select('*').order('semana', { ascending: false }),
      supabase.from('reservas').select('*'),
      supabase.from('lista_espera').select('*'),
    ]);
    if (clasesRes.error) { console.error('[Supabase] loadClasesPublicadas:', clasesRes.error.message); return []; }
    const allReservas  = reservasRes.data  || [];
    const allEspera    = esperaRes.data    || [];
    return (clasesRes.data || []).map(c => {
      const row = c as Record<string, unknown>;
      row.reservas     = allReservas.filter((r: any) => r.clase_id === c.id);
      row.lista_espera = allEspera.filter((e: any) => e.clase_id === c.id);
      return rowToClasePublicada(row, profesores);
    });
  },

  // ── Bookings ──────────────────────────────────────────────────────────────

  async saveReserva(reserva: ReservaClase): Promise<void> {
    if (!supabase) return;
    const { error } = await supabase.from('reservas').insert({
      id:               reserva.id,
      estudiante_id:    reserva.estudianteId,
      estudiante_nombre: reserva.estudianteNombre,
      clase_id:         reserva.claseId,
      fecha:            reserva.fecha,
      fecha_clase:      reserva.fechaClase,
      estado:           reserva.estado,
      creditos_usados:  reserva.creditosUsados,
    });
    if (error) console.error('[Supabase] saveReserva:', error.message);
  },

  async updateReservaEstado(reservaId: string, estado: ReservaClase['estado']): Promise<void> {
    if (!supabase) return;
    const { error } = await supabase.from('reservas').update({ estado }).eq('id', reservaId);
    if (error) console.error('[Supabase] updateReservaEstado:', error.message);
  },

  // ── Waitlist ──────────────────────────────────────────────────────────────

  async saveListaEspera(entry: ListaEsperaEntry): Promise<void> {
    if (!supabase) return;
    const { error } = await supabase.from('lista_espera').insert({
      id:                   entry.id,
      estudiante_id:        entry.estudianteId,
      estudiante_nombre:    entry.estudianteNombre,
      estudiante_email:     entry.estudianteEmail,
      estudiante_telefono:  entry.estudianteTelefono,
      clase_id:             entry.claseId,
      fecha_entrada:        entry.fechaEntrada,
      notificado:           entry.notificado,
    });
    if (error) console.error('[Supabase] saveListaEspera:', error.message);
  },

  async updateListaEsperaNotificado(entryId: string): Promise<void> {
    if (!supabase) return;
    const { error } = await supabase.from('lista_espera').update({ notificado: true }).eq('id', entryId);
    if (error) console.error('[Supabase] updateListaEsperaNotificado:', error.message);
  },

  // ── Purchases ─────────────────────────────────────────────────────────────

  async saveCompra(compra: Compra): Promise<void> {
    if (!supabase) return;
    const { error } = await supabase.from('compras').insert({
      id:                         compra.id,
      estudiante_id:              compra.estudianteId,
      pack_id:                    compra.pack.id,
      pack_nombre:                compra.pack.nombre,
      pack_creditos:              compra.pack.creditos,
      pack_precio:                compra.pack.precio,
      fecha:                      compra.fecha,
      estado:                     compra.estado,
      fecha_expiracion:           compra.fechaExpiracion,
      factura_url:                compra.facturaUrl || null,
      stripe_session_id:          compra.stripeSessionId || null,
    });
    if (error) console.error('[Supabase] saveCompra:', error.message);
  },

  // ── KPI Events ────────────────────────────────────────────────────────────

  async logKpiEvent(tipo: string, valor: number, metadata?: Record<string, unknown>): Promise<void> {
    if (!supabase) return;
    const { error } = await supabase.from('kpi_events').insert({
      tipo,
      valor,
      metadata: metadata || null,
      fecha: new Date().toISOString(),
    });
    if (error) console.error('[Supabase] logKpiEvent:', error.message);
  },
};

// ─── STORAGE SERVICE ─────────────────────────────────────────────────────────

export const storageService = {
  async uploadNote(file: File, studentId: string | number): Promise<{ path: string } | null> {
    if (!supabase) throw new Error('Supabase not configured');
    const fileExt = file.name.split('.').pop();
    const fileName = `${studentId}/${Math.random().toString(36).slice(2)}.${fileExt}`;
    const filePath = `notes/${fileName}`;
    const { data, error } = await supabase.storage.from('student-notes').upload(filePath, file);
    if (error) throw error;
    return data;
  },

  async getNoteUrl(path: string): Promise<string | null> {
    if (!supabase) return null;
    const { data } = supabase.storage.from('student-notes').getPublicUrl(path);
    return data.publicUrl;
  },
};
