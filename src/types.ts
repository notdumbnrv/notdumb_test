export type UserRole = 'alumno_prueba' | 'alumno_recurrente' | 'entrenador' | 'admin';

export interface Estudiante {
  id: string;
  nombre: string;
  apellidos?: string;
  email: string;
  password?: string;
  curso: string;
  comunidad: string;
  provincia?: string;
  ciudad?: string;
  instituto?: string;
  telefono: string;
  menorEdad: boolean;
  tutorNombre: string | null;
  tutorEmail: string | null;
  tutorEmail2?: string | null;
  tutorDni?: string | null;
  tutorTelefono?: string | null;
  disponibilidad: string[];
  temas: TemaData[];
  esNuevo: boolean;
  tienePrueba: boolean;
  noNecesitaClase?: boolean;
  fechaRegistro: string;
  rol: UserRole;
  creditos: number;
  stripe_customer_id?: string;
  historialCompras?: Compra[];
  reservas: Reserva[];
  etiquetas?: string[];
  asistencias?: Asistencia[];
  notasClase?: NotaClase[];
  archivosFicha?: ArchivoFicha[];
  membresia?: Membresia;
  estadoMembresia?: 'activo' | 'inactivo' | 'pendiente';
  ultimaConexion?: string;
  facturas?: Factura[];
  notasInternas?: { id: string; fecha: string; texto: string; autor: string }[];
  sexo?: string;
  cumpleaños?: string;
  direccion?: { calle: string; cp: string; ciudad: string; pais: string };
  genero?: 'masculino' | 'femenino' | 'otro';
  edad?: number;
}

export interface Asistencia {
  id: string;
  claseId: string;
  fecha: string;
  estado: 'presente' | 'ausente' | 'justificado';
}

export interface NotaClase {
  id: string;
  fecha: string;
  categoria: 'academico' | 'comportamiento' | 'tareas';
  contenido: string;
  profesorId: number;
  profesorNombre: string;
}

export interface ArchivoFicha {
  id: string;
  nombre: string;
  url: string;
  path?: string;  // Supabase Storage path (notes/<studentId>/<filename>)
  fecha: string;
  tipo: string;
}

export interface Membresia {
  id: string;
  nombre: string;
  fechaInicio: string;
  fechaFin: string;
  precio: number;
}

export interface Factura {
  id: string;
  fecha: string;
  monto: number;
  url: string;
  estado: 'pagada' | 'no pagada' | 'error' | 'pendiente';
  metodoPago?: 'tarjeta' | 'debito_directo' | 'transferencia' | 'efectivo';
  duracion?: string;
  diaPago?: string;
  clienteNombre?: string;
  clienteApellidos?: string;
  descripcionPack?: string;
}

export interface TareaCRM {
  id: string;
  titulo: string;
  estudianteId: string;
  estudianteNombre: string;
  prioridad: 'alta' | 'media' | 'baja';
  estado: 'pendiente' | 'completada';
  fechaLimite: string;
}

export interface Reserva {
  id: string;
  claseId: string;
  fecha: string;
  hora: string;
  asignatura: string;
  profesor: string;
  link?: string;
  estado: 'confirmada' | 'cancelada' | 'asistida';
}

export interface TemaData {
  curso: string;
  asignatura: string;
  tema: string;
  subtemas: string[];
  nota: number;
  horas: number;
  fechaExamen: string | null;
  urgente: boolean;
  tiposClase: string[];
  comentarios: string;
  archivos: any[];
  sinApuntes?: boolean;
  marcadoDudoso?: boolean;
  noAgrupar?: boolean;
  conflictGroupId?: string | null;
  prioridad?: number;
}

export interface Profesor {
  id: number;
  nombre: string;
  apellidos?: string;
  materias: string[];
  disponibilidad: string[];
  sexo?: string;
  cumpleaños?: string;
  email?: string;
  telefono?: string;
  activo: boolean;
  fechaInicio: string;
  idiomas?: string[];
  direccion?: {
    calle: string;
    cp: string;
    ciudad: string;
    pais: string;
  };
  detallesBancarios?: {
    iban: string;
    bic: string;
    titular: string;
    residencia: string;
  };
  facturas?: Factura[];
  contratoUrl?: string;
  mensajesPrivados?: { fecha: string; texto: string; autor: string }[];
  clasesRealizadas?: Reserva[];
  clasesProgramadas?: Reserva[];
}

// ─── CREDIT PACKS ────────────────────────────────────────────────────────────

export interface CreditPack {
  id: string;
  nombre: string;
  creditos: number;       // -1 = unlimited
  precio: number;
  descripcion: string;
}

export interface Compra {
  id: string;
  estudianteId: string;
  pack: CreditPack;
  fecha: string;
  estado: 'completado' | 'pendiente' | 'fallido';
  fechaExpiracion: string;
  facturaUrl?: string;
  stripeSessionId?: string;
}

// ─── PUBLISHED CLASSES ───────────────────────────────────────────────────────

export interface ReservaClase {
  id: string;
  estudianteId: string;
  estudianteNombre: string;
  claseId: string;
  fecha: string;
  fechaClase: string;  // UTC ISO datetime of class start
  estado: 'confirmada' | 'cancelada' | 'asistida' | 'ausente';
  creditosUsados: number;
}

export interface ListaEsperaEntry {
  id: string;
  estudianteId: string;
  estudianteNombre: string;
  estudianteEmail: string;
  estudianteTelefono: string;
  claseId: string;
  fechaEntrada: string;
  notificado: boolean;
}

export interface ClasePublicada {
  id: string;
  asignatura: string;
  tema: string;
  subtema: string;
  curso: string;
  profesor: Profesor;
  slot: string;        // "Lunes-17:00"
  capacidadMax: number;
  reservas: ReservaClase[];
  listaEspera: ListaEsperaEntry[];
  estado: 'abierta' | 'llena' | 'cancelada' | 'completada';
  descripcion?: string;
  semana: string;      // ISO date of the Monday
  meetLink?: string;
}

export interface ClasePlanificada {
  tipo: string | string[];
  curso: string;
  asignatura: string;
  tema: string;
  subtema: string;
  nivelGrupo: string;
  estudiantes: Estudiante[];
  nombresAlumnos: string[];
  tiposClase: string[];
  profesor: Profesor;
  slot: string;
  capacidad: number;
  urgente: boolean;
  esPrueba: boolean;
  esIndividual: boolean;
  comentarios: string[];
  archivos: any[];
  justificacion?: string;
}

export interface EstudianteNoAsignado {
  estudiante: Estudiante;
  asignatura: string;
  tema: string;
  subtema: string;
  horasSolicitadas: number;
  razon: string;
}
