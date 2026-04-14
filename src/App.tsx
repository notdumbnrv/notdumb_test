import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence, Reorder } from 'motion/react';
import { 
  LogOut, 
  User, 
  Settings, 
  Calendar, 
  CheckCircle2, 
  AlertCircle, 
  Plus, 
  Trash2, 
  Download, 
  FileText, 
  Upload,
  FileSpreadsheet,
  X,
  Image as ImageIcon,
  ChevronRight,
  ChevronLeft,
  GraduationCap,
  Clock,
  BookOpen,
  Users,
  Lock,
  MessageCircle,
  Shield,
  Info,
  Search,
  Menu,
  ChevronDown,
  Users2,
  ShoppingBag,
  CreditCard,
  BarChart3,
  Globe,
  MessageSquare,
  UserPlus,
  Inbox,
  ClipboardList,
  StickyNote,
  Minus,
  MapPin,
  ShieldCheck,
  Landmark,
  Banknote,
  ChevronUp,
  LayoutDashboard,
  Heart,
  TrendingUp,
  Video,
  CheckSquare,
  XSquare,
  PlayCircle,
  RefreshCw,
  Layers,
  HelpCircle,
  Edit2,
  Table as TableIcon,
  FileQuestion
} from 'lucide-react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  LineChart, Line, PieChart, Pie, Cell, AreaChart, Area
} from 'recharts';
import * as XLSX from 'xlsx';
import html2canvas from 'html2canvas';
import { DIAS, HORAS, TEMARIOS, ASIGNATURAS } from './constants';
import {
  Estudiante,
  Profesor,
  ClasePlanificada,
  EstudianteNoAsignado,
  TemaData,
  TareaCRM,
  Factura,
  CreditPack,
  Compra,
  ClasePublicada,
  ReservaClase,
  ListaEsperaEntry,
  Reserva,
} from './types';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { storageService, databaseService, authService, slotToUTC, supabase } from './services/externalServices';
import * as notificationService from './services/notificationService';
import { redirectToCheckout, detectStripeReturn } from './services/stripeService';
import { Documentation } from './components/Documentation';
import { cn, Card, Button, Input, DeleteButton } from './components/UI';
import { FinanzasPanel } from './components/FinanzasPanel';
import { EstadisticasPanel } from './components/EstadisticasPanel';

const CURSOS = [
  '1º Bachillerato', '2º Bachillerato / Selectividad', 'Otro'
];

// ─── CREDIT PACKS ─────────────────────────────────────────────────────────────
const CREDIT_PACKS: CreditPack[] = [
  { id: 'pack-basico',  nombre: 'Plan Básico',   creditos: 4,  precio: 45,  descripcion: '4 horas de clase para usar cuando quieras.' },
  { id: 'pack-pro',     nombre: 'Plan Pro',      creditos: 8,  precio: 85,  descripcion: '8 horas de clase. Nuestro plan más popular.' },
  { id: 'pack-premium', nombre: 'Plan Premium',  creditos: -1, precio: 145, descripcion: 'Clases ilimitadas. El máximo rendimiento.' },
];

// ─── WEEK HELPERS ─────────────────────────────────────────────────────────────
async function nextFacturaId(): Promise<string> {
  const prefix = localStorage.getItem('factura_serie_prefix') || 'A';
  const anio   = localStorage.getItem('factura_serie_anio')   || String(new Date().getFullYear());
  if (supabase) {
    // Use Supabase count as source of truth
    const { count } = await supabase
      .from('facturas')
      .select('*', { count: 'exact', head: true });
    const n = (count ?? 0) + 1;
    return `${prefix}${anio}-${String(n).padStart(4, '0')}`;
  }
  // Fallback: localStorage counter
  const counter = Number(localStorage.getItem('factura_serie_contador') || '1');
  localStorage.setItem('factura_serie_contador', String(counter + 1));
  return `${prefix}${anio}-${String(counter).padStart(4, '0')}`;
}

function getMondayISO(date = new Date()): string {
  // Always use Spain timezone (Europe/Madrid) so the week is correct regardless of user's location
  const spainDateStr = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Madrid',
    year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(date); // "2026-04-12"
  const [y, mo, d] = spainDateStr.split('-').map(Number);
  // Compute day-of-week using UTC noon (safe from DST shifts)
  const ref = new Date(Date.UTC(y, mo - 1, d, 12));
  const dow = ref.getUTCDay(); // 0=Sun, 6=Sat
  let diff: number;
  if (dow === 0) diff = 1;        // Sunday → next Monday
  else if (dow === 6) diff = 2;   // Saturday → next Monday
  else diff = 1 - dow;            // Mon–Fri → this week's Monday
  const monday = new Date(Date.UTC(y, mo - 1, d + diff, 12));
  return monday.toISOString().split('T')[0];
}

function addWeeks(dateStr: string, n: number): string {
  const d = new Date(dateStr + 'T12:00:00Z');
  d.setDate(d.getDate() + n * 7);
  return d.toISOString().split('T')[0];
}

function formatSemana(dateStr: string): string {
  const d = new Date(dateStr + 'T12:00:00Z');
  const end = new Date(d);
  end.setDate(d.getDate() + 4);
  return `${d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })} – ${end.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}`;
}

// Utility for tailwind classes moved to src/components/UI.tsx

// Card component moved to src/components/UI.tsx

// Button component moved to src/components/UI.tsx

// Input component moved to src/components/UI.tsx

// DeleteButton component moved to src/components/UI.tsx

// ASIGNATURAS moved to src/constants.ts

// Default profesor when no profesores exist in the table (Natalia is the only teacher)
const DEFAULT_PROFESOR: Profesor = {
  id:            0,
  nombre:        'Natalia',
  apellidos:     'Rodríguez',
  email:         'natalia@notdumb.es',
  materias:      ['Matemáticas', 'Física', 'Química', 'Biología', 'Física y Química'],
  disponibilidad: DIAS.flatMap(dia => HORAS.map(hora => `${dia}-${hora}`)),
  activo:        true,
  fechaInicio:   '2024-09-01',
};

const ConfirmationModal = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmText = "Confirmar",
  cancelText = "Cancelar",
  variant = "primary"
}: {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  variant?: "primary" | "danger"
}) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
      <Card className="max-w-sm w-full space-y-6">
        <div className="space-y-2">
          <h3 className="text-xl font-bold text-white">{title}</h3>
          <p className="text-sm text-white/60">{message}</p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Button variant="secondary" onClick={onClose}>{cancelText}</Button>
          <Button
            variant={variant === "danger" ? "danger" : "primary"}
            onClick={() => { onConfirm(); onClose(); }}
          >
            {confirmText}
          </Button>
        </div>
      </Card>
    </div>
  );
};

const FileLink: React.FC<{ path: string; index: number }> = ({ path, index }) => {
  const [url, setUrl] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    const fetchUrl = async () => {
      try {
        const result = await storageService.getNoteUrl(path);
        setUrl(result);
      } catch (error) {
        console.error('Error fetching file URL:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchUrl();
  }, [path]);

  if (loading) {
    return (
      <div className="flex items-center gap-2 px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-xs animate-pulse">
        <div className="w-3 h-3 bg-white/20 rounded-full" />
        <div className="w-16 h-2 bg-white/20 rounded" />
      </div>
    );
  }

  if (!url) return null;

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center gap-2 px-3 py-2 bg-brand-green/10 border border-brand-green/20 rounded-lg text-xs text-brand-green hover:bg-brand-green/20 transition-colors"
    >
      <FileText size={14} />
      <span>Archivo {index + 1}</span>
    </a>
  );
};

export default function App() {
  // --- STATE ---
  const [estudiantes, setEstudiantes] = useState<Estudiante[]>(() => {
    const saved = localStorage.getItem('estudiantes');
    const mockRecurrente: Estudiante = {
      id: 'mock-999',
      nombre: 'Alumno Recurrente',
      email: 'recurrente@test.com',
      password: '123',
      curso: '2º Bachillerato / Selectividad',
      comunidad: 'Madrid',
      telefono: '600000000',
      menorEdad: false,
      tutorNombre: 'Tutor de Prueba',
      tutorEmail: 'tutor@test.com',
      tutorDni: '12345678X',
      tutorTelefono: '611111111',
      disponibilidad: ['Lunes-17:00', 'Miércoles-18:00'],
      temas: [],
      esNuevo: false,
      tienePrueba: false,
      fechaRegistro: new Date().toISOString(),
      rol: 'alumno_recurrente',
      creditos: 10,
      reservas: [],
      etiquetas: ['Nivel Avanzado'],
      estadoMembresia: 'activo'
    };

    if (!saved) return [mockRecurrente];
    try {
      const parsed = JSON.parse(saved);
      // Migración: asegurar que todos tengan rol, creditos, reservas y nuevos campos CRM
      const migrated = parsed.map((e: any) => ({
        ...e,
        rol: e.rol || 'alumno_prueba',
        creditos: e.creditos || 0,
        reservas: e.reservas || [],
        facturas: e.facturas || [],
        notasInternas: e.notasInternas || [],
        archivosFicha: e.archivosFicha || []
      }));
      
      if (!migrated.find((e: any) => e.id === 'mock-999')) {
        migrated.push(mockRecurrente);
      }
      return migrated;
    } catch (e) {
      console.error("Error parsing estudiantes from localStorage", e);
      return [mockRecurrente];
    }
  });
  
  const [profesores, setProfesores] = useState<Profesor[]>(() => {
    const saved = localStorage.getItem('profesores');
    if (saved) return JSON.parse(saved);
    return [];
  });

  const [selectedProfesorId, setSelectedProfesorId] = useState<number | null>(null);
  const [profesorDetailTab, setProfesorDetailTab] = useState<'info' | 'facturas' | 'clases' | 'disponibilidad'>('info');
  const [showAddProfesor, setShowAddProfesor] = useState(false);
  const [showCreateProfInvoice, setShowCreateProfInvoice] = useState(false);
  const [newProfInvoice, setNewProfInvoice] = useState({ monto: 0, fecha: new Date().toISOString().split('T')[0], descripcion: '' });
  const TODAS_MATERIAS = ['Matemáticas', 'Física', 'Química', 'Biología', 'Física y Química'];
  const TODOS_SLOTS = DIAS.flatMap(dia => HORAS.map(hora => `${dia}-${hora}`));
  const [newProfesor, setNewProfesor] = useState<Partial<Profesor>>({
    nombre: '',
    apellidos: '',
    email: '',
    telefono: '',
    sexo: '',
    cumpleaños: '',
    materias: TODAS_MATERIAS,
    activo: true,
    fechaInicio: new Date().toISOString().split('T')[0],
    idiomas: [],
    direccion: { calle: '', cp: '', ciudad: '', pais: '' },
    detallesBancarios: { iban: '', bic: '', titular: '', residencia: '' },
    disponibilidad: TODOS_SLOTS
  });

  const [screen, setScreen] = useState<'inicial' | 'login-alumno' | 'login-admin' | 'login-entrenador' | 'opciones-nuevo' | 'opciones-recurrente' | 'menu-alumno-prueba' | 'menu-alumno-recurrente' | 'disponibilidad' | 'asignatura' | 'bloques' | 'temas' | 'subtemas' | 'detalles' | 'confirmacion' | 'gracias' | 'dashboard' | 'perfil' | 'mis-solicitudes' | 'horario-semanal' | 'mis-reservas' | 'tienda' | 'recuperar-contrasena'>('inicial');
  const [estudianteActual, setEstudianteActual] = useState<Estudiante | null>(null);
  const [clasesPlanificadas, setClasesPlanificadas] = useState<ClasePlanificada[]>([]);
  const [clasesPublicadas, setClasesPublicadas] = useState<ClasePublicada[]>(() => {
    const saved = localStorage.getItem('clasesPublicadas');
    return saved ? JSON.parse(saved) : [];
  });
  const [semanaAdmin, setSemanaAdmin] = useState<string>(() => getMondayISO());
  const [semanaAlumno, setSemanaAlumno] = useState<string>(() => getMondayISO());
  const [diaHorarioAdmin, setDiaHorarioAdmin] = useState<string>('Lunes');
  const [showPublicarClase, setShowPublicarClase] = useState(false);
  const [nuevaClaseForm, setNuevaClaseForm] = useState({
    asignatura: '',
    tema: '',
    subtema: '',
    curso: '2º Bachillerato / Selectividad',
    profesorId: 0,
    slot: '',
    capacidadMax: 5,
    descripcion: '',
  });
  const [opcionesPlanificacion, setOpcionesPlanificacion] = useState<ClasePlanificada[][]>([]);
  const [opcionActual, setOpcionActual] = useState(0);
  const [showAddClaseManual, setShowAddClaseManual] = useState<{
    slot: string;
    prefill?: {
      estudiante: Estudiante;
      asignatura: string;
      curso: string;
      tema: string;
      unassignedIndex?: number;
    };
  } | null>(null);
  const [selectingClassForUnassigned, setSelectingClassForUnassigned] = useState<number | null>(null);
  const [selectedClase, setSelectedClase] = useState<{ clase: ClasePlanificada; index: number } | null>(null);
  const [showConfirmGHL, setShowConfirmGHL] = useState(false);
  const [showConfirmDeleteClase, setShowConfirmDeleteClase] = useState<number | null>(null);
  const [solicitudesSubTab, setSolicitudesSubTab] = useState<'todas' | 'necesitan' | 'no-necesitan'>('todas');
  const [otroTemaTexto, setOtroTemaTexto] = useState('');
  const [usoOtroTema, setUsoOtroTema] = useState(false);
  const [otraAsignaturaTexto, setOtraAsignaturaTexto] = useState('');
  const [otrosSubtemasMap, setOtrosSubtemasMap] = useState<Record<string, string>>({});
  const [solicitudesSearch, setSolicitudesSearch] = useState('');
  const [editTemaForm, setEditTemaForm] = useState<TemaData | null>(null);
  const [manualGroups, setManualGroups] = useState<{ id: string; name: string; requests: { studentId: string; temaIndex: number }[] }[]>([]);
  const [groupingMode, setGroupingMode] = useState(false);
  const [pendingGroup, setPendingGroup] = useState<{ studentId: string; temaIndex: number }[]>([]);
  const [editingStudent, setEditingStudent] = useState<{ estId: string; temaIdx: number } | null>(null);
  const [estudiantesNoAsignados, setEstudiantesNoAsignados] = useState<EstudianteNoAsignado[]>([]);
  const [horarioConfirmado, setHorarioConfirmado] = useState(false);
  const [isRefreshingMeet, setIsRefreshingMeet] = useState(false);
  const [adminTab, setAdminTab] = useState<string>('solicitudes');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [openSections, setOpenSections] = useState<string[]>(['principal', 'gestionar', 'fidelizar']);
  
  const toggleSection = (section: string) => {
    setOpenSections(prev => 
      prev.includes(section) ? prev.filter(s => s !== section) : [...prev, section]
    );
  };
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [tareasCRM, setTareasCRM] = useState<TareaCRM[]>(() => {
    const saved = localStorage.getItem('tareasCRM');
    return saved ? JSON.parse(saved) : [
      { id: '1', titulo: 'Llamar a tutor de Gerard', estudianteId: 'mock-999', estudianteNombre: 'Alumno Recurrente', prioridad: 'alta', estado: 'pendiente', fechaLimite: '2026-03-25' },
      { id: '2', titulo: 'Corregir examen de Julia', estudianteId: 'mock-999', estudianteNombre: 'Alumno Recurrente', prioridad: 'media', estado: 'pendiente', fechaLimite: '2026-03-26' }
    ];
  });
  const [facturas, setFacturas] = useState<Factura[]>(() => {
    const saved = localStorage.getItem('facturas');
    return saved ? JSON.parse(saved) : [
      { id: 'FAC-001', fecha: '2026-03-01', monto: 120, url: '#', estado: 'pagada' },
      { id: 'FAC-002', fecha: '2026-02-01', monto: 120, url: '#', estado: 'pagada' }
    ];
  });
  const [planificadorTab, setPlanificadorTab] = useState<'solicitudes' | 'todas' | 'planificacion' | 'profesores' | 'exportar'>('planificacion');
  const [todasSearchTerm, setTodasSearchTerm] = useState('');
  const [perfilEditMode, setPerfilEditMode] = useState(false);
  const [perfilData, setPerfilData] = useState({ nombre: '', apellidos: '', telefono: '', provincia: '', ciudad: '', instituto: '', calle: '', cp: '', pais: 'España', tutorNombre: '', tutorEmail: '', tutorEmail2: '', tutorTelefono: '' });
  const [dirFactura, setDirFactura] = useState({ calle: '', cp: '', pais: 'España' });
  const [showAddClienteManual, setShowAddClienteManual] = useState(false);
  const [crmFilters, setCrmFilters] = useState({
    activePack: 'all' as 'all' | 'yes' | 'no',
    expiringSoon: false
  });
  const [studentDetailTab, setStudentDetailTab] = useState<'info' | 'reservas' | 'solicitudes' | 'membresia' | 'facturas' | 'notas'>('info');
  const [bookingHistoryMonth, setBookingHistoryMonth] = useState(new Date().toISOString().slice(0, 7));
  const [editingTemaIndex, setEditingTemaIndex] = useState<number | null>(null);
  const [expandedRequest, setExpandedRequest] = useState<string | null>(null);
  const [solicitudesVista, setSolicitudesVista] = useState<'cards' | 'tabla'>('cards');
  const [manualClaseData, setManualClaseData] = useState({
    asignatura: '',
    tema: '',
    subtema: '',
    profesorId: 0,
    alumnosIds: [] as string[],
    capacidadMax: 5,
  });
  
  const [stripeNotification, setStripeNotification] = useState<'success' | 'cancelled' | null>(null);
  const [savedStudentId, setSavedStudentId] = useState<number | null>(null);
  const [showAddFactura, setShowAddFactura] = useState(false);
  const [facturasAlumno, setFacturasAlumno] = useState<any[]>([]);
  const [facturasAlumnoLoading, setFacturasAlumnoLoading] = useState(false);
  const [newFactura, setNewFactura] = useState({
    monto: 0,
    metodoPago: 'Tarjeta',
    duracion: 'Mensual',
    diaPago: '01'
  });

  // Registration State
  const [regData, setRegData] = useState({
    nombre: '',
    apellidos: '',
    email: '',
    password: '',
    curso: '',
    otroCurso: '',
    comunidad: '',
    provincia: '',
    ciudad: '',
    instituto: '',
    telefono: '',
    menorEdad: false,
    tutorNombre: '',
    tutorEmail: '',
    tutorEmail2: ''
  });

  // Login State
  const [loginData, setLoginData] = useState({
    email: '',
    password: ''
  });

  // Request Flow State
  const INITIAL_REQUEST_DATA = {
    asignatura: '',
    bloques: [] as string[],
    temas: [] as string[],
    subtemas: [] as { bloque: string; tema: string; subtema: string }[],
    nivel: 5,
    horas: 2,
    fechaExamen: '',
    tiposClase: ['Ejercicios'],
    comentarios: '',
    archivos: [] as string[],
    sinApuntes: false
  };

  const [requestData, setRequestData] = useState(INITIAL_REQUEST_DATA);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isRegister, setIsRegister] = useState(false);
  const [aceptaTerminos, setAceptaTerminos] = useState(false);
  const [loadingPreviousNotes, setLoadingPreviousNotes] = useState(false);
  const [forgotPasswordSent, setForgotPasswordSent] = useState(false);
  const [recoveryData, setRecoveryData] = useState({ newPassword: '', confirmPassword: '' });

  // --- PERSISTENCE ---
  useEffect(() => {
    localStorage.setItem('estudiantes', JSON.stringify(estudiantes));
  }, [estudiantes]);

  useEffect(() => {
    localStorage.setItem('clasesPlanificadas', JSON.stringify(clasesPlanificadas));
  }, [clasesPlanificadas]);

  useEffect(() => {
    localStorage.setItem('profesores', JSON.stringify(profesores));
  }, [profesores]);

  useEffect(() => {
    localStorage.setItem('tareasCRM', JSON.stringify(tareasCRM));
  }, [tareasCRM]);

  useEffect(() => {
    localStorage.setItem('facturas', JSON.stringify(facturas));
  }, [facturas]);

  useEffect(() => {
    localStorage.setItem('clasesPublicadas', JSON.stringify(clasesPublicadas));
  }, [clasesPublicadas]);

  // ── One-time cleanup: remove hardcoded test data ─────────────────────────
  useEffect(() => {
    const TEST_PROFESOR_IDS = [1, 2]; // Carlos García, Ana Martínez
    const TEST_STUDENT_NAMES = ['natalia']; // alumno de prueba

    setProfesores(prev => {
      const cleaned = prev.filter(p => !TEST_PROFESOR_IDS.includes(p.id));
      return cleaned;
    });

    setEstudiantes(prev => {
      const cleaned = prev.filter(e =>
        !TEST_STUDENT_NAMES.includes(e.nombre.toLowerCase().trim())
      );
      return cleaned;
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync edit form when editingStudent changes
  useEffect(() => {
    if (editingStudent) {
      const est = estudiantes.find(e => e.id === editingStudent.estId);
      if (est) setEditTemaForm({ ...est.temas[editingStudent.temaIdx] });
    } else {
      setEditTemaForm(null);
    }
  }, [editingStudent]);

  // Detect Stripe return on app mount
  useEffect(() => {
    const result = detectStripeReturn();
    console.log('[Stripe Return] detectStripeReturn result:', result);

    if (result === 'success' || result === 'cancelled') {
      setStripeNotification(result);
      setTimeout(() => setStripeNotification(null), 6000);

      // Refresh student data from Supabase after successful payment.
      // Wait 5s to give the stripe-webhook Edge Function time to process.
      if (result === 'success') {
        const pendingId = localStorage.getItem('stripe_pending_student_id') || '';
        console.log('[Stripe Return] stripe_pending_student_id from localStorage:', pendingId || '(empty — not set)');

        if (!pendingId) {
          console.warn('[Stripe Return] No pending student id found — cannot refresh student data');
          return;
        }

        setTimeout(async () => {
          console.log('[Stripe Return] Fetching fresh student data from Supabase for id:', pendingId);

          const fresh = await databaseService.getStudentById(pendingId);
          console.log('[Stripe Return] Supabase response:', fresh
            ? `creditos=${fresh.creditos} rol=${fresh.rol} estado=${fresh.estado_membresia}`
            : 'NULL — getStudentById returned nothing');

          if (fresh) {
            const pendingPackRaw = localStorage.getItem('stripe_pending_pack');
            const pendingPack = pendingPackRaw ? JSON.parse(pendingPackRaw) : null;
            const ahora = new Date();
            const fechaFin = new Date(ahora);
            fechaFin.setDate(fechaFin.getDate() + 30);
            const membresia = pendingPack ? {
              id: `mem-${Date.now()}`,
              nombre: pendingPack.nombre,
              fechaInicio: ahora.toISOString().split('T')[0],
              fechaFin: fechaFin.toISOString().split('T')[0],
              precio: pendingPack.precio,
            } : undefined;

            const updates = {
              creditos:           fresh.creditos,
              stripe_customer_id: fresh.stripe_customer_id,
              estadoMembresia:    (fresh.estado_membresia as 'activo' | 'inactivo' | 'pendiente') ?? 'activo',
              rol:                (fresh.rol ?? 'alumno_recurrente') as 'alumno_recurrente',
              ...(membresia ? { membresia } : {}),
            };
            console.log('[Stripe Return] Applying updates to local state:', updates);

            setEstudiantes(prev => prev.map(e =>
              e.id === pendingId ? { ...e, ...updates } : e
            ));

            setEstudianteActual(prev => {
              console.log('[Stripe Return] estudianteActual before update — id:', prev?.id ?? 'null', '| rol:', prev?.rol ?? 'null');
              const matches = prev?.id === pendingId;
              console.log('[Stripe Return] id match:', matches, '(pendingId:', pendingId, ')');
              if (!matches) return prev;
              const updated = { ...prev, ...updates };
              console.log('[Stripe Return] estudianteActual after update — rol:', updated.rol);
              // Navigate to the correct menu for the new rol
              setScreen('menu-alumno-recurrente');
              return updated;
            });
          }

          localStorage.removeItem('stripe_pending_student_id');
          localStorage.removeItem('stripe_pending_pack');
        }, 5000);
      }
    }
  }, []);

  // Restore Supabase Auth session on app mount + detect password recovery
  useEffect(() => {
    // Listen for PASSWORD_RECOVERY event (Supabase fires this when the recovery link is opened)
    const unsubscribe = authService.onPasswordRecovery(() => {
      setScreen('recuperar-contrasena');
    });

    authService.getSession().then(async (session) => {
      if (!session) return;
      // If this session came from a recovery link, show the reset form instead of logging in
      if (session.user.email && window.location.hash.includes('type=recovery')) {
        setScreen('recuperar-contrasena');
        return;
      }
      const student = await authService.getStudentByEmail(session.user.email ?? '');
      if (!student) return;
      setEstudianteActual(student);
      setEstudiantes(prev => {
        const exists = prev.some(e => e.id === student.id);
        return exists
          ? prev.map(e => e.id === student.id ? { ...e, ...student } : e)
          : [...prev, student];
      });
      setScreen(student.rol === 'alumno_prueba' ? 'menu-alumno-prueba' : 'menu-alumno-recurrente');
    });

    return unsubscribe;
  }, []);

  // Load all students + clases from Supabase when admin enters the dashboard
  useEffect(() => {
    if (screen !== 'dashboard') return;
    if (supabase) {
      // Supabase is configured → it is the source of truth.
      // Even if it returns 0 students (all deleted), we respect that and clear local cache.
      databaseService.loadStudentsForAdmin().then(supabaseStudents => {
        setEstudiantes(prev => {
          const merged = supabaseStudents.map(supEst => {
            const localEst = prev.find(e => e.id === supEst.id);
            return {
              ...supEst,
              disponibilidad: supEst.disponibilidad.length > 0 ? supEst.disponibilidad : (localEst?.disponibilidad ?? []),
              temas:          supEst.temas.length > 0          ? supEst.temas          : (localEst?.temas ?? []),
              noNecesitaClase: supEst.noNecesitaClase ?? localEst?.noNecesitaClase ?? false,
            };
          });
          console.log(`[Admin] Loaded ${merged.length} students from Supabase`);
          return merged; // Supabase is source of truth — no localOnly
        });
      });
    }
    databaseService.loadClasesPublicadas(profesores).then(clases => {
      // Normalize each clase.semana to Spain-timezone Monday (fixes classes stored with wrong day)
      const normalized = clases.map(c => ({
        ...c,
        semana: getMondayISO(new Date(c.semana + 'T12:00:00Z')),
      }));
      setClasesPublicadas(normalized);
      console.log(`[Admin] Loaded ${normalized.length} clases from Supabase`);
      // Auto-select the most recent published week
      if (normalized.length > 0) {
        const semanas = [...new Set(normalized.map(c => c.semana))].sort().reverse();
        setSemanaAdmin(semanas[0]);
      }
    }).catch(console.error);
  }, [screen]);

  // Load clases publicadas from Supabase when student opens horario or reservas
  useEffect(() => {
    if (screen !== 'horario-semanal' && screen !== 'mis-reservas') return;
    if (!supabase) return; // No Supabase configured — keep localStorage data
    databaseService.loadClasesPublicadas(profesores).then(clases => {
      const normalized = clases.map(c => ({
        ...c,
        semana: getMondayISO(new Date(c.semana + 'T12:00:00Z')),
      }));
      setClasesPublicadas(normalized);
      // Auto-select the most recent week that has published classes
      if (normalized.length > 0 && screen === 'horario-semanal') {
        const semanas = [...new Set(normalized.map(c => c.semana))].sort().reverse();
        setSemanaAlumno(semanas[0]);
      }
    }).catch(console.error);
  }, [screen]);

  // Fetch student's requests (temas + archivos) from Supabase when they open mis-solicitudes
  useEffect(() => {
    if (screen !== 'mis-solicitudes' || !estudianteActual?.id || !supabase) return;
    supabase.from('requests').select('*').eq('student_id', estudianteActual.id)
      .then(({ data, error }) => {
        if (error || !data || data.length === 0) return;
        const temas = data.map((r: any) => ({
          curso:        r.curso         || '',
          asignatura:   r.asignatura    || '',
          tema:         r.tema          || '',
          subtemas:     r.subtemas      || [],
          nota:         r.nota          ?? 5,
          horas:        r.horas         ?? 1,
          fechaExamen:  r.fecha_examen  || null,
          urgente:      r.urgente       ?? false,
          tiposClase:   r.tipos_clase   || [],
          comentarios:  r.comentarios   || '',
          archivos:     r.archivos      || [],
          sinApuntes:   false,
        }));
        setEstudianteActual(prev => prev ? { ...prev, temas } : prev);
        setEstudiantes(prev => prev.map(e => e.id === estudianteActual.id ? { ...e, temas } : e));
      });
  }, [screen, estudianteActual?.id]);

  // Fetch student's facturas from Supabase when they open the perfil screen
  useEffect(() => {
    if (screen !== 'perfil' || !estudianteActual?.id || !supabase) return;
    setFacturasAlumnoLoading(true);
    supabase
      .from('facturas')
      .select('*')
      .eq('estudiante_id', estudianteActual.id)
      .order('fecha', { ascending: false })
      .then(({ data, error }) => {
        if (error) console.error('[Perfil] Error fetching facturas:', error);
        setFacturasAlumno(data ?? []);
        setFacturasAlumnoLoading(false);
      });
  }, [screen, estudianteActual?.id]);

  // Fetch compras + facturas from Supabase when admin opens a student's ficha
  useEffect(() => {
    if (adminTab !== 'ficha-alumno' || !selectedStudentId || !supabase) return;
    console.log('[Admin Ficha] Fetching Supabase data for student:', selectedStudentId);

    // 1. Compras → pack activo + membresía
    supabase
      .from('compras')
      .select('*')
      .eq('estudiante_id', selectedStudentId)
      .eq('estado', 'completado')
      .order('fecha', { ascending: false })
      .limit(1)
      .then(({ data, error }) => {
        console.log('[Admin Ficha] compras response — data:', data, '| error:', error);
        if (error) return;
        if (data && data.length > 0) {
          const c = data[0];
          const membresia = {
            id: c.id,
            nombre: c.pack_nombre ?? 'Pack',
            fechaInicio: (c.fecha ?? '').split('T')[0],
            fechaFin: (c.fecha_expiracion ?? '').split('T')[0],
            precio: c.pack_precio ?? 0,
          };
          console.log('[Admin Ficha] membresia construida:', membresia);
          setEstudiantes(prev => prev.map(e =>
            e.id === selectedStudentId ? { ...e, membresia, estadoMembresia: 'activo' } : e
          ));
        } else {
          console.log('[Admin Ficha] Sin compras completadas para este alumno');
        }
      });

    // 2. Facturas
    supabase
      .from('facturas')
      .select('*')
      .eq('estudiante_id', selectedStudentId)
      .order('fecha', { ascending: false })
      .then(({ data, error }) => {
        console.log('[Admin Ficha] facturas response — data:', data, '| error:', error);
        if (error) return;
        if (data) {
          const facturas = data.map((f: any) => ({
            id: f.id,
            fecha: f.fecha,
            monto: f.monto,
            url: f.url || '',
            estado: f.estado ?? 'pendiente',
            metodoPago: f.metodo_pago ?? undefined,
            descripcionPack: f.descripcion_pack ?? undefined,
          }));
          console.log('[Admin Ficha] facturas mapeadas:', facturas.length, 'facturas');
          setEstudiantes(prev => prev.map(e =>
            e.id === selectedStudentId ? { ...e, facturas } : e
          ));
        }
      });

    // 3. Requests → solicitudes de planificación
    supabase
      .from('requests')
      .select('*')
      .eq('student_id', selectedStudentId)
      .then(({ data, error }) => {
        if (error) { console.error('[Admin Ficha] requests error:', error.message); return; }
        const temas = (data || []).map((r: any) => ({
          curso:        r.curso         || '',
          asignatura:   r.asignatura    || '',
          tema:         r.tema          || '',
          subtemas:     r.subtemas      || [],
          nota:         r.nota          ?? 5,
          horas:        r.horas         ?? 1,
          fechaExamen:  r.fecha_examen  || null,
          urgente:      r.urgente       ?? false,
          tiposClase:   r.tipos_clase   || [],
          comentarios:  r.comentarios   || '',
          archivos:     r.archivos      || [],
          sinApuntes:   false,
        }));
        console.log('[Admin Ficha] solicitudes cargadas:', temas.length);
        setEstudiantes(prev => prev.map(e =>
          e.id === selectedStudentId ? { ...e, temas } : e
        ));
      });

    // 4. Reservas → historial de clases reservadas (join con clases_publicadas)
    supabase
      .from('reservas')
      .select('*, clases_publicadas(asignatura, slot, semana, profesor_nombre, meet_link)')
      .eq('estudiante_id', selectedStudentId)
      .order('fecha_clase', { ascending: false })
      .then(({ data, error }) => {
        if (error) { console.error('[Admin Ficha] reservas error:', error.message); return; }
        const reservas: Reserva[] = (data || []).map((r: any) => {
          const cp = r.clases_publicadas || {};
          const slot: string = cp.slot || '';
          const hora = slot.includes('-') ? slot.split('-')[1] : '';
          const fechaClase = r.fecha_clase ? new Date(r.fecha_clase) : null;
          // If fecha_clase is null, derive date from slot+semana (avoid always showing Monday)
          const fallbackFecha = (() => {
            if (!cp.semana || !slot) return cp.semana || '';
            const offsets: Record<string, number> = { Lunes: 0, Martes: 1, 'Miércoles': 2, Jueves: 3, Viernes: 4 };
            const [dia] = slot.split('-');
            const offset = offsets[dia] ?? 0;
            const d = new Date(cp.semana + 'T12:00:00Z');
            d.setUTCDate(d.getUTCDate() + offset);
            return d.toISOString().split('T')[0];
          })();
          return {
            id:         r.id,
            claseId:    r.clase_id,
            fecha:      fechaClase ? fechaClase.toISOString().split('T')[0] : fallbackFecha,
            hora:       hora,
            asignatura: cp.asignatura || '',
            profesor:   cp.profesor_nombre || '',
            link:       cp.meet_link || '',
            estado:     r.estado || 'confirmada',
          };
        });
        console.log('[Admin Ficha] reservas cargadas:', reservas.length);
        setEstudiantes(prev => prev.map(e =>
          e.id === selectedStudentId ? { ...e, reservas } : e
        ));
      });
  }, [adminTab, selectedStudentId]);

  // --- HELPERS ---
  const parseSyllabusItem = (item: string) => {
    const match = item.match(/^(.*?)\s*\((.*?)\)$/);
    if (match) {
      return {
        tema: match[1].trim(),
        subtemas: match[2].split(',').map(s => s.trim())
      };
    }
    return {
      tema: item.trim(),
      subtemas: ['General']
    };
  };

  function generarTodosLosSlots() {
    const slots: string[] = [];
    DIAS.forEach(dia => {
      HORAS.forEach(hora => {
        slots.push(`${dia}-${hora}`);
      });
    });
    return slots;
  }

  // --- AUTH LOGIC ---
  const handleLoginAlumno = async () => {
    const { email: rawEmail, password } = loginData;
    const email = rawEmail.toLowerCase().trim();
    if (!email || !password) {
      alert('Por favor, completa todos los campos');
      return;
    }

    console.log('[Login] Attempting login for:', email);

    // 1. Try Supabase Auth
    const { user, error } = await authService.signIn(email, password);
    console.log('[Login] signIn result — user:', user?.id ?? null, '| error:', error);

    if (user) {
      console.log('[Login] Auth OK — fetching student from DB by email:', email);
      const student = await authService.getStudentByEmail(email);
      console.log('[Login] Student from DB:', student ? `id=${student.id} rol=${student.rol}` : 'NOT FOUND');
      if (student) {
        setEstudianteActual(student);
        setEstudiantes(prev => {
          const exists = prev.some(e => e.id === student.id);
          return exists
            ? prev.map(e => e.id === student.id ? { ...e, ...student } : e)
            : [...prev, student];
        });
        setRequestData(INITIAL_REQUEST_DATA);
        setScreen(student.rol === 'alumno_prueba' ? 'menu-alumno-prueba' : 'menu-alumno-recurrente');
        return;
      }
      // Auth succeeded but no matching row in students table
      console.warn('[Login] Auth user exists but no matching row in students table for email:', email);
      alert('Cuenta autenticada pero perfil no encontrado. Contacta con soporte.');
      return;
    }

    // 2. Auth failed — check if it's a legacy account (exists in students table but no auth account)
    if (error && error.includes('Invalid login credentials')) {
      console.log('[Login] Invalid credentials — checking if legacy account exists in students table...');
      const legacyStudent = await authService.getStudentByEmail(email);
      console.log('[Login] Legacy student lookup:', legacyStudent ? `found id=${legacyStudent.id}` : 'not found');
      if (legacyStudent) {
        alert('Tu cuenta necesita ser actualizada. Por favor usa ¿Olvidaste tu contraseña? para crear tu acceso seguro.');
        return;
      }
    }

    // 3. Fallback: localStorage (for offline / dev)
    const student = estudiantes.find(e =>
      e.email.toLowerCase() === email.toLowerCase() && e.password === password
    );
    if (student) {
      console.log('[Login] Logged in via localStorage fallback');
      setEstudianteActual(student);
      setRequestData(INITIAL_REQUEST_DATA);
      setScreen(student.rol === 'alumno_prueba' ? 'menu-alumno-prueba' : 'menu-alumno-recurrente');
      return;
    }

    console.warn('[Login] All methods failed — error was:', error);
    alert('Email o contraseña incorrectos. Si eres alumno nuevo, regístrate primero.');
  };

  const handleForgotPassword = async () => {
    const email = loginData.email.trim();
    if (!email) {
      alert('Introduce tu email arriba y luego pulsa ¿Olvidaste tu contraseña?');
      return;
    }
    const { error } = await authService.resetPassword(email);
    if (error) {
      alert(`Error al enviar el email: ${error}`);
      return;
    }
    setForgotPasswordSent(true);
  };

  const handleRegisterAlumno = async () => {
    const { nombre, apellidos, email: rawEmail, password, curso, comunidad, telefono, menorEdad, tutorNombre, tutorEmail, tutorEmail2 } = regData;
    const email = rawEmail.toLowerCase().trim();
    if (!nombre || !apellidos || !email || !password || !curso || !comunidad || !telefono) {
      alert('Por favor, completa todos los campos obligatorios');
      return;
    }
    if (menorEdad && (!tutorNombre || !tutorEmail)) {
      alert('Por favor, completa los datos del tutor legal (Nombre y Email 1 son obligatorios)');
      return;
    }
    if (!aceptaTerminos) {
      alert('Debes aceptar los términos y condiciones para registrarte.');
      return;
    }
    if (estudiantes.some(e => e.email === email)) {
      alert('Ya existe una cuenta con ese email. Inicia sesión en lugar de registrarte.');
      return;
    }
    // Also check Supabase students table for existing email
    if (supabase) {
      const { data: existing } = await supabase.from('students').select('id').ilike('email', email).maybeSingle();
      if (existing) {
        alert('Ya existe una cuenta con ese email. Inicia sesión en lugar de registrarte.');
        return;
      }
    }

    // Step 1: Create Supabase Auth account
    console.log('[Registro] Step 1 — creating auth account for:', email);
    const { user, error: authError } = await authService.signUp(email, password);
    if (authError && authError !== 'Supabase not configured') {
      console.error('[Registro] Step 1 FAILED — auth error:', authError);
      alert(`Error al crear la cuenta: ${authError}`);
      return;
    }
    console.log('[Registro] Step 1 OK — auth user id:', user?.id ?? 'offline');

    const finalCurso = curso === 'Otro' ? `Otro: ${regData.otroCurso}` : curso;
    const nuevoEstudiante: Estudiante = {
      id: user?.id ?? crypto.randomUUID(),
      nombre: `${nombre} ${apellidos}`,
      email: email,
      curso: finalCurso,
      comunidad: comunidad,
      provincia: regData.provincia,
      ciudad: regData.ciudad,
      instituto: regData.instituto,
      telefono: telefono,
      menorEdad: menorEdad,
      tutorNombre: tutorNombre || null,
      tutorEmail: tutorEmail || null,
      tutorEmail2: tutorEmail2 || null,
      disponibilidad: [],
      temas: [],
      esNuevo: true,
      tienePrueba: false,
      fechaRegistro: new Date().toISOString(),
      rol: 'alumno_prueba',
      creditos: 1,
      reservas: []
    };

    // Step 2: Save student data to students table
    console.log('[Registro] Step 2 — saving student to DB:', nuevoEstudiante);
    try {
      await databaseService.saveStudent(nuevoEstudiante);
      console.log('[Registro] Step 2 OK — student saved to Supabase');
    } catch (dbError) {
      console.error('[Registro] Step 2 FAILED — DB error:', dbError);
      alert('Cuenta creada, pero hubo un error al guardar tus datos. Contacta con soporte si tienes problemas al iniciar sesión.');
    }

    setEstudiantes([...estudiantes, nuevoEstudiante]);
    setEstudianteActual(nuevoEstudiante);
    setRequestData(INITIAL_REQUEST_DATA);
    setScreen('opciones-nuevo');

    // Fire Make welcome webhook (non-blocking)
    notificationService.bienvenidaNuevoAlumno(nuevoEstudiante).catch(console.error);
  };

  const logout = () => {
    authService.signOut().catch(console.error);
    setEstudianteActual(null);
    setScreen('inicial');
  };

  const eliminarSolicitud = (estudianteId: string, temaIndex: number) => {
    setEstudiantes(prev => prev.map(est => {
      if (est.id === estudianteId) {
        const updatedTemas = [...est.temas];
        updatedTemas.splice(temaIndex, 1);
        return { ...est, temas: updatedTemas };
      }
      return est;
    }));
  };

  const eliminarArchivo = async (studentId: string, temaAsignatura: string, temaNombre: string, path: string) => {
    // 1. Borrar de Supabase Storage
    if (supabase) {
      const { error: storageErr } = await supabase.storage.from('student-notes').remove([path]);
      if (storageErr) console.error('[eliminarArchivo] Storage error:', storageErr.message);

      // 2. Actualizar la tabla requests — quitar el path del array archivos
      const { data: rows } = await supabase.from('requests').select('id, archivos')
        .eq('student_id', studentId).eq('asignatura', temaAsignatura).eq('tema', temaNombre);
      if (rows) {
        for (const row of rows) {
          const nuevosArchivos = ((row.archivos as string[]) || []).filter(p => p !== path);
          await supabase.from('requests').update({ archivos: nuevosArchivos }).eq('id', row.id);
        }
      }
    }

    // 3. Actualizar estado local
    const updateTemas = (temas: any[]) => temas.map(t =>
      t.asignatura === temaAsignatura && t.tema === temaNombre
        ? { ...t, archivos: (t.archivos as string[]).filter((p: string) => p !== path) }
        : t
    );
    setEstudianteActual(prev => prev ? { ...prev, temas: updateTemas(prev.temas) } : prev);
    setEstudiantes(prev => prev.map(e =>
      e.id === studentId ? { ...e, temas: updateTemas(e.temas) } : e
    ));
  };

  const eliminarEstudiante = async (estudianteId: string) => {
    if (!window.confirm('¿Eliminar este alumno? Se borrarán sus datos, solicitudes y disponibilidad. Esta acción no se puede deshacer.')) return;
    setEstudiantes(prev => prev.filter(est => est.id !== estudianteId));
    if (supabase) {
      await supabase.from('requests').delete().eq('student_id', estudianteId);
      await supabase.from('availability').delete().eq('student_id', estudianteId);
      await supabase.from('students').delete().eq('id', estudianteId);
    }
  };

  const eliminarProfesor = (profesorId: number) => {
    if (!window.confirm('¿Eliminar este profesor? Esta acción no se puede deshacer.')) return;
    setProfesores(prev => prev.filter(p => p.id !== profesorId));
  };

  const reordenarSolicitudes = (nuevasSolicitudes: any[]) => {
    setEstudiantes(prev => {
      const copy = [...prev];
      nuevasSolicitudes.forEach((item, idx) => {
        const estIdx = copy.findIndex(e => e.id === item.est.id);
        if (estIdx !== -1) {
          const temasCopy = [...copy[estIdx].temas];
          temasCopy[item.index] = { ...temasCopy[item.index], prioridad: nuevasSolicitudes.length - idx };
          copy[estIdx] = { ...copy[estIdx], temas: temasCopy };
        }
      });
      return copy;
    });
  };

  const moverPrioridad = (estudianteId: string, temaIndex: number, direccion: 'subir' | 'bajar') => {
    setEstudiantes(prev => prev.map(est => {
      if (est.id !== estudianteId) return est;
      const nuevosTemas = [...est.temas];
      const currentTema = nuevosTemas[temaIndex];
      const currentPrio = currentTema.prioridad || 0;
      nuevosTemas[temaIndex] = { ...currentTema, prioridad: direccion === 'subir' ? currentPrio + 1 : currentPrio - 1 };
      return { ...est, temas: nuevosTemas };
    }));
  };

  const toggleDudoso = (estudianteId: string, temaIndex: number) => {
    setEstudiantes(prev => prev.map(est => {
      if (est.id === estudianteId) {
        const updatedTemas = [...est.temas];
        updatedTemas[temaIndex] = { ...updatedTemas[temaIndex], marcadoDudoso: !updatedTemas[temaIndex].marcadoDudoso };
        return { ...est, temas: updatedTemas };
      }
      return est;
    }));
  };

  const toggleNoAgrupar = (estudianteId: string, temaIndex: number) => {
    setEstudiantes(prev => prev.map(est => {
      if (est.id === estudianteId) {
        const updatedTemas = [...est.temas];
        const isSetting = !updatedTemas[temaIndex].noAgrupar;
        updatedTemas[temaIndex] = {
          ...updatedTemas[temaIndex],
          noAgrupar: isSetting,
          conflictGroupId: isSetting ? `cg-ind-${Math.random().toString(36).substr(2, 9)}` : null
        };
        return { ...est, temas: updatedTemas };
      }
      return est;
    }));
  };

  const guardarEdicionTema = () => {
    if (!editingStudent || !editTemaForm) return;
    setEstudiantes(prev => prev.map(est => {
      if (est.id !== editingStudent.estId) return est;
      const updatedTemas = [...est.temas];
      updatedTemas[editingStudent.temaIdx] = editTemaForm;
      return { ...est, temas: updatedTemas };
    }));
    setEditingStudent(null);
  };

  // --- SCHEDULING ALGORITHM V7.0 ---
  // Partial subject match: "Matemáticas" covers "Matemáticas I", "Matemáticas II", etc.
  const materiaMatch = (materias: string[], asignatura: string) =>
    materias.some(m =>
      m.toLowerCase() === asignatura.toLowerCase() ||
      asignatura.toLowerCase().startsWith(m.toLowerCase()) ||
      m.toLowerCase().startsWith(asignatura.toLowerCase())
    );

  // Helper to normalize theme names for cross-course grouping
  const normalizeTheme = (name: string) => {
    const n = name.toLowerCase()
      .replace(/estudio de /g, '')
      .replace(/estudio del /g, '')
      .replace(/estudio de la /g, '')
      .replace(/repaso de /g, '')
      .replace(/repaso del /g, '')
      .replace(/repaso de la /g, '')
      .replace(/introducción a /g, '')
      .replace(/introducción al /g, '')
      .replace(/introducción a la /g, '')
      .replace(/estudio /g, '')
      .replace(/repaso /g, '')
      .replace(/introducción /g, '')
      .replace(/tema \d+: /g, '')
      .replace(/tema \d+ /g, '')
      .replace(/sesión \d+: /g, '')
      .replace(/sesión \d+ /g, '')
      .replace(/bloque \d+: /g, '')
      .replace(/bloque \d+ /g, '')
      .trim();

    if (n.includes('derivada')) return 'derivadas';
    if (n.includes('integral') || n.includes('primitiva')) return 'integrales';
    if (n.includes('limite')) return 'limites';
    if (n.includes('matriz') || n.includes('matrices')) return 'matrices';
    if (n.includes('vector') || n.includes('geometría analítica')) return 'vectores';
    if (n.includes('probabilidad') || n.includes('estadística')) return 'probabilidad';
    if (n.includes('organica') || n.includes('química orgánica')) return 'organica';
    if (n.includes('inorganica') || n.includes('química inorgánica')) return 'inorganica';
    if (n.includes('enlace químico')) return 'enlace';
    if (n.includes('termodinámica')) return 'termodinamica';
    if (n.includes('cinética')) return 'cinetica';
    if (n.includes('equilibrio químico')) return 'equilibrio';
    if (n.includes('ácido-base') || n.includes('ph')) return 'acidobase';
    if (n.includes('redox') || n.includes('oxidación')) return 'redox';
    if (n.includes('campo gravitatorio')) return 'gravitatorio';
    if (n.includes('campo eléctrico')) return 'electrico';
    if (n.includes('campo magnético')) return 'magnetico';
    if (n.includes('ondas') || n.includes('sonido')) return 'ondas';
    if (n.includes('óptica')) return 'optica';
    if (n.includes('física moderna') || n.includes('relatividad') || n.includes('cuántica')) return 'fisica-moderna';

    return n;
  };

  const calcularNoAsignados = (plan: ClasePlanificada[]) => {
    const necesidadesBase: any[] = [];
    estudiantes.filter(e => !e.noNecesitaClase).forEach(est => {
      est.temas.forEach((tema, idx) => {
        necesidadesBase.push({
          estudiante: est,
          asignatura: tema.asignatura,
          tema: tema.tema,
          temaIndex: idx,
          subtemas: tema.subtemas,
          horas: tema.horas,
          nivelGrupo: tema.nota,
          urgente: tema.urgente,
          tiposClase: tema.tiposClase,
          comentarios: tema.comentarios,
          esPrueba: est.tienePrueba,
          curso: est.curso
        });
      });
    });

    const noAsignados: EstudianteNoAsignado[] = [];
    necesidadesBase.forEach(n => {
      const nNormTema = normalizeTheme(n.tema);
      const horasAsignadas = plan.reduce((acc, c) => {
        const cNormTema = normalizeTheme(c.tema);
        if (c.estudiantes.some(e => e.id === n.estudiante.id) && c.asignatura === n.asignatura && cNormTema === nNormTema) {
          return acc + 1;
        }
        return acc;
      }, 0);

      if (horasAsignadas < n.horas) {
        let razon = 'Sin disponibilidad compatible';
        const profsDisponibles = profesores.filter(p => materiaMatch(p.materias, n.asignatura));
        const dispCount = n.estudiante.disponibilidad.length;
        if (profsDisponibles.length === 0) {
          razon = 'No hay profesores para esta asignatura';
        } else if (dispCount === 0) {
          razon = 'Alumno sin disponibilidad registrada (0 slots)';
        } else {
          const slotsCompatibles = n.estudiante.disponibilidad.filter((slot: string) =>
            profsDisponibles.some((p: Profesor) => p.disponibilidad.includes(slot))
          );
          if (slotsCompatibles.length === 0) {
            razon = `Incompatibilidad horaria (alumno: ${dispCount} slots, prof sin coincidencias)`;
          } else {
            razon = `Sin hueco libre (${slotsCompatibles.length} slots comunes, ya ocupados o límite 2h/día)`;
          }
        }

        noAsignados.push({
          estudiante: n.estudiante,
          asignatura: n.asignatura,
          tema: n.tema,
          subtema: n.subtemas[0] || 'Varios',
          horasSolicitadas: n.horas - horasAsignadas,
          razon,
        });
      }
    });
    return noAsignados;
  };

  const generarPlanificacion = () => {
    const opciones: ClasePlanificada[][] = [];
    const slots = generarTodosLosSlots();

    // Debug: show student data going into planner
    console.log('[Planner] Alumnos activos:', estudiantes.filter(e => !e.noNecesitaClase).map(e => ({
      nombre: e.nombre,
      temas: e.temas.length,
      disponibilidad: e.disponibilidad.length,
      slotsEjemplo: e.disponibilidad.slice(0, 3),
      noNecesitaClase: e.noNecesitaClase,
    })));
    console.log('[Planner] Profesores:', profesores.map(p => ({
      nombre: p.nombre,
      materias: p.materias,
      disponibilidad: p.disponibilidad.length,
    })));

    // 1. Preparar necesidades
    const necesidadesBase: any[] = [];
    estudiantes.forEach(estudiante => {
      if (estudiante.noNecesitaClase) return;
      estudiante.temas.forEach((tema, index) => {
        const nivelVal = tema.nota;
        let nivelGrupo;
        if (nivelVal < 4) nivelGrupo = 1;
        else if (nivelVal < 7) nivelGrupo = 2;
        else nivelGrupo = 3;

        const manualGroupId = manualGroups.find(g => g.requests.some(r => r.studentId === estudiante.id && r.temaIndex === index))?.id;

        necesidadesBase.push({
          id: `${estudiante.id}-${index}`,
          estudiante: estudiante,
          curso: tema.curso,
          asignatura: tema.asignatura,
          tema: tema.tema,
          normalizedTema: normalizeTheme(tema.tema),
          subtemas: tema.subtemas,
          nivelVal: nivelVal,
          nivelGrupo: nivelGrupo,
          horas: tema.horas,
          fechaExamen: tema.fechaExamen,
          urgente: tema.urgente,
          tiposClase: tema.tiposClase,
          comentarios: tema.comentarios,
          archivos: tema.archivos || [],
          disponibilidad: estudiante.disponibilidad,
          esPrueba: estudiante.tienePrueba,
          manualGroupId: manualGroupId,
          marcadoDudoso: tema.marcadoDudoso,
          noAgrupar: tema.noAgrupar,
          conflictGroupId: tema.conflictGroupId
        });
      });
    });

    for (let i = 0; i < 3; i++) {
      const necPendientes = necesidadesBase.map(n => ({ ...n }));
      const nuevasClases: ClasePlanificada[] = [];

      const tracking: any = {
        estudiantesHorasDia: {},
        estudianteSlotsOcupados: {},
        profesorSlotsOcupados: {}
      };

      estudiantes.forEach(est => {
        tracking.estudiantesHorasDia[est.id] = { 'Lunes': 0, 'Martes': 0, 'Miércoles': 0, 'Jueves': 0, 'Viernes': 0 };
        tracking.estudianteSlotsOcupados[est.id] = new Set();
      });
      profesores.forEach(p => {
        tracking.profesorSlotsOcupados[p.id] = new Set();
      });

      // Helper to get date of a slot — always targets NEXT week's Monday
      // (the planner generates the schedule for the coming full week, not the current partial one)
      const getSlotDate = (dia: string) => {
        const index = DIAS.indexOf(dia);
        const today = new Date();
        const dayOfWeek = today.getDay(); // 0=Sun,1=Mon,...6=Sat
        // Days until next Monday: if today is Mon(1) → 7, Tue(2) → 6, ..., Sun(0) → 1
        const diffToNextMonday = dayOfWeek === 1 ? 7 : dayOfWeek === 0 ? 1 : 8 - dayOfWeek;
        const monday = new Date(today);
        monday.setDate(today.getDate() + diffToNextMonday);
        monday.setHours(0, 0, 0, 0);
        const slotDate = new Date(monday);
        slotDate.setDate(monday.getDate() + index);
        return slotDate;
      };

      // Main allocation loop
      let iterations = 0;
      while (necPendientes.some(n => n.horas > 0) && iterations < 500) {
        iterations++;

        // Calculate scarcity/priority for each need
        const needsWithPriority = necPendientes
          .filter(n => n.horas > 0)
          .map(n => {
            const compatibleSlots = slots.filter(slot => {
              const [dia] = slot.split('-');
              const slotDate = getSlotDate(dia);
              const today = new Date();
              today.setHours(0, 0, 0, 0);

              // Ensure tracking entry exists for late-loaded students
              if (!tracking.estudiantesHorasDia[n.estudiante.id]) {
                tracking.estudiantesHorasDia[n.estudiante.id] = { 'Lunes': 0, 'Martes': 0, 'Miércoles': 0, 'Jueves': 0, 'Viernes': 0 };
                tracking.estudianteSlotsOcupados[n.estudiante.id] = new Set();
              }

              const profsAvail = profesores.length > 0
                ? profesores.filter(p => materiaMatch(p.materias, n.asignatura) && p.disponibilidad.includes(slot) && !tracking.profesorSlotsOcupados[p.id]?.has(slot))
                : [DEFAULT_PROFESOR];

              return n.disponibilidad.includes(slot) &&
                     (!n.fechaExamen || new Date(n.fechaExamen) > slotDate) &&
                     tracking.estudiantesHorasDia[n.estudiante.id][dia] < 2 &&
                     !tracking.estudianteSlotsOcupados[n.estudiante.id].has(slot) &&
                     profsAvail.length > 0;
            });

            // Priority strategy differs per option:
            // 0 = urgency+scarcity (current), 1 = maximize groups, 2 = exam date first
            let priority = (n.manualGroupId ? 5000 : 0);
            if (i === 0) {
              // Opción 1: urgency first, then scarcity (fewest available slots → hardest to place)
              priority += (n.urgente ? 1000 : 0) + (100 / (compatibleSlots.length || 0.1));
            } else if (i === 1) {
              // Opción 2: maximize group size — schedule subjects with most student overlap first
              const groupPotential = necesidadesBase.filter(other =>
                other.id !== n.id &&
                other.asignatura === n.asignatura &&
                other.normalizedTema === n.normalizedTema &&
                other.curso === n.curso
              ).length;
              priority += groupPotential * 800 + (n.urgente ? 200 : 0) + (100 / (compatibleSlots.length || 0.1));
            } else {
              // Opción 3: closest exam date first
              const daysToExam = n.fechaExamen
                ? Math.max(0, (new Date(n.fechaExamen).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
                : 999;
              priority += (n.urgente ? 2000 : 0) + Math.max(0, 1000 - daysToExam * 10) + (100 / (compatibleSlots.length || 0.1));
            }

            return { need: n, priority, compatibleSlots };
          })
          .sort((a, b) => b.priority - a.priority);

        if (needsWithPriority.length === 0) break;

        const target = needsWithPriority[0];
        const targetNeed = target.need;

        // Find best slot for this target need
        let bestSlot: string | null = null;
        let bestProf: Profesor | null = null;
        let bestGroup: any[] = [];
        let maxScore = -1;

        for (const slot of target.compatibleSlots) {
          const [dia] = slot.split('-');
          const profsForSlot = profesores.length > 0
            ? profesores.filter(p =>
                materiaMatch(p.materias, targetNeed.asignatura) &&
                p.disponibilidad.includes(slot) &&
                !tracking.profesorSlotsOcupados[p.id]?.has(slot)
              )
            : [DEFAULT_PROFESOR];

          for (const prof of profsForSlot) {
            let potentialGroupies = [];

            if (targetNeed.manualGroupId) {
              potentialGroupies = necPendientes.filter(n => {
                if (!tracking.estudiantesHorasDia[n.estudiante.id]) {
                  tracking.estudiantesHorasDia[n.estudiante.id] = { 'Lunes': 0, 'Martes': 0, 'Miércoles': 0, 'Jueves': 0, 'Viernes': 0 };
                  tracking.estudianteSlotsOcupados[n.estudiante.id] = new Set();
                }
                return n.id !== targetNeed.id &&
                       n.estudiante.id !== targetNeed.estudiante.id &&
                       n.horas > 0 &&
                       n.manualGroupId === targetNeed.manualGroupId &&
                       n.disponibilidad.includes(slot) &&
                       tracking.estudiantesHorasDia[n.estudiante.id][dia] < 2 &&
                       !tracking.estudianteSlotsOcupados[n.estudiante.id].has(slot);
              });
            } else if (targetNeed.marcadoDudoso || targetNeed.noAgrupar) {
              potentialGroupies = [];
            } else {
              potentialGroupies = necPendientes.filter(n => {
                if (!tracking.estudiantesHorasDia[n.estudiante.id]) {
                  tracking.estudiantesHorasDia[n.estudiante.id] = { 'Lunes': 0, 'Martes': 0, 'Miércoles': 0, 'Jueves': 0, 'Viernes': 0 };
                  tracking.estudianteSlotsOcupados[n.estudiante.id] = new Set();
                }
                return n.id !== targetNeed.id &&
                       n.estudiante.id !== targetNeed.estudiante.id &&
                       n.horas > 0 &&
                       !n.marcadoDudoso &&
                       !n.noAgrupar &&
                       n.curso === targetNeed.curso &&
                       (!targetNeed.conflictGroupId || n.conflictGroupId !== targetNeed.conflictGroupId) &&
                       n.asignatura === targetNeed.asignatura &&
                       n.normalizedTema === targetNeed.normalizedTema &&
                       n.disponibilidad.includes(slot) &&
                       tracking.estudiantesHorasDia[n.estudiante.id][dia] < 2 &&
                       !tracking.estudianteSlotsOcupados[n.estudiante.id].has(slot) &&
                       Math.abs(n.nivelGrupo - targetNeed.nivelGrupo) <= 1;
              });
            }

            const groupSize = Math.min(potentialGroupies.length + 1, 4);
            const urgencyScore = potentialGroupies.slice(0, groupSize - 1).reduce((acc: number, g: any) => acc + (g.urgente ? 50 : 0), 0);
            const dayIndex = DIAS.indexOf(dia);
            const timeScore = (5 - dayIndex);
            const score = (groupSize * 1000) + urgencyScore + timeScore;

            if (score > maxScore) {
              maxScore = score;
              bestSlot = slot;
              bestProf = prof;
              bestGroup = [targetNeed, ...potentialGroupies.slice(0, groupSize - 1)];
            }
          }
        }

        if (bestSlot && bestProf && bestGroup.length > 0) {
          const [dia] = bestSlot.split('-');
          const tienePrueba = bestGroup.some((s: any) => s.esPrueba);
          const esUrgente = bestGroup.some((s: any) => s.urgente);

          const nuevaClase: ClasePlanificada = {
            tipo: bestGroup[0].tiposClase,
            curso: bestGroup[0].curso,
            asignatura: bestGroup[0].asignatura,
            tema: bestGroup[0].tema,
            subtema: bestGroup[0].subtemas[0] || 'General',
            nivelGrupo: bestGroup[0].nivelGrupo.toString(),
            estudiantes: bestGroup.map((s: any) => s.estudiante),
            nombresAlumnos: bestGroup.map((s: any) => s.estudiante.nombre),
            tiposClase: bestGroup[0].tiposClase,
            profesor: bestProf,
            slot: bestSlot,
            capacidad: bestGroup.length,
            urgente: esUrgente,
            esPrueba: tienePrueba,
            esIndividual: bestGroup.length === 1,
            comentarios: bestGroup.map((s: any) => s.comentarios).filter((c: any) => c),
            archivos: Array.from(new Set(bestGroup.flatMap((s: any) => s.archivos || []))),
            justificacion: bestGroup.length > 1 ? `Grupo de ${bestGroup.length} (${bestGroup[0].normalizedTema})` : "Clase individual"
          };

          nuevasClases.push(nuevaClase);

          if (profesores.length > 0) {
            tracking.profesorSlotsOcupados[bestProf.id]?.add(bestSlot);
          }
          bestGroup.forEach((g: any) => {
            g.horas--;
            tracking.estudiantesHorasDia[g.estudiante.id][dia]++;
            tracking.estudianteSlotsOcupados[g.estudiante.id].add(bestSlot);
          });
        } else {
          targetNeed.horas = -targetNeed.horas;
        }
      }

      // Restore negative hours
      necPendientes.forEach(n => { if (n.horas < 0) n.horas = -n.horas; });

      opciones.push(nuevasClases);
    }

    setOpcionesPlanificacion(opciones);
    setClasesPlanificadas(opciones[0]);
    setOpcionActual(0);
    setEstudiantesNoAsignados(calcularNoAsignados(opciones[0]));
  };

  const confirmarHorarioRunning = useRef(false);

  const confirmarHorario = async () => {
    if (clasesPlanificadas.length === 0) return;
    // Prevent double-click / double-call
    if (confirmarHorarioRunning.current) {
      console.warn('[confirmarHorario] Already running — ignoring duplicate call');
      return;
    }
    confirmarHorarioRunning.current = true;

    const ok = window.confirm(`¿Confirmar horario y publicar ${clasesPlanificadas.length} clases para la semana del ${formatSemana(semanaAdmin)}?`);
    if (!ok) { confirmarHorarioRunning.current = false; return; }

    // Deduplicate by slot+asignatura+tema in case clasesPlanificadas has duplicates
    const seen = new Set<string>();
    const clasesSinDuplicados = clasesPlanificadas.filter(c => {
      const key = `${c.slot}|${c.asignatura}|${c.tema}|${c.subtema}`;
      if (seen.has(key)) {
        console.warn('[confirmarHorario] Duplicate clase filtered out:', key);
        return false;
      }
      seen.add(key);
      return true;
    });
    console.log(`[confirmarHorario] Publicando ${clasesSinDuplicados.length} clases (${clasesPlanificadas.length} antes de deduplicar)`);

    const nuevasClases: ClasePublicada[] = clasesSinDuplicados.map(c => ({
      id: `clase-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      asignatura:   c.asignatura,
      tema:         c.tema,
      subtema:      c.subtema,
      curso:        c.curso,
      profesor:     c.profesor,
      slot:         c.slot,
      capacidadMax: c.capacidad,
      reservas:     [],
      listaEspera:  [],
      estado:       'abierta',
      descripcion:  c.comentarios.join('; ') || undefined,
      semana:       semanaAdmin,
    }));

    setClasesPublicadas(prev => [...prev, ...nuevasClases]);
    setHorarioConfirmado(true);

    // Save to Supabase + fire Make webhook exactly once per class
    console.log(`[confirmarHorario] Firing crearClaseCalendar webhook for ${nuevasClases.length} classes`);
    await Promise.all(nuevasClases.flatMap(clase => [
      databaseService.saveClasePublicada(clase).catch(console.error),
      notificationService.crearClaseCalendar(clase).catch(console.error),
    ]));
    confirmarHorarioRunning.current = false;

    // After publishing, clear fulfilled student requests so the planner starts fresh next week.
    // For each assigned student, decrement the hours of the matched tema by 1.
    // If hours drop to 0, remove that tema. Save updated students to Supabase.
    const asignados = new Map<string, Estudiante>();
    clasesPlanificadas.forEach(clase => {
      clase.estudiantes.forEach(est => {
        const base = asignados.get(est.id) || { ...est, temas: [...est.temas] };
        base.temas = base.temas.map(t => {
          if (t.asignatura === clase.asignatura && normalizeTheme(t.tema) === normalizeTheme(clase.tema)) {
            return { ...t, horas: t.horas - 1 };
          }
          return t;
        }).filter(t => t.horas > 0);
        asignados.set(est.id, base);
      });
    });
    if (asignados.size > 0) {
      setEstudiantes(prev => prev.map(e => asignados.get(e.id) || e));
      for (const [id, est] of asignados) {
        databaseService.saveStudent(est).catch(console.error);
        // Delete all requests for this student and re-insert only remaining ones
        await databaseService.deleteStudentRequests(id).catch(console.error);
        for (const t of est.temas) {
          databaseService.saveRequest(id, t).catch(console.error);
        }
      }
      console.log(`[confirmarHorario] Cleared/updated requests for ${asignados.size} assigned students`);
    }

    // Notify students whose requests weren't scheduled but a class of their subject was published
    const noAsignadosActuales = calcularNoAsignados(clasesPlanificadas);
    const asignaturasPublicadas = new Set(nuevasClases.map(c => c.asignatura));
    const notificadosIds = new Set<string>();
    for (const na of noAsignadosActuales) {
      const key = `${na.estudiante.id}-${na.asignatura}`;
      if (asignaturasPublicadas.has(na.asignatura) && !notificadosIds.has(key)) {
        notificadosIds.add(key);
        notificationService.notificarNoAsignado(na.estudiante, na.asignatura, semanaAdmin).catch(console.error);
      }
    }

    const msgNoAsignados = notificadosIds.size > 0
      ? ` Se notificó a ${notificadosIds.size} alumno(s) no incluido(s) en el horario.`
      : '';
    alert(`✅ ${nuevasClases.length} clases publicadas. Make está creando los enlaces de Google Meet.${msgNoAsignados}`);

    // Auto-refresh meet links after Make writes them back to Supabase
    setTimeout(async () => {
      const clases = await databaseService.loadClasesPublicadas(profesores);
      if (clases.length > 0) setClasesPublicadas(clases);
    }, 20000);
    setTimeout(async () => {
      const clases = await databaseService.loadClasesPublicadas(profesores);
      if (clases.length > 0) setClasesPublicadas(clases);
    }, 40000);
  };

  const eliminarClasePlanificada = (idx: number) => {
    setClasesPlanificadas(prev => prev.filter((_, i) => i !== idx));
  };

  // ── ClasePublicada management ────────────────────────────────────────────────

  const publicarClaseManual = async () => {
    if (!nuevaClaseForm.slot || !nuevaClaseForm.asignatura) {
      alert('Completa asignatura y slot.');
      return;
    }
    // Use selected profesor, or fall back to DEFAULT_PROFESOR if none selected / no profesores exist
    const prof = profesores.find(p => p.id === nuevaClaseForm.profesorId) ?? DEFAULT_PROFESOR;
    const clase: ClasePublicada = {
      id: `clase-${Date.now()}`,
      asignatura:   nuevaClaseForm.asignatura,
      tema:         nuevaClaseForm.tema,
      subtema:      nuevaClaseForm.subtema,
      curso:        nuevaClaseForm.curso,
      profesor:     prof,
      slot:         nuevaClaseForm.slot,
      capacidadMax: nuevaClaseForm.capacidadMax,
      reservas:     [],
      listaEspera:  [],
      estado:       'abierta',
      descripcion:  nuevaClaseForm.descripcion || undefined,
      semana:       semanaAdmin,
    };
    setClasesPublicadas(prev => [...prev, clase]);
    setShowPublicarClase(false);
    setNuevaClaseForm({ asignatura: '', tema: '', subtema: '', curso: '2º Bachillerato / Selectividad', profesorId: 0, slot: '', capacidadMax: 5, descripcion: '' });
    notificationService.crearClaseCalendar(clase).catch(console.error);
    databaseService.saveClasePublicada(clase).catch(console.error);
  };

  const cancelarClasePublicada = (claseId: string) => {
    const clase = clasesPublicadas.find(c => c.id === claseId);
    if (!clase) return;
    const afectados = clase.reservas.filter(r => r.estado === 'confirmada');
    const ok = window.confirm(`¿Cancelar esta clase? Se devolverán ${afectados.length} crédito(s) y se notificará a ${afectados.length} alumno(s).`);
    if (!ok) return;

    // Refund credits to each student
    const alumnos: { nombre: string; email: string; tutorEmail: string | null; tutorEmail2: string | null | undefined }[] = [];
    setEstudiantes(prev => prev.map(est => {
      const r = afectados.find(r => r.estudianteId === est.id);
      if (r) {
        alumnos.push({ nombre: est.nombre, email: est.email, tutorEmail: est.tutorEmail, tutorEmail2: est.tutorEmail2 });
        return { ...est, creditos: est.creditos + r.creditosUsados };
      }
      return est;
    }));

    setClasesPublicadas(prev => prev.map(c =>
      c.id === claseId ? { ...c, estado: 'cancelada' } : c
    ));
    databaseService.updateClaseEstado(claseId, 'cancelada').catch(console.error);

    const claseParaWebhook = { ...clase, estado: 'cancelada' as const };
    notificationService.claseCancelada(claseParaWebhook, alumnos).catch(console.error);
  };

  const eliminarClasePublicada = (claseId: string) => {
    const clase = clasesPublicadas.find(c => c.id === claseId);
    if (!clase) return;
    if (clase.estado !== 'cancelada') {
      alert('Solo se pueden borrar clases ya canceladas.');
      return;
    }
    if (!window.confirm(`¿Borrar definitivamente la clase de ${clase.asignatura} (${clase.slot})? Esta acción no se puede deshacer.`)) return;
    setClasesPublicadas(prev => prev.filter(c => c.id !== claseId));
    databaseService.deleteClasePublicada(claseId).catch(console.error);
  };

  const registrarAsistencia = (reservaId: string, claseId: string, estado: 'asistida' | 'ausente') => {
    setClasesPublicadas(prev => prev.map(c => {
      if (c.id !== claseId) return c;
      return {
        ...c,
        reservas: c.reservas.map(r => r.id === reservaId ? { ...r, estado } : r),
      };
    }));
    databaseService.updateReservaEstado(reservaId, estado).catch(console.error);

    if (estado === 'ausente') {
      const clase = clasesPublicadas.find(c => c.id === claseId);
      const reserva = clase?.reservas.find(r => r.id === reservaId);
      if (clase && reserva) {
        const est = estudiantes.find(e => e.id === reserva.estudianteId);
        if (est) notificationService.faltaAsistencia(est, clase).catch(console.error);
      }
    }
  };

  const notificarPlazaDisponible = (entryId: string, claseId: string) => {
    const clase = clasesPublicadas.find(c => c.id === claseId);
    const entry = clase?.listaEspera.find(e => e.id === entryId);
    if (!clase || !entry) return;

    setClasesPublicadas(prev => prev.map(c =>
      c.id === claseId
        ? { ...c, listaEspera: c.listaEspera.map(e => e.id === entryId ? { ...e, notificado: true } : e) }
        : c
    ));
    databaseService.updateListaEsperaNotificado(entryId).catch(console.error);
    notificationService.plazaDisponible(entry, clase).catch(console.error);
  };

  // ── Student booking ──────────────────────────────────────────────────────────

  const reservarClasePublicada = (claseId: string) => {
    if (!estudianteActual) return;
    const clase = clasesPublicadas.find(c => c.id === claseId);
    if (!clase) return;

    const yaReservado = clase.reservas.some(r => r.estudianteId === estudianteActual.id && r.estado !== 'cancelada');
    if (yaReservado) { alert('Ya tienes una reserva en esta clase.'); return; }

    const disponibles = clase.capacidadMax - clase.reservas.filter(r => r.estado !== 'cancelada').length;

    if (disponibles <= 0) {
      // Join waitlist
      const yaEnEspera = clase.listaEspera.some(e => e.estudianteId === estudianteActual.id);
      if (yaEnEspera) { alert('Ya estás en la lista de espera.'); return; }
      const entry: ListaEsperaEntry = {
        id: `espera-${Date.now()}`,
        estudianteId:       estudianteActual.id,
        estudianteNombre:   estudianteActual.nombre,
        estudianteEmail:    estudianteActual.email,
        estudianteTelefono: estudianteActual.telefono,
        claseId:            clase.id,
        fechaEntrada:       new Date().toISOString(),
        notificado:         false,
      };
      setClasesPublicadas(prev => prev.map(c => c.id === claseId ? { ...c, listaEspera: [...c.listaEspera, entry] } : c));
      databaseService.saveListaEspera(entry).catch(console.error);
      notificationService.confirmacionListaEspera(estudianteActual, clase).catch(console.error);
      alert('Te hemos apuntado a la lista de espera. Te avisaremos si se libera una plaza.');
      return;
    }

    if (estudianteActual.creditos < 1) {
      alert('No tienes créditos suficientes. Ve a Compra y créditos para recargar.');
      return;
    }

    const { startTime } = slotToUTC(clase.slot, clase.semana);
    const reserva: ReservaClase = {
      id:               `res-${Date.now()}`,
      estudianteId:     estudianteActual.id,
      estudianteNombre: estudianteActual.nombre,
      claseId:          clase.id,
      fecha:            new Date().toISOString(),
      fechaClase:       startTime,
      estado:           'confirmada',
      creditosUsados:   1,
    };

    const nuevosCreditos = estudianteActual.creditos - 1;
    const updatedEst = { ...estudianteActual, creditos: nuevosCreditos };
    setEstudianteActual(updatedEst);
    setEstudiantes(prev => prev.map(e => e.id === updatedEst.id ? updatedEst : e));

    const nuevasReservas = [...clase.reservas, reserva];
    const estaLlena = nuevasReservas.filter(r => r.estado !== 'cancelada').length >= clase.capacidadMax;
    setClasesPublicadas(prev => prev.map(c =>
      c.id === claseId ? { ...c, reservas: nuevasReservas, estado: estaLlena ? 'llena' : 'abierta' } : c
    ));

    databaseService.saveReserva(reserva).catch(console.error);
    databaseService.updateStudentCreditos(estudianteActual.id, nuevosCreditos).catch(console.error);

    const webhook = estudianteActual.tienePrueba
      ? notificationService.confirmacionReservaPrueba(updatedEst, clase)
      : notificationService.confirmacionReserva(updatedEst, clase);
    webhook.catch(console.error);

    if (nuevosCreditos <= 2) {
      notificationService.alertaCreditosBajos(updatedEst).catch(console.error);
    }

    alert('¡Reserva confirmada! Recibirás un email con el enlace de la clase.');
  };

  const cancelarReservaClase = (claseId: string, reservaId: string) => {
    const clase = clasesPublicadas.find(c => c.id === claseId);
    const reserva = clase?.reservas.find(r => r.id === reservaId);
    if (!clase || !reserva || !estudianteActual) return;

    const ahora = Date.now();
    const inicioClase = new Date(reserva.fechaClase).getTime();
    const horasRestantes = (inicioClase - ahora) / 3600000;

    if (horasRestantes < 6) {
      const ok = window.confirm('La clase empieza en menos de 6h. Si cancelas, NO se te devolverá el crédito. ¿Continuar?');
      if (!ok) return;
      // Cancel without refund
      setClasesPublicadas(prev => prev.map(c =>
        c.id === claseId ? { ...c, reservas: c.reservas.map(r => r.id === reservaId ? { ...r, estado: 'cancelada' as const } : r) } : c
      ));
    } else {
      // Cancel with refund
      const updatedEst = { ...estudianteActual, creditos: estudianteActual.creditos + reserva.creditosUsados };
      setEstudianteActual(updatedEst);
      setEstudiantes(prev => prev.map(e => e.id === updatedEst.id ? updatedEst : e));
      setClasesPublicadas(prev => prev.map(c =>
        c.id === claseId
          ? { ...c, estado: 'abierta', reservas: c.reservas.map(r => r.id === reservaId ? { ...r, estado: 'cancelada' as const } : r) }
          : c
      ));
      databaseService.updateStudentCreditos(estudianteActual.id, updatedEst.creditos).catch(console.error);
    }

    databaseService.updateReservaEstado(reservaId, 'cancelada').catch(console.error);
    notificationService.confirmacionCancelacion(estudianteActual, clase, horasRestantes >= 6).catch(console.error);
  };

  function encontrarMejorSlot(estPendientes: any[], asignatura: string, tracking: any, currentClases: ClasePlanificada[]) {
    const slots = generarTodosLosSlots();
    let mejorSlot: any = null;
    let maxScore = 0;

    for (const slot of slots) {
      const prof = profesores.find(p => p.activo && materiaMatch(p.materias, asignatura) && p.disponibilidad.includes(slot));
      if (!prof) continue;

      const slotOcupado = currentClases.some(c => c.slot === slot);
      const estDisponibles = estPendientes.filter(ep => {
        const [dia] = slot.split('-');
        return ep.horasPendientes > 0 && 
               ep.estudiante.disponibilidad.includes(slot) && 
               tracking.estudiantesHorasDia[ep.estudiante.id][dia] < 2 && 
               !tracking.estudianteSlotsOcupados[ep.estudiante.id].has(slot);
      });

      const score = estDisponibles.length * (slotOcupado ? 0.5 : 1);
      if (score > maxScore) {
        maxScore = score;
        mejorSlot = { slot, profesor: prof, estudiantes: estDisponibles.slice(0, 10) };
      }
    }
    return mejorSlot;
  }

  // --- EXPORT ---
  const exportarPNG = async () => {
    const element = document.getElementById('horario-grid');
    if (!element) return;
    const canvas = await html2canvas(element, {
      backgroundColor: '#141414',
      scale: 2
    });
    const link = document.createElement('a');
    link.download = `Horario_notDumb_${new Date().toISOString().split('T')[0]}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const exportarExcel = () => {
    const wb = XLSX.utils.book_new();
    const horarioData = [['Hora', ...DIAS]];
    HORAS.forEach(hora => {
      const fila = [hora];
      DIAS.forEach(dia => {
        const slot = `${dia}-${hora}`;
        const clases = clasesPlanificadas.filter(c => c.slot === slot);
        fila.push(clases.map(c => `${c.asignatura} (${c.capacidad})`).join('\n'));
      });
      horarioData.push(fila);
    });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(horarioData), 'Horario');
    XLSX.writeFile(wb, `Planificacion_notDumb_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  const renderInitial = () => (
    <div className="max-w-4xl mx-auto text-center space-y-12 py-12">
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="space-y-4"
      >
        <img src="/logo.png" alt="notDumb" className="h-28 md:h-36 mx-auto object-contain" />
      </motion.div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-2xl mx-auto">
        <Card 
          className="p-8 hover:border-brand-green/50 transition-all cursor-pointer group"
          onClick={() => {
            setIsRegister(false);
            setScreen('login-alumno');
          }}
        >
          <div className="h-16 w-16 bg-brand-green/10 rounded-2xl flex items-center justify-center text-brand-green mx-auto mb-6 group-hover:scale-110 transition-transform">
            <User size={32} />
          </div>
          <h3 className="text-2xl font-bold mb-2">Soy Alumno</h3>
          <p className="text-sm text-white/40">Inicia sesión o regístrate para planificar tus clases.</p>
        </Card>

        <Card 
          className="p-8 hover:border-blue-500/50 transition-all cursor-pointer group"
          onClick={() => setScreen('login-admin')}
        >
          <div className="h-16 w-16 bg-blue-500/10 rounded-2xl flex items-center justify-center text-blue-500 mx-auto mb-6 group-hover:scale-110 transition-transform">
            <Shield size={32} />
          </div>
          <h3 className="text-2xl font-bold mb-2">Soy Administrador</h3>
          <p className="text-sm text-white/40">Gestión académica, CRM y operaciones del centro.</p>
        </Card>

        <Card 
          className="p-8 hover:border-purple-500/50 transition-all cursor-pointer group"
          onClick={() => setScreen('login-entrenador')}
        >
          <div className="h-16 w-16 bg-purple-500/10 rounded-2xl flex items-center justify-center text-purple-500 mx-auto mb-6 group-hover:scale-110 transition-transform">
            <GraduationCap size={32} />
          </div>
          <h3 className="text-2xl font-bold mb-2">Soy Entrenador</h3>
          <p className="text-sm text-white/40">Acceso para profesores y personal docente.</p>
        </Card>

        <Card 
          className="p-8 hover:border-white/30 transition-all cursor-pointer group"
          onClick={() => window.open('https://notdumb.es', '_blank')}
        >
          <div className="h-16 w-16 bg-white/5 rounded-2xl flex items-center justify-center text-white/60 mx-auto mb-6 group-hover:scale-110 transition-transform">
            <Info size={32} />
          </div>
          <h3 className="text-2xl font-bold mb-2">Más Información</h3>
          <p className="text-sm text-white/40">Conoce más sobre nuestro método y tarifas.</p>
        </Card>
      </div>
    </div>
  );

  const renderOpcionesNuevo = () => (
    <div className="max-w-2xl mx-auto space-y-8 py-12">
      <div className="text-center space-y-4">
        <h2 className="text-4xl font-bold">¡Bienvenido a <span className="text-brand-green">not</span>Dumb!</h2>
        <p className="text-white/60 text-lg">Como es tu primera vez, cuéntanos qué necesitas hoy.</p>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card 
          className="hover:border-brand-green/50 cursor-pointer transition-all group p-8"
          onClick={() => {
            const updated = { ...estudianteActual!, tienePrueba: true, noNecesitaClase: false };
            setEstudianteActual(updated);
            setEstudiantes(prev => prev.map(e => e.id === updated.id ? updated : e));
            setRequestData(INITIAL_REQUEST_DATA);
            setScreen('disponibilidad');
          }}
        >
          <div className="space-y-4 text-center">
            <div className="w-16 h-16 bg-brand-green/10 rounded-2xl flex items-center justify-center text-brand-green mx-auto group-hover:scale-110 transition-transform">
              <GraduationCap size={32} />
            </div>
            <h3 className="text-2xl font-bold">Clase de Prueba</h3>
            <p className="text-sm text-white/40">Prueba nuestra metodología con una clase gratuita de 1 hora.</p>
          </div>
        </Card>

        <Card
          className="hover:border-brand-green/50 cursor-pointer transition-all group p-8"
          onClick={() => {
            const updated = { ...estudianteActual!, tienePrueba: false, noNecesitaClase: false };
            setEstudianteActual(updated);
            setEstudiantes(prev => prev.map(e => e.id === updated.id ? updated : e));
            setScreen('horario-semanal');
          }}
        >
          <div className="space-y-4 text-center">
            <div className="w-16 h-16 bg-brand-green/10 rounded-2xl flex items-center justify-center text-brand-green mx-auto group-hover:scale-110 transition-transform">
              <Calendar size={32} />
            </div>
            <h3 className="text-2xl font-bold">Apuntarme a Horario</h3>
            <p className="text-sm text-white/40">Reserva una plaza directamente en el horario publicado esta semana.</p>
          </div>
        </Card>
      </div>
    </div>
  );

  const renderOpcionesRecurrente = () => (
    <div className="max-w-md mx-auto space-y-8 py-12">
      <div className="text-center space-y-4">
        <h2 className="text-3xl font-bold">Hola de nuevo, <span className="text-brand-green">{estudianteActual?.nombre.split(' ')[0]}</span></h2>
        <p className="text-white/60">¿Qué quieres hacer hoy?</p>
      </div>
      
      <div className="space-y-4">
        <Button className="w-full py-6 text-lg" onClick={() => {
          const updated = { ...estudianteActual!, noNecesitaClase: false };
          setEstudianteActual(updated);
          setEstudiantes(prev => prev.map(e => e.id === updated.id ? updated : e));
          setRequestData(INITIAL_REQUEST_DATA);
          setScreen('disponibilidad');
        }}>
          <Plus size={24} /> Necesito clase
        </Button>
        <Button variant="secondary" className="w-full py-6 text-lg" onClick={() => {
          const updated = { ...estudianteActual!, noNecesitaClase: true, temas: [] };
          setEstudianteActual(updated);
          setEstudiantes(prev => prev.map(e => e.id === updated.id ? updated : e));
          setScreen('confirmacion');
        }}>
          <FileText size={24} /> No necesito clase (Ver mis solicitudes)
        </Button>
        <Button variant="danger" className="w-full" onClick={logout}>Cerrar Sesión</Button>
      </div>
    </div>
  );
  const renderLoginAdmin = () => (
    <Card className="max-w-md mx-auto space-y-6">
      <div className="text-center space-y-3">
        <img src="/logo-compact.png" alt="notDumb" className="h-8 mx-auto object-contain" />
        <h2 className="text-2xl font-bold">Acceso Administrador</h2>
        <p className="text-white/40 text-sm">Introduce tu contraseña de gestión</p>
      </div>
      <Input 
        label="Contraseña" 
        type="password" 
        value={loginData.password} 
        onChange={(v: string) => setLoginData({...loginData, password: v})} 
        placeholder="••••••••"
      />
      <div className="flex flex-col gap-3">
        <Button className="w-full" onClick={() => loginData.password === 'admin2025' ? setScreen('dashboard') : alert('Contraseña incorrecta')}>
          Entrar al Panel
        </Button>
        <Button variant="secondary" className="w-full" onClick={() => setScreen('inicial')}>
          Volver al Inicio
        </Button>
      </div>
    </Card>
  );

  const renderLoginEntrenador = () => (
    <Card className="max-w-md mx-auto space-y-6">
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold">Acceso Entrenador</h2>
        <p className="text-white/40 text-sm">Introduce tus credenciales de profesor</p>
      </div>
      <Input 
        label="Email" 
        type="email" 
        value={loginData.email} 
        onChange={(v: string) => setLoginData({...loginData, email: v})} 
        placeholder="tu@email.com"
      />
      <Input 
        label="Contraseña" 
        type="password" 
        value={loginData.password} 
        onChange={(v: string) => setLoginData({...loginData, password: v})} 
        placeholder="••••••••"
      />
      <div className="flex flex-col gap-3">
        <Button className="w-full" onClick={() => alert('Próximamente: Acceso para entrenadores')}>
          Entrar
        </Button>
        <Button variant="secondary" className="w-full" onClick={() => setScreen('inicial')}>
          Volver al Inicio
        </Button>
      </div>
    </Card>
  );

  const renderPerfil = () => {
    const editMode = perfilEditMode;
    const setEditMode = setPerfilEditMode;
    const openEdit = () => {
      setPerfilData({
        nombre: estudianteActual?.nombre || '',
        apellidos: estudianteActual?.apellidos || '',
        telefono: estudianteActual?.telefono || '',
        provincia: estudianteActual?.provincia || '',
        ciudad: estudianteActual?.ciudad || '',
        instituto: estudianteActual?.instituto || '',
        calle: estudianteActual?.direccion?.calle || '',
        cp: estudianteActual?.direccion?.cp || '',
        pais: estudianteActual?.direccion?.pais || 'España',
        tutorNombre: estudianteActual?.tutorNombre || '',
        tutorEmail: estudianteActual?.tutorEmail || '',
        tutorEmail2: estudianteActual?.tutorEmail2 || '',
        tutorTelefono: estudianteActual?.tutorTelefono || '',
      });
      setEditMode(true);
    };

    const guardarPerfil = () => {
      if (!estudianteActual) return;
      const { calle, cp, pais, ...rest } = perfilData;
      const updated = {
        ...estudianteActual,
        ...rest,
        direccion: { calle, cp, ciudad: perfilData.ciudad, pais },
      };
      setEstudianteActual(updated);
      setEstudiantes(prev => prev.map(e => e.id === updated.id ? updated : e));
      databaseService.saveStudent(updated).catch(console.error);
      setEditMode(false);
    };

    return (
      <div className="max-w-2xl mx-auto space-y-8">
        <div className="flex items-center justify-between">
          <h2 className="text-3xl font-bold">Mi Perfil</h2>
          <div className="flex gap-2">
            {editMode ? (
              <>
                <Button onClick={guardarPerfil} className="text-sm">Guardar cambios</Button>
                <Button variant="secondary" onClick={() => setEditMode(false)} className="text-sm">Cancelar</Button>
              </>
            ) : (
              <Button variant="secondary" onClick={openEdit} className="text-sm">
                <Edit2 size={14} /> Editar
              </Button>
            )}
            <Button variant="secondary" onClick={() => setScreen(estudianteActual?.rol === 'alumno_prueba' ? 'menu-alumno-prueba' : 'menu-alumno-recurrente')}>
              <ChevronLeft size={20} /> Volver
            </Button>
          </div>
        </div>

        <Card className="space-y-6">
          <div className="flex items-center justify-between pb-2 border-b border-white/10">
            <h3 className="font-bold text-white/80">Datos personales</h3>
            <div className="flex items-center gap-2 text-xs text-white/30">
              <span className="bg-brand-green/10 text-brand-green px-2 py-0.5 rounded-full font-bold">{estudianteActual?.creditos === 999 ? 'Ilimitado' : `${estudianteActual?.creditos || 0} créditos`}</span>
              <span>{estudianteActual?.curso}</span>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {editMode ? (
              <>
                <div className="space-y-1">
                  <label className="text-xs text-white/40">Nombre</label>
                  <input value={perfilData.nombre} onChange={e => setPerfilData(p => ({ ...p, nombre: e.target.value }))} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-sm text-white focus:outline-none focus:border-brand-green/50" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-white/40">Apellidos</label>
                  <input value={perfilData.apellidos} onChange={e => setPerfilData(p => ({ ...p, apellidos: e.target.value }))} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-sm text-white focus:outline-none focus:border-brand-green/50" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-white/40">Teléfono</label>
                  <input value={perfilData.telefono} onChange={e => setPerfilData(p => ({ ...p, telefono: e.target.value }))} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-sm text-white focus:outline-none focus:border-brand-green/50" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-white/40">Provincia</label>
                  <input value={perfilData.provincia} onChange={e => setPerfilData(p => ({ ...p, provincia: e.target.value }))} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-sm text-white focus:outline-none focus:border-brand-green/50" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-white/40">Ciudad</label>
                  <input value={perfilData.ciudad} onChange={e => setPerfilData(p => ({ ...p, ciudad: e.target.value }))} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-sm text-white focus:outline-none focus:border-brand-green/50" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-white/40">Instituto / Centro educativo</label>
                  <input value={perfilData.instituto} onChange={e => setPerfilData(p => ({ ...p, instituto: e.target.value }))} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-sm text-white focus:outline-none focus:border-brand-green/50" />
                </div>
                <div className="space-y-1 md:col-span-2">
                  <label className="text-xs text-white/40">Dirección (calle y número)</label>
                  <input value={perfilData.calle} onChange={e => setPerfilData(p => ({ ...p, calle: e.target.value }))} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-sm text-white focus:outline-none focus:border-brand-green/50" placeholder="Ej: Calle Mayor 12, 3ºB" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-white/40">Código postal</label>
                  <input value={perfilData.cp} onChange={e => setPerfilData(p => ({ ...p, cp: e.target.value }))} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-sm text-white focus:outline-none focus:border-brand-green/50" placeholder="Ej: 08001" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-white/40">País</label>
                  <input value={perfilData.pais} onChange={e => setPerfilData(p => ({ ...p, pais: e.target.value }))} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-sm text-white focus:outline-none focus:border-brand-green/50" />
                </div>
              </>
            ) : (
              <>
                <div><p className="text-xs text-white/30 mb-0.5">Nombre</p><p className="text-sm font-semibold">{estudianteActual?.nombre} {estudianteActual?.apellidos}</p></div>
                <div><p className="text-xs text-white/30 mb-0.5">Email</p><p className="text-sm">{estudianteActual?.email}</p></div>
                <div><p className="text-xs text-white/30 mb-0.5">Teléfono</p><p className="text-sm">{estudianteActual?.telefono || '—'}</p></div>
                <div><p className="text-xs text-white/30 mb-0.5">Comunidad</p><p className="text-sm">{estudianteActual?.comunidad}</p></div>
                <div><p className="text-xs text-white/30 mb-0.5">Provincia / Ciudad</p><p className="text-sm">{[estudianteActual?.provincia, estudianteActual?.ciudad].filter(Boolean).join(', ') || '—'}</p></div>
                <div><p className="text-xs text-white/30 mb-0.5">Instituto</p><p className="text-sm">{estudianteActual?.instituto || '—'}</p></div>
                {estudianteActual?.direccion?.calle && (
                  <div className="md:col-span-2"><p className="text-xs text-white/30 mb-0.5">Dirección</p><p className="text-sm">{estudianteActual.direccion.calle}, {estudianteActual.direccion.cp} {estudianteActual.direccion.ciudad} — {estudianteActual.direccion.pais}</p></div>
                )}
              </>
            )}
          </div>

          {(estudianteActual?.tutorNombre || estudianteActual?.menorEdad || editMode) && (
            <div className="pt-4 border-t border-white/10">
              <h3 className="text-sm font-bold text-white/60 mb-3">Datos del Tutor / Familia</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {editMode ? (
                  <>
                    <div className="space-y-1">
                      <label className="text-xs text-white/40">Nombre tutor/a</label>
                      <input value={perfilData.tutorNombre} onChange={e => setPerfilData(p => ({ ...p, tutorNombre: e.target.value }))} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-sm text-white focus:outline-none focus:border-brand-green/50" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-white/40">Email tutor/a</label>
                      <input value={perfilData.tutorEmail} onChange={e => setPerfilData(p => ({ ...p, tutorEmail: e.target.value }))} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-sm text-white focus:outline-none focus:border-brand-green/50" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-white/40">Email tutor/a (2º — opcional)</label>
                      <input value={perfilData.tutorEmail2} onChange={e => setPerfilData(p => ({ ...p, tutorEmail2: e.target.value }))} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-sm text-white focus:outline-none focus:border-brand-green/50" placeholder="Para padres divorciados" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-white/40">Teléfono tutor/a (WhatsApp)</label>
                      <input value={perfilData.tutorTelefono} onChange={e => setPerfilData(p => ({ ...p, tutorTelefono: e.target.value }))} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-sm text-white focus:outline-none focus:border-brand-green/50" />
                    </div>
                  </>
                ) : (
                  <>
                    <div><p className="text-xs text-white/30 mb-0.5">Nombre tutor/a</p><p className="text-sm">{estudianteActual?.tutorNombre || '—'}</p></div>
                    <div><p className="text-xs text-white/30 mb-0.5">Email tutor/a</p><p className="text-sm">{estudianteActual?.tutorEmail || '—'}</p></div>
                    {estudianteActual?.tutorEmail2 && <div><p className="text-xs text-white/30 mb-0.5">Email tutor/a 2</p><p className="text-sm">{estudianteActual.tutorEmail2}</p></div>}
                    {estudianteActual?.tutorTelefono && <div><p className="text-xs text-white/30 mb-0.5">Tel. tutor/a</p><p className="text-sm">{estudianteActual.tutorTelefono}</p></div>}
                  </>
                )}
              </div>
            </div>
          )}
        </Card>

        {(() => {
          const temasConArchivos = (estudianteActual?.temas || []).filter(t => t.archivos && t.archivos.length > 0);
          if (temasConArchivos.length === 0) return null;
          return (
            <Card className="space-y-5">
              <h3 className="text-lg font-bold flex items-center gap-2">
                <BookOpen className="text-brand-green" size={20} /> Mis Apuntes
              </h3>
              <div className="space-y-4">
                {temasConArchivos.map((tema, ti) => (
                  <div key={ti} className="p-4 bg-white/5 rounded-2xl border border-white/10 space-y-3">
                    <div>
                      <p className="text-xs font-bold text-brand-green uppercase tracking-wider">{tema.asignatura}</p>
                      <p className="text-sm font-bold text-white/90">{tema.tema}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {(tema.archivos as string[]).map((path: string, fi: number) => (
                        <div key={fi} className="flex items-center gap-1">
                          <FileLink path={path} index={fi} />
                          <button
                            className="text-red-400/60 hover:text-red-400 transition-colors ml-1"
                            title="Eliminar apunte"
                            onClick={() => eliminarArchivo(estudianteActual!.id, tema.asignatura, tema.tema, path)}
                          >
                            <X size={12} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          );
        })()}

        {(facturasAlumnoLoading || facturasAlumno.length > 0) && (
          <Card className="space-y-4">
            <h3 className="text-lg font-bold flex items-center gap-2">
              <FileText className="text-brand-green" size={20} /> Mis Facturas
            </h3>
            {facturasAlumnoLoading ? (
              <p className="text-sm text-white/40 py-4 text-center">Cargando facturas...</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/10">
                      <th className="p-3 text-[10px] font-black uppercase tracking-widest text-white/20">Nº Factura</th>
                      <th className="p-3 text-[10px] font-black uppercase tracking-widest text-white/20">Fecha</th>
                      <th className="p-3 text-[10px] font-black uppercase tracking-widest text-white/20">Pack</th>
                      <th className="p-3 text-[10px] font-black uppercase tracking-widest text-white/20">Importe</th>
                      <th className="p-3 text-[10px] font-black uppercase tracking-widest text-white/20">Estado</th>
                      <th className="p-3 text-[10px] font-black uppercase tracking-widest text-white/20 text-right">Descargar</th>
                    </tr>
                  </thead>
                  <tbody>
                    {facturasAlumno.map((fac) => (
                      <tr key={fac.id} className="border-b border-white/5">
                        <td className="p-3 text-sm font-bold">{fac.id}</td>
                        <td className="p-3 text-sm">{new Date(fac.fecha).toLocaleDateString('es-ES')}</td>
                        <td className="p-3 text-sm text-white/60">{fac.descripcion_pack ?? '—'}</td>
                        <td className="p-3 text-sm font-bold text-brand-green">{fac.monto}€</td>
                        <td className="p-3 text-sm">
                          <span className={cn(
                            'text-xs px-2 py-1 rounded-full',
                            fac.estado === 'pagada' ? 'bg-green-500/20 text-green-400' :
                            fac.estado === 'error'  ? 'bg-red-500/20 text-red-400' :
                            'bg-yellow-500/20 text-yellow-400'
                          )}>
                            {fac.estado}
                          </span>
                        </td>
                        <td className="p-3 text-right">
                          {fac.url ? (
                            <a href={fac.url} target="_blank" rel="noopener noreferrer">
                              <Button variant="secondary" size="sm" className="p-2 h-8 w-8">
                                <Download size={14} />
                              </Button>
                            </a>
                          ) : (
                            <Button variant="secondary" size="sm" className="p-2 h-8 w-8 opacity-30 cursor-not-allowed" disabled>
                              <Download size={14} />
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        )}
      </div>
    );
  };

  const renderMisSolicitudes = () => (
    <div className="max-w-4xl mx-auto space-y-8">
      <div className="flex items-center justify-between">
        <h2 className="text-3xl font-bold">Mis Solicitudes</h2>
        <Button variant="secondary" onClick={() => setScreen(estudianteActual?.rol === 'alumno_prueba' ? 'menu-alumno-prueba' : 'menu-alumno-recurrente')}>
          <ChevronLeft size={20} /> Volver
        </Button>
      </div>

      <div className="space-y-4">
        {estudianteActual?.temas.length === 0 ? (
          <Card className="text-center py-12">
            <ClipboardList size={40} className="text-white/20 mx-auto mb-3" />
            <p className="text-white/40">No tienes solicitudes activas en este momento.</p>
          </Card>
        ) : (
          estudianteActual?.temas.map((t, i) => (
            <Card key={i} className="space-y-4">
              {/* Cabecera */}
              <div className="flex flex-col md:flex-row justify-between items-start gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-brand-green font-bold text-lg">{t.asignatura}</span>
                    <span className="text-xs bg-white/10 px-2 py-1 rounded-full font-bold">{t.horas}h</span>
                    <span className={cn("text-xs px-2 py-1 rounded-full font-bold", t.urgente ? "bg-red-500/20 text-red-400" : "bg-blue-500/20 text-blue-400")}>
                      {t.urgente ? '🔴 Urgente' : 'Normal'}
                    </span>
                  </div>
                  <h3 className="font-bold text-white">{t.tema}</h3>
                  {(t.subtemas || []).length > 0 && (
                    <p className="text-sm text-white/40">{(t.subtemas || []).join(', ')}</p>
                  )}
                </div>
                <DeleteButton onDelete={() => eliminarSolicitud(estudianteActual.id, i)} />
              </div>

              {/* Detalles */}
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3 pt-2 border-t border-white/10">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-white/30">Nivel</p>
                  <p className="text-sm font-bold">{t.nota ?? '—'}/10</p>
                </div>
                {t.fechaExamen && (
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-white/30">Fecha Examen</p>
                    <p className="text-sm font-bold">{new Date(t.fechaExamen).toLocaleDateString('es-ES')}</p>
                  </div>
                )}
                {(t.tiposClase || []).length > 0 && (
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-white/30">Tipo</p>
                    <p className="text-sm font-bold">{(t.tiposClase || []).join(', ')}</p>
                  </div>
                )}
              </div>

              {/* Comentarios */}
              {t.comentarios && (
                <div className="bg-white/5 rounded-xl p-3">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-white/30 mb-1">Comentarios</p>
                  <p className="text-sm text-white/60">{t.comentarios}</p>
                </div>
              )}

              {/* Archivos / apuntes */}
              {(t.archivos || []).length > 0 && (
                <div className="pt-2 border-t border-white/10">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-white/30 mb-2">Apuntes adjuntos</p>
                  <div className="flex flex-wrap gap-2">
                    {(t.archivos as string[]).map((path: string, fi: number) => (
                      <div key={fi} className="flex items-center gap-1">
                        <FileLink path={path} index={fi} />
                        <button
                          className="text-red-400/60 hover:text-red-400 transition-colors"
                          title="Eliminar apunte"
                          onClick={() => eliminarArchivo(estudianteActual.id, t.asignatura, t.tema, path)}
                        >
                          <X size={12} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </Card>
          ))
        )}
      </div>
    </div>
  );

  const renderHorarioSemanal = () => {
    const clasesEstaSemanAlumno = clasesPublicadas.filter(c => c.semana === semanaAlumno && c.estado !== 'cancelada');
    return (
      <div className="max-w-6xl mx-auto space-y-8">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <h2 className="text-3xl font-bold">Horario de la Semana</h2>
          <div className="flex items-center gap-3">
            <Button variant="secondary" className="p-2" onClick={() => setSemanaAlumno(s => addWeeks(s, -1))}><ChevronLeft size={18} /></Button>
            <span className="text-sm font-bold text-white/60 min-w-[180px] text-center">{formatSemana(semanaAlumno)}</span>
            <Button variant="secondary" className="p-2" onClick={() => setSemanaAlumno(s => addWeeks(s, 1))}><ChevronRight size={18} /></Button>
          </div>
          <Button variant="secondary" onClick={() => setScreen(estudianteActual?.rol === 'alumno_prueba' ? 'menu-alumno-prueba' : 'menu-alumno-recurrente')}>
            <ChevronLeft size={20} /> Volver
          </Button>
        </div>

        {clasesEstaSemanAlumno.length === 0 ? (
          <Card className="text-center py-16 space-y-6">
            <Calendar size={48} className="text-white/20 mx-auto" />
            <div>
              <p className="text-white/40 text-lg">No hay clases publicadas para esta semana.</p>
              <p className="text-white/20 text-sm mt-2">Revisa la semana siguiente o solicita tu clase directamente.</p>
            </div>
            {!estudianteActual?.temas?.length && (
              <Button onClick={() => { setRequestData(INITIAL_REQUEST_DATA); setScreen('disponibilidad'); }}>
                <Plus size={18} /> Solicitar clase de prueba
              </Button>
            )}
          </Card>
        ) : (
          <>
            {/* ── Móvil: lista agrupada por día ── */}
            <div className="sm:hidden space-y-4">
              {DIAS.map(dia => {
                const clasesDelDia = clasesEstaSemanAlumno.filter(c => c.slot.startsWith(dia + '-'));
                if (clasesDelDia.length === 0) return null;
                return (
                  <div key={dia}>
                    <h3 className="text-xs font-bold uppercase tracking-widest text-white/40 mb-2 px-1">{dia}</h3>
                    <div className="space-y-2">
                      {clasesDelDia.map(c => {
                        const hora = c.slot.split('-')[1];
                        const ocupadas = c.reservas.filter(r => r.estado !== 'cancelada').length;
                        const libre = c.capacidadMax - ocupadas;
                        const yaReservado = c.reservas.some(r => r.estudianteId === estudianteActual?.id && r.estado !== 'cancelada');
                        const enEspera = c.listaEspera.some(e => e.estudianteId === estudianteActual?.id);
                        return (
                          <div key={c.id} className={cn(
                            "p-4 rounded-2xl border flex items-center justify-between gap-4",
                            yaReservado ? "bg-brand-green/20 border-brand-green/40" :
                            libre === 0  ? "bg-white/5 border-white/10" :
                                           "bg-brand-green/10 border-brand-green/20"
                          )}>
                            <div className="space-y-0.5 flex-1 min-w-0">
                              <p className="font-bold text-sm text-white truncate">{c.asignatura}</p>
                              <p className="text-xs text-white/60 truncate">{c.subtema || c.tema}</p>
                              <p className="text-xs text-white/40">{hora} · {c.profesor.nombre}</p>
                            </div>
                            <div className="text-right shrink-0 space-y-1">
                              <span className={cn("text-[10px] px-2 py-0.5 rounded-full font-bold block",
                                libre === 0 ? "bg-red-500/20 text-red-400" : "bg-white/10 text-white/60"
                              )}>{ocupadas}/{c.capacidadMax}</span>
                              {yaReservado ? (
                                <span className="text-xs text-brand-green font-bold block">✓ Reservado</span>
                              ) : enEspera ? (
                                <span className="text-xs text-yellow-400 font-bold block">En espera</span>
                              ) : (
                                <button
                                  className={cn("text-xs font-bold",
                                    libre === 0 ? "text-yellow-400" : "text-brand-green"
                                  )}
                                  onClick={() => reservarClasePublicada(c.id)}
                                >
                                  {libre === 0 ? 'Lista espera' : 'Reservar →'}
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* ── Desktop: tabla ── */}
            <Card className="hidden sm:block p-0 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="bg-white/5">
                      <th className="p-4 border-b border-white/10 text-left text-xs font-bold uppercase tracking-wider text-white/40">Hora</th>
                      {DIAS.map(dia => (
                        <th key={dia} className="p-4 border-b border-white/10 text-left text-xs font-bold uppercase tracking-wider text-white/40">{dia}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {HORAS.map(hora => (
                      <tr key={hora} className="hover:bg-white/5 transition-colors">
                        <td className="p-4 border-b border-white/5 font-bold text-sm">{hora}</td>
                        {DIAS.map(dia => {
                          const slot = `${dia}-${hora}`;
                          const clases = clasesEstaSemanAlumno.filter(c => c.slot === slot);
                          return (
                            <td key={dia} className="p-2 border-b border-white/5 min-w-[160px]">
                              {clases.map(c => {
                                const ocupadas = c.reservas.filter(r => r.estado !== 'cancelada').length;
                                const libre = c.capacidadMax - ocupadas;
                                const yaReservado = c.reservas.some(r => r.estudianteId === estudianteActual?.id && r.estado !== 'cancelada');
                                const enEspera = c.listaEspera.some(e => e.estudianteId === estudianteActual?.id);
                                return (
                                  <div key={c.id} className={cn(
                                    "p-2 rounded-lg text-xs space-y-1 mb-1 border",
                                    yaReservado ? "bg-brand-green/20 border-brand-green/40" :
                                    libre === 0  ? "bg-white/5 border-white/10" :
                                                   "bg-brand-green/10 border-brand-green/20"
                                  )}>
                                    <div className="font-bold text-brand-green truncate">{c.asignatura}</div>
                                    <div className="text-[10px] text-white/60 truncate">{c.subtema || c.tema}</div>
                                    <div className="text-[10px] text-white/40">{c.profesor.nombre}</div>
                                    <div className="flex justify-between items-center mt-1">
                                      <span className={cn("text-[9px] px-1.5 py-0.5 rounded-full font-bold",
                                        libre === 0 ? "bg-red-500/20 text-red-400" : "bg-white/10 text-white/60"
                                      )}>{ocupadas}/{c.capacidadMax}</span>
                                      {yaReservado ? (
                                        <span className="text-[10px] text-brand-green font-bold">✓ Reservado</span>
                                      ) : enEspera ? (
                                        <span className="text-[10px] text-yellow-400 font-bold">En espera</span>
                                      ) : (
                                        <button
                                          className={cn("text-[10px] font-bold",
                                            libre === 0 ? "text-yellow-400 hover:underline" : "text-brand-green hover:underline"
                                          )}
                                          onClick={() => reservarClasePublicada(c.id)}
                                        >
                                          {libre === 0 ? 'Lista espera' : 'Reservar'}
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </>
        )}
      </div>
    );
  };

  const renderMisReservas = () => {
    // Find all ReservaClase for current student across all published classes
    const misReservas = clasesPublicadas.flatMap(c =>
      c.reservas.filter(r => r.estudianteId === estudianteActual?.id).map(r => ({ reserva: r, clase: c }))
    );
    const proximas = misReservas.filter(x => x.reserva.estado === 'confirmada');
    const historial = misReservas.filter(x => x.reserva.estado === 'asistida' || x.reserva.estado === 'ausente' || x.reserva.estado === 'cancelada');
    const enEspera = clasesPublicadas.flatMap(c =>
      c.listaEspera.filter(e => e.estudianteId === estudianteActual?.id).map(e => ({ entry: e, clase: c }))
    );

    return (
      <div className="max-w-4xl mx-auto space-y-8">
        <div className="flex items-center justify-between">
          <h2 className="text-3xl font-bold">Mis Reservas</h2>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" onClick={() => {
              if (!supabase) return;
              databaseService.loadClasesPublicadas(profesores).then(clases => {
                const normalized = clases.map(c => ({ ...c, semana: getMondayISO(new Date(c.semana + 'T12:00:00Z')) }));
                setClasesPublicadas(normalized);
              });
            }}>
              <RefreshCw size={14} /> Actualizar
            </Button>
            <Button variant="secondary" onClick={() => setScreen(estudianteActual?.rol === 'alumno_prueba' ? 'menu-alumno-prueba' : 'menu-alumno-recurrente')}>
              <ChevronLeft size={20} /> Volver
            </Button>
          </div>
        </div>

        <section>
          <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
            <Clock size={20} className="text-brand-green" /> Próximas Clases
          </h3>
          <div className="space-y-4">
            {proximas.length === 0 ? (
              <Card className="text-center py-8">
                <p className="text-white/40">No tienes reservas próximas.</p>
              </Card>
            ) : proximas.map(({ reserva, clase }) => (
              <Card key={reserva.id} className="flex justify-between items-center border-l-4 border-l-brand-green">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-brand-green font-bold">{clase.asignatura}</span>
                    <span className="text-xs text-white/40">{clase.slot} · Semana {clase.semana}</span>
                  </div>
                  <p className="text-sm text-white/60">{clase.subtema || clase.tema} · Profesor: {clase.profesor.nombre}</p>
                  {clase.meetLink && (
                    <a href={clase.meetLink} target="_blank" rel="noreferrer" className="text-xs text-brand-green hover:underline flex items-center gap-1 mt-2">
                      <Video size={12} /> Unirse a la clase
                    </a>
                  )}
                </div>
                <Button variant="secondary" className="text-xs px-3 py-1" onClick={() => cancelarReservaClase(clase.id, reserva.id)}>
                  Cancelar
                </Button>
              </Card>
            ))}
          </div>
        </section>

        {enEspera.length > 0 && (
          <section>
            <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
              <Clock size={20} className="text-yellow-400" /> Lista de Espera
            </h3>
            <div className="space-y-2">
              {enEspera.map(({ entry, clase }) => (
                <Card key={entry.id} className="flex justify-between items-center border-l-4 border-l-yellow-400 py-3">
                  <div>
                    <span className="font-bold text-yellow-400">{clase.asignatura}</span>
                    <span className="text-xs text-white/40 ml-2">{clase.slot} · {clase.semana}</span>
                  </div>
                  <span className="text-xs text-yellow-400 font-bold">En espera</span>
                </Card>
              ))}
            </div>
          </section>
        )}

        {historial.length > 0 && (
          <section>
            <h3 className="text-xl font-bold mb-4 flex items-center gap-2 opacity-60">
              <CheckCircle2 size={20} /> Historial
            </h3>
            <div className="space-y-2">
              {historial.map(({ reserva, clase }) => (
                <Card key={reserva.id} className="flex justify-between items-center py-3 gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-white">{clase.asignatura}</span>
                      {(clase.subtema || clase.tema) && (
                        <span className="text-xs text-white/40">· {clase.subtema || clase.tema}</span>
                      )}
                    </div>
                    <div className="text-xs text-white/30 mt-0.5">{clase.slot} · Semana {clase.semana}</div>
                  </div>
                  <span className={cn("text-xs font-bold shrink-0",
                    reserva.estado === 'asistida'  ? 'text-brand-green' :
                    reserva.estado === 'ausente'   ? 'text-red-400' :
                                                     'text-white/40'
                  )}>
                    {reserva.estado === 'asistida' ? '✓ Asistida' : reserva.estado === 'ausente' ? '✗ Falta' : 'Cancelada'}
                  </span>
                </Card>
              ))}
            </div>
          </section>
        )}
      </div>
    );
  };

  const renderTienda = () => (
    <div className="max-w-4xl mx-auto space-y-8">
      <div className="flex items-center justify-between">
        <Button variant="secondary" onClick={() => setScreen(estudianteActual?.rol === 'alumno_prueba' ? 'menu-alumno-prueba' : 'menu-alumno-recurrente')}>
          <ChevronLeft size={20} /> Volver
        </Button>
        <div className="text-right">
          <h2 className="text-3xl font-bold">Compra de Créditos</h2>
          {estudianteActual && (
            <p className="text-sm text-white/40">Saldo actual: <span className="text-brand-green font-bold">
              {estudianteActual.creditos === 999 ? 'Ilimitado' : `${estudianteActual.creditos} créditos`}
            </span></p>
          )}
        </div>
      </div>

      {/* Banner dirección para factura */}
      {estudianteActual && !estudianteActual.direccion?.calle && (
        <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-2xl p-5 space-y-4">
          <div className="flex items-start gap-3">
            <AlertCircle size={18} className="text-yellow-400 mt-0.5 shrink-0" />
            <div>
              <p className="font-bold text-yellow-300 text-sm">Completa tu dirección para que tu factura salga correcta</p>
              <p className="text-xs text-white/40 mt-0.5">Solo se pide una vez. Aparecerá en todas tus facturas.</p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="md:col-span-3 space-y-1">
              <label className="text-xs text-white/40">Dirección (calle y número)</label>
              <input value={dirFactura.calle} onChange={e => setDirFactura(d => ({ ...d, calle: e.target.value }))} placeholder="Ej: Calle Mayor 12, 3ºB" className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-yellow-400/50" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-white/40">Código postal</label>
              <input value={dirFactura.cp} onChange={e => setDirFactura(d => ({ ...d, cp: e.target.value }))} placeholder="08001" className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-yellow-400/50" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-white/40">País</label>
              <input value={dirFactura.pais} onChange={e => setDirFactura(d => ({ ...d, pais: e.target.value }))} className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-yellow-400/50" />
            </div>
            <div className="flex items-end">
              <button
                onClick={() => {
                  if (!dirFactura.calle || !dirFactura.cp) return;
                  const updated = { ...estudianteActual, direccion: { calle: dirFactura.calle, cp: dirFactura.cp, ciudad: estudianteActual.ciudad || '', pais: dirFactura.pais } };
                  setEstudianteActual(updated);
                  setEstudiantes(prev => prev.map(e => e.id === updated.id ? updated : e));
                  databaseService.saveStudent(updated).catch(console.error);
                }}
                disabled={!dirFactura.calle || !dirFactura.cp}
                className="w-full bg-yellow-400 text-brand-dark font-bold text-sm rounded-xl px-4 py-2 hover:bg-yellow-300 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                Guardar
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {(() => {
          const planMeta = [
            {
              img: '/plan-basico.png',
              tagline: 'Ideal para empezar.',
              precioHora: '€11,25/hora',
              badge: null,
              features: [
                '4 horas de clases en directo',
                'Acceso a foros de dudas 24/7',
                'Seguimiento por Discord',
                'Sin compromiso de permanencia',
              ],
              accentColor: 'text-brand-green',
              btnClass: '',
            },
            {
              img: '/plan-pro.png',
              tagline: 'Para los que van en serio. Perfecto si quieres mejorar más rápido y mantener la motivación cada semana.',
              precioHora: '€10,60/hora',
              badge: '4 horas mensuales',
              features: [
                '8 horas de clases en directo',
                'Acceso a foros de dudas 24/7',
                'Seguimiento por Discord',
                'Retos y rankings de estudio',
                'Feedback personalizado de tus profes',
              ],
              accentColor: 'text-brand-green',
              btnClass: '',
            },
            {
              img: '/plan-premium.png',
              tagline: 'Tu paso ilimitado al gym mental.',
              precioHora: '€3/hora',
              badge: 'horas ilimitadas',
              features: [
                'Seguimiento individualizado',
                'Todo lo incluido en el Plan Pro',
                'Soporte prioritario',
              ],
              accentColor: 'text-yellow-400',
              btnClass: 'bg-yellow-400 text-brand-dark hover:bg-yellow-300',
            },
          ];
          return CREDIT_PACKS.map((pack, i) => {
            const meta = planMeta[i];
            const isPopular = i === 1;
            const isBest = i === 2;
            return (
              <Card key={pack.id} className={cn(
                "relative flex flex-col p-7",
                isPopular && "border-brand-green shadow-[0_0_30px_rgba(72,237,131,0.12)]",
                isBest && "border-yellow-400/40 shadow-[0_0_30px_rgba(250,204,21,0.1)]"
              )}>
                {/* Badge top */}
                {(isPopular || isBest) && (
                  <span className={cn(
                    "absolute -top-3 left-1/2 -translate-x-1/2 text-brand-dark text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-wider whitespace-nowrap",
                    isPopular ? "bg-brand-green" : "bg-yellow-400"
                  )}>
                    {isPopular ? 'Más Popular' : 'Mejor Valor'}
                  </span>
                )}

                {/* Icon + hours badge */}
                <div className="flex items-start justify-between mb-4">
                  <img src={meta.img} alt={pack.nombre} className="w-14 h-14 object-contain" />
                  {meta.badge && (
                    <span className={cn(
                      "text-[10px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider",
                      isPopular ? "bg-brand-green/15 text-brand-green border border-brand-green/30"
                                : "bg-yellow-400/15 text-yellow-400 border border-yellow-400/30"
                    )}>
                      {meta.badge}
                    </span>
                  )}
                </div>

                {/* Name + tagline */}
                <h3 className="text-lg font-bold mb-1">{pack.nombre}</h3>
                <p className="text-white/50 text-xs mb-5 leading-relaxed">{meta.tagline}</p>

                {/* Price */}
                <div className="mb-5">
                  <div className={cn("text-4xl font-bold", meta.accentColor)}>
                    €{pack.precio}
                  </div>
                  <div className="text-white/40 text-xs mt-0.5">Mensual · {meta.precioHora}</div>
                </div>

                {/* Features */}
                <ul className="space-y-2.5 mb-7 flex-1">
                  {meta.features.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-sm text-white/80">
                      <CheckCircle2 size={15} className={cn("mt-0.5 shrink-0", meta.accentColor)} />
                      {f}
                    </li>
                  ))}
                </ul>

                {/* CTA */}
                <Button
                  className={cn("w-full", meta.btnClass)}
                  onClick={async () => {
                    if (!estudianteActual) return;
                    localStorage.setItem('stripe_pending_student_id', String(estudianteActual.id));
                    localStorage.setItem('stripe_pending_pack', JSON.stringify(pack));
                    try {
                      await redirectToCheckout(pack, estudianteActual.id, estudianteActual.stripe_customer_id);
                    } catch {
                      localStorage.removeItem('stripe_pending_student_id');
                      alert('Error al conectar con Stripe. Inténtalo de nuevo.');
                    }
                  }}
                >
                  {isPopular ? 'Empieza con Plan Pro →' : isBest ? 'Únete al Premium →' : 'Empieza con el plan Básico →'}
                </Button>
              </Card>
            );
          });
        })()}
      </div>

      {estudianteActual?.historialCompras && estudianteActual.historialCompras.length > 0 && (
        <div className="space-y-4">
          <h3 className="text-xl font-bold">Historial de Compras</h3>
          <div className="space-y-2">
            {estudianteActual.historialCompras.map(c => (
              <Card key={c.id} className="flex justify-between items-center py-3">
                <div>
                  <p className="font-bold">{c.pack.nombre}</p>
                  <p className="text-xs text-white/40">{c.fecha.split('T')[0]} · Expira: {c.fechaExpiracion}</p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-brand-green">{c.pack.precio}€</p>
                  <span className={cn("text-[10px] font-bold uppercase px-2 py-0.5 rounded-full",
                    c.estado === 'completado' ? 'bg-brand-green/20 text-brand-green' :
                    c.estado === 'pendiente'  ? 'bg-yellow-500/20 text-yellow-400' :
                                                'bg-red-500/20 text-red-400'
                  )}>{c.estado}</span>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  const renderMenuAlumnoPrueba = () => (
    <div className="max-w-md mx-auto space-y-8 py-12">
      <div className="text-center space-y-4">
        <h2 className="text-3xl font-bold">Hola, <span className="text-brand-green">{estudianteActual?.nombre.split(' ')[0]}</span> 👋</h2>
        <p className="text-white/40 text-sm">Alumno de prueba</p>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {[
          { icon: Calendar, label: 'Horario', action: () => setScreen('horario-semanal'), primary: true },
          { icon: CheckCircle2, label: 'Mis reservas', action: () => setScreen('mis-reservas') },
          { icon: ShoppingBag, label: 'Créditos', action: () => setScreen('tienda') },
          { icon: FileText, label: 'Solicitudes', action: () => setScreen('mis-solicitudes') },
          { icon: User, label: 'Mi perfil', action: () => setScreen('perfil') },
          {
            icon: Plus,
            label: estudianteActual?.temas?.length ? 'Prueba solicitada' : 'Solicitar prueba',
            action: () => { if (!estudianteActual?.temas?.length) { setRequestData(INITIAL_REQUEST_DATA); setScreen('disponibilidad'); } },
            disabled: !!estudianteActual?.temas?.length
          },
        ].map(({ icon: Icon, label, action, primary, disabled }) => (
          <button
            key={label}
            onClick={action}
            disabled={disabled}
            className={cn(
              "flex flex-col items-center justify-center gap-3 p-4 rounded-2xl border transition-all aspect-square",
              primary
                ? "bg-brand-green text-brand-dark border-brand-green font-bold hover:brightness-110"
                : disabled
                  ? "bg-white/5 border-white/5 text-white/20 cursor-not-allowed"
                  : "bg-white/5 border-white/10 text-white hover:bg-white/10 hover:border-brand-green/30"
            )}
          >
            <Icon size={28} />
            <span className="text-xs font-bold text-center leading-tight">{label}</span>
          </button>
        ))}
      </div>

      <Button variant="danger" className="w-full" onClick={logout}>Cerrar Sesión</Button>
    </div>
  );

  const renderMenuAlumnoRecurrente = () => (
    <div className="max-w-md mx-auto space-y-8 py-12">
      <div className="text-center space-y-4">
        <h2 className="text-3xl font-bold">Hola, <span className="text-brand-green">{estudianteActual?.nombre.split(' ')[0]}</span> 👋</h2>
        <p className="text-white/40 text-sm">Alumno recurrente</p>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {[
          { icon: Calendar, label: 'Horario', action: () => setScreen('horario-semanal'), primary: true },
          { icon: CheckCircle2, label: 'Mis reservas', action: () => setScreen('mis-reservas') },
          { icon: ShoppingBag, label: 'Créditos', action: () => setScreen('tienda') },
          { icon: Plus, label: 'Solicitar clase', action: () => { setRequestData(INITIAL_REQUEST_DATA); setScreen('disponibilidad'); } },
          { icon: User, label: 'Mi perfil', action: () => setScreen('perfil') },
          { icon: FileText, label: 'Solicitudes', action: () => setScreen('mis-solicitudes') },
        ].map(({ icon: Icon, label, action, primary }) => (
          <button
            key={label}
            onClick={action}
            className={cn(
              "flex flex-col items-center justify-center gap-3 p-4 rounded-2xl border transition-all aspect-square",
              primary
                ? "bg-brand-green text-brand-dark border-brand-green font-bold hover:brightness-110"
                : "bg-white/5 border-white/10 text-white hover:bg-white/10 hover:border-brand-green/30"
            )}
          >
            <Icon size={28} />
            <span className="text-xs font-bold text-center leading-tight">{label}</span>
          </button>
        ))}
      </div>

      <Button variant="secondary" className="w-full border-white/5 text-white/40 hover:text-white/70" onClick={() => {
        if (window.confirm('¿Confirmas que esta semana no necesitas clase?')) {
          const updated = { ...estudianteActual!, noNecesitaClase: true, temas: [] };
          setEstudianteActual(updated);
          setEstudiantes(prev => prev.map(e => e.id === updated.id ? updated : e));
          alert('Anotado. ¡Hasta la semana que viene!');
        }
      }}>
        Esta semana no necesito clase
      </Button>
      <Button variant="danger" className="w-full" onClick={logout}>Cerrar Sesión</Button>
    </div>
  );

  const renderRecuperarContrasena = () => {
    const handleSubmit = async () => {
      const { newPassword, confirmPassword } = recoveryData;
      if (!newPassword || !confirmPassword) {
        alert('Por favor, completa ambos campos.');
        return;
      }
      if (newPassword !== confirmPassword) {
        alert('Las contraseñas no coinciden.');
        return;
      }
      if (newPassword.length < 6) {
        alert('La contraseña debe tener al menos 6 caracteres.');
        return;
      }
      const { error } = await authService.updatePassword(newPassword);
      if (error) {
        alert(`Error al actualizar la contraseña: ${error}`);
        return;
      }
      // Clean hash from URL
      window.history.replaceState({}, '', window.location.pathname);
      setRecoveryData({ newPassword: '', confirmPassword: '' });
      authService.signOut().catch(console.error);
      setScreen('login-alumno');
      alert('Contraseña actualizada correctamente. Inicia sesión con tu nueva contraseña.');
    };

    return (
      <Card className="max-w-md mx-auto space-y-6">
        <div className="text-center space-y-2">
          <div className="w-16 h-16 bg-brand-green/10 rounded-full flex items-center justify-center mx-auto">
            <Lock size={32} className="text-brand-green" />
          </div>
          <h2 className="text-2xl font-bold">Nueva Contraseña</h2>
          <p className="text-white/50 text-sm">Introduce tu nueva contraseña para acceder a tu cuenta.</p>
        </div>
        <Input
          label="Nueva contraseña"
          type="password"
          value={recoveryData.newPassword}
          onChange={(v: string) => setRecoveryData(d => ({ ...d, newPassword: v }))}
          placeholder="Mínimo 6 caracteres"
        />
        <Input
          label="Confirmar contraseña"
          type="password"
          value={recoveryData.confirmPassword}
          onChange={(v: string) => setRecoveryData(d => ({ ...d, confirmPassword: v }))}
          placeholder="Repite la contraseña"
        />
        <Button className="w-full" onClick={handleSubmit}>
          Guardar contraseña
        </Button>
      </Card>
    );
  };

  const renderLoginAlumno = () => {
    return (
      <Card className="max-w-lg mx-auto">
        <div className="flex justify-center mb-6">
          <img src="/logo-compact.png" alt="notDumb" className="h-8 object-contain" />
        </div>
        <div className="flex gap-4 mb-8 border-b border-white/10">
          <button
            onClick={() => setIsRegister(false)}
            className={cn("pb-4 px-4 font-semibold transition-colors", !isRegister ? "text-brand-green border-b-2 border-brand-green" : "text-white/40")}
          >
            Iniciar Sesión
          </button>
          <button
            onClick={() => setIsRegister(true)}
            className={cn("pb-4 px-4 font-semibold transition-colors", isRegister ? "text-brand-green border-b-2 border-brand-green" : "text-white/40")}
          >
            Registrarse
          </button>
        </div>

        {!isRegister ? (
          <div className="space-y-6">
            <Input 
              label="Email" 
              type="email" 
              value={loginData.email} 
              onChange={(v: string) => setLoginData({...loginData, email: v})} 
              placeholder="tu@email.com"
            />
            <div className="space-y-2">
              <Input
                label="Contraseña"
                type="password"
                value={loginData.password}
                onChange={(v: string) => setLoginData({...loginData, password: v})}
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={handleForgotPassword}
                className="text-xs text-brand-green hover:underline"
              >
                ¿Has olvidado tu contraseña?
              </button>
            </div>
            {forgotPasswordSent && (
              <p className="text-brand-green text-sm bg-brand-green/10 rounded-xl py-3 px-4">
                Te hemos enviado un email para restablecer tu contraseña.
              </p>
            )}
            <div className="flex gap-4 pt-4">
              <Button className="flex-1" onClick={handleLoginAlumno}>Entrar</Button>
              <Button variant="secondary" onClick={() => setScreen('inicial')}>Volver</Button>
            </div>
          </div>
        ) : (
          <div className="space-y-6 max-h-[60vh] overflow-y-auto pr-2 custom-scrollbar">
            <div className="grid grid-cols-2 gap-4">
              <Input label="Nombre" value={regData.nombre} onChange={(v: string) => setRegData({...regData, nombre: v})} required />
              <Input label="Apellidos" value={regData.apellidos} onChange={(v: string) => setRegData({...regData, apellidos: v})} required />
            </div>
            <Input label="Email" type="email" value={regData.email} onChange={(v: string) => setRegData({...regData, email: v})} required />
            <Input label="Teléfono" type="tel" value={regData.telefono} onChange={(v: string) => setRegData({...regData, telefono: v})} required />
            <Input label="Contraseña" type="password" value={regData.password} onChange={(v: string) => setRegData({...regData, password: v})} required />
            
            <div className="space-y-2">
              <label className="text-sm font-medium text-white/60">Curso <span className="text-brand-green">*</span></label>
              <select 
                value={regData.curso}
                onChange={(e) => setRegData({...regData, curso: e.target.value})}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-brand-green/50 text-white"
              >
                <option value="" className="bg-brand-dark">Selecciona tu curso</option>
                <option value="1º Bachillerato" className="bg-brand-dark">1º Bachillerato</option>
                <option value="2º Bachillerato / Selectividad" className="bg-brand-dark">2º Bachillerato / Selectividad</option>
                <option value="Otro" className="bg-brand-dark">Otro</option>
              </select>
            </div>

            {regData.curso === 'Otro' && (
              <Input label="Especifica tu curso" value={regData.otroCurso} onChange={(v: string) => setRegData({...regData, otroCurso: v})} />
            )}

            <Input label="Comunidad Autónoma" value={regData.comunidad} onChange={(v: string) => setRegData({...regData, comunidad: v})} required />
            
            <div className="flex items-center gap-3 p-4 bg-white/5 rounded-xl">
              <input 
                type="checkbox" 
                checked={regData.menorEdad} 
                onChange={(e) => setRegData({...regData, menorEdad: e.target.checked})}
                className="w-5 h-5 accent-brand-green"
              />
              <label className="text-sm">Soy menor de edad</label>
            </div>

            {regData.menorEdad && (
              <div className="space-y-4 p-4 border border-white/10 rounded-xl bg-white/5">
                <p className="text-xs font-bold text-brand-green uppercase tracking-wider">Datos de Tutores Legales</p>
                <Input label="Nombre del Tutor" value={regData.tutorNombre} onChange={(v: string) => setRegData({...regData, tutorNombre: v})} required />
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Input label="Email Tutor 1" type="email" value={regData.tutorEmail} onChange={(v: string) => setRegData({...regData, tutorEmail: v})} required />
                  <Input label="Email Tutor 2 (Opcional)" type="email" value={regData.tutorEmail2} onChange={(v: string) => setRegData({...regData, tutorEmail2: v})} />
                </div>
              </div>
            )}

            <div className="flex items-start gap-3 p-4 bg-white/5 rounded-xl border border-white/10">
              <input
                type="checkbox"
                id="terminos"
                checked={aceptaTerminos}
                onChange={(e) => setAceptaTerminos(e.target.checked)}
                className="w-5 h-5 accent-brand-green mt-0.5 shrink-0 cursor-pointer"
              />
              <label htmlFor="terminos" className="text-sm text-white/70 cursor-pointer leading-snug">
                He leído y acepto los{' '}
                <a href="https://notdumb.es/terminos" target="_blank" rel="noreferrer" className="text-brand-green underline hover:brightness-110">
                  términos y condiciones
                </a>
                {' '}y la{' '}
                <a href="https://notdumb.es/privacidad" target="_blank" rel="noreferrer" className="text-brand-green underline hover:brightness-110">
                  política de privacidad
                </a>
                . Si soy menor de edad, confirmo que mi tutor/a legal ha dado su consentimiento.
              </label>
            </div>

            <div className="flex gap-4 pt-4">
              <Button className="flex-1" onClick={handleRegisterAlumno} disabled={!aceptaTerminos}>Registrarse</Button>
              <Button variant="secondary" onClick={() => setScreen('inicial')}>Volver</Button>
            </div>
          </div>
        )}
      </Card>
    );
  };

  const renderDisponibilidad = () => (
    <div className="max-w-4xl mx-auto space-y-8">
      <div className="text-center space-y-2">
        <h2 className="text-3xl font-bold">Marca tu Disponibilidad</h2>
        <p className="text-white/60">Selecciona todos los horarios en los que podrías tener clase.</p>
        <p className="text-brand-green text-sm font-bold">💡 Contra más horas pongas más probabilidad hay que se le asigne su clase en el horario que le vaya bien.</p>
      </div>
      
      <Card className="p-3 sm:p-6">
        <div className="overflow-x-auto -mx-3 px-3 sm:mx-0 sm:px-0">
          <div className="grid grid-cols-5 gap-2 sm:gap-4 min-w-[320px]">
            {DIAS.map(dia => (
              <div key={dia} className="space-y-2 sm:space-y-4">
                <div className="text-center font-bold text-brand-green py-1 sm:py-2 border-b border-white/10 text-xs sm:text-sm">{dia.slice(0,3)}</div>
                {HORAS.map(hora => {
                  const slot = `${dia}-${hora}`;
                  const isSelected = estudianteActual?.disponibilidad.includes(slot);
                  return (
                    <button
                      key={slot}
                      onClick={() => {
                        if (!estudianteActual) return;
                        const newDisp = isSelected
                          ? estudianteActual.disponibilidad.filter(s => s !== slot)
                          : [...estudianteActual.disponibilidad, slot];
                        const updated = { ...estudianteActual, disponibilidad: newDisp };
                        setEstudianteActual(updated);
                        setEstudiantes(prev => prev.map(e => e.id === updated.id ? updated : e));
                      }}
                      className={cn(
                        "w-full py-2 sm:py-3 rounded-xl text-[10px] sm:text-sm font-medium transition-all border",
                        isSelected
                          ? "bg-brand-green text-brand-dark border-brand-green shadow-lg shadow-brand-green/20"
                          : "bg-white/5 text-white/40 border-white/10 hover:border-white/30"
                      )}
                    >
                      {hora}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </Card>

      <div className="flex justify-between">
        <Button variant="secondary" onClick={() => setScreen(estudianteActual?.esNuevo ? 'opciones-nuevo' : 'opciones-recurrente')}>Volver</Button>
        <Button onClick={async () => {
          if (estudianteActual) {
            try {
              await databaseService.saveAvailability(estudianteActual.id, estudianteActual.disponibilidad);
            } catch (error) {
              console.error('Error saving availability:', error);
            }
          }
          setScreen('asignatura');
        }}>Siguiente <ChevronRight size={18} /></Button>
      </div>
    </div>
  );

  const renderAsignatura = () => (
    <Card className="max-w-md mx-auto space-y-8">
      <h2 className="text-2xl font-bold">Selecciona la Asignatura</h2>
      <div className="space-y-4">
        {Object.keys(TEMARIOS).map(asig => (
          <button
            key={asig}
            onClick={() => {
              setOtraAsignaturaTexto('');
              let cursoKey = estudianteActual?.curso || '';
              if (!TEMARIOS[asig][cursoKey]) {
                cursoKey = Object.keys(TEMARIOS[asig])[0];
              }
              const bloquesDisponibles = Object.keys(TEMARIOS[asig]?.[cursoKey] || {});
              if (bloquesDisponibles.length === 1) {
                setRequestData({ ...INITIAL_REQUEST_DATA, asignatura: asig, bloques: [bloquesDisponibles[0]] });
                setScreen('temas');
              } else {
                setRequestData({ ...INITIAL_REQUEST_DATA, asignatura: asig });
                setScreen('bloques');
              }
            }}
            className="w-full p-4 rounded-xl bg-white/5 border border-white/10 hover:border-brand-green/50 hover:bg-brand-green/5 text-left transition-all flex justify-between items-center group"
          >
            <span className="font-semibold">{asig}</span>
            <ChevronRight className="text-white/20 group-hover:text-brand-green transition-colors" />
          </button>
        ))}

        {/* Otra asignatura */}
        <div className={cn(
          "rounded-xl border transition-all",
          otraAsignaturaTexto ? "bg-brand-green/10 border-brand-green/50" : "bg-white/5 border-white/10"
        )}>
          <button
            className="w-full p-4 text-left flex justify-between items-center"
            onClick={() => setOtraAsignaturaTexto(otraAsignaturaTexto === '' ? ' ' : '')}
          >
            <span className="font-semibold">Otra asignatura</span>
            <ChevronRight className="text-white/20" />
          </button>
          {otraAsignaturaTexto !== '' && (
            <div className="px-4 pb-4 space-y-3">
              <input
                type="text"
                placeholder="Escribe la asignatura..."
                value={otraAsignaturaTexto.trim()}
                onChange={e => setOtraAsignaturaTexto(e.target.value)}
                className="w-full bg-white/10 border border-brand-green/40 rounded-xl px-4 py-3 text-sm outline-none focus:border-brand-green transition-all"
                autoFocus
              />
              <Button
                className="w-full"
                disabled={!otraAsignaturaTexto.trim()}
                onClick={() => {
                  const asig = otraAsignaturaTexto.trim();
                  setRequestData({ ...INITIAL_REQUEST_DATA, asignatura: asig, temas: [asig], subtemas: [{ bloque: 'General', tema: asig, subtema: asig }] });
                  setOtraAsignaturaTexto('');
                  setScreen('detalles');
                }}
              >
                Continuar con "{otraAsignaturaTexto.trim()}" <ChevronRight size={16} />
              </Button>
            </div>
          )}
        </div>
      </div>
      <Button variant="secondary" className="w-full" onClick={() => setScreen('disponibilidad')}>Atrás</Button>
    </Card>
  );

  const renderBloques = () => {
    let cursoKey = estudianteActual?.curso || '';
    if (!TEMARIOS[requestData.asignatura][cursoKey]) {
      cursoKey = Object.keys(TEMARIOS[requestData.asignatura])[0];
    }
    const bloquesDisponibles = Object.keys(TEMARIOS[requestData.asignatura]?.[cursoKey] || {});
    return (
      <Card className="max-w-2xl mx-auto space-y-8">
        <div className="space-y-2">
          <h2 className="text-2xl font-bold">Bloques de {requestData.asignatura}</h2>
          <p className="text-white/40 text-sm">Selecciona los bloques que quieres estudiar.</p>
        </div>
        <div className="grid grid-cols-1 gap-3">
          {bloquesDisponibles.map(bloque => (
            <label key={bloque} className={cn(
              "flex items-center gap-4 p-4 rounded-xl border transition-all cursor-pointer",
              requestData.bloques.includes(bloque) 
                ? "bg-brand-green/10 border-brand-green/50 shadow-[0_0_15px_rgba(0,255,159,0.1)]" 
                : "bg-white/5 border-white/10 hover:border-white/20"
            )}>
              <input 
                type="checkbox"
                checked={requestData.bloques.includes(bloque)}
                onChange={(e) => {
                  const newBloques = e.target.checked 
                    ? [...requestData.bloques, bloque]
                    : requestData.bloques.filter(b => b !== bloque);
                  setRequestData({ ...requestData, bloques: newBloques });
                }}
                className="w-5 h-5 accent-brand-green rounded-md"
              />
              <div className="flex-1">
                <span className="font-bold block">{bloque}</span>
                <span className="text-[10px] text-white/40 uppercase font-bold tracking-tighter">
                  {Object.keys(TEMARIOS[requestData.asignatura][cursoKey][bloque]).length} temas disponibles
                </span>
              </div>
            </label>
          ))}
        </div>
        <div className="flex gap-4 pt-4">
          <Button variant="secondary" className="flex-1" onClick={() => setScreen('asignatura')}>Atrás</Button>
          <Button 
            className="flex-1 bg-brand-green text-brand-dark hover:bg-brand-green/90" 
            disabled={requestData.bloques.length === 0}
            onClick={() => {
              setRequestData({ ...requestData, temas: [] });
              setScreen('temas');
            }}
          >
            Continuar <ChevronRight size={18} />
          </Button>
        </div>
      </Card>
    );
  };

  const renderTemas = () => {
    let cursoKey = estudianteActual?.curso || '';
    if (!TEMARIOS[requestData.asignatura][cursoKey]) {
      cursoKey = Object.keys(TEMARIOS[requestData.asignatura])[0];
    }
    
    const temasDisponibles: { bloque: string; tema: string }[] = [];
    requestData.bloques.forEach(bloque => {
      const temas = Object.keys(TEMARIOS[requestData.asignatura][cursoKey][bloque] || {});
      temas.forEach(tema => temasDisponibles.push({ bloque, tema }));
    });

    return (
      <Card className="max-w-2xl mx-auto space-y-8">
        <div className="space-y-2">
          <h2 className="text-2xl font-bold">Temas de {requestData.asignatura}</h2>
          <p className="text-white/40 text-sm">Selecciona los temas específicos que quieres tratar.</p>
        </div>
        <div className="grid grid-cols-1 gap-3 max-h-[50vh] overflow-y-auto pr-2 custom-scrollbar">
          {temasDisponibles.map(({ bloque, tema }) => (
            <label key={`${bloque}-${tema}`} className={cn(
              "flex items-center gap-4 p-4 rounded-xl border transition-all cursor-pointer",
              requestData.temas.includes(tema)
                ? "bg-brand-green/10 border-brand-green/50 shadow-[0_0_15px_rgba(0,255,159,0.1)]"
                : "bg-white/5 border-white/10 hover:border-white/20"
            )}>
              <input
                type="checkbox"
                checked={requestData.temas.includes(tema)}
                onChange={(e) => {
                  const newTemas = e.target.checked
                    ? [...requestData.temas.filter(t => t !== '__otro__'), tema]
                    : requestData.temas.filter(t => t !== tema);
                  setRequestData({ ...requestData, temas: newTemas });
                }}
                className="w-5 h-5 accent-brand-green rounded-md"
              />
              <div className="flex-1">
                <span className="text-[10px] text-brand-green/60 uppercase font-bold">{bloque}</span>
                <span className="font-bold block">{tema}</span>
                <span className="text-[10px] text-white/40 uppercase font-bold tracking-tighter">
                  {TEMARIOS[requestData.asignatura][cursoKey][bloque][tema].length} sesiones disponibles
                </span>
              </div>
            </label>
          ))}
          {/* Otro tema */}
          <label className={cn(
            "flex items-center gap-4 p-4 rounded-xl border transition-all cursor-pointer",
            requestData.temas.includes('__otro__')
              ? "bg-brand-green/10 border-brand-green/50 shadow-[0_0_15px_rgba(0,255,159,0.1)]"
              : "bg-white/5 border-white/10 hover:border-white/20"
          )}>
            <input
              type="checkbox"
              checked={requestData.temas.includes('__otro__')}
              onChange={(e) => {
                if (e.target.checked) {
                  setRequestData({ ...requestData, temas: ['__otro__'] });
                } else {
                  setRequestData({ ...requestData, temas: requestData.temas.filter(t => t !== '__otro__') });
                  setOtroTemaTexto('');
                }
              }}
              className="w-5 h-5 accent-brand-green rounded-md"
            />
            <div className="flex-1">
              <span className="font-bold block">Otro tema</span>
              <span className="text-[10px] text-white/40">No está en la lista — escríbelo tú</span>
            </div>
          </label>
          {requestData.temas.includes('__otro__') && (
            <input
              type="text"
              placeholder="Ej: Números complejos, Trigonometría..."
              value={otroTemaTexto}
              onChange={e => setOtroTemaTexto(e.target.value)}
              className="bg-white/10 border border-brand-green/40 rounded-xl px-4 py-3 text-sm outline-none focus:border-brand-green transition-all"
              autoFocus
            />
          )}
        </div>
        <div className="flex gap-4 pt-4">
          <Button variant="secondary" className="flex-1" onClick={() => {
            let cursoKey = estudianteActual?.curso || '';
            if (!TEMARIOS[requestData.asignatura][cursoKey]) {
              cursoKey = Object.keys(TEMARIOS[requestData.asignatura])[0];
            }
            const bloquesDisponibles = Object.keys(TEMARIOS[requestData.asignatura]?.[cursoKey] || {});
            if (bloquesDisponibles.length === 1) {
              setScreen('asignatura');
            } else {
              setScreen('bloques');
            }
          }}>Atrás</Button>
          <Button
            className="flex-1 bg-brand-green text-brand-dark hover:bg-brand-green/90"
            disabled={requestData.temas.length === 0 || (requestData.temas.includes('__otro__') && !otroTemaTexto.trim())}
            onClick={() => {
              if (requestData.temas.includes('__otro__')) {
                const temaPersonalizado = otroTemaTexto.trim();
                console.log('[Otro Tema] temaPersonalizado:', temaPersonalizado);
                setRequestData({ ...requestData, temas: [temaPersonalizado], subtemas: [{ bloque: 'General', tema: temaPersonalizado, subtema: temaPersonalizado }] });
                setOtroTemaTexto('');
                setUsoOtroTema(true);
                setScreen('detalles');
              } else {
                setUsoOtroTema(false);
                setRequestData({ ...requestData, subtemas: [] });
                setScreen('subtemas');
              }
            }}
          >
            Continuar <ChevronRight size={18} />
          </Button>
        </div>
      </Card>
    );
  };

  const renderSubtemas = () => {
    return (
      <Card className="max-w-4xl mx-auto space-y-8">
        <div className="space-y-2">
          <h2 className="text-2xl font-bold">Sesiones Específicas</h2>
          <p className="text-white/40 text-sm">Marca todas las sesiones que necesitas cubrir. Sigue el orden de tu temario.</p>
        </div>
        
        <div className="space-y-8 max-h-[60vh] overflow-y-auto pr-4 custom-scrollbar">
          {requestData.temas.map(temaNombre => {
            let cursoKey = estudianteActual?.curso || '';
            if (!TEMARIOS[requestData.asignatura][cursoKey]) {
              cursoKey = Object.keys(TEMARIOS[requestData.asignatura])[0];
            }
            
            // Buscar a qué bloque pertenece este tema
            let bloqueNombre = '';
            let sesiones: string[] = [];
            
            for (const b of Object.keys(TEMARIOS[requestData.asignatura][cursoKey])) {
              if (TEMARIOS[requestData.asignatura][cursoKey][b][temaNombre]) {
                bloqueNombre = b;
                sesiones = TEMARIOS[requestData.asignatura][cursoKey][b][temaNombre];
                break;
              }
            }

            const allSelected = sesiones.every(sub => 
              requestData.subtemas.some(s => s.bloque === bloqueNombre && s.tema === temaNombre && s.subtema === sub)
            );

            return (
              <div key={temaNombre} className="space-y-4 bg-white/5 p-6 rounded-2xl border border-white/5">
                <div className="flex justify-between items-center border-b border-white/10 pb-3">
                  <div>
                    <span className="text-[10px] text-brand-green/60 uppercase font-bold block">{bloqueNombre}</span>
                    <h3 className="font-bold text-white text-lg">{temaNombre}</h3>
                  </div>
                  <button 
                    onClick={() => {
                      if (allSelected) {
                        setRequestData({
                          ...requestData,
                          subtemas: requestData.subtemas.filter(s => !(s.bloque === bloqueNombre && s.tema === temaNombre))
                        });
                      } else {
                        const otherSubtemas = requestData.subtemas.filter(s => !(s.bloque === bloqueNombre && s.tema === temaNombre));
                        const newSubtemas = sesiones.map(sub => ({ bloque: bloqueNombre, tema: temaNombre, subtema: sub }));
                        setRequestData({
                          ...requestData,
                          subtemas: [...otherSubtemas, ...newSubtemas]
                        });
                      }
                    }}
                    className="text-[10px] font-bold uppercase tracking-wider text-white/40 hover:text-brand-green transition-colors"
                  >
                    {allSelected ? 'Desmarcar Tema' : 'Seleccionar Todo el Tema'}
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {sesiones.map((sub, idx) => {
                    const isSelected = requestData.subtemas.some(s => s.bloque === bloqueNombre && s.tema === temaNombre && s.subtema === sub);
                    return (
                      <label key={sub} className={cn(
                        "flex items-start gap-3 p-3 rounded-xl text-sm cursor-pointer transition-all border",
                        isSelected
                          ? "bg-brand-green/5 border-brand-green/30 text-white"
                          : "bg-white/5 border-transparent hover:border-white/10 text-white/60"
                      )}>
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={(e) => {
                            const newSub = e.target.checked
                              ? [...requestData.subtemas, { bloque: bloqueNombre, tema: temaNombre, subtema: sub }]
                              : requestData.subtemas.filter(s => !(s.bloque === bloqueNombre && s.tema === temaNombre && s.subtema === sub));
                            setRequestData({ ...requestData, subtemas: newSub });
                          }}
                          className="w-4 h-4 mt-0.5 accent-brand-green"
                        />
                        <div className="flex flex-col">
                          <span className="font-bold text-[10px] text-brand-green/60 uppercase mb-0.5">Sesión {idx + 1}</span>
                          <span className="leading-tight">{sub.replace(/^Sesión \d+:\s*/, '')}</span>
                        </div>
                      </label>
                    );
                  })}
                  {/* Otro subtema */}
                  <label className={cn(
                    "flex items-start gap-3 p-3 rounded-xl text-sm cursor-pointer transition-all border col-span-full",
                    otrosSubtemasMap[temaNombre] !== undefined
                      ? "bg-brand-green/5 border-brand-green/30 text-white"
                      : "bg-white/5 border-transparent hover:border-white/10 text-white/60"
                  )}>
                    <input
                      type="checkbox"
                      checked={otrosSubtemasMap[temaNombre] !== undefined}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setOtrosSubtemasMap(prev => ({ ...prev, [temaNombre]: '' }));
                        } else {
                          setOtrosSubtemasMap(prev => { const n = { ...prev }; delete n[temaNombre]; return n; });
                        }
                      }}
                      className="w-4 h-4 mt-0.5 accent-brand-green"
                    />
                    <span className="leading-tight font-medium">Otro subtema</span>
                  </label>
                  {otrosSubtemasMap[temaNombre] !== undefined && (
                    <input
                      type="text"
                      placeholder="Escribe el subtema..."
                      value={otrosSubtemasMap[temaNombre]}
                      onChange={e => setOtrosSubtemasMap(prev => ({ ...prev, [temaNombre]: e.target.value }))}
                      className="col-span-full bg-white/10 border border-brand-green/40 rounded-xl px-4 py-2 text-sm outline-none focus:border-brand-green transition-all"
                      autoFocus
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex gap-4 pt-4 border-t border-white/10">
          <Button variant="secondary" className="flex-1" onClick={() => setScreen('temas')}>Atrás</Button>
          <Button
            className="flex-1 bg-brand-green text-brand-dark hover:bg-brand-green/90 shadow-[0_0_20px_rgba(0,255,159,0.2)]"
            disabled={requestData.subtemas.length === 0 && !Object.values(otrosSubtemasMap).some((v: string) => v.trim())}
            onClick={() => {
              const extras = Object.entries(otrosSubtemasMap)
                .filter(([, v]: [string, string]) => v.trim())
                .map(([tema, subtema]: [string, string]) => {
                  let bloque = '';
                  const ck = estudianteActual?.curso && TEMARIOS[requestData.asignatura]?.[estudianteActual.curso] ? estudianteActual.curso : Object.keys(TEMARIOS[requestData.asignatura] || {})[0];
                  for (const b of Object.keys(TEMARIOS[requestData.asignatura]?.[ck] || {})) {
                    if (TEMARIOS[requestData.asignatura][ck][b][tema]) { bloque = b; break; }
                  }
                  return { bloque: bloque || 'General', tema, subtema: subtema.trim() };
                });
              console.log('[Otro Subtema] extras:', JSON.stringify(extras));
              setRequestData(prev => ({ ...prev, subtemas: [...prev.subtemas, ...extras] }));
              setOtrosSubtemasMap({});
              setScreen('detalles');
            }}
          >
            Confirmar Selección ({requestData.subtemas.length + Object.values(otrosSubtemasMap).filter((v: string) => v.trim()).length})
          </Button>
        </div>
      </Card>
    );
  };

  const renderDetalles = () => (
    <Card className="max-w-3xl mx-auto space-y-8">
      <h2 className="text-2xl font-bold">Detalles de la Clase</h2>

        <div className="grid grid-cols-2 gap-6">
          <div className="space-y-2">
            <label className="text-sm font-medium text-white/60">Nivel Actual (0-10)</label>
            <select 
              value={requestData.nivel}
              onChange={(e) => setRequestData({...requestData, nivel: parseInt(e.target.value)})}
              className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white"
            >
              {[...Array(11)].map((_, i) => <option key={i} value={i} className="bg-brand-dark">{i}</option>)}
            </select>
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium text-white/60">Horas deseadas</label>
            <input 
              type="number" 
              min="1" max="10"
              value={requestData.horas}
              onChange={(e) => setRequestData({...requestData, horas: parseInt(e.target.value)})}
              className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white"
            />
          </div>
        </div>

        <Input 
          label="Fecha de examen (opcional)" 
          type="date" 
          value={requestData.fechaExamen} 
          onChange={(v: string) => setRequestData({...requestData, fechaExamen: v})} 
        />

        <div className="space-y-2">
          <label className="text-sm font-medium text-white/60">Comentarios para el profesor (¿Qué te cuesta más?)</label>
          <textarea 
            value={requestData.comentarios}
            onChange={(e) => setRequestData({...requestData, comentarios: e.target.value})}
            placeholder="Escribe aquí lo que no te sale de este tema..."
            className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white min-h-[100px] focus:outline-none focus:border-brand-green/50 transition-colors"
          />
        </div>

        <div className="space-y-4">
          <label className="text-sm font-medium text-white/60 flex items-center gap-2">
            <ImageIcon size={16} /> Subir Apuntes o Ejercicios (Opcional)
          </label>
          
          <button
            onClick={async () => {
              if (!estudianteActual) return;
              setLoadingPreviousNotes(true);
              try {
                const lastRequest = await databaseService.getLastRequest(estudianteActual.id);
                const prevArchivos = lastRequest?.archivos as string[] | undefined;
                if (prevArchivos && prevArchivos.length > 0) {
                  // Filter out duplicates
                  const existingFiles = new Set(requestData.archivos);
                  const newFiles = prevArchivos.filter((f: string) => !existingFiles.has(f));
                  
                  if (newFiles.length > 0) {
                    setRequestData({
                      ...requestData,
                      archivos: [...requestData.archivos, ...newFiles]
                    });
                  } else {
                    alert("Los apuntes ya están añadidos.");
                  }
                } else {
                  alert("No se encontraron apuntes de la semana anterior.");
                }
              } catch (error) {
                console.error("Error recuperando apuntes:", error);
                alert("Hubo un error al recuperar los apuntes.");
              } finally {
                setLoadingPreviousNotes(false);
              }
            }}
            disabled={loadingPreviousNotes}
            className="w-full flex items-center justify-center gap-2 p-3 rounded-xl border border-brand-green/30 bg-brand-green/5 text-brand-green text-sm font-bold hover:bg-brand-green/10 transition-all disabled:opacity-50"
          >
            <Clock size={16} />
            {loadingPreviousNotes ? 'Recuperando...' : 'Usar mismos apuntes de la semana anterior'}
          </button>

          <input 
            type="file" 
            ref={fileInputRef} 
            className="hidden" 
            multiple
            onChange={async (e) => {
              const files = Array.from(e.target.files || []) as File[];
              if (files.length === 0 || !estudianteActual) return;
              
              setLoadingPreviousNotes(true);
              try {
                const uploadedPaths = [];
                for (const file of files) {
                  const data = await storageService.uploadNote(file, estudianteActual.id.toString());
                  if (data) {
                    uploadedPaths.push(data.path);
                  }
                }
                setRequestData({
                  ...requestData, 
                  archivos: [...requestData.archivos, ...uploadedPaths]
                });
              } catch (error) {
                console.error('Error uploading files:', error);
                alert('Error al subir los archivos. Asegúrate de que Supabase esté configurado.');
              } finally {
                setLoadingPreviousNotes(false);
              }
            }}
          />
          <div 
            className="border-2 border-dashed border-white/10 rounded-2xl p-10 text-center hover:border-brand-green/50 hover:bg-brand-green/5 transition-all cursor-pointer group"
            onClick={() => fileInputRef.current?.click()}
          >
            <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center mx-auto mb-4 group-hover:bg-brand-green/20 group-hover:text-brand-green transition-all">
              <Upload size={24} />
            </div>
            <p className="font-bold mb-1">Haz clic para subir archivos</p>
            <p className="text-xs text-white/40">PNG, JPG o PDF. Ayuda al profesor a preparar tu clase.</p>
            
            {requestData.archivos.length > 0 && (
              <div className="mt-6 flex flex-wrap gap-2 justify-center">
                {requestData.archivos.map((path, i) => (
                  <span key={i} className="bg-brand-green/10 text-brand-green px-3 py-1.5 rounded-xl text-[10px] font-bold border border-brand-green/20 flex items-center gap-2">
                    <FileText size={12} />
                    {path.split('/').pop()}
                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        setRequestData({...requestData, archivos: requestData.archivos.filter((_, idx) => idx !== i)});
                      }}
                      className="hover:text-white"
                    >
                      <X size={12} />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-3 p-4 bg-white/5 rounded-2xl border border-white/10 hover:bg-white/10 transition-colors cursor-pointer" onClick={() => setRequestData({...requestData, sinApuntes: !requestData.sinApuntes})}>
            <div className={cn(
              "w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-all flex-shrink-0",
              requestData.sinApuntes ? "bg-brand-green border-brand-green" : "border-white/20"
            )}>
              {requestData.sinApuntes && <CheckCircle2 size={16} className="text-brand-dark" />}
            </div>
            <div>
              <p className="text-sm font-bold">No tengo apuntes ni fotos del libro</p>
              <p className="text-[10px] text-white/40">Marca esta casilla si no puedes subir material para que el profesor lo sepa.</p>
            </div>
          </div>
        </div>

        <div className="flex gap-4 pt-6 border-t border-white/10">
          <Button variant="secondary" className="flex-1" onClick={() => {
            const esPersonalizada = !Object.keys(TEMARIOS).includes(requestData.asignatura);
            if (esPersonalizada) setScreen('asignatura');
            else if (usoOtroTema) setScreen('temas');
            else setScreen('subtemas');
          }}>Atrás</Button>
          <Button
            className="flex-1 bg-brand-green text-brand-dark hover:bg-brand-green/90 shadow-[0_0_20px_rgba(0,255,159,0.2)]"
            onClick={async () => {
              const urgente = requestData.fechaExamen ? (new Date(requestData.fechaExamen).getTime() - Date.now()) <= 7 * 24 * 60 * 60 * 1000 : false;
              
              const newTemas: TemaData[] = [];

              console.log('[Submit Detalles] requestData.subtemas:', JSON.stringify(requestData.subtemas));
              console.log('[Submit Detalles] requestData.temas:', JSON.stringify(requestData.temas));

              // Agrupar subtemas por Tema real (no por bloque)
              const subtemasPorTema: Record<string, string[]> = {};
              requestData.subtemas.forEach(s => {
                if (!s.tema) {
                  console.warn('[Submit Detalles] subtema sin tema, ignorando:', s);
                  return;
                }
                if (!subtemasPorTema[s.tema]) subtemasPorTema[s.tema] = [];
                subtemasPorTema[s.tema].push(s.subtema || s.tema);
              });

              console.log('[Submit Detalles] subtemasPorTema:', JSON.stringify(subtemasPorTema));

              Object.entries(subtemasPorTema).forEach(([tema, subs]) => {
                if (!tema || tema === 'undefined') {
                  console.warn('[Submit Detalles] tema inválido, ignorando:', tema);
                  return;
                }
                newTemas.push({
                  curso: estudianteActual!.curso,
                  asignatura: requestData.asignatura,
                  tema: tema,
                  subtemas: subs.filter(Boolean),
                  nota: requestData.nivel,
                  horas: requestData.horas,
                  fechaExamen: requestData.fechaExamen || null,
                  urgente,
                  tiposClase: requestData.tiposClase,
                  comentarios: requestData.comentarios,
                  archivos: requestData.archivos,
                  sinApuntes: requestData.sinApuntes
                });
              });

              // Save to Supabase
              if (estudianteActual) {
                try {
                  for (const request of newTemas) {
                    await databaseService.saveRequest(estudianteActual.id, request);
                  }
                } catch (error) {
                  console.error('Error saving requests to Supabase:', error);
                }
              }

              let updated;
              if (editingTemaIndex !== null) {
                const updatedTemas = [...estudianteActual!.temas];
                updatedTemas[editingTemaIndex] = newTemas[0];
                updated = { ...estudianteActual!, temas: updatedTemas };
                setEditingTemaIndex(null);
              } else {
                updated = { ...estudianteActual!, temas: [...estudianteActual!.temas, ...newTemas] };
              }
              
              setEstudianteActual(updated);
              setEstudiantes(prev => prev.map(e => e.id === updated.id ? updated : e));
              setScreen('confirmacion');
            }}
          >
            Finalizar Solicitud
          </Button>
        </div>
      </Card>
    );

  const renderCRMClientes = () => {
    const filteredEstudiantes = estudiantes.filter(e => {
      const matchesSearch = e.rol === 'alumno_recurrente' && 
        (e.nombre.toLowerCase().includes(searchTerm.toLowerCase()) || 
         (e.tutorNombre || '').toLowerCase().includes(searchTerm.toLowerCase()));
      
      const matchesActivePack = crmFilters.activePack === 'all' || 
        (crmFilters.activePack === 'yes' && e.estadoMembresia === 'activo') ||
        (crmFilters.activePack === 'no' && e.estadoMembresia !== 'activo');

      // Simple logic for expiring soon: if membership ends in less than 7 days
      const isExpiringSoon = e.membresia ? (new Date(e.membresia.fechaFin).getTime() - new Date().getTime()) < (7 * 24 * 60 * 60 * 1000) : false;
      const matchesExpiringSoon = !crmFilters.expiringSoon || isExpiringSoon;

      return matchesSearch && matchesActivePack && matchesExpiringSoon;
    });

    return (
      <div className="space-y-6">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
          <div>
            <h3 className="text-xl font-bold">Gestión de Clientes Activos</h3>
            <p className="text-xs text-white/40 font-bold uppercase tracking-wider">
              Total: {filteredEstudiantes.length} Alumnos
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
            <div className="relative flex-1 lg:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-white/20" size={16} />
              <input 
                type="text" 
                placeholder="Buscar alumno o tutor..." 
                className="w-full bg-white/5 border border-white/10 rounded-xl py-2 pl-10 pr-4 text-sm focus:border-brand-green/50 outline-none transition-all"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <select 
              className="bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm outline-none focus:border-brand-green/50"
              value={crmFilters.activePack}
              onChange={(e) => setCrmFilters({...crmFilters, activePack: e.target.value as any})}
            >
              <option value="all">Todos los Packs</option>
              <option value="yes">Pack Activo</option>
              <option value="no">Sin Pack Activo</option>
            </select>
            <label className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-xl px-3 py-2 cursor-pointer hover:bg-white/10 transition-colors">
              <input 
                type="checkbox" 
                checked={crmFilters.expiringSoon}
                onChange={(e) => setCrmFilters({...crmFilters, expiringSoon: e.target.checked})}
                className="accent-brand-green"
              />
              <span className="text-xs font-bold uppercase tracking-widest text-white/60">Caduca Pronto</span>
            </label>
            <Button onClick={() => setShowAddClienteManual(true)} className="bg-brand-green text-brand-dark hover:bg-brand-green/90">
              <Plus size={18} /> Nuevo Cliente
            </Button>
          </div>
        </div>

        <div className="bg-white/5 rounded-3xl border border-white/10 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/10 bg-white/5">
                  <th className="p-4 text-[10px] font-black uppercase tracking-widest text-white/20">Cliente</th>
                  <th className="p-4 text-[10px] font-black uppercase tracking-widest text-white/20">Miembro desde</th>
                  <th className="p-4 text-[10px] font-black uppercase tracking-widest text-white/20">Estado / Pack</th>
                  <th className="p-4 text-[10px] font-black uppercase tracking-widest text-white/20">Última Conexión</th>
                  <th className="p-4 text-[10px] font-black uppercase tracking-widest text-white/20 text-center">Créditos</th>
                  <th className="p-4 text-[10px] font-black uppercase tracking-widest text-white/20 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filteredEstudiantes.map(est => (
                  <tr key={est.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors group">
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-brand-green/10 rounded-full flex items-center justify-center text-brand-green font-bold">
                          {est.nombre[0]}
                        </div>
                        <div>
                          <p className="font-bold group-hover:text-brand-green transition-colors">{est.nombre}</p>
                          <p className="text-[10px] text-white/40 uppercase font-bold">{est.curso}</p>
                        </div>
                      </div>
                    </td>
                    <td className="p-4">
                      <p className="text-sm">{new Date(est.fechaRegistro).toLocaleDateString()}</p>
                    </td>
                    <td className="p-4">
                      <div className="flex flex-col gap-1">
                        <span className={cn(
                          "text-[9px] px-2 py-0.5 rounded-full font-bold uppercase w-fit",
                          est.estadoMembresia === 'activo' ? "bg-brand-green/20 text-brand-green" : "bg-red-500/20 text-red-500"
                        )}>
                          {est.estadoMembresia === 'activo' ? 'Activo' : 'Inactivo'}
                        </span>
                        {est.membresia && (
                          <span className="text-[9px] text-white/40 font-medium">
                            {est.membresia.nombre} • Expira: {new Date(est.membresia.fechaFin).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="p-4">
                      <p className="text-sm text-white/60">{est.ultimaConexion ? new Date(est.ultimaConexion).toLocaleString() : 'Nunca'}</p>
                    </td>
                    <td className="p-4 text-center">
                      <span className="text-lg font-black text-brand-green">{est.creditos || 0}</span>
                    </td>
                    <td className="p-4">
                      <div className="flex justify-end gap-2">
                        <Button variant="secondary" className="p-2 h-9 w-9" onClick={() => {
                          setSelectedStudentId(est.id);
                          setAdminTab('ficha-alumno');
                          setStudentDetailTab('info');
                        }}>
                          <User size={16} />
                        </Button>
                        {est.telefono && (
                          <Button variant="secondary" className="p-2 h-9 w-9 bg-green-500/10 border-green-500/20 text-green-400 hover:bg-green-500/20" title={`WhatsApp alumno (${est.telefono})`} onClick={() => {
                            window.open(`https://wa.me/${est.telefono.replace(/\D/g, '')}?text=${encodeURIComponent(`Hola ${est.nombre}, te escribimos desde NotDumb 👋`)}`, '_blank');
                          }}>
                            <MessageCircle size={16} />
                          </Button>
                        )}
                        {est.tutorTelefono && (
                          <Button variant="secondary" className="p-2 h-9 w-9 bg-blue-500/10 border-blue-500/20 text-blue-400 hover:bg-blue-500/20" title={`WhatsApp tutor (${est.tutorTelefono})`} onClick={() => {
                            window.open(`https://wa.me/${est.tutorTelefono!.replace(/\D/g, '')}?text=${encodeURIComponent(`Hola ${est.tutorNombre || 'tutor/a'}, le escribimos desde NotDumb sobre ${est.nombre} 👋`)}`, '_blank');
                          }}>
                            <MessageCircle size={16} />
                          </Button>
                        )}
                        <Button variant="secondary" className="p-2 h-9 w-9 hover:bg-red-500/20 hover:border-red-500/30 hover:text-red-400" onClick={() => eliminarEstudiante(est.id)}>
                          <Trash2 size={16} />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Modal Añadir Cliente Manual */}
        {showAddClienteManual && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <Card className="max-w-2xl w-full space-y-6 relative overflow-y-auto max-h-[90vh]">
              <button 
                onClick={() => setShowAddClienteManual(false)}
                className="absolute top-4 right-4 text-white/40 hover:text-white"
              >
                <LogOut size={24} className="rotate-45" />
              </button>
              <h2 className="text-2xl font-bold">Añadir Cliente Manualmente</h2>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input label="Nombre" value={regData.nombre} onChange={(v) => setRegData({...regData, nombre: v})} />
                <Input label="Apellidos" value={regData.apellidos} onChange={(v) => setRegData({...regData, apellidos: v})} />
                <Input label="Email" value={regData.email} onChange={(v) => setRegData({...regData, email: v})} />
                <Input label="Teléfono" value={regData.telefono} onChange={(v) => setRegData({...regData, telefono: v})} />
                <div className="space-y-2">
                  <label className="text-sm font-medium text-white/60">Curso</label>
                  <select 
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white"
                    value={regData.curso}
                    onChange={(e) => setRegData({...regData, curso: e.target.value})}
                  >
                    <option value="">Seleccionar...</option>
                    {CURSOS.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <Input label="Tutor (Opcional)" value={regData.tutorNombre} onChange={(v) => setRegData({...regData, tutorNombre: v})} />
              </div>

              <div className="flex gap-4 pt-4">
                <Button variant="secondary" className="flex-1" onClick={() => setShowAddClienteManual(false)}>Cancelar</Button>
                <Button className="flex-1 bg-brand-green text-brand-dark" onClick={() => {
                  if (!regData.nombre || !regData.email) {
                    alert('Nombre y Email son obligatorios');
                    return;
                  }
                  const nuevo: Estudiante = {
                    id: crypto.randomUUID(),
                    nombre: `${regData.nombre} ${regData.apellidos}`,
                    email: regData.email,
                    telefono: regData.telefono,
                    curso: regData.curso,
                    tutorNombre: regData.tutorNombre,
                    tutorEmail: '',
                    comunidad: 'Madrid',
                    disponibilidad: [],
                    temas: [],
                    esNuevo: false,
                    tienePrueba: false,
                    fechaRegistro: new Date().toISOString(),
                    rol: 'alumno_recurrente',
                    creditos: 0,
                    reservas: [],
                    estadoMembresia: 'activo',
                    menorEdad: false
                  };
                  setEstudiantes([...estudiantes, nuevo]);
                  setShowAddClienteManual(false);
                  setRegData({
                    nombre: '', apellidos: '', email: '', password: '', curso: '', otroCurso: '', comunidad: '', provincia: '', ciudad: '', instituto: '', telefono: '', menorEdad: false, tutorNombre: '', tutorEmail: '', tutorEmail2: ''
                  });
                }}>Crear Cliente</Button>
              </div>
            </Card>
          </div>
        )}
      </div>
    );
  };

  const renderCRMPotenciales = () => (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h3 className="text-xl font-bold">Leads y Alumnos de Prueba</h3>
        <div className="text-sm text-white/40 font-bold uppercase tracking-wider">
          Total: {estudiantes.filter(e => e.tienePrueba).length} Potenciales
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {estudiantes.filter(e => e.tienePrueba).map(est => (
          <Card key={est.id} className="space-y-4 border-amber-500/20 bg-amber-500/5">
            <div className="flex justify-between items-start">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-amber-500/10 rounded-full flex items-center justify-center text-amber-500 font-bold text-xl">
                  {est.nombre[0]}
                </div>
                <div>
                  <h4 className="font-bold text-lg">{est.nombre}</h4>
                  <span className="bg-amber-500 text-black text-[8px] px-2 py-0.5 rounded-full font-bold uppercase tracking-tighter">Prueba Pendiente</span>
                </div>
              </div>
              <div className="text-right">
                <p className="text-xs text-white/40 font-bold uppercase">Registro</p>
                <p className="text-xs font-bold">{new Date(est.fechaRegistro).toLocaleDateString()}</p>
              </div>
            </div>
            <div className="space-y-2">
              <p className="text-[10px] text-white/40 font-bold uppercase tracking-wider">Interés:</p>
              <div className="flex flex-wrap gap-1">
                {est.temas.map((t, i) => (
                  <span key={i} className="bg-white/10 text-white/80 text-[9px] px-2 py-1 rounded border border-white/5">
                    {t.asignatura}
                  </span>
                ))}
                {est.temas.length === 0 && <span className="text-[10px] italic text-white/20">Sin solicitudes aún</span>}
              </div>
            </div>
            <div className="flex gap-2 pt-2">
              <Button className="flex-1 py-2 text-xs bg-amber-500 text-black hover:bg-amber-600" onClick={() => {
                if (!window.confirm(`¿Convertir a ${est.nombre} en alumno recurrente?`)) return;
                const updated = { ...est, tienePrueba: false, rol: 'alumno_recurrente' as const, esNuevo: false };
                setEstudiantes(prev => prev.map(e => e.id === est.id ? updated : e));
                databaseService.saveStudent(updated).catch(console.error);
              }}>Convertir a Cliente</Button>
              <Button variant="secondary" className="flex-1 py-2 text-xs">Agendar Llamada</Button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );

  const renderCRMHorario = () => {
    const semanasDisponibles = [...new Set(clasesPublicadas.map(c => c.semana))].sort().reverse();
    const semanaActiva = semanasDisponibles.includes(semanaAdmin) ? semanaAdmin : (semanasDisponibles[0] ?? semanaAdmin);
    const clasesEsteHorario = clasesPublicadas.filter(c => c.semana === semanaActiva && c.estado !== 'cancelada');
    const clasesDia = clasesEsteHorario.filter(c => c.slot.startsWith(diaHorarioAdmin + '-'));
    const clasesDiaOrdenadas = [...clasesDia].sort((a, b) => {
      const horaA = a.slot.split('-')[1] || '';
      const horaB = b.slot.split('-')[1] || '';
      return horaA.localeCompare(horaB);
    });

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap justify-between items-center gap-4">
          <h3 className="text-xl font-bold">Horario Semanal Consolidado</h3>
          <div className="flex gap-2 items-center flex-wrap">
            <select
              value={semanaActiva}
              onChange={e => setSemanaAdmin(e.target.value)}
              className="bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-brand-green/50"
            >
              {semanasDisponibles.map(s => (
                <option key={s} value={s} className="bg-brand-dark">Semana del {s}</option>
              ))}
            </select>
            <Button variant="secondary" onClick={exportarPNG} className="text-xs py-2"><ImageIcon size={14} /> PNG</Button>
            <Button variant="secondary" onClick={exportarExcel} className="text-xs py-2"><FileText size={14} /> Excel</Button>
          </div>
        </div>

        {/* Tabs por día */}
        <div className="flex gap-2 flex-wrap">
          {DIAS.map(dia => (
            <button
              key={dia}
              onClick={() => setDiaHorarioAdmin(dia)}
              className={cn(
                "px-5 py-2 rounded-xl text-sm font-bold transition-all",
                diaHorarioAdmin === dia
                  ? "bg-brand-green text-brand-dark"
                  : "bg-white/5 text-white/50 hover:bg-white/10 hover:text-white"
              )}
            >
              {dia}
            </button>
          ))}
        </div>

        {clasesEsteHorario.length === 0 ? (
          <Card className="p-12 text-center text-white/30 italic">
            No hay clases publicadas para esta semana.
          </Card>
        ) : clasesDiaOrdenadas.length === 0 ? (
          <Card className="p-12 text-center text-white/30 italic">
            No hay clases el {diaHorarioAdmin}.
          </Card>
        ) : (
          <div className="space-y-3">
            {clasesDiaOrdenadas.map((c, idx) => {
              const hora = c.slot.split('-')[1] || '';
              const ocupacion = c.reservas.length;
              const llena = ocupacion >= c.capacidadMax;
              return (
                <Card key={idx} className="flex flex-col md:flex-row md:items-center gap-4 p-4">
                  <div className="flex items-center gap-3 min-w-[80px]">
                    <span className="text-2xl font-black text-brand-green">{hora}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-white">{c.asignatura}</span>
                      {c.tema && <span className="text-xs text-white/40">· {c.tema}</span>}
                      {c.subtema && <span className="text-xs text-white/30">· {c.subtema}</span>}
                    </div>
                    <div className="text-sm text-white/40 mt-0.5">{c.profesor.nombre}</div>
                    <div className="flex flex-wrap gap-1 mt-2">
                      {c.reservas.map((r, ri) => (
                        <span key={ri} className="text-[10px] bg-white/10 px-2 py-0.5 rounded-full font-bold">{r.estudianteNombre}</span>
                      ))}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-2 shrink-0">
                    <span className={cn(
                      "text-xs font-bold px-2 py-1 rounded-full",
                      llena ? "bg-amber-500/20 text-amber-400" : "bg-brand-green/20 text-brand-green"
                    )}>
                      {ocupacion}/{c.capacidadMax} alumnos
                    </span>
                    {c.meetLink && (
                      <a href={c.meetLink} target="_blank" rel="noreferrer" className="text-xs text-brand-green underline">
                        Enlace Meet
                      </a>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const renderStudentDetail = () => {
    const est = estudiantes.find(e => e.id === selectedStudentId);
    if (!est) return (
      <Card className="p-12 text-center text-white/40 italic">
        Alumno no encontrado o no seleccionado.
      </Card>
    );

    const updateEstudiante = (updated: Partial<Estudiante>) => {
      setEstudiantes(prev => prev.map(e => e.id === est.id ? { ...e, ...updated } : e));
    };

    return (
      <div className="space-y-8">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div className="flex items-center gap-4">
            <Button variant="secondary" size="sm" onClick={() => setAdminTab('crm-clientes')}>
              <ChevronLeft size={16} /> Volver
            </Button>
            <div>
              <h2 className="text-2xl font-bold">{est.nombre}</h2>
              <p className="text-xs text-white/40 font-bold uppercase tracking-widest">Ficha de Cliente #{est.id}</p>
            </div>
          </div>
          <div className="flex gap-2">
            {est.telefono && (
              <Button variant="secondary" className="bg-green-500/10 border-green-500/20 text-green-400 hover:bg-green-500/20" onClick={() => {
                const msg = `Hola ${est.nombre}, te escribimos desde NotDumb 👋`;
                window.open(`https://wa.me/${est.telefono.replace(/\D/g, '')}?text=${encodeURIComponent(msg)}`, '_blank');
              }}>
                <MessageCircle size={16} /> Alumno
              </Button>
            )}
            {(est.tutorTelefono || (est.menorEdad && est.tutorNombre)) && (
              <Button variant="secondary" className="bg-blue-500/10 border-blue-500/20 text-blue-400 hover:bg-blue-500/20" onClick={() => {
                const msg = `Hola ${est.tutorNombre || 'tutor/a'}, le escribimos desde NotDumb sobre ${est.nombre} 👋`;
                window.open(`https://wa.me/${(est.tutorTelefono || '').replace(/\D/g, '')}?text=${encodeURIComponent(msg)}`, '_blank');
              }}>
                <MessageCircle size={16} /> Tutor
              </Button>
            )}
            <Button
              className="bg-brand-green text-brand-dark hover:bg-brand-green/90"
              onClick={async () => {
                await databaseService.saveStudent(est);
                setSavedStudentId(est.id);
                setTimeout(() => setSavedStudentId(null), 2500);
              }}
            >
              {savedStudentId === est.id ? <><CheckCircle2 size={16} /> Guardado</> : 'Guardar Cambios'}
            </Button>
          </div>
        </div>

        {/* Tabs de Navegación */}
        <div className="flex flex-wrap gap-2 border-b border-white/10 pb-4">
          {[
            { id: 'info', label: 'Información', icon: User },
            { id: 'reservas', label: 'Historial Clases', icon: Calendar },
            { id: 'solicitudes', label: 'Planificación', icon: ClipboardList },
            { id: 'membresia', label: 'Membresía', icon: CreditCard },
            { id: 'facturas', label: 'Facturas', icon: FileText },
            { id: 'notas', label: 'Notas y Archivos', icon: StickyNote },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setStudentDetailTab(tab.id as any)}
              className={cn(
                "flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all",
                studentDetailTab === tab.id 
                  ? "bg-brand-green text-brand-dark" 
                  : "bg-white/5 text-white/40 hover:bg-white/10 hover:text-white"
              )}
            >
              <tab.icon size={16} />
              {tab.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-8">
          {studentDetailTab === 'info' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="space-y-8">
                <Card className="space-y-6">
                  <h3 className="text-lg font-bold flex items-center gap-2">
                    <User className="text-brand-green" size={20} /> Datos del Alumno
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Input label="Nombre" value={est.nombre} onChange={(v) => updateEstudiante({ nombre: v })} />
                    <Input label="Apellidos" value={est.apellidos || ''} onChange={(v) => updateEstudiante({ apellidos: v })} />
                    <Input label="Email" value={est.email} onChange={(v) => updateEstudiante({ email: v })} />
                    <Input label="Teléfono" value={est.telefono} onChange={(v) => updateEstudiante({ telefono: v })} />
                    <div className="space-y-2">
                      <label className="text-sm font-medium text-white/60">Género</label>
                      <select 
                        className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white"
                        value={est.genero || ''}
                        onChange={(e) => updateEstudiante({ genero: e.target.value as any })}
                      >
                        <option value="">Seleccionar...</option>
                        <option value="masculino">Masculino</option>
                        <option value="femenino">Femenino</option>
                        <option value="otro">Otro</option>
                      </select>
                    </div>
                    <Input label="Cumpleaños" type="date" value={est.cumpleaños || ''} onChange={(v) => updateEstudiante({ cumpleaños: v })} />
                    <div className="space-y-2">
                      <label className="text-sm font-medium text-white/60">Curso</label>
                      <select 
                        className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white"
                        value={est.curso}
                        onChange={(e) => updateEstudiante({ curso: e.target.value })}
                      >
                        {CURSOS.map(c => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </div>
                    <Input label="Instituto" value={est.instituto || ''} onChange={(v) => updateEstudiante({ instituto: v })} />
                  </div>
                </Card>

                <Card className="space-y-6">
                  <h3 className="text-lg font-bold flex items-center gap-2">
                    <MapPin className="text-brand-green" size={20} /> Dirección y Ubicación
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="md:col-span-2">
                      <Input label="Calle y Número" value={est.direccion?.calle || ''} onChange={(v) => updateEstudiante({ direccion: { ...est.direccion!, calle: v } })} />
                    </div>
                    <Input label="Código Postal" value={est.direccion?.cp || ''} onChange={(v) => updateEstudiante({ direccion: { ...est.direccion!, cp: v } })} />
                    <Input label="Ciudad" value={est.direccion?.ciudad || est.ciudad || ''} onChange={(v) => updateEstudiante({ direccion: { ...est.direccion!, ciudad: v }, ciudad: v })} />
                    <Input label="Provincia" value={est.provincia || ''} onChange={(v) => updateEstudiante({ provincia: v })} />
                    <Input label="Comunidad Autónoma" value={est.comunidad || ''} onChange={(v) => updateEstudiante({ comunidad: v })} />
                  </div>
                </Card>
              </div>

              <div className="space-y-8">
                <Card className="space-y-6">
                  <div className="flex justify-between items-center">
                    <h3 className="text-lg font-bold flex items-center gap-2">
                      <Users2 className="text-brand-green" size={20} /> Tutores Legales
                    </h3>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input 
                        type="checkbox" 
                        checked={est.menorEdad}
                        onChange={(e) => updateEstudiante({ menorEdad: e.target.checked })}
                        className="accent-brand-green"
                      />
                      <span className="text-xs font-bold uppercase tracking-widest text-white/60">Menor de Edad</span>
                    </label>
                  </div>
                  <div className="space-y-4">
                    <Input label="Nombre Tutor" value={est.tutorNombre || ''} onChange={(v) => updateEstudiante({ tutorNombre: v })} />
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <Input label="Email Principal Tutor" value={est.tutorEmail || ''} onChange={(v) => updateEstudiante({ tutorEmail: v })} />
                      <Input label="Email Secundario Tutor" value={est.tutorEmail2 || ''} onChange={(v) => updateEstudiante({ tutorEmail2: v })} />
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <Input label="Teléfono Tutor" value={est.tutorTelefono || ''} onChange={(v) => updateEstudiante({ tutorTelefono: v })} />
                      <Input label="DNI Tutor" value={est.tutorDni || ''} onChange={(v) => updateEstudiante({ tutorDni: v })} />
                    </div>
                  </div>
                </Card>

                <Card className="space-y-6">
                  <h3 className="text-lg font-bold flex items-center gap-2">
                    <ShieldCheck className="text-brand-green" size={20} /> Estado de Cuenta
                  </h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-4 bg-white/5 rounded-2xl border border-white/10">
                      <p className="text-[10px] text-white/40 font-bold uppercase mb-1">Rol</p>
                      <p className="font-bold text-brand-green">{est.rol.replace('_', ' ')}</p>
                    </div>
                    <div className="p-4 bg-white/5 rounded-2xl border border-white/10">
                      <p className="text-[10px] text-white/40 font-bold uppercase mb-1">Registro</p>
                      <p className="font-bold">{new Date(est.fechaRegistro).toLocaleDateString()}</p>
                    </div>
                  </div>
                </Card>
              </div>
            </div>
          )}

          {studentDetailTab === 'reservas' && (() => {
            // Helper: derive ISO date from slot ("Martes-17:00") + semana (Monday ISO)
            const slotToDate = (slot: string, semana: string): string => {
              const offsets: Record<string, number> = { Lunes: 0, Martes: 1, 'Miércoles': 2, Jueves: 3, Viernes: 4 };
              const [dia] = slot.split('-');
              const offset = offsets[dia] ?? 0;
              const d = new Date(semana + 'T12:00:00Z');
              d.setUTCDate(d.getUTCDate() + offset);
              return d.toISOString().split('T')[0];
            };

            // Merge legacy est.reservas + new ReservaClase entries from clasesPublicadas
            const desdeClasesPublicadas = clasesPublicadas.flatMap(c =>
              c.reservas
                .filter(r => r.estudianteId === est.id)
                .map(r => ({
                  fecha: r.fechaClase ? r.fechaClase.slice(0, 10) : slotToDate(c.slot, c.semana),
                  hora: c.slot.split('-')[1] || '',
                  profesor: c.profesor.nombre,
                  asignatura: c.asignatura,
                  tema: c.subtema || c.tema || '',
                  estado: r.estado as string,
                  id: r.id,
                }))
            );
            const idsDesdePub = new Set(desdeClasesPublicadas.map(r => r.id));
            const desdeLegacy = (est.reservas || []).map(r => ({
              fecha: r.fecha,
              hora: r.hora,
              profesor: r.profesor,
              asignatura: r.asignatura,
              tema: '',
              estado: r.estado,
              id: r.id,
            })).filter(r => !idsDesdePub.has(r.id));

            const todasLasReservas = [...desdeClasesPublicadas, ...desdeLegacy]
              .sort((a, b) => b.fecha.localeCompare(a.fecha));
            const filtradas = todasLasReservas.filter(r => r.fecha.startsWith(bookingHistoryMonth));

            return (
              <Card className="space-y-6">
                <div className="flex justify-between items-center">
                  <h3 className="text-lg font-bold flex items-center gap-2">
                    <Calendar className="text-brand-green" size={20} /> Historial de Clases
                  </h3>
                  <input
                    type="month"
                    className="bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-sm outline-none focus:border-brand-green/50"
                    value={bookingHistoryMonth}
                    onChange={(e) => setBookingHistoryMonth(e.target.value)}
                  />
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-white/10">
                        <th className="p-4 text-[10px] font-black uppercase tracking-widest text-white/20">Fecha</th>
                        <th className="p-4 text-[10px] font-black uppercase tracking-widest text-white/20">Asignatura / Tema</th>
                        <th className="p-4 text-[10px] font-black uppercase tracking-widest text-white/20">Profesor</th>
                        <th className="p-4 text-[10px] font-black uppercase tracking-widest text-white/20">Estado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filtradas.map((res, i) => (
                        <tr key={i} className="border-b border-white/5">
                          <td className="p-4 text-sm whitespace-nowrap">
                            {new Date(res.fecha + 'T12:00:00').toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' })}
                            {res.hora && <span className="text-white/40 ml-1">{res.hora}</span>}
                          </td>
                          <td className="p-4 text-sm">
                            <span className="font-bold">{res.asignatura}</span>
                            {res.tema && <span className="text-white/40 text-xs ml-2">· {res.tema}</span>}
                          </td>
                          <td className="p-4 text-sm text-white/60">{res.profesor}</td>
                          <td className="p-4">
                            <span className={cn(
                              "text-[10px] px-2 py-0.5 rounded-full font-bold uppercase",
                              res.estado === 'asistida'   ? "bg-brand-green/20 text-brand-green" :
                              res.estado === 'ausente'    ? "bg-red-500/20 text-red-500" :
                              res.estado === 'cancelada'  ? "bg-white/10 text-white/40" :
                                                           "bg-amber-500/20 text-amber-500"
                            )}>
                              {res.estado === 'asistida'  ? 'Asistió' :
                               res.estado === 'ausente'   ? 'Falta' :
                               res.estado === 'cancelada' ? 'Cancelada' : 'Confirmada'}
                            </span>
                          </td>
                        </tr>
                      ))}
                      {filtradas.length === 0 && (
                        <tr>
                          <td colSpan={4} className="p-8 text-center text-white/20 italic">No hay clases para este mes</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
                <p className="text-xs text-white/20">Total este mes: {filtradas.length} clase{filtradas.length !== 1 ? 's' : ''}</p>
              </Card>
            );
          })()}

          {studentDetailTab === 'solicitudes' && (
            <Card className="space-y-6">
              <h3 className="text-lg font-bold flex items-center gap-2">
                <ClipboardList className="text-brand-green" size={20} /> Solicitudes en Planificador
              </h3>
              <div className="space-y-4">
                {(est.temas || []).map((t, i) => (
                  <div key={i} className="p-4 bg-white/5 rounded-2xl border border-white/10 space-y-3">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="font-bold text-brand-green">{t.asignatura}</p>
                        <p className="text-sm font-medium text-white/80">{t.tema}</p>
                        <p className="text-xs text-white/40 mt-0.5">Nivel: {t.nota}/10 · {t.horas}h solicitadas{t.urgente ? ' · ⚡ Urgente' : ''}</p>
                      </div>
                      {t.fechaExamen && (
                        <span className="text-[10px] bg-white/10 px-2 py-1 rounded font-bold uppercase shrink-0">
                          Examen: {new Date(t.fechaExamen).toLocaleDateString('es-ES')}
                        </span>
                      )}
                    </div>
                    {(t.subtemas || []).length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {(t.subtemas || []).map((st, j) => (
                          <span key={j} className="text-[10px] bg-brand-green/5 text-brand-green/60 px-2 py-0.5 rounded border border-brand-green/10">
                            {st}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
                {(est.temas || []).length === 0 && (
                  <div className="p-8 text-center text-white/20 italic">Sin solicitudes de planificación activas</div>
                )}
              </div>
            </Card>
          )}

          {studentDetailTab === 'membresia' && (
            <div className="space-y-8">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <Card className="space-y-6">
                <h3 className="text-lg font-bold flex items-center gap-2">
                  <CreditCard className="text-brand-green" size={20} /> Gestión de Créditos
                </h3>
                <div className="bg-white/5 p-8 rounded-3xl border border-white/10 text-center space-y-4">
                  <p className="text-sm text-white/40 font-bold uppercase tracking-widest">Créditos Disponibles</p>
                  <p className="text-6xl font-black text-brand-green">{est.creditos || 0}</p>
                  <div className="flex justify-center gap-4 pt-4">
                    <button 
                      onClick={() => updateEstudiante({ creditos: Math.max(0, (est.creditos || 0) - 1) })}
                      className="w-12 h-12 bg-red-500/10 text-red-500 rounded-full flex items-center justify-center hover:bg-red-500/20 transition-colors"
                    >
                      <Minus size={24} />
                    </button>
                    <button 
                      onClick={() => updateEstudiante({ creditos: (est.creditos || 0) + 1 })}
                      className="w-12 h-12 bg-brand-green/10 text-brand-green rounded-full flex items-center justify-center hover:bg-brand-green/20 transition-colors"
                    >
                      <Plus size={24} />
                    </button>
                  </div>
                </div>
              </Card>

              <Card className="space-y-6">
                <h3 className="text-lg font-bold flex items-center gap-2">
                  <ShoppingBag className="text-brand-green" size={20} /> Pack de Horas Actual
                </h3>
                {est.membresia ? (() => {
                  const fechaFinTs = est.membresia.fechaFin ? new Date(est.membresia.fechaFin).getTime() : NaN;
                  const diasRestantes = isNaN(fechaFinTs) ? 0 : Math.ceil((fechaFinTs - Date.now()) / (1000 * 60 * 60 * 24));
                  const urgente = diasRestantes <= 7;
                  const pronto  = diasRestantes <= 14 && diasRestantes > 7;
                  return (
                    <div className="space-y-4">
                      {/* Pack nombre + días restantes destacados */}
                      <div className={cn("p-4 rounded-2xl border flex justify-between items-center",
                        urgente ? "bg-red-500/10 border-red-500/20" :
                        pronto  ? "bg-amber-500/10 border-amber-500/20" :
                                  "bg-brand-green/10 border-brand-green/20"
                      )}>
                        <div>
                          <p className="text-[10px] text-white/40 font-bold uppercase mb-0.5">Pack activo</p>
                          <p className="text-lg font-black">{est.membresia.nombre}</p>
                          <p className="text-xs text-white/40">{est.membresia.precio}€ · {new Date(est.membresia.fechaInicio).toLocaleDateString()} – {new Date(est.membresia.fechaFin).toLocaleDateString()}</p>
                        </div>
                        <div className="text-right">
                          <p className={cn("text-3xl font-black",
                            urgente ? "text-red-400" : pronto ? "text-amber-400" : "text-brand-green"
                          )}>{diasRestantes}</p>
                          <p className="text-[10px] text-white/40">días restantes</p>
                          {urgente && <p className="text-[9px] text-red-400 font-bold uppercase mt-0.5">⚠ Vence pronto</p>}
                        </div>
                      </div>
                      <div className="p-4 bg-white/5 rounded-2xl border border-white/10 flex justify-between items-center">
                        <div>
                          <p className="text-[10px] text-white/20 font-bold uppercase mb-1">Estado</p>
                          <p className={cn("font-bold uppercase", est.estadoMembresia === 'activo' ? "text-brand-green" : "text-red-500")}>
                            {est.estadoMembresia === 'activo' ? 'Activo' : 'Inactivo'}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <Button variant="secondary" size="sm" onClick={() => updateEstudiante({ estadoMembresia: est.estadoMembresia === 'activo' ? 'inactivo' : 'activo' })}>
                            {est.estadoMembresia === 'activo' ? 'Pausar' : 'Activar'}
                          </Button>
                          <Button variant="secondary" size="sm" onClick={() => {
                            const nombre = prompt('Nombre del pack:', est.membresia?.nombre || '');
                            const fechaFin = prompt('Fecha fin (YYYY-MM-DD):', est.membresia?.fechaFin || new Date().toISOString().split('T')[0]);
                            if (nombre && fechaFin) updateEstudiante({ membresia: { ...est.membresia!, nombre, fechaFin } });
                          }}>Editar</Button>
                        </div>
                      </div>
                    </div>
                  );
                })() : (
                  <div className="p-8 text-center text-white/20 italic bg-white/5 rounded-2xl border border-white/10">
                    No tiene un pack de horas contratado actualmente
                  </div>
                )}
              </Card>
            </div>

            {/* Facturas del alumno — también visibles en este tab */}
            <Card className="space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="text-base font-bold flex items-center gap-2">
                  <FileText className="text-brand-green" size={18} /> Facturas
                </h3>
                <Button onClick={() => setShowAddFactura(true)} className="text-xs py-1.5 bg-brand-green text-brand-dark">
                  <Plus size={13} /> Nueva
                </Button>
              </div>
              {(est.facturas || []).length === 0 ? (
                <p className="text-white/20 italic text-sm text-center py-4">Sin facturas registradas</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-white/10">
                        <th className="pb-2 text-[10px] text-white/20 font-bold uppercase">Nº</th>
                        <th className="pb-2 text-[10px] text-white/20 font-bold uppercase">Fecha</th>
                        <th className="pb-2 text-[10px] text-white/20 font-bold uppercase">Pack</th>
                        <th className="pb-2 text-[10px] text-white/20 font-bold uppercase">Importe</th>
                        <th className="pb-2 text-[10px] text-white/20 font-bold uppercase">Estado</th>
                        <th className="pb-2 text-right"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {(est.facturas || []).map((fac, i) => (
                        <tr key={i} className="border-b border-white/5">
                          <td className="py-2 font-mono text-xs text-white/50">{fac.id}</td>
                          <td className="py-2">{new Date(fac.fecha).toLocaleDateString()}</td>
                          <td className="py-2 text-white/60 text-xs">{fac.descripcionPack || fac.metodoPago || '—'}</td>
                          <td className="py-2 font-bold text-brand-green">{fac.monto}€</td>
                          <td className="py-2">
                            <span className={cn("text-[9px] px-2 py-0.5 rounded-full font-bold uppercase",
                              fac.estado === 'pagada' ? "bg-brand-green/20 text-brand-green" :
                              fac.estado === 'no pagada' ? "bg-red-500/20 text-red-400" :
                              "bg-amber-500/20 text-amber-400"
                            )}>{fac.estado}</span>
                          </td>
                          <td className="py-2 text-right">
                            {fac.url ? (
                              <a href={fac.url} target="_blank" rel="noreferrer" className="text-white/30 hover:text-brand-green transition-colors"><Download size={14} /></a>
                            ) : <Download size={14} className="text-white/10" />}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </div>
          )}

          {studentDetailTab === 'facturas' && (
            <Card className="space-y-6">
              <div className="flex justify-between items-center">
                <h3 className="text-lg font-bold flex items-center gap-2">
                  <FileText className="text-brand-green" size={20} /> Facturas Asociadas
                </h3>
                <Button 
                  onClick={() => setShowAddFactura(true)}
                  className="bg-brand-green text-brand-dark hover:bg-brand-green/90 text-xs py-2"
                >
                  <Plus size={14} /> Nueva Factura
                </Button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/10">
                      <th className="p-4 text-[10px] font-black uppercase tracking-widest text-white/20">Nº Factura</th>
                      <th className="p-4 text-[10px] font-black uppercase tracking-widest text-white/20">Fecha</th>
                      <th className="p-4 text-[10px] font-black uppercase tracking-widest text-white/20">Precio</th>
                      <th className="p-4 text-[10px] font-black uppercase tracking-widest text-white/20">Método</th>
                      <th className="p-4 text-[10px] font-black uppercase tracking-widest text-white/20">Duración</th>
                      <th className="p-4 text-[10px] font-black uppercase tracking-widest text-white/20">Día Pago</th>
                      <th className="p-4 text-[10px] font-black uppercase tracking-widest text-white/20 text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(est.facturas || []).map((fac, i) => (
                      <tr key={i} className="border-b border-white/5">
                        <td className="p-4 text-sm font-bold">{fac.id}</td>
                        <td className="p-4 text-sm">{new Date(fac.fecha).toLocaleDateString()}</td>
                        <td className="p-4 text-sm font-bold text-brand-green">{fac.monto}€</td>
                        <td className="p-4 text-sm">{fac.metodoPago || 'Tarjeta'}</td>
                        <td className="p-4 text-sm">{fac.duracion || 'Mensual'}</td>
                        <td className="p-4 text-sm">{fac.diaPago || '01'}</td>
                        <td className="p-4 text-right">
                          {fac.url ? (
                            <a href={fac.url} target="_blank" rel="noopener noreferrer">
                              <Button variant="secondary" size="sm" className="p-2 h-8 w-8">
                                <Download size={14} />
                              </Button>
                            </a>
                          ) : (
                            <Button variant="secondary" size="sm" className="p-2 h-8 w-8 opacity-30 cursor-not-allowed" disabled>
                              <Download size={14} />
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                    {(est.facturas || []).length === 0 && (
                      <tr>
                        <td colSpan={7} className="p-8 text-center text-white/20 italic">No se han encontrado facturas asociadas</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Modal Nueva Factura */}
              {showAddFactura && (
                <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                  <Card className="max-w-md w-full space-y-6 relative">
                    <button 
                      onClick={() => setShowAddFactura(false)}
                      className="absolute top-4 right-4 text-white/40 hover:text-white"
                    >
                      <X size={24} />
                    </button>
                    <h2 className="text-2xl font-bold">Generar Nueva Factura</h2>
                    
                    <div className="space-y-4">
                      <Input 
                        label="Monto (€)" 
                        type="number" 
                        value={newFactura.monto.toString()} 
                        onChange={(v) => setNewFactura({...newFactura, monto: parseFloat(v)})} 
                      />
                      <div className="space-y-2">
                        <label className="text-sm font-medium text-white/60">Método de Pago</label>
                        <select 
                          className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white"
                          value={newFactura.metodoPago}
                          onChange={(e) => setNewFactura({...newFactura, metodoPago: e.target.value})}
                        >
                          <option value="Tarjeta">Tarjeta</option>
                          <option value="Transferencia">Transferencia</option>
                          <option value="Efectivo">Efectivo</option>
                          <option value="Domiciliación">Domiciliación</option>
                        </select>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <label className="text-sm font-medium text-white/60">Duración</label>
                          <select 
                            className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white"
                            value={newFactura.duracion}
                            onChange={(e) => setNewFactura({...newFactura, duracion: e.target.value})}
                          >
                            <option value="Mensual">Mensual</option>
                            <option value="Trimestral">Trimestral</option>
                            <option value="Anual">Anual</option>
                            <option value="Pack Horas">Pack Horas</option>
                          </select>
                        </div>
                        <Input 
                          label="Día Pago" 
                          value={newFactura.diaPago} 
                          onChange={(v) => setNewFactura({...newFactura, diaPago: v})} 
                        />
                      </div>
                    </div>

                    <div className="flex gap-4 pt-4">
                      <Button variant="secondary" className="flex-1" onClick={() => setShowAddFactura(false)}>Cancelar</Button>
                      <Button className="flex-1 bg-brand-green text-brand-dark" onClick={async () => {
                        const factura: Factura = {
                          id: await nextFacturaId(),
                          fecha: new Date().toISOString(),
                          monto: newFactura.monto,
                          url: '#',
                          estado: 'pagada',
                          metodoPago: newFactura.metodoPago,
                          duracion: newFactura.duracion,
                          diaPago: newFactura.diaPago
                        };
                        updateEstudiante({ facturas: [factura, ...(est.facturas || [])] });
                        setShowAddFactura(false);
                        setNewFactura({ monto: 0, metodoPago: 'Tarjeta', duracion: 'Mensual', diaPago: '01' });
                      }}>Generar Factura</Button>
                    </div>
                  </Card>
                </div>
              )}
            </Card>
          )}

          {studentDetailTab === 'notas' && (
            <div className="space-y-8">

            {/* ── Apuntes subidos por el alumno ─────────────────────────── */}
            {(() => {
              const temasConArchivos = est.temas.filter(t => t.archivos && t.archivos.length > 0);
              if (temasConArchivos.length === 0) return (
                <Card className="py-8 text-center text-white/20 italic text-sm">
                  Este alumno no ha subido apuntes todavía.
                </Card>
              );
              return (
                <Card className="space-y-5">
                  <h3 className="text-lg font-bold flex items-center gap-2">
                    <BookOpen className="text-brand-green" size={20} /> Apuntes del Alumno
                  </h3>
                  <div className="space-y-4">
                    {temasConArchivos.map((tema, ti) => (
                      <div key={ti} className="p-4 bg-white/5 rounded-2xl border border-white/10 space-y-3">
                        <div>
                          <p className="text-xs font-bold text-brand-green uppercase tracking-wider">{tema.asignatura}</p>
                          <p className="text-sm font-bold text-white/90">{tema.tema}</p>
                          {tema.subtemas.length > 0 && (
                            <p className="text-[10px] text-white/40">{tema.subtemas.join(', ')}</p>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {tema.archivos.map((path: string, fi: number) => (
                            <FileLink key={fi} path={path} index={fi} />
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              );
            })()}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <Card className="space-y-6">
                <h3 className="text-lg font-bold flex items-center gap-2">
                  <StickyNote className="text-brand-green" size={20} /> Notas Internas
                </h3>
                <div className="space-y-4">
                  <div className="flex gap-2">
                    <textarea 
                      id="nueva-nota"
                      placeholder="Escribe una nota interna..."
                      className="flex-1 bg-white/5 border border-white/10 rounded-xl p-3 text-sm outline-none focus:border-brand-green/50 min-h-[100px]"
                    />
                    <Button 
                      className="bg-brand-green text-brand-dark self-end h-12"
                      onClick={() => {
                        const el = document.getElementById('nueva-nota') as HTMLTextAreaElement;
                        if (!el.value) return;
                        const nuevaNota = {
                          id: Date.now().toString(),
                          fecha: new Date().toISOString(),
                          texto: el.value,
                          autor: 'Admin'
                        };
                        updateEstudiante({ notasInternas: [nuevaNota, ...(est.notasInternas || [])] });
                        el.value = '';
                      }}
                    >
                      Añadir
                    </Button>
                  </div>
                  <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2">
                    {(est.notasInternas || []).map((nota, i) => (
                      <div key={nota.id} className="p-4 bg-white/5 rounded-2xl border border-white/10 space-y-2">
                        <div className="flex justify-between items-center">
                          <span className="text-[10px] font-bold text-brand-green uppercase tracking-widest">{nota.autor}</span>
                          <span className="text-[10px] text-white/20">{new Date(nota.fecha).toLocaleString()}</span>
                        </div>
                        <p className="text-sm text-white/80">{nota.texto}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </Card>

              <Card className="space-y-6">
                <h3 className="text-lg font-bold flex items-center gap-2">
                  <FileText className="text-brand-green" size={20} /> Archivos Adjuntos
                </h3>
                <div className="space-y-4">
                  <div
                    className="border-2 border-dashed border-white/10 rounded-3xl p-8 text-center space-y-4 hover:border-brand-green/30 transition-colors cursor-pointer relative"
                    onClick={() => {
                      const input = document.createElement('input');
                      input.type = 'file';
                      input.multiple = true;
                      input.accept = 'image/*,.pdf,.doc,.docx';
                      input.onchange = async (e) => {
                        const files = Array.from((e.target as HTMLInputElement).files || []);
                        if (files.length === 0) return;
                        const nuevos = [...(est.archivosFicha || [])];
                        for (const file of files) {
                          try {
                            const data = await storageService.uploadNote(file, est.id.toString());
                            if (data) {
                              nuevos.unshift({
                                id: Date.now().toString(),
                                nombre: file.name,
                                url: data.path,
                                path: data.path,
                                fecha: new Date().toLocaleDateString('es-ES'),
                                tipo: file.type,
                              });
                            }
                          } catch (err) {
                            console.error('[Admin] Error subiendo archivo a Storage:', err);
                            alert('Error al subir el archivo. Verifica que el bucket student-notes esté configurado.');
                          }
                        }
                        updateEstudiante({ archivosFicha: nuevos });
                        databaseService.updateStudentArchivosFicha(est.id, nuevos).catch(console.error);
                      };
                      input.click();
                    }}
                  >
                    <Upload className="mx-auto text-white/20" size={32} />
                    <div>
                      <p className="font-bold">Subir archivos</p>
                      <p className="text-xs text-white/40">PDF, JPG, PNG, DOC (Max 10MB)</p>
                    </div>
                  </div>
                  <div className="space-y-2">
                    {(est.archivosFicha || []).map((file, i) => (
                      <div key={i} className="flex items-center justify-between p-3 bg-white/5 rounded-xl border border-white/5">
                        <div className="flex items-center gap-3">
                          <FileText size={16} className="text-white/40" />
                          <div>
                            <p className="text-sm font-medium">{file.nombre}</p>
                            <p className="text-[10px] text-white/20">{file.fecha}</p>
                          </div>
                        </div>
                        <Button variant="secondary" size="sm" className="p-2 h-8 w-8" onClick={async () => {
                          const path = file.path || file.url;
                          if (!path || path === '#') return;
                          const url = await storageService.getNoteUrl(path);
                          if (url) window.open(url, '_blank');
                        }}>
                          <Download size={14} />
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              </Card>
            </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderCRMTareas = () => {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <h3 className="text-xl font-bold">Tareas de Gestión</h3>
          <Button className="text-xs py-2"><Plus size={14} /> Nueva Tarea</Button>
        </div>
        <div className="grid grid-cols-1 gap-3">
          {tareasCRM.map(tarea => (
            <Card key={tarea.id} className="flex items-center justify-between py-4 hover:bg-white/5 transition-colors border-white/5">
              <div className="flex items-center gap-4">
                <div className={cn(
                  "w-2 h-2 rounded-full",
                  tarea.prioridad === 'alta' ? "bg-red-500" : tarea.prioridad === 'media' ? "bg-amber-500" : "bg-blue-500"
                )} />
                <div>
                  <p className={cn("font-bold", tarea.estado === 'completada' && "line-through text-white/20")}>{tarea.titulo}</p>
                  <p className="text-[10px] text-white/40 uppercase font-bold tracking-widest">{tarea.prioridad} prioridad • {tarea.estudianteNombre}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <button 
                  onClick={() => {
                    const updated = tareasCRM.map(t => t.id === tarea.id ? { ...t, estado: t.estado === 'completada' ? 'pendiente' : 'completada' } : t);
                    setTareasCRM(updated as TareaCRM[]);
                  }}
                  className={cn("transition-colors", tarea.estado === 'completada' ? "text-brand-green" : "text-white/20 hover:text-brand-green")}
                >
                  <CheckCircle2 size={20} />
                </button>
                <DeleteButton onDelete={() => setTareasCRM(prev => prev.filter(t => t.id !== tarea.id))} size={16} />
              </div>
            </Card>
          ))}
        </div>
      </div>
    );
  };

  const renderPlanificacion = () => (
    <div className="space-y-8">
      {/* Sub-tabs de Planificación */}
      <div className="flex gap-2 p-1 bg-white/5 rounded-xl border border-white/10 w-fit">
        {[
          { id: 'solicitudes', label: 'Solicitudes', icon: ClipboardList },
          { id: 'todas', label: 'Todas', icon: TableIcon },
          { id: 'planificacion', label: 'Planificador', icon: LayoutDashboard },
          { id: 'profesores', label: 'Disponibilidad Profesores', icon: Users2 },
          { id: 'exportar', label: 'Exportar', icon: Download },
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setPlanificadorTab(tab.id as any)}
            className={cn(
              "flex items-center gap-2 px-6 py-2.5 rounded-lg text-xs font-bold transition-all",
              planificadorTab === tab.id ? "bg-brand-green text-brand-dark shadow-lg" : "text-white/40 hover:text-white hover:bg-white/5"
            )}
          >
            <tab.icon size={14} />
            {tab.label}
          </button>
        ))}
      </div>

      {planificadorTab === 'todas' && (() => {
        const todasNecesidades: { estudiante: typeof estudiantes[0]; tema: typeof estudiantes[0]['temas'][0]; temaIdx: number }[] = [];
        estudiantes.forEach(est => {
          if (est.noNecesitaClase) return;
          est.temas.forEach((tema, idx) => {
            todasNecesidades.push({ estudiante: est, tema, temaIdx: idx });
          });
        });
        const filtered = todasNecesidades.filter(n =>
          n.estudiante.nombre.toLowerCase().includes(todasSearchTerm.toLowerCase()) ||
          n.estudiante.email.toLowerCase().includes(todasSearchTerm.toLowerCase())
        );
        return (
          <div className="space-y-4">
            {/* Header + search */}
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-bold text-white">Todas las solicitudes</h3>
                <p className="text-xs text-white/40">{filtered.length} solicitudes de {new Set(filtered.map(n => n.estudiante.id)).size} alumnos</p>
              </div>
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/30" />
                <input
                  type="text"
                  placeholder="Buscar alumno..."
                  value={todasSearchTerm}
                  onChange={e => setTodasSearchTerm(e.target.value)}
                  className="pl-9 pr-4 py-2 bg-white/5 border border-white/10 rounded-lg text-sm text-white placeholder-white/20 focus:outline-none focus:border-brand-green/50 w-64"
                />
              </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto rounded-xl border border-white/10">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/10 bg-white/5">
                    <th className="text-left px-4 py-3 text-[10px] font-bold text-white/40 uppercase tracking-wider">Alumno</th>
                    <th className="text-left px-4 py-3 text-[10px] font-bold text-white/40 uppercase tracking-wider">Curso</th>
                    <th className="text-left px-4 py-3 text-[10px] font-bold text-white/40 uppercase tracking-wider">Asignatura</th>
                    <th className="text-left px-4 py-3 text-[10px] font-bold text-white/40 uppercase tracking-wider">Tema</th>
                    <th className="text-left px-4 py-3 text-[10px] font-bold text-white/40 uppercase tracking-wider">Horas</th>
                    <th className="text-left px-4 py-3 text-[10px] font-bold text-white/40 uppercase tracking-wider">Apuntes</th>
                    <th className="text-left px-4 py-3 text-[10px] font-bold text-white/40 uppercase tracking-wider">Estado</th>
                    <th className="text-left px-4 py-3 text-[10px] font-bold text-white/40 uppercase tracking-wider">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-8 text-center text-white/30 text-sm">
                        {todasSearchTerm ? 'No hay resultados para esa búsqueda' : 'No hay solicitudes registradas'}
                      </td>
                    </tr>
                  ) : filtered.map((n, i) => {
                    const tieneApuntes = n.tema.archivos && n.tema.archivos.length > 0;
                    const sinApuntes = n.tema.sinApuntes;
                    return (
                      <tr key={`${n.estudiante.id}-${n.temaIdx}-${i}`} className="hover:bg-white/3 transition-colors">
                        {/* Alumno */}
                        <td className="px-4 py-3">
                          <div>
                            <p className="font-semibold text-white text-sm">{n.estudiante.nombre}</p>
                            <p className="text-xs text-white/30">{n.estudiante.email}</p>
                          </div>
                        </td>
                        {/* Curso */}
                        <td className="px-4 py-3">
                          <span className="text-xs text-white/60">{n.tema.curso || n.estudiante.curso}</span>
                        </td>
                        {/* Asignatura */}
                        <td className="px-4 py-3">
                          <span className="text-xs font-semibold text-brand-green">{n.tema.asignatura}</span>
                        </td>
                        {/* Tema */}
                        <td className="px-4 py-3">
                          <div>
                            <p className="text-xs text-white/80">{n.tema.tema}</p>
                            {n.tema.subtemas.length > 0 && (
                              <p className="text-[10px] text-white/30 mt-0.5">{n.tema.subtemas.slice(0, 2).join(', ')}{n.tema.subtemas.length > 2 ? ` +${n.tema.subtemas.length - 2}` : ''}</p>
                            )}
                          </div>
                        </td>
                        {/* Horas */}
                        <td className="px-4 py-3">
                          <span className="text-xs text-white/70">{n.tema.horas}h</span>
                        </td>
                        {/* Apuntes */}
                        <td className="px-4 py-3">
                          {tieneApuntes ? (
                            <div className="flex flex-col gap-1">
                              {(n.tema.archivos as string[]).map((path: string, fi: number) => (
                                <FileLink key={fi} path={path} index={fi} />
                              ))}
                            </div>
                          ) : sinApuntes ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-red-400 bg-red-400/10 px-2 py-1 rounded-full">
                              <FileQuestion size={10} />
                              Sin apuntes
                            </span>
                          ) : (
                            <span className="text-[10px] text-white/20">—</span>
                          )}
                        </td>
                        {/* Estado */}
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1">
                            {n.tema.urgente && (
                              <span className="text-[10px] font-bold text-orange-400 bg-orange-400/10 px-2 py-0.5 rounded-full">URGENTE</span>
                            )}
                            {n.tema.marcadoDudoso && (
                              <span className="text-[10px] font-bold text-yellow-400 bg-yellow-400/10 px-2 py-0.5 rounded-full">DUDOSO</span>
                            )}
                            {!n.tema.urgente && !n.tema.marcadoDudoso && (
                              <span className="text-[10px] text-white/20">Normal</span>
                            )}
                          </div>
                        </td>
                        {/* Acciones */}
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            {n.estudiante.telefono && (
                              <a
                                href={`https://wa.me/${n.estudiante.telefono.replace(/\D/g, '')}?text=${encodeURIComponent(`Hola ${n.estudiante.nombre}! Te escribimos desde NotDumb sobre tu solicitud de ${n.tema.asignatura}.`)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="p-1.5 rounded-lg bg-green-500/10 text-green-400 hover:bg-green-500/20 transition-colors"
                                title={`WhatsApp alumno (${n.estudiante.telefono})`}
                              >
                                <MessageCircle size={13} />
                              </a>
                            )}
                            {n.estudiante.menorEdad && n.estudiante.tutorTelefono && (
                              <a
                                href={`https://wa.me/${n.estudiante.tutorTelefono.replace(/\D/g, '')}?text=${encodeURIComponent(`Hola ${n.estudiante.tutorNombre || 'tutor/a'}! Somos NotDumb. Le escribimos sobre ${n.estudiante.nombre} y su solicitud de ${n.tema.asignatura}.`)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="p-1.5 rounded-lg bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 transition-colors"
                                title={`WhatsApp tutor (${n.estudiante.tutorTelefono})`}
                              >
                                <MessageCircle size={13} />
                              </a>
                            )}
                            <button
                              onClick={() => {
                                setSelectedStudentId(n.estudiante.id);
                                setAdminTab('ficha-alumno');
                                setStudentDetailTab('solicitudes');
                              }}
                              className="p-1.5 rounded-lg bg-white/5 text-white/40 hover:bg-white/10 hover:text-white transition-colors"
                              title="Ver ficha"
                            >
                              <User size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        );
      })()}

      {planificadorTab === 'solicitudes' && (
        <div className="space-y-8">
          {/* Contadores */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="bg-white/5 border-white/10 p-4">
              <p className="text-[10px] text-white/40 uppercase font-bold mb-1">Total Alumnos</p>
              <p className="text-2xl font-bold text-white">{estudiantes.length}</p>
            </Card>
            <Card className="bg-white/5 border-white/10 p-4">
              <p className="text-[10px] text-brand-green uppercase font-bold mb-1">Han solicitado</p>
              <p className="text-2xl font-bold text-brand-green">{estudiantes.filter(e => e.temas.length > 0 && !e.noNecesitaClase).length}</p>
            </Card>
            <Card className="bg-white/5 border-white/10 p-4">
              <p className="text-[10px] text-blue-400 uppercase font-bold mb-1">No necesitan</p>
              <p className="text-2xl font-bold text-blue-400">{estudiantes.filter(e => e.noNecesitaClase).length}</p>
            </Card>
            <Card className="bg-white/5 border-white/10 p-4">
              <p className="text-[10px] text-red-400 uppercase font-bold mb-1">Faltan por responder</p>
              <p className="text-2xl font-bold text-red-400">{estudiantes.filter(e => e.temas.length === 0 && !e.noNecesitaClase).length}</p>
            </Card>
          </div>

          {/* Cards de solicitudes por asignatura */}
          <div className="space-y-12">
            {Object.keys(TEMARIOS).map(asignatura => {
              const solicitudesAsignatura = estudiantes.flatMap(est =>
                est.temas.map((t, i) => ({ est, tema: t, index: i }))
                  .filter(item => item.tema.asignatura === asignatura && !item.est.noNecesitaClase)
              ).sort((a, b) => (b.tema.prioridad || 0) - (a.tema.prioridad || 0) || a.tema.tema.localeCompare(b.tema.tema));

              if (solicitudesAsignatura.length === 0) return null;
              const bach1 = solicitudesAsignatura.filter(s => s.est.curso === '1º Bachillerato');
              const bach2 = solicitudesAsignatura.filter(s => s.est.curso === '2º Bachillerato / Selectividad' || s.est.curso === '2º Bachillerato' || s.est.curso === 'Selectividad');

              return (
                <div key={asignatura} className="space-y-6">
                  <div className="flex items-center gap-4">
                    <div className="h-px flex-1 bg-white/10"></div>
                    <h3 className="text-xl font-bold text-brand-green px-4 py-1 bg-brand-green/10 rounded-full border border-brand-green/20">{asignatura}</h3>
                    <div className="h-px flex-1 bg-white/10"></div>
                  </div>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                    {[{ label: '1º Bachillerato', items: bach1 }, { label: '2º Bachillerato / Selectividad', items: bach2 }].map(({ label, items }) => (
                      <div key={label} className="space-y-4">
                        <div className="flex items-center justify-between mb-2">
                          <h4 className="text-xs font-bold text-white/40 uppercase tracking-widest">{label}</h4>
                          <span className="text-[10px] bg-white/5 px-2 py-0.5 rounded text-white/40">{items.length} solicitudes</span>
                        </div>
                        <div className="space-y-3">
                          {items.map(({ est, tema, index }) => {
                            const requestId = `planner-${est.id}-${index}`;
                            const isExpanded = expandedRequest === requestId;
                            return (
                              <Card key={requestId}
                                className={cn("relative group transition-all cursor-pointer hover:border-white/20",
                                  tema.urgente && "border-red-500/30 bg-red-500/5",
                                  tema.marcadoDudoso && "border-amber-500/30 bg-amber-500/5"
                                )}
                              >
                                <div className="flex justify-between items-start">
                                  <div className="space-y-1">
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <span className="font-bold text-sm">{est.nombre}</span>
                                      {tema.urgente && <span className="text-[8px] bg-red-500 text-white px-1.5 py-0.5 rounded-full font-bold">URGENTE</span>}
                                      {tema.marcadoDudoso && <span className="text-[8px] bg-amber-500 text-brand-dark px-1.5 py-0.5 rounded-full font-bold">DUDOSO</span>}
                                    </div>
                                    <p className="text-xs font-medium text-white/90">{tema.tema}</p>
                                    <p className="text-[10px] text-white/40 line-clamp-1">{tema.subtemas.join(', ')}</p>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <p className="font-bold text-brand-green text-sm mr-2">{tema.horas}h</p>
                                    <Button variant="secondary" className="p-1 h-8 w-8" onClick={() => setExpandedRequest(isExpanded ? null : requestId)}>
                                      <ChevronRight size={14} className={cn("transition-transform", isExpanded ? "rotate-90" : "")} />
                                    </Button>
                                  </div>
                                </div>
                                {isExpanded && (
                                  <div className="mt-4 pt-4 border-t border-white/5 space-y-3">
                                    <div className="grid grid-cols-2 gap-4 text-[10px]">
                                      <div><p className="text-white/40 uppercase font-bold mb-1">Tipos:</p><p className="text-white/80">{tema.tiposClase.join(', ')}</p></div>
                                      {tema.fechaExamen && <div><p className="text-white/40 uppercase font-bold mb-1">Examen:</p><p className="text-red-400 font-bold">{tema.fechaExamen}</p></div>}
                                    </div>
                                    <div>
                                      <p className="text-white/40 uppercase font-bold mb-2 text-[10px]">Disponibilidad:</p>
                                      <div className="grid grid-cols-5 gap-0.5">
                                        {DIAS.map(dia => (
                                          <div key={dia} className="space-y-0.5">
                                            <p className="text-[8px] text-center text-white/20 uppercase font-bold">{dia.slice(0, 2)}</p>
                                            {HORAS.map(hora => {
                                              const slot = `${dia}-${hora}`;
                                              return <div key={slot} className={cn("h-1.5 rounded-[1px]", est.disponibilidad.includes(slot) ? "bg-brand-green/40" : "bg-white/5")} />;
                                            })}
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                    {tema.comentarios && <p className="bg-white/5 p-2 rounded-lg italic text-[10px] text-white/60">"{tema.comentarios}"</p>}
                                    <div className="flex justify-between items-center pt-1">
                                      <p className="text-[10px] text-white/40">{est.email} · {est.telefono}</p>
                                      <DeleteButton onDelete={() => eliminarSolicitud(est.id, index)} size={12} className="h-7 w-7 p-0" />
                                    </div>
                                  </div>
                                )}
                              </Card>
                            );
                          })}
                          {items.length === 0 && <div className="py-6 text-center text-white/10 italic text-xs border border-dashed border-white/10 rounded-2xl">Sin solicitudes</div>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
            {estudiantes.filter(e => e.temas.length > 0 && !e.noNecesitaClase).length === 0 && (
              <div className="py-16 text-center text-white/20 italic">No hay solicitudes activas esta semana.</div>
            )}
          </div>
        </div>
      )}

      {planificadorTab === 'profesores' && (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="text-xl font-bold">Disponibilidad de Profesores para Planificación</h3>
              <p className="text-sm text-white/40">Marca los profesores que estarán disponibles para esta sesión de planificación.</p>
            </div>
            <Button onClick={() => setShowAddProfesor(true)} className="flex items-center gap-2">
              <UserPlus size={18} /> Añadir Profesor
            </Button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {profesores.map(prof => (
              <Card 
                key={prof.id} 
                className={cn(
                  "transition-all border-2",
                  prof.activo ? "border-brand-green/50 bg-brand-green/5" : "border-white/5 bg-white/5 opacity-60"
                )}
              >
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3 cursor-pointer" onClick={() => {
                    setSelectedProfesorId(prof.id);
                    setAdminTab('equipo');
                    setProfesorDetailTab('info');
                  }}>
                    <div className="w-10 h-10 bg-brand-green/20 rounded-full flex items-center justify-center text-brand-green font-bold">
                      {prof.nombre[0]}
                    </div>
                    <div>
                      <p className="font-bold hover:text-brand-green transition-colors">{prof.nombre} {prof.apellidos}</p>
                      <p className="text-[10px] text-white/40 uppercase font-bold">{prof.materias.join(', ')}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      className="text-red-400/40 hover:text-red-400 transition-colors p-1"
                      title="Eliminar profesor"
                      onClick={() => eliminarProfesor(prof.id)}
                    >
                      <Trash2 size={14} />
                    </button>
                    <div
                      className={cn(
                        "w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all cursor-pointer",
                        prof.activo ? "bg-brand-green border-brand-green" : "border-white/20"
                      )}
                      onClick={() => {
                        const updated = { ...prof, activo: !prof.activo };
                        setProfesores(prev => prev.map(p => p.id === prof.id ? updated : p));
                      }}
                    >
                      {prof.activo && <CheckCircle2 size={14} className="text-brand-dark" />}
                    </div>
                  </div>
                </div>
                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <p className="text-[10px] text-white/40 uppercase font-bold tracking-widest">Disponibilidad Semanal</p>
                    <button 
                      onClick={() => {
                        setSelectedProfesorId(prof.id);
                        setAdminTab('equipo');
                        setProfesorDetailTab('disponibilidad');
                      }}
                      className="text-[10px] text-brand-green hover:underline font-bold uppercase"
                    >
                      Editar Horas
                    </button>
                  </div>
                  <div className="flex gap-1">
                    {DIAS.map(d => {
                      const hasHours = prof.disponibilidad.some(s => s.startsWith(d));
                      return (
                        <div 
                          key={d} 
                          className={cn(
                            "flex-1 h-1.5 rounded-full",
                            hasHours ? "bg-brand-green" : "bg-white/10"
                          )}
                          title={d}
                        />
                      );
                    })}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {planificadorTab === 'exportar' && (
        <div className="space-y-6">
          <h3 className="text-xl font-bold">Exportar Planificación</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card className="flex flex-col items-center justify-center p-12 space-y-6 hover:bg-white/5 transition-colors cursor-pointer group" onClick={exportarPNG}>
              <div className="w-20 h-20 bg-brand-green/10 rounded-3xl flex items-center justify-center text-brand-green group-hover:scale-110 transition-transform">
                <ImageIcon size={40} />
              </div>
              <div className="text-center">
                <h4 className="text-xl font-bold">Imagen PNG</h4>
                <p className="text-white/40 text-sm">Descarga el horario visual como imagen de alta calidad.</p>
              </div>
              <Button className="w-full">Descargar PNG</Button>
            </Card>

            <Card className="flex flex-col items-center justify-center p-12 space-y-6 hover:bg-white/5 transition-colors cursor-pointer group" onClick={exportarExcel}>
              <div className="w-20 h-20 bg-blue-500/10 rounded-3xl flex items-center justify-center text-blue-500 group-hover:scale-110 transition-transform">
                <FileSpreadsheet size={40} />
              </div>
              <div className="text-center">
                <h4 className="text-xl font-bold">Documento Excel</h4>
                <p className="text-white/40 text-sm">Exporta todos los datos de las clases a una hoja de cálculo.</p>
              </div>
              <Button className="w-full bg-blue-600 hover:bg-blue-700">Descargar Excel</Button>
            </Card>
          </div>
        </div>
      )}

      {planificadorTab === 'planificacion' && (
        <div className="space-y-8">
          <div className="flex flex-wrap gap-4 items-center justify-between">
            <div className="flex gap-4">
              <Button onClick={generarPlanificacion}>🚀 Generar Planificación Automática</Button>
              <Button variant="danger" onClick={() => { setClasesPlanificadas([]); setOpcionesPlanificacion([]); }}>🗑️ Limpiar</Button>
            </div>

            {opcionesPlanificacion.length > 0 && (
              <div className="flex flex-wrap items-center gap-6">
                <div className="flex items-center gap-2 bg-white/5 p-1 rounded-xl border border-white/10">
                  <span className="text-xs text-white/40 px-3">Opciones:</span>
                  {opcionesPlanificacion.map((_, idx) => (
                    <button key={idx} onClick={() => { setOpcionActual(idx); setClasesPlanificadas(opcionesPlanificacion[idx]); setEstudiantesNoAsignados(calcularNoAsignados(opcionesPlanificacion[idx])); }}
                      className={cn("px-4 py-1.5 rounded-lg text-sm font-bold transition-all", opcionActual === idx ? "bg-brand-green text-brand-dark" : "text-white/40 hover:text-white")}
                    >
                      {idx + 1}
                    </button>
                  ))}
                </div>
                <div className="flex gap-4">
                  <div className="bg-white/5 px-4 py-2 rounded-xl border border-white/10 flex items-center gap-2">
                    <Users size={16} className="text-brand-green" />
                    <span className="text-xs font-bold">Grupales: {clasesPlanificadas.filter(c => c.estudiantes.length > 1).length}</span>
                  </div>
                  <div className="bg-white/5 px-4 py-2 rounded-xl border border-white/10 flex items-center gap-2">
                    <User size={16} className="text-blue-400" />
                    <span className="text-xs font-bold">Individuales: {clasesPlanificadas.filter(c => c.estudiantes.length === 1).length}</span>
                  </div>
                </div>
              </div>
            )}

            {clasesPlanificadas.length > 0 && (
              <Button onClick={() => setShowConfirmGHL(true)} className="bg-blue-600 hover:bg-blue-700 text-white shadow-blue-500/20">
                <CheckCircle2 size={18} /> Confirmar y Publicar Horario
              </Button>
            )}
          </div>

          {clasesPlanificadas.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <Card className="bg-brand-green/10 border-brand-green/20">
                <p className="text-white/40 text-xs uppercase font-bold tracking-wider">Clases Asignadas</p>
                <p className="text-3xl font-bold text-brand-green">{clasesPlanificadas.length}</p>
              </Card>
              <Card className="bg-red-500/10 border-red-500/20">
                <p className="text-white/40 text-xs uppercase font-bold tracking-wider">Horas No Asignadas</p>
                <p className="text-3xl font-bold text-red-500">{estudiantesNoAsignados.reduce((acc, curr) => acc + curr.horasSolicitadas, 0)}h</p>
              </Card>
              <Card className="bg-white/5 border-white/10">
                <p className="text-white/40 text-xs uppercase font-bold tracking-wider">Alumnos con Pendientes</p>
                <p className="text-3xl font-bold text-white">{new Set(estudiantesNoAsignados.map(e => e.estudiante.id)).size}</p>
              </Card>
              <Card className="bg-white/5 border-white/10">
                <p className="text-white/40 text-xs uppercase font-bold tracking-wider">Eficiencia</p>
                <p className="text-3xl font-bold text-white">
                  {Math.round((clasesPlanificadas.length / (clasesPlanificadas.length + estudiantesNoAsignados.reduce((acc, curr) => acc + curr.horasSolicitadas, 0))) * 100)}%
                </p>
              </Card>
            </div>
          )}

          {selectingClassForUnassigned !== null && (
            <div className="bg-amber-500 text-brand-dark p-4 rounded-2xl flex items-center justify-between animate-pulse shadow-lg shadow-amber-500/20">
              <div className="flex items-center gap-3 font-bold">
                <Layers size={24} />
                <span>Selecciona una clase en el horario para añadir a {estudiantesNoAsignados[selectingClassForUnassigned]?.estudiante.nombre}</span>
              </div>
              <Button variant="secondary" className="bg-brand-dark/20 border-brand-dark/20 text-brand-dark hover:bg-brand-dark/30 font-bold" onClick={() => setSelectingClassForUnassigned(null)}>
                Cancelar
              </Button>
            </div>
          )}

          {estudiantesNoAsignados.length > 0 && (
            <Card className="border-red-500/30 bg-red-500/5">
              <div className="flex items-center gap-2 mb-4 text-red-500">
                <AlertCircle size={20} />
                <h3 className="font-bold text-lg">Solicitudes No Asignadas (Requieren Atención)</h3>
              </div>
              <div className="space-y-3">
                {estudiantesNoAsignados.map((na, idx) => (
                  <div key={idx} draggable onDragStart={(e) => { e.dataTransfer.setData("unassignedIndex", idx.toString()); }}
                    className="flex flex-col md:flex-row md:items-center justify-between p-3 bg-white/5 rounded-xl border border-white/10 gap-4 cursor-move active:scale-[0.98] transition-transform"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-white/40"><User size={20} /></div>
                      <div>
                        <p className="font-bold">{na.estudiante.nombre} <span className="text-xs text-white/40 font-normal">({na.estudiante.curso})</span></p>
                        <p className="text-xs text-brand-green">{na.asignatura}: {na.tema}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-6">
                      <div className="text-right">
                        <p className="text-xs text-white/40 uppercase font-bold">Pendiente</p>
                        <p className="font-bold text-red-500">{na.horasSolicitadas}h</p>
                      </div>
                      <div className="bg-red-500/10 text-red-500 px-3 py-1 rounded-lg text-[10px] font-bold border border-red-500/20 max-w-[200px]">{na.razon}</div>
                      <div className="flex gap-2">
                        <Button variant="secondary" className="p-2 h-10 w-10 border-brand-green/30 text-brand-green hover:bg-brand-green/10"
                          onClick={() => setShowAddClaseManual({ slot: '', prefill: { estudiante: na.estudiante, asignatura: na.asignatura, curso: na.estudiante.curso, tema: na.tema, unassignedIndex: idx } })}
                          title="Asignar Manualmente (Nueva Clase)"
                        ><Plus size={18} /></Button>
                        <Button variant="secondary"
                          className={cn("p-2 h-10 w-10 border-amber-500/30 text-amber-500 hover:bg-amber-500/10", selectingClassForUnassigned === idx && "bg-amber-500 text-brand-dark")}
                          onClick={() => setSelectingClassForUnassigned(selectingClassForUnassigned === idx ? null : idx)}
                          title="Añadir a Clase Existente"
                        ><Layers size={18} /></Button>
                        <Button variant="secondary" className="p-2 h-10 w-10"
                          onClick={() => { setAdminTab('solicitudes'); setExpandedRequest(`${na.estudiante.id}-${na.estudiante.temas.findIndex(t => t.tema === na.tema)}`); }}
                          title="Ver Solicitud Completa"
                        ><ChevronRight size={18} /></Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {clasesPlanificadas.length > 0 && (
            <div id="horario-grid" className="grid grid-cols-6 gap-2 bg-brand-dark p-4 rounded-2xl overflow-x-auto">
              <div className="bg-white/5 p-4 rounded-xl flex items-center justify-center font-bold text-white/20 min-w-[80px]">Hora</div>
              {DIAS.map(d => <div key={d} className="bg-white/5 p-4 rounded-xl text-center font-bold text-brand-green min-w-[150px]">{d}</div>)}
              {HORAS.map(hora => (
                <React.Fragment key={hora}>
                  <div className="bg-white/5 p-4 rounded-xl flex items-center justify-center font-bold text-white/40">{hora}</div>
                  {DIAS.map(dia => {
                    const slot = `${dia}-${hora}`;
                    const clases = clasesPlanificadas.filter(c => c.slot === slot);
                    return (
                      <div key={slot}
                        className="min-h-[120px] p-2 bg-white/5 rounded-xl border border-white/5 space-y-2 relative group cursor-pointer hover:bg-white/10 transition-colors"
                        onClick={() => !clases.length && setShowAddClaseManual({ slot })}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => {
                          e.preventDefault();
                          const claseData = e.dataTransfer.getData("claseIndex");
                          const unassignedData = e.dataTransfer.getData("unassignedIndex");
                          if (claseData) {
                            const oldIndex = parseInt(claseData);
                            const updatedClases = [...clasesPlanificadas];
                            updatedClases[oldIndex] = { ...updatedClases[oldIndex], slot };
                            setClasesPlanificadas(updatedClases);
                          } else if (unassignedData) {
                            const idx = parseInt(unassignedData);
                            const na = estudiantesNoAsignados[idx];
                            setShowAddClaseManual({ slot, prefill: { estudiante: na.estudiante, asignatura: na.asignatura, curso: na.estudiante.curso, tema: na.tema, unassignedIndex: idx } });
                          }
                        }}
                      >
                        {clases.map((c, idx) => {
                          const globalIndex = clasesPlanificadas.indexOf(c);
                          return (
                            <div key={idx} draggable
                              onDragStart={(e) => { e.dataTransfer.setData("claseIndex", globalIndex.toString()); }}
                              onDragOver={(e) => { if (e.dataTransfer.types.includes("unassignedIndex")) { e.preventDefault(); e.stopPropagation(); } }}
                              onDrop={(e) => {
                                const unassignedData = e.dataTransfer.getData("unassignedIndex");
                                if (unassignedData) {
                                  e.preventDefault(); e.stopPropagation();
                                  const idx2 = parseInt(unassignedData);
                                  const na = estudiantesNoAsignados[idx2];
                                  const updatedClases = [...clasesPlanificadas];
                                  updatedClases[globalIndex] = { ...updatedClases[globalIndex], estudiantes: [...updatedClases[globalIndex].estudiantes, na.estudiante], nombresAlumnos: [...updatedClases[globalIndex].nombresAlumnos, na.estudiante.nombre], esIndividual: false, capacidad: updatedClases[globalIndex].estudiantes.length + 1 };
                                  setClasesPlanificadas(updatedClases);
                                  setEstudiantesNoAsignados(prev => prev.filter((_, i) => i !== idx2));
                                }
                              }}
                              className={cn("p-2 rounded-lg text-[10px] font-bold leading-tight relative cursor-move active:scale-95 transition-transform", c.esIndividual ? "bg-amber-500 text-black" : "bg-brand-green text-brand-dark", c.urgente && "ring-2 ring-red-500", selectingClassForUnassigned !== null && "ring-2 ring-white animate-pulse cursor-pointer")}
                              onClick={(e) => {
                                e.stopPropagation();
                                if (selectingClassForUnassigned !== null) {
                                  const naIdx = selectingClassForUnassigned;
                                  const na = estudiantesNoAsignados[naIdx];
                                  const updatedClases = [...clasesPlanificadas];
                                  updatedClases[globalIndex] = { ...updatedClases[globalIndex], estudiantes: [...updatedClases[globalIndex].estudiantes, na.estudiante], nombresAlumnos: [...updatedClases[globalIndex].nombresAlumnos, na.estudiante.nombre], esIndividual: false, capacidad: updatedClases[globalIndex].estudiantes.length + 1 };
                                  setClasesPlanificadas(updatedClases);
                                  setEstudiantesNoAsignados(prev => prev.filter((_, i) => i !== naIdx));
                                  setSelectingClassForUnassigned(null);
                                  return;
                                }
                                setSelectedClase({ clase: c, index: globalIndex });
                              }}
                            >
                              <button onClick={(e) => { e.stopPropagation(); eliminarClasePlanificada(globalIndex); }} className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                                <Plus size={10} className="rotate-45" />
                              </button>
                              <div className="flex justify-between"><span>{c.asignatura}</span><span>{c.capacidad}👥</span></div>
                              <div className="opacity-70 truncate">{c.subtema}</div>
                              <div className="mt-1 text-[8px] opacity-50">👨‍🏫 {c.profesor.nombre}</div>
                              <div className="mt-1 text-[7px] truncate opacity-60">👤 {c.nombresAlumnos.join(', ')}</div>
                              {c.esPrueba && <div className="mt-1 bg-white/20 text-[7px] px-1 py-0.5 rounded text-center uppercase tracking-tighter">Prueba</div>}
                            </div>
                          );
                        })}
                        {!clases.length && (
                          <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                            <Plus size={24} className="text-white/20" />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </React.Fragment>
              ))}
            </div>
          )}

          {/* Modal Detalle Clase */}
          {selectedClase && (
            <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-[60] p-4">
              <Card className="max-w-md w-full space-y-6 relative">
                <button onClick={() => setSelectedClase(null)} className="absolute top-4 right-4 text-white/40 hover:text-white">
                  <Plus size={24} className="rotate-45" />
                </button>
                <div className="space-y-1">
                  <h3 className="text-2xl font-bold text-brand-green">{selectedClase.clase.asignatura}</h3>
                  <p className="text-white/60">{selectedClase.clase.tema} - {selectedClase.clase.subtema}</p>
                  <p className="text-xs text-white/40 uppercase font-bold">{selectedClase.clase.slot}</p>
                </div>
                <div className="space-y-4">
                  <div className="bg-white/5 p-4 rounded-xl border border-white/10">
                    <p className="text-[10px] text-white/40 uppercase font-bold mb-2">Profesor</p>
                    <p className="font-bold">{selectedClase.clase.profesor.nombre}</p>
                  </div>
                  <div className="bg-white/5 p-4 rounded-xl border border-white/10">
                    <p className="text-[10px] text-white/40 uppercase font-bold mb-2">Alumnos ({selectedClase.clase.estudiantes.length})</p>
                    <div className="space-y-2">
                      {selectedClase.clase.estudiantes.map((est, i) => (
                        <div key={i} className="flex justify-between items-center text-sm">
                          <span>{est.nombre} <span className="text-[10px] text-white/40">({est.curso})</span></span>
                        </div>
                      ))}
                    </div>
                  </div>
                  {selectedClase.clase.comentarios && selectedClase.clase.comentarios.length > 0 && (
                    <div className="bg-white/5 p-4 rounded-xl border border-white/10">
                      <p className="text-[10px] text-white/40 uppercase font-bold mb-2">Comentarios</p>
                      <div className="space-y-1">{selectedClase.clase.comentarios.map((c, i) => <p key={i} className="text-xs italic text-white/60">"{c}"</p>)}</div>
                    </div>
                  )}
                  {selectedClase.clase.archivos && selectedClase.clase.archivos.length > 0 && (
                    <div className="bg-white/5 p-4 rounded-xl border border-white/10">
                      <p className="text-[10px] text-white/40 uppercase font-bold mb-2">Apuntes y Ejercicios</p>
                      <div className="flex flex-wrap gap-2">
                        {selectedClase.clase.archivos.map((path: string, i: number) => <FileLink key={i} path={path} index={i} />)}
                      </div>
                    </div>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Button variant="danger" className="w-full" onClick={() => { setShowConfirmDeleteClase(selectedClase.index); }}>Eliminar Clase</Button>
                  <Button variant="secondary" className="w-full" onClick={() => setSelectedClase(null)}>Cerrar</Button>
                </div>
              </Card>
            </div>
          )}

          <ConfirmationModal
            isOpen={showConfirmGHL}
            onClose={() => setShowConfirmGHL(false)}
            onConfirm={confirmarHorario}
            title="Confirmar Horario"
            message="¿Estás seguro de que quieres confirmar este horario y publicarlo?"
            confirmText="Confirmar y Publicar"
          />

          <ConfirmationModal
            isOpen={showConfirmDeleteClase !== null}
            onClose={() => setShowConfirmDeleteClase(null)}
            onConfirm={() => { if (showConfirmDeleteClase !== null) { eliminarClasePlanificada(showConfirmDeleteClase); setSelectedClase(null); } }}
            title="Eliminar Clase"
            message="¿Estás seguro de que quieres eliminar esta clase del horario?"
            confirmText="Eliminar"
            variant="danger"
          />
        </div>
      )}
    </div>
  );

  const renderProfesorDetail = () => {
    const prof = profesores.find(p => p.id === selectedProfesorId);
    if (!prof) return null;

    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <button 
            onClick={() => setSelectedProfesorId(null)}
            className="flex items-center gap-2 text-white/40 hover:text-white transition-colors"
          >
            <ChevronLeft size={20} /> Volver al listado
          </button>
          <div className="flex gap-3">
            <Button variant="secondary" size="sm"><MessageSquare size={16} /> Mensaje Privado</Button>
            <Button variant="secondary" size="sm"><FileText size={16} /> Ver Contrato</Button>
            <Button size="sm" className={prof.activo ? "bg-red-500/20 text-red-500 border border-red-500/20" : "bg-brand-green/20 text-brand-green border border-brand-green/20"}>
              {prof.activo ? 'Desactivar' : 'Activar'}
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column: Info Card */}
          <div className="space-y-6">
            <Card className="text-center">
              <div className="w-24 h-24 mx-auto rounded-full bg-brand-green/20 flex items-center justify-center text-brand-green font-bold text-4xl mb-4">
                {prof.nombre[0]}
              </div>
              <h3 className="text-2xl font-black">{prof.nombre} {prof.apellidos}</h3>
              <p className="text-white/40 text-sm">Profesor desde {new Date(prof.fechaInicio).toLocaleDateString()}</p>
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                {prof.materias.map(m => (
                  <span key={m} className="px-3 py-1 bg-white/5 rounded-full text-xs font-bold text-brand-green border border-brand-green/20">{m}</span>
                ))}
              </div>
            </Card>

            <Card className="space-y-4">
              <h4 className="font-bold border-b border-white/5 pb-2">Datos Personales</h4>
              <div className="space-y-3 text-sm">
                <div className="flex justify-between"><span className="text-white/40">Email:</span> <span>{prof.email}</span></div>
                <div className="flex justify-between"><span className="text-white/40">Teléfono:</span> <span>{prof.telefono}</span></div>
                <div className="flex justify-between"><span className="text-white/40">Sexo:</span> <span>{prof.sexo}</span></div>
                <div className="flex justify-between"><span className="text-white/40">Cumpleaños:</span> <span>{prof.cumpleaños}</span></div>
                <div className="flex justify-between"><span className="text-white/40">Idiomas:</span> <span>{prof.idiomas?.join(', ')}</span></div>
              </div>
            </Card>

            <Card className="space-y-4">
              <h4 className="font-bold border-b border-white/5 pb-2">Dirección</h4>
              <div className="space-y-3 text-sm">
                <p className="text-white/60">{prof.direccion?.calle}</p>
                <p className="text-white/60">{prof.direccion?.cp} {prof.direccion?.ciudad}</p>
                <p className="text-white/60">{prof.direccion?.pais}</p>
              </div>
            </Card>

            <Card className="space-y-4">
              <h4 className="font-bold border-b border-white/5 pb-2">Datos Bancarios</h4>
              <div className="space-y-3 text-sm">
                <div className="flex justify-between"><span className="text-white/40">IBAN:</span> <span className="font-mono text-xs">{prof.detallesBancarios?.iban}</span></div>
                <div className="flex justify-between"><span className="text-white/40">BIC:</span> <span className="font-mono text-xs">{prof.detallesBancarios?.bic}</span></div>
                <div className="flex justify-between"><span className="text-white/40">Titular:</span> <span>{prof.detallesBancarios?.titular}</span></div>
                <div className="flex justify-between"><span className="text-white/40">Residencia:</span> <span>{prof.detallesBancarios?.residencia}</span></div>
              </div>
            </Card>
          </div>

          {/* Right Column: Tabs and Content */}
          <div className="lg:col-span-2 space-y-6">
            <div className="flex gap-2 p-1 bg-white/5 rounded-xl border border-white/10">
              {[
                { id: 'info', label: 'Resumen', icon: Info },
                { id: 'clases', label: 'Clases', icon: Calendar },
                { id: 'disponibilidad', label: 'Disponibilidad', icon: Clock },
                { id: 'facturas', label: 'Facturas', icon: CreditCard },
              ].map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setProfesorDetailTab(tab.id as any)}
                  className={cn(
                    "flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-xs font-bold transition-all",
                    profesorDetailTab === tab.id ? "bg-brand-green text-brand-dark shadow-lg" : "text-white/40 hover:text-white hover:bg-white/5"
                  )}
                >
                  <tab.icon size={14} />
                  {tab.label}
                </button>
              ))}
            </div>

            {profesorDetailTab === 'info' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card className="bg-brand-green/5 border-brand-green/10">
                  <h4 className="font-bold text-brand-green mb-4">Próximas Clases</h4>
                  <div className="space-y-3">
                    {prof.clasesProgramadas?.length ? prof.clasesProgramadas.map((c, i) => (
                      <div key={i} className="p-3 bg-white/5 rounded-xl border border-white/5 flex justify-between items-center">
                        <div>
                          <p className="text-sm font-bold">{c.asignatura}</p>
                          <p className="text-[10px] text-white/40">{c.fecha} • {c.hora}</p>
                        </div>
                        <ChevronRight size={14} className="text-white/20" />
                      </div>
                    )) : <p className="text-xs text-white/20 italic">No hay clases programadas</p>}
                  </div>
                </Card>
                <Card className="bg-white/5 border-white/10">
                  <h4 className="font-bold mb-4">Últimos Mensajes</h4>
                  <div className="space-y-3">
                    {prof.mensajesPrivados?.length ? prof.mensajesPrivados.map((m, i) => (
                      <div key={i} className="p-3 bg-white/5 rounded-xl border border-white/5">
                        <p className="text-xs text-white/60">{m.texto}</p>
                        <p className="text-[8px] text-white/20 mt-1">{m.fecha} • {m.autor}</p>
                      </div>
                    )) : <p className="text-xs text-white/20 italic">No hay mensajes recientes</p>}
                  </div>
                </Card>
              </div>
            )}

            {profesorDetailTab === 'clases' && (
              <Card>
                <h4 className="font-bold mb-6">Registro de Clases</h4>
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="text-[10px] font-black uppercase tracking-widest text-white/20 border-b border-white/5">
                        <th className="pb-4">Fecha</th>
                        <th className="pb-4">Hora</th>
                        <th className="pb-4">Asignatura</th>
                        <th className="pb-4">Estado</th>
                      </tr>
                    </thead>
                    <tbody className="text-sm">
                      {[...(prof.clasesRealizadas || []), ...(prof.clasesProgramadas || [])].map((c, i) => (
                        <tr key={i} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                          <td className="py-4">{c.fecha}</td>
                          <td className="py-4 font-mono text-xs">{c.hora}</td>
                          <td className="py-4 font-bold">{c.asignatura}</td>
                          <td className="py-4">
                            <span className={cn(
                              "px-2 py-1 rounded text-[10px] font-bold uppercase",
                              c.estado === 'asistida' ? "bg-emerald-500/20 text-emerald-500" : 
                              c.estado === 'confirmada' ? "bg-brand-green/20 text-brand-green" : "bg-red-500/20 text-red-500"
                            )}>
                              {c.estado}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}

            {profesorDetailTab === 'disponibilidad' && (
              <Card>
                <div className="flex items-center justify-between mb-6">
                  <h4 className="font-bold">Disponibilidad Semanal</h4>
                  <div className="flex gap-2">
                    <Button variant="secondary" size="sm" onClick={() => {
                      const todos = DIAS.flatMap(d => HORAS.map(h => `${d}-${h}`));
                      setProfesores(prev => prev.map(p => p.id === prof.id ? { ...p, disponibilidad: todos } : p));
                    }}>Seleccionar todo</Button>
                    <Button variant="secondary" size="sm" onClick={() => {
                      setProfesores(prev => prev.map(p => p.id === prof.id ? { ...p, disponibilidad: [] } : p));
                    }}>Limpiar</Button>
                  </div>
                </div>
                <p className="text-xs text-white/40 mb-4">Haz clic en cada franja para marcarla como disponible</p>
                <div className="grid grid-cols-6 gap-2">
                  <div className="space-y-1 pt-6">
                    {HORAS.map(hora => (
                      <div key={hora} className="h-7 flex items-center">
                        <span className="text-[10px] text-white/30 font-bold">{hora}</span>
                      </div>
                    ))}
                  </div>
                  {DIAS.map(dia => (
                    <div key={dia} className="space-y-1">
                      <p className="text-[10px] font-black uppercase tracking-widest text-center text-white/40 h-6 flex items-center justify-center">{dia.slice(0,3)}</p>
                      {HORAS.map(hora => {
                        const slot = `${dia}-${hora}`;
                        const isAvailable = prof.disponibilidad.includes(slot);
                        return (
                          <div
                            key={hora}
                            className={cn(
                              "h-7 rounded border transition-all cursor-pointer hover:opacity-80",
                              isAvailable
                                ? "bg-brand-green/30 border-brand-green/50"
                                : "bg-white/[0.03] border-white/10 hover:bg-white/10"
                            )}
                            title={`${dia} ${hora}`}
                            onClick={() => {
                              const nueva = isAvailable
                                ? prof.disponibilidad.filter(s => s !== slot)
                                : [...prof.disponibilidad, slot];
                              setProfesores(prev => prev.map(p => p.id === prof.id ? { ...p, disponibilidad: nueva } : p));
                            }}
                          />
                        );
                      })}
                    </div>
                  ))}
                </div>
              </Card>
            )}

            {profesorDetailTab === 'facturas' && (
              <Card>
                <div className="flex justify-between items-center mb-6">
                  <h4 className="font-bold">Facturas del Profesor</h4>
                  <Button variant="secondary" size="sm" onClick={() => setShowCreateProfInvoice(true)}><Plus size={14} /> Crear Factura</Button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="text-[10px] font-black uppercase tracking-widest text-white/20 border-b border-white/5">
                        <th className="pb-4">Nº</th>
                        <th className="pb-4">Fecha</th>
                        <th className="pb-4">Importe</th>
                        <th className="pb-4">Estado</th>
                        <th className="pb-4 text-right">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="text-sm">
                      {prof.facturas?.map((f, i) => (
                        <tr key={i} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                          <td className="py-4 font-mono text-xs">{f.id}</td>
                          <td className="py-4 text-white/40">{f.fecha}</td>
                          <td className="py-4 font-bold">{f.monto}€</td>
                          <td className="py-4">
                            <span className={cn(
                              "px-2 py-1 rounded text-[10px] font-bold uppercase",
                              f.estado === 'pagada' ? "bg-emerald-500/20 text-emerald-500" : "bg-amber-500/20 text-amber-500"
                            )}>
                              {f.estado}
                            </span>
                          </td>
                          <td className="py-4 text-right">
                            <button className="p-2 hover:text-brand-green transition-colors"><Download size={16} /></button>
                          </td>
                        </tr>
                      ))}
                      {!prof.facturas?.length && (
                        <tr>
                          <td colSpan={5} className="py-8 text-center text-white/20 italic">No hay facturas registradas</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}

            {showCreateProfInvoice && (
              <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-[60] p-4">
                <Card className="max-w-md w-full space-y-6 relative">
                  <button 
                    onClick={() => setShowCreateProfInvoice(false)}
                    className="absolute top-4 right-4 text-white/40 hover:text-white"
                  >
                    <X size={24} />
                  </button>
                  <h2 className="text-xl font-bold">Crear Nueva Factura</h2>
                  <div className="space-y-4">
                    <Input label="Monto (€)" type="number" value={newProfInvoice.monto} onChange={(v) => setNewProfInvoice({...newProfInvoice, monto: Number(v)})} />
                    <Input label="Fecha" type="date" value={newProfInvoice.fecha} onChange={(v) => setNewProfInvoice({...newProfInvoice, fecha: v})} />
                    <Input label="Descripción / Concepto" value={newProfInvoice.descripcion} onChange={(v) => setNewProfInvoice({...newProfInvoice, descripcion: v})} />
                  </div>
                  <div className="flex gap-4 pt-4">
                    <Button variant="secondary" className="flex-1" onClick={() => setShowCreateProfInvoice(false)}>Cancelar</Button>
                    <Button className="flex-1 bg-brand-green text-brand-dark" onClick={async () => {
                      const prof = profesores.find(p => p.id === selectedProfesorId);
                      if (prof) {
                        const nueva: Factura = {
                          id: await nextFacturaId(),
                          fecha: newProfInvoice.fecha,
                          monto: newProfInvoice.monto,
                          url: '#',
                          estado: 'pendiente'
                        };
                        const updated = { ...prof, facturas: [...(prof.facturas || []), nueva] };
                        setProfesores(prev => prev.map(p => p.id === prof.id ? updated : p));
                        setShowCreateProfInvoice(false);
                        setNewProfInvoice({ monto: 0, fecha: new Date().toISOString().split('T')[0], descripcion: '' });
                      }
                    }}>Generar Factura</Button>
                  </div>
                </Card>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  const renderEquipo = () => {
    if (selectedProfesorId) return renderProfesorDetail();

    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <h3 className="text-xl font-bold">Gestión de Equipo</h3>
          <div className="flex gap-3">
            <Button variant="secondary" onClick={() => {
              const data = profesores.map(p => ({
                Nombre: p.nombre,
                Apellidos: p.apellidos,
                Email: p.email,
                Teléfono: p.telefono,
                Materias: p.materias.join(', '),
                'Fecha Inicio': p.fechaInicio,
                Activo: p.activo ? 'Sí' : 'No'
              }));
              const ws = XLSX.utils.json_to_sheet(data);
              const wb = XLSX.utils.book_new();
              XLSX.utils.book_append_sheet(wb, ws, "Profesores");
              XLSX.writeFile(wb, "listado_profesores.xlsx");
            }}><Download size={18} /> Exportar Excel</Button>
            <Button onClick={() => setShowAddProfesor(true)}><Plus size={18} /> Añadir Profesor</Button>
          </div>
        </div>

        <div className="bg-white/5 rounded-3xl border border-white/10 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/10 bg-white/5">
                  <th className="p-4 text-[10px] font-black uppercase tracking-widest text-white/20">Profesor</th>
                  <th className="p-4 text-[10px] font-black uppercase tracking-widest text-white/20">Miembro desde</th>
                  <th className="p-4 text-[10px] font-black uppercase tracking-widest text-white/20">Estado</th>
                  <th className="p-4 text-[10px] font-black uppercase tracking-widest text-white/20">Asignaturas</th>
                  <th className="p-4 text-[10px] font-black uppercase tracking-widest text-white/20 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {profesores.map(p => (
                  <tr key={p.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors group cursor-pointer" onClick={() => setSelectedProfesorId(p.id)}>
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-brand-green/10 rounded-full flex items-center justify-center text-brand-green font-bold">
                          {p.nombre[0]}
                        </div>
                        <div>
                          <p className="font-bold group-hover:text-brand-green transition-colors">{p.nombre} {p.apellidos}</p>
                          <p className="text-xs text-white/40">{p.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="p-4 text-sm text-white/60">{new Date(p.fechaInicio).toLocaleDateString()}</td>
                    <td className="p-4">
                      <span className={cn(
                        "px-2 py-1 rounded text-[10px] font-bold uppercase",
                        p.activo ? "bg-emerald-500/20 text-emerald-500" : "bg-red-500/20 text-red-500"
                      )}>
                        {p.activo ? 'Activo' : 'Inactivo'}
                      </span>
                    </td>
                    <td className="p-4">
                      <div className="flex flex-wrap gap-1">
                        {p.materias.slice(0, 2).map(m => (
                          <span key={m} className="px-2 py-0.5 bg-white/5 rounded text-[10px] text-white/60">{m}</span>
                        ))}
                        {p.materias.length > 2 && <span className="text-[10px] text-white/20">+{p.materias.length - 2}</span>}
                      </div>
                    </td>
                    <td className="p-4 text-right">
                      <button className="p-2 hover:text-brand-green transition-colors"><ChevronRight size={18} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Modal Añadir Profesor */}
        {showAddProfesor && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <Card className="max-w-4xl w-full space-y-6 relative overflow-y-auto max-h-[90vh]">
              <button 
                onClick={() => setShowAddProfesor(false)}
                className="absolute top-4 right-4 text-white/40 hover:text-white"
              >
                <LogOut size={24} className="rotate-45" />
              </button>
              <h2 className="text-2xl font-bold">Añadir Nuevo Profesor</h2>
              
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <div className="space-y-6">
                  <h3 className="text-sm font-bold uppercase tracking-widest text-white/40 border-b border-white/10 pb-2">Información Personal</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Input label="Nombre" value={newProfesor.nombre} onChange={(v) => setNewProfesor({...newProfesor, nombre: v})} />
                    <Input label="Apellidos" value={newProfesor.apellidos} onChange={(v) => setNewProfesor({...newProfesor, apellidos: v})} />
                    <Input label="Email" value={newProfesor.email} onChange={(v) => setNewProfesor({...newProfesor, email: v})} />
                    <Input label="Teléfono" value={newProfesor.telefono} onChange={(v) => setNewProfesor({...newProfesor, telefono: v})} />
                    <div className="space-y-2">
                      <label className="text-sm font-medium text-white/60">Sexo</label>
                      <select 
                        className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white"
                        value={newProfesor.sexo}
                        onChange={(e) => setNewProfesor({...newProfesor, sexo: e.target.value as any})}
                      >
                        <option value="">Seleccionar...</option>
                        <option value="Hombre">Hombre</option>
                        <option value="Mujer">Mujer</option>
                        <option value="Otro">Otro</option>
                      </select>
                    </div>
                    <Input label="Cumpleaños" type="date" value={newProfesor.cumpleaños} onChange={(v) => setNewProfesor({...newProfesor, cumpleaños: v})} />
                    <Input label="Fecha de Inicio" type="date" value={newProfesor.fechaInicio} onChange={(v) => setNewProfesor({...newProfesor, fechaInicio: v})} />
                    <Input label="Idiomas (separados por coma)" value={newProfesor.idiomas?.join(', ')} onChange={(v) => setNewProfesor({...newProfesor, idiomas: v.split(',').map(s => s.trim()).filter(s => s)})} />
                  </div>

                  <h3 className="text-sm font-bold uppercase tracking-widest text-white/40 border-b border-white/10 pb-2 pt-4">Dirección</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="md:col-span-2">
                      <Input label="Calle y Número" value={newProfesor.direccion?.calle} onChange={(v) => setNewProfesor({...newProfesor, direccion: { ...newProfesor.direccion!, calle: v }})} />
                    </div>
                    <Input label="Código Postal" value={newProfesor.direccion?.cp} onChange={(v) => setNewProfesor({...newProfesor, direccion: { ...newProfesor.direccion!, cp: v }})} />
                    <Input label="Ciudad" value={newProfesor.direccion?.ciudad} onChange={(v) => setNewProfesor({...newProfesor, direccion: { ...newProfesor.direccion!, ciudad: v }})} />
                    <Input label="País" value={newProfesor.direccion?.pais} onChange={(v) => setNewProfesor({...newProfesor, direccion: { ...newProfesor.direccion!, pais: v }})} />
                  </div>
                </div>

                <div className="space-y-6">
                  <h3 className="text-sm font-bold uppercase tracking-widest text-white/40 border-b border-white/10 pb-2">Detalles Bancarios</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="md:col-span-2">
                      <Input label="Titular de la Cuenta" value={newProfesor.detallesBancarios?.titular} onChange={(v) => setNewProfesor({...newProfesor, detallesBancarios: { ...newProfesor.detallesBancarios!, titular: v }})} />
                    </div>
                    <div className="md:col-span-2">
                      <Input label="IBAN" value={newProfesor.detallesBancarios?.iban} onChange={(v) => setNewProfesor({...newProfesor, detallesBancarios: { ...newProfesor.detallesBancarios!, iban: v }})} />
                    </div>
                    <Input label="BIC / SWIFT" value={newProfesor.detallesBancarios?.bic} onChange={(v) => setNewProfesor({...newProfesor, detallesBancarios: { ...newProfesor.detallesBancarios!, bic: v }})} />
                    <Input label="Residencia Fiscal" value={newProfesor.detallesBancarios?.residencia} onChange={(v) => setNewProfesor({...newProfesor, detallesBancarios: { ...newProfesor.detallesBancarios!, residencia: v }})} />
                  </div>

                  <h3 className="text-sm font-bold uppercase tracking-widest text-white/40 border-b border-white/10 pb-2 pt-4">Asignaturas</h3>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-white/60">Asignaturas que imparte (separadas por coma)</label>
                    <Input value={newProfesor.materias?.join(', ')} onChange={(v) => setNewProfesor({...newProfesor, materias: v.split(',').map(s => s.trim()).filter(s => s)})} />
                  </div>
                </div>
              </div>

              <div className="flex gap-4 pt-4 border-t border-white/10">
                <Button variant="secondary" className="flex-1" onClick={() => setShowAddProfesor(false)}>Cancelar</Button>
                <Button className="flex-1 bg-brand-green text-brand-dark font-bold py-4" onClick={() => {
                  if (!newProfesor.nombre || !newProfesor.email) {
                    alert('Nombre y Email son obligatorios');
                    return;
                  }
                  const nuevo: Profesor = {
                    ...newProfesor as Profesor,
                    id: Date.now(),
                    activo: true,
                    facturas: [],
                    contratoUrl: '#',
                    mensajesPrivados: [],
                    clasesRealizadas: [],
                    clasesProgramadas: []
                  };
                  setProfesores([...profesores, nuevo]);
                  setShowAddProfesor(false);
                  setNewProfesor({
                    nombre: '', apellidos: '', email: '', telefono: '', sexo: '', cumpleaños: '', materias: TODAS_MATERIAS, activo: true, fechaInicio: new Date().toISOString().split('T')[0], idiomas: [], direccion: { calle: '', cp: '', ciudad: '', pais: '' }, detallesBancarios: { iban: '', bic: '', titular: '', residencia: '' }, disponibilidad: TODOS_SLOTS
                  });
                }}>Crear Profesor</Button>
              </div>
            </Card>
          </div>
        )}
      </div>
    );
  };

  const renderTiendaAdmin = () => (
    <div className="flex flex-col items-center justify-center py-20 space-y-4 bg-white/5 rounded-3xl border border-dashed border-white/10">
      <ShoppingBag size={48} className="text-white/20" />
      <div className="text-center">
        <h3 className="text-xl font-bold">Tienda en Línea</h3>
        <p className="text-white/40 text-sm">Módulo de gestión de productos y pedidos en desarrollo.</p>
      </div>
      <Button variant="secondary">Configurar Pasarela de Pago</Button>
    </div>
  );

  // renderFinanzas and renderEstadisticas have been refactored into separate components.

  const renderComunidad = () => (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h3 className="text-xl font-bold">Noticias y Eventos</h3>
        <Button><Plus size={18} /> Publicar</Button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {[1, 2].map(i => (
          <Card key={i} className="p-0 overflow-hidden group">
            <img 
              src={`https://picsum.photos/seed/edu${i}/800/400`} 
              className="w-full h-48 object-cover group-hover:scale-105 transition-transform duration-500" 
              referrerPolicy="no-referrer"
            />
            <div className="p-6 space-y-3">
              <div className="flex gap-2">
                <span className="bg-brand-green/20 text-brand-green text-[10px] font-bold px-2 py-1 rounded uppercase">Evento</span>
              </div>
              <h4 className="text-lg font-bold">Taller de Técnicas de Estudio Avanzadas</h4>
              <p className="text-sm text-white/60">Aprende a optimizar tu tiempo y mejorar tu retención con nuestro próximo taller presencial.</p>
              <div className="pt-4 flex justify-between items-center border-t border-white/5">
                <span className="text-xs text-white/40">25 de Marzo, 2026</span>
                <button className="text-brand-green font-bold text-sm hover:underline">Leer más</button>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );

  const renderForo = () => (
    <div className="space-y-6">
      <div className="flex gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-white/20" size={18} />
          <input 
            type="text" 
            placeholder="Buscar dudas resueltas..." 
            className="w-full bg-white/5 border border-white/10 rounded-xl py-3 pl-12 pr-4 focus:outline-none focus:border-brand-green/50 transition-all"
          />
        </div>
        <Button>Preguntar al Foro</Button>
      </div>

      <div className="space-y-4">
        {[
          { title: 'Duda con Integrales por Partes', user: 'Carlos M.', replies: 4, category: 'Matemáticas' },
          { title: '¿Cómo conjugar el subjuntivo en francés?', user: 'Elena R.', replies: 2, category: 'Idiomas' },
          { title: 'Resumen de la Generación del 27', user: 'Sofía L.', replies: 7, category: 'Lengua' },
        ].map((post, i) => (
          <Card key={i} className="hover:bg-white/5 transition-colors cursor-pointer">
            <div className="flex justify-between items-start">
              <div className="space-y-1">
                <span className="text-[10px] font-bold text-brand-green uppercase tracking-widest">{post.category}</span>
                <h4 className="font-bold text-lg">{post.title}</h4>
                <p className="text-xs text-white/40">Publicado por {post.user} • Hace 2 horas</p>
              </div>
              <div className="flex items-center gap-2 text-white/40">
                <MessageSquare size={16} />
                <span className="text-sm font-bold">{post.replies}</span>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );

  const refreshMeetLinks = async () => {
    if (!supabase || isRefreshingMeet) return;
    setIsRefreshingMeet(true);
    try {
      const clases = await databaseService.loadClasesPublicadas(profesores);
      if (clases.length > 0) {
        setClasesPublicadas(clases);
        console.log(`[MeetLinks] Refreshed ${clases.length} clases from Supabase`);
      }
    } catch (err) {
      console.error('[MeetLinks] Error refreshing:', err);
    } finally {
      setIsRefreshingMeet(false);
    }
  };

  const [isDispararMeet, setIsDispararMeet] = useState(false);
  const dispararWebhookMeet = async () => {
    if (isDispararMeet) return;
    setIsDispararMeet(true);
    try {
      // Fetch fresh from Supabase to get latest state
      const clasesFrescas = supabase
        ? await databaseService.loadClasesPublicadas(profesores)
        : clasesPublicadas;
      const sinLink = clasesFrescas.filter(c => {
        const semanaOk = getMondayISO(new Date(c.semana + 'T12:00:00Z')) === semanaAdmin;
        return semanaOk && !c.meetLink;
      });
      if (sinLink.length === 0) {
        alert(`No hay clases sin Meet link en la semana ${semanaAdmin}.\n\nClases encontradas esta semana: ${clasesFrescas.filter(c => getMondayISO(new Date(c.semana + 'T12:00:00Z')) === semanaAdmin).length}`);
        setIsDispararMeet(false);
        return;
      }
      const ok = window.confirm(`¿Re-disparar el webhook de Make para ${sinLink.length} clase(s) sin Meet link?`);
      if (!ok) { setIsDispararMeet(false); return; }
      let disparadas = 0;
      for (const clase of sinLink) {
        try {
          await notificationService.crearClaseCalendar(clase);
          disparadas++;
        } catch (err) {
          console.error('[MeetLinks] Error re-firing webhook for', clase.id, err);
        }
      }
      alert(`Webhook disparado para ${disparadas} clase(s). En 30-60 segundos pulsa "Actualizar links Meet".`);
    } catch (err) {
      console.error('[MeetLinks] dispararWebhookMeet error:', err);
      alert('Error al cargar las clases. Revisa la consola.');
    } finally {
      setIsDispararMeet(false);
    }
  };

  const renderClasesPublicadas = () => {
    const clasesEstaSemanAdmin = clasesPublicadas.filter(c =>
      c.semana === semanaAdmin &&
      (diaHorarioAdmin === 'Todos' || c.slot.startsWith(diaHorarioAdmin + '-'))
    );
    return (
      <div className="space-y-8">
        {/* Week nav + publish button */}
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-3 flex-wrap">
            <Button variant="secondary" className="p-2" onClick={() => setSemanaAdmin(s => addWeeks(s, -1))}><ChevronLeft size={18} /></Button>
            <span className="text-sm font-bold text-white/60 min-w-[200px] text-center">Semana {formatSemana(semanaAdmin)}</span>
            <Button variant="secondary" className="p-2" onClick={() => setSemanaAdmin(s => addWeeks(s, 1))}><ChevronRight size={18} /></Button>
            <select
              value={diaHorarioAdmin}
              onChange={e => setDiaHorarioAdmin(e.target.value)}
              className="bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-brand-green/50"
            >
              <option value="Todos" className="bg-brand-dark">Todos los días</option>
              {DIAS.map(d => <option key={d} value={d} className="bg-brand-dark">{d}</option>)}
            </select>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Button variant="secondary" onClick={dispararWebhookMeet} disabled={isDispararMeet} title="Re-dispara el webhook de Make para clases sin Meet link esta semana">
              {isDispararMeet ? <RefreshCw size={16} className="animate-spin" /> : <Video size={16} />}
              {isDispararMeet ? 'Disparando...' : 'Generar Meet links'}
            </Button>
            <Button variant="secondary" onClick={refreshMeetLinks} disabled={isRefreshingMeet} title="Re-fetch clases desde Supabase para obtener los links de Meet actualizados">
              {isRefreshingMeet ? <RefreshCw size={16} className="animate-spin" /> : <RefreshCw size={16} />}
              {isRefreshingMeet ? 'Actualizando...' : 'Actualizar links Meet'}
            </Button>
            <Button onClick={() => setShowPublicarClase(true)}>
              <Plus size={18} /> Publicar Clase
            </Button>
          </div>
        </div>

        {/* Publish new class form */}
        {showPublicarClase && (
          <Card className="space-y-4 border-brand-green/30 bg-brand-green/5">
            <h3 className="font-bold text-lg">Nueva Clase — Semana {formatSemana(semanaAdmin)}</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-white/40 mb-1 block">Asignatura</label>
                <select className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white"
                  value={nuevaClaseForm.asignatura}
                  onChange={e => setNuevaClaseForm(f => ({ ...f, asignatura: e.target.value }))}>
                  <option value="">Seleccionar...</option>
                  {ASIGNATURAS.map(a => <option key={a} value={a}>{a}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs text-white/40 mb-1 block">Slot</label>
                <select className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white"
                  value={nuevaClaseForm.slot}
                  onChange={e => setNuevaClaseForm(f => ({ ...f, slot: e.target.value }))}>
                  <option value="">Seleccionar...</option>
                  {DIAS.flatMap(d => HORAS.map(h => `${d}-${h}`)).map(s => <option key={s} value={s}>{s.replace('-', ' ')}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs text-white/40 mb-1 block">Curso</label>
                <select className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white"
                  value={nuevaClaseForm.curso}
                  onChange={e => setNuevaClaseForm(f => ({ ...f, curso: e.target.value }))}>
                  <option value="1º Bachillerato">1º Bachillerato</option>
                  <option value="2º Bachillerato / Selectividad">2º Bachillerato / Selectividad</option>
                  <option value="Otro">Otro</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-white/40 mb-1 block">Tema</label>
                <Input value={nuevaClaseForm.tema} onChange={(val: string) => setNuevaClaseForm(f => ({ ...f, tema: val }))} placeholder="Ej: Integrales" />
              </div>
              <div>
                <label className="text-xs text-white/40 mb-1 block">Subtema</label>
                <Input value={nuevaClaseForm.subtema} onChange={(val: string) => setNuevaClaseForm(f => ({ ...f, subtema: val }))} placeholder="Ej: Por partes" />
              </div>
              <div>
                <label className="text-xs text-white/40 mb-1 block">
                  Profesor <span className="text-white/20">(opcional — por defecto: Natalia)</span>
                </label>
                <select className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white"
                  value={nuevaClaseForm.profesorId}
                  onChange={e => setNuevaClaseForm(f => ({ ...f, profesorId: Number(e.target.value) }))}>
                  <option value={0}>Natalia Rodríguez (tú)</option>
                  {profesores.filter(p => p.activo).map(p => <option key={p.id} value={p.id}>{p.nombre} {p.apellidos}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs text-white/40 mb-1 block">Capacidad máx.</label>
                <Input type="number" min={1} max={10} value={nuevaClaseForm.capacidadMax}
                  onChange={(val: string) => setNuevaClaseForm(f => ({ ...f, capacidadMax: Number(val) }))} />
              </div>
            </div>
            <div className="flex gap-3">
              <Button onClick={publicarClaseManual} className="flex-1">Publicar Clase</Button>
              <Button variant="secondary" onClick={() => setShowPublicarClase(false)}>Cancelar</Button>
            </div>
          </Card>
        )}

        {/* Classes list */}
        {clasesEstaSemanAdmin.length === 0 ? (
          <Card className="text-center py-16">
            <Calendar size={48} className="text-white/20 mx-auto mb-4" />
            <p className="text-white/40 text-lg">No hay clases publicadas para esta semana.</p>
          </Card>
        ) : (
          <div className="space-y-4">
            {clasesEstaSemanAdmin.map(clase => {
              const { startTime } = slotToUTC(clase.slot, clase.semana);
              const hasPassed = Date.now() > new Date(startTime).getTime();
              const ocupadas = clase.reservas.filter(r => r.estado !== 'cancelada').length;

              return (
                <Card key={clase.id} className={cn(
                  "space-y-4",
                  clase.estado === 'cancelada' && 'opacity-40',
                  clase.estado === 'completada' && 'border-brand-green/20'
                )}>
                  <div className="flex justify-between items-start flex-wrap gap-4">
                    <div>
                      <div className="flex items-center gap-3 flex-wrap">
                        <h3 className="font-bold text-xl">{clase.asignatura}</h3>
                        <span className={cn("text-[10px] font-bold uppercase px-2 py-0.5 rounded-full",
                          clase.estado === 'abierta'    ? 'bg-brand-green/20 text-brand-green' :
                          clase.estado === 'llena'      ? 'bg-yellow-500/20 text-yellow-400' :
                          clase.estado === 'cancelada'  ? 'bg-red-500/20 text-red-400' :
                                                          'bg-white/10 text-white/40'
                        )}>{clase.estado}</span>
                      </div>
                      <p className="text-white/60 text-sm mt-1">{clase.subtema || clase.tema} · {clase.slot.replace('-', ' ')} · Prof. {clase.profesor.nombre}</p>
                      {clase.meetLink && (
                        <a href={clase.meetLink} target="_blank" rel="noreferrer" className="text-xs text-brand-green hover:underline flex items-center gap-1 mt-1">
                          <Video size={12} /> {clase.meetLink}
                        </a>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-center">
                        <p className="text-2xl font-bold">{ocupadas}/{clase.capacidadMax}</p>
                        <p className="text-[10px] text-white/40">plazas</p>
                        {clase.estado !== 'cancelada' && (
                          <button
                            className="mt-1 text-[10px] text-white/30 hover:text-brand-green flex items-center gap-1 mx-auto transition-colors"
                            onClick={() => {
                              const val = window.prompt(`Nuevo número de plazas (mínimo ${ocupadas}):`, String(clase.capacidadMax));
                              if (val === null) return;
                              const num = Math.max(ocupadas, parseInt(val, 10));
                              if (isNaN(num)) return;
                              setClasesPublicadas(prev => prev.map(c =>
                                c.id === clase.id
                                  ? { ...c, capacidadMax: num, estado: num > ocupadas ? 'abierta' : 'llena' }
                                  : c
                              ));
                              databaseService.updateCapacidadMax(clase.id, num).catch(console.error);
                            }}
                          >
                            <Edit2 size={10} /> editar
                          </button>
                        )}
                      </div>
                      {clase.estado !== 'cancelada' ? (
                        <Button variant="danger" className="text-xs" onClick={() => cancelarClasePublicada(clase.id)}>
                          <X size={14} /> Cancelar Clase
                        </Button>
                      ) : (
                        <Button variant="danger" className="text-xs opacity-70" onClick={() => eliminarClasePublicada(clase.id)}>
                          <Trash2 size={14} /> Borrar
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Reservations with attendance */}
                  {clase.reservas.filter(r => r.estado !== 'cancelada').length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-bold text-white/40 uppercase tracking-wider">Alumnos reservados</p>
                      {clase.reservas.filter(r => r.estado !== 'cancelada').map(r => (
                        <div key={r.id} className="flex items-center justify-between p-3 bg-white/5 rounded-xl">
                          <div className="flex items-center gap-2">
                            <div className="w-8 h-8 bg-white/10 rounded-full flex items-center justify-center">
                              <User size={16} className="text-white/40" />
                            </div>
                            <span className="font-bold text-sm">{r.estudianteNombre}</span>
                          </div>
                          {hasPassed ? (
                            r.estado === 'confirmada' ? (
                              <div className="flex gap-2">
                                <button
                                  onClick={() => registrarAsistencia(r.id, clase.id, 'asistida')}
                                  className="flex items-center gap-1 px-3 py-1 bg-brand-green/20 text-brand-green rounded-lg text-xs font-bold hover:bg-brand-green/30 transition-colors"
                                >
                                  <CheckSquare size={14} /> Asistió
                                </button>
                                <button
                                  onClick={() => registrarAsistencia(r.id, clase.id, 'ausente')}
                                  className="flex items-center gap-1 px-3 py-1 bg-red-500/20 text-red-400 rounded-lg text-xs font-bold hover:bg-red-500/30 transition-colors"
                                >
                                  <XSquare size={14} /> No asistió
                                </button>
                              </div>
                            ) : (
                              <span className={cn("text-xs font-bold",
                                r.estado === 'asistida' ? 'text-brand-green' : 'text-red-400'
                              )}>
                                {r.estado === 'asistida' ? '✓ Asistida' : '✗ Falta registrada'}
                              </span>
                            )
                          ) : (
                            <span className="text-xs text-white/40">Clase pendiente</span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Apuntes de los alumnos */}
                  {(() => {
                    const apuntesPorAlumno = clase.reservas
                      .filter(r => r.estado !== 'cancelada')
                      .map(r => {
                        const est = estudiantes.find(e => e.id === r.estudianteId);
                        const archivos = est?.temas
                          ?.find(t => t.asignatura === clase.asignatura && (!clase.tema || t.tema === clase.tema))
                          ?.archivos ?? [];
                        return { nombre: r.estudianteNombre, archivos };
                      })
                      .filter(a => a.archivos.length > 0);

                    const sinApuntes = clase.reservas
                      .filter(r => r.estado !== 'cancelada')
                      .filter(r => {
                        const est = estudiantes.find(e => e.id === r.estudianteId);
                        const archivos = est?.temas
                          ?.find(t => t.asignatura === clase.asignatura && (!clase.tema || t.tema === clase.tema))
                          ?.archivos ?? [];
                        return archivos.length === 0;
                      })
                      .map(r => r.estudianteNombre);

                    if (apuntesPorAlumno.length === 0 && sinApuntes.length === 0) return null;
                    return (
                      <div className="space-y-2">
                        <p className="text-xs font-bold text-brand-green/70 uppercase tracking-wider flex items-center gap-1.5">
                          <BookOpen size={12} /> Apuntes para proyectar
                        </p>
                        {apuntesPorAlumno.map((a, ai) => (
                          <div key={ai} className="p-3 bg-brand-green/5 border border-brand-green/10 rounded-xl space-y-2">
                            <p className="text-xs text-white/50 font-bold">{a.nombre}</p>
                            <div className="flex flex-wrap gap-2">
                              {a.archivos.map((path: string, fi: number) => (
                                <FileLink key={fi} path={path} index={fi} />
                              ))}
                            </div>
                          </div>
                        ))}
                        {sinApuntes.length > 0 && (
                          <p className="text-xs text-white/30 italic">
                            Sin apuntes: {sinApuntes.join(', ')}
                          </p>
                        )}
                      </div>
                    );
                  })()}

                  {/* Waitlist */}
                  {clase.listaEspera.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-bold text-yellow-400 uppercase tracking-wider">Lista de espera ({clase.listaEspera.length})</p>
                      {clase.listaEspera.map(e => (
                        <div key={e.id} className="flex items-center justify-between p-2 bg-yellow-500/5 border border-yellow-500/10 rounded-lg">
                          <div>
                            <span className="text-sm font-bold">{e.estudianteNombre}</span>
                            <span className="text-[10px] text-white/40 ml-2">{e.estudianteEmail}</span>
                          </div>
                          {e.notificado ? (
                            <span className="text-[10px] text-yellow-400 font-bold">✓ Notificado</span>
                          ) : (
                            <button
                              onClick={() => notificarPlazaDisponible(e.id, clase.id)}
                              className="text-[10px] font-bold px-3 py-1 bg-yellow-500/20 text-yellow-400 rounded-lg hover:bg-yellow-500/30 transition-colors"
                            >
                              Notificar plaza
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const renderDashboard = () => (
    <div className="flex min-h-screen bg-brand-dark text-white overflow-hidden">
      {/* Sidebar */}
      <motion.aside 
        initial={false}
        animate={{ width: sidebarCollapsed ? 80 : 280 }}
        className="bg-white/5 border-r border-white/5 flex flex-col relative z-20"
      >
        <div className="p-6 flex items-center justify-between">
          {!sidebarCollapsed && (
            <img src="/logo-compact.png" alt="notDumb" className="h-7 object-contain" />
          )}
          <button 
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className="p-2 hover:bg-white/5 rounded-lg text-white/40 hover:text-white transition-colors"
          >
            <Menu size={20} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-4 space-y-6 custom-scrollbar">
          {/* Principal Section */}
          <div className="space-y-1">
            <button 
              onClick={() => toggleSection('principal')}
              className="w-full flex items-center justify-between p-2 text-white/40 hover:text-white transition-colors"
            >
              {!sidebarCollapsed && <span className="text-[10px] font-black uppercase tracking-widest text-white/20">Principal</span>}
              {!sidebarCollapsed && <ChevronDown size={14} className={cn("transition-transform", openSections.includes('principal') ? "" : "-rotate-90")} />}
            </button>
            
            {(openSections.includes('principal') || sidebarCollapsed) && (
              <div className="space-y-1">
                {[
                  { id: 'solicitudes', label: 'Solicitudes', icon: Inbox },
                  { id: 'planificacion', label: 'Planificación', icon: Calendar },
                  { id: 'clases-publicadas', label: 'Clases Publicadas', icon: PlayCircle },
                  { id: 'crm-horario', label: 'Horario Clases', icon: Clock },
                  { id: 'crm-clientes', label: 'Clientes', icon: Users2 },
                  { id: 'crm-potenciales', label: 'Potenciales', icon: UserPlus },
                ].map(item => (
                  <button
                    key={item.id}
                    onClick={() => setAdminTab(item.id)}
                    className={cn(
                      "w-full flex items-center gap-3 p-3 rounded-xl transition-all group relative",
                      adminTab === item.id ? "bg-brand-green text-brand-dark font-bold" : "text-white/60 hover:bg-white/5 hover:text-white"
                    )}
                  >
                    <item.icon size={20} />
                    {!sidebarCollapsed && <span className="text-sm">{item.label}</span>}
                    {sidebarCollapsed && (
                      <div className="absolute left-full ml-2 px-2 py-1 bg-brand-green text-brand-dark text-xs rounded font-bold whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50">
                        {item.label}
                      </div>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Gestionar Section */}
          <div className="space-y-1">
            <button 
              onClick={() => toggleSection('gestionar')}
              className="w-full flex items-center justify-between p-2 text-white/40 hover:text-white transition-colors"
            >
              {!sidebarCollapsed && <span className="text-[10px] font-black uppercase tracking-widest text-white/20">Gestionar</span>}
              {!sidebarCollapsed && <ChevronDown size={14} className={cn("transition-transform", openSections.includes('gestionar') ? "" : "-rotate-90")} />}
            </button>
            
            {(openSections.includes('gestionar') || sidebarCollapsed) && (
              <div className="space-y-1">
                {[
                  { id: 'equipo', label: 'Equipo', icon: Users2 },
                  { id: 'tienda-admin', label: 'Tienda en línea', icon: ShoppingBag },
                  { id: 'finanzas', label: 'Finanzas', icon: CreditCard },
                  { id: 'estadisticas', label: 'Estadísticas', icon: BarChart3 },
                  { id: 'crm-tareas', label: 'Tareas', icon: CheckCircle2 },
                ].map(item => (
                  <button
                    key={item.id}
                    onClick={() => setAdminTab(item.id)}
                    className={cn(
                      "w-full flex items-center gap-3 p-3 rounded-xl transition-all group relative",
                      adminTab === item.id ? "bg-brand-green text-brand-dark font-bold" : "text-white/60 hover:bg-white/5 hover:text-white"
                    )}
                  >
                    <item.icon size={20} />
                    {!sidebarCollapsed && <span className="text-sm">{item.label}</span>}
                    {sidebarCollapsed && (
                      <div className="absolute left-full ml-2 px-2 py-1 bg-brand-green text-brand-dark text-xs rounded font-bold whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50">
                        {item.label}
                      </div>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Fidelizar Section */}
          <div className="space-y-1">
            <button 
              onClick={() => toggleSection('fidelizar')}
              className="w-full flex items-center justify-between p-2 text-white/40 hover:text-white transition-colors"
            >
              {!sidebarCollapsed && <span className="text-[10px] font-black uppercase tracking-widest text-white/20">Fidelizar</span>}
              {!sidebarCollapsed && <ChevronDown size={14} className={cn("transition-transform", openSections.includes('fidelizar') ? "" : "-rotate-90")} />}
            </button>
            
            {(openSections.includes('fidelizar') || sidebarCollapsed) && (
              <div className="space-y-1">
                {[
                  { id: 'comunidad', label: 'Comunidad', icon: Globe },
                  { id: 'foro', label: 'Foro de dudas', icon: MessageSquare },
                ].map(item => (
                  <button
                    key={item.id}
                    onClick={() => setAdminTab(item.id)}
                    className={cn(
                      "w-full flex items-center gap-3 p-3 rounded-xl transition-all group relative",
                      adminTab === item.id ? "bg-brand-green text-brand-dark font-bold" : "text-white/60 hover:bg-white/5 hover:text-white"
                    )}
                  >
                    <item.icon size={20} />
                    {!sidebarCollapsed && <span className="text-sm">{item.label}</span>}
                    {sidebarCollapsed && (
                      <div className="absolute left-full ml-2 px-2 py-1 bg-brand-green text-brand-dark text-xs rounded font-bold whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50">
                        {item.label}
                      </div>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        </nav>

        <div className="p-4 border-t border-white/5">
          <button 
            onClick={() => setScreen('inicial')}
            className="w-full flex items-center gap-3 p-3 rounded-xl text-red-400 hover:bg-red-400/10 transition-all"
          >
            <LogOut size={20} />
            {!sidebarCollapsed && <span className="text-sm font-bold">Cerrar Sesión</span>}
          </button>
        </div>
      </motion.aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto p-8 custom-scrollbar">
        <div className="max-w-6xl mx-auto space-y-8">
          <header className="flex justify-between items-center">
            <div>
              <h2 className="text-3xl font-black tracking-tight capitalize">{adminTab.replace('crm-', '').replace('-admin', '').replace('estadisticas', 'Estadísticas')}</h2>
              <p className="text-white/40 text-sm font-medium">Panel de administración centralizado</p>
            </div>
            <div className="flex items-center gap-4">
              {horarioConfirmado && (
                <div className="flex items-center gap-2 bg-brand-green/10 text-brand-green px-4 py-2 rounded-full border border-brand-green/20">
                  <CheckCircle2 size={16} />
                  <span className="text-xs font-bold uppercase tracking-widest">Horario Confirmado</span>
                </div>
              )}
              <div className="w-10 h-10 bg-white/5 rounded-full flex items-center justify-center border border-white/10">
                <User size={20} className="text-white/40" />
              </div>
            </div>
          </header>

          <motion.div
            key={adminTab}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
          >
            {adminTab === 'crm-clientes' && renderCRMClientes()}
            {adminTab === 'crm-potenciales' && renderCRMPotenciales()}
            {adminTab === 'crm-horario' && renderCRMHorario()}
            {adminTab === 'crm-tareas' && renderCRMTareas()}
            {adminTab === 'planificacion' && renderPlanificacion()}
            {adminTab === 'clases-publicadas' && renderClasesPublicadas()}
            {adminTab === 'equipo' && renderEquipo()}
            {adminTab === 'tienda-admin' && renderTiendaAdmin()}
            {adminTab === 'finanzas' && <FinanzasPanel facturas={facturas} estudiantes={estudiantes} />}
            {adminTab === 'estadisticas' && <EstadisticasPanel clasesPlanificadas={clasesPlanificadas} estudiantes={estudiantes} />}
            {adminTab === 'comunidad' && renderComunidad()}
            {adminTab === 'foro' && renderForo()}
            {adminTab === 'ficha-alumno' && renderStudentDetail()}

            {adminTab === 'solicitudes' && (
              <div className="space-y-8">

                {/* ── 4 Contadores ─────────────────────────────────────────── */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <Card className="bg-white/5 border-white/10 p-4">
                    <p className="text-[10px] text-white/40 uppercase font-bold mb-1">Total Alumnos</p>
                    <p className="text-2xl font-bold text-white">{estudiantes.length}</p>
                  </Card>
                  <Card className="bg-white/5 border-white/10 p-4">
                    <p className="text-[10px] text-brand-green uppercase font-bold mb-1">Han solicitado</p>
                    <p className="text-2xl font-bold text-brand-green">
                      {estudiantes.filter(e => e.temas.length > 0 && !e.noNecesitaClase).length}
                    </p>
                  </Card>
                  <Card className="bg-white/5 border-white/10 p-4">
                    <p className="text-[10px] text-blue-400 uppercase font-bold mb-1">No necesitan</p>
                    <p className="text-2xl font-bold text-blue-400">
                      {estudiantes.filter(e => e.noNecesitaClase).length}
                    </p>
                  </Card>
                  <Card className="bg-white/5 border-white/10 p-4">
                    <p className="text-[10px] text-red-400 uppercase font-bold mb-1">Faltan por responder</p>
                    <p className="text-2xl font-bold text-red-400">
                      {estudiantes.filter(e => e.temas.length === 0 && !e.noNecesitaClase).length}
                    </p>
                  </Card>
                </div>

                {/* ── Sub-tabs + Grouping Mode ─────────────────────────────── */}
                <div className="flex flex-wrap gap-4 items-center justify-between">
                  <div className="flex items-center gap-3 flex-wrap">
                    <div className="flex gap-2 p-1 bg-white/5 rounded-xl w-fit">
                      <button
                        onClick={() => setSolicitudesSubTab('todas')}
                        className={cn("px-4 py-1.5 rounded-lg text-xs font-bold transition-all", solicitudesSubTab === 'todas' ? "bg-brand-green text-brand-dark" : "text-white/40 hover:text-white")}
                      >
                        Todas
                      </button>
                      <button
                        onClick={() => setSolicitudesSubTab('necesitan')}
                        className={cn("px-4 py-1.5 rounded-lg text-xs font-bold transition-all", solicitudesSubTab === 'necesitan' ? "bg-brand-green text-brand-dark" : "text-white/40 hover:text-white")}
                      >
                        Necesitan Clase
                      </button>
                      <button
                        onClick={() => setSolicitudesSubTab('no-necesitan')}
                        className={cn("px-4 py-1.5 rounded-lg text-xs font-bold transition-all", solicitudesSubTab === 'no-necesitan' ? "bg-brand-green text-brand-dark" : "text-white/40 hover:text-white")}
                      >
                        No Necesitan
                      </button>
                    </div>
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-white/20" size={14} />
                      <input
                        type="text"
                        placeholder="Buscar alumno..."
                        value={solicitudesSearch}
                        onChange={e => setSolicitudesSearch(e.target.value)}
                        className="bg-white/5 border border-white/10 rounded-xl py-1.5 pl-8 pr-3 text-sm focus:border-brand-green/50 outline-none transition-all w-44"
                      />
                    </div>
                  </div>

                  {solicitudesSubTab === 'necesitan' && (
                    <div className="flex gap-2 flex-wrap">
                      <Button
                        variant={groupingMode ? "primary" : "secondary"}
                        onClick={() => { if (groupingMode) { setGroupingMode(false); setPendingGroup([]); } else { setGroupingMode(true); } }}
                        className="text-xs"
                      >
                        <Users size={16} />
                        {groupingMode ? "Cancelar Agrupación" : "Modo Agrupación"}
                      </Button>
                      {groupingMode && pendingGroup.length > 0 && (
                        <div className="flex gap-2">
                          <Button variant="secondary" onClick={() => { pendingGroup.forEach(p => toggleDudoso(p.studentId, p.temaIndex)); setPendingGroup([]); setGroupingMode(false); }} className="text-xs border-amber-500/50 text-amber-500 hover:bg-amber-500/10">
                            <HelpCircle size={16} /> Marcar Dudosos ({pendingGroup.length})
                          </Button>
                          <Button variant="secondary" onClick={() => {
                            const conflictId = `cg-${Math.random().toString(36).substr(2, 9)}`;
                            pendingGroup.forEach(p => {
                              setEstudiantes(prev => prev.map(est => {
                                if (est.id === p.studentId) {
                                  const updatedTemas = [...est.temas];
                                  updatedTemas[p.temaIndex] = { ...updatedTemas[p.temaIndex], noAgrupar: true, conflictGroupId: conflictId };
                                  return { ...est, temas: updatedTemas };
                                }
                                return est;
                              }));
                            });
                            setPendingGroup([]); setGroupingMode(false);
                          }} className="text-xs border-red-400/50 text-red-400 hover:bg-red-400/10">
                            <Lock size={16} /> No Agrupar Juntos ({pendingGroup.length})
                          </Button>
                        </div>
                      )}
                      {groupingMode && pendingGroup.length > 1 && (
                        <Button variant="primary" onClick={() => {
                          const groupName = prompt("Nombre del grupo (opcional):") || `Grupo ${manualGroups.length + 1}`;
                          setManualGroups(prev => [...prev, { id: Math.random().toString(36).substr(2, 9), name: groupName, requests: [...pendingGroup] }]);
                          setPendingGroup([]); setGroupingMode(false);
                        }} className="text-xs bg-brand-green text-brand-dark">
                          Confirmar Grupo ({pendingGroup.length})
                        </Button>
                      )}
                    </div>
                  )}
                </div>

                {/* ── Manual Groups Display ─────────────────────────────────── */}
                {manualGroups.length > 0 && solicitudesSubTab === 'necesitan' && (
                  <div className="space-y-3">
                    <h3 className="text-xs font-bold text-white/40 uppercase tracking-wider">Agrupaciones Manuales</h3>
                    <div className="flex flex-wrap gap-3">
                      {manualGroups.map(group => (
                        <div key={group.id} className="bg-brand-green/10 border border-brand-green/30 rounded-xl p-3 flex items-center gap-4">
                          <div>
                            <p className="text-[10px] font-bold text-brand-green uppercase">{group.name}</p>
                            <p className="text-xs text-white/60">{group.requests.length} alumnos</p>
                          </div>
                          <button onClick={() => setManualGroups(prev => prev.filter(g => g.id !== group.id))} className="text-white/20 hover:text-red-400 transition-colors">
                            <X size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* ── No necesitan / Necesitan / Todas ─────────────────────── */}
                {solicitudesSubTab === 'no-necesitan' ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {estudiantes.filter(e => e.noNecesitaClase).map(est => (
                      <Card key={est.id} className="bg-white/5 border-white/5 flex justify-between items-center py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-white/10 rounded-full flex items-center justify-center text-white/40">
                            <User size={20} />
                          </div>
                          <div>
                            <p className="font-bold text-white/90">{est.nombre}</p>
                            <p className="text-[10px] text-white/40 uppercase font-bold">{est.curso}</p>
                          </div>
                        </div>
                        <DeleteButton onDelete={() => { const updated = { ...est, noNecesitaClase: false }; setEstudiantes(prev => prev.map(e => e.id === est.id ? updated : e)); }} size={14} />
                      </Card>
                    ))}
                    {estudiantes.filter(e => e.noNecesitaClase).length === 0 && (
                      <div className="col-span-full py-12 text-center text-white/20 italic">No hay alumnos en esta lista.</div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-12">
                    {Object.keys(TEMARIOS).map(asignatura => {
                      const solicitudesAsignatura = estudiantes.flatMap(est =>
                        est.temas
                          .map((t, i) => ({ est, tema: t, index: i }))
                          .filter(item => item.tema.asignatura === asignatura && !item.est.noNecesitaClase)
                      ).filter(item => !solicitudesSearch || item.est.nombre.toLowerCase().includes(solicitudesSearch.toLowerCase()))
                      .sort((a, b) => {
                        if ((b.tema.prioridad || 0) !== (a.tema.prioridad || 0)) return (b.tema.prioridad || 0) - (a.tema.prioridad || 0);
                        return a.tema.tema.localeCompare(b.tema.tema);
                      });

                      if (solicitudesAsignatura.length === 0) return null;

                      const bach1 = solicitudesAsignatura.filter(s => s.est.curso === '1º Bachillerato');
                      const bach2 = solicitudesAsignatura.filter(s => s.est.curso === '2º Bachillerato / Selectividad' || s.est.curso === '2º Bachillerato' || s.est.curso === 'Selectividad');

                      return (
                        <div key={asignatura} className="space-y-6">
                          <div className="flex items-center gap-4">
                            <div className="h-px flex-1 bg-white/10"></div>
                            <h3 className="text-xl font-bold text-brand-green px-4 py-1 bg-brand-green/10 rounded-full border border-brand-green/20">{asignatura}</h3>
                            <div className="h-px flex-1 bg-white/10"></div>
                          </div>

                          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                            {/* 1º Bachillerato */}
                            <div className="space-y-4">
                              <div className="flex items-center justify-between mb-2">
                                <h4 className="text-xs font-bold text-white/40 uppercase tracking-widest">1º Bachillerato</h4>
                                <span className="text-[10px] bg-white/5 px-2 py-0.5 rounded text-white/40">{bach1.length} solicitudes</span>
                              </div>
                              <Reorder.Group axis="y" values={bach1} onReorder={reordenarSolicitudes} className="space-y-3">
                                {bach1.map((item) => {
                                  const { est, tema, index } = item;
                                  const requestId = `${est.id}-${index}`;
                                  const isSelected = pendingGroup.some(p => p.studentId === est.id && p.temaIndex === index);
                                  const isInGroup = manualGroups.some(g => g.requests.some(p => p.studentId === est.id && p.temaIndex === index));
                                  const isExpanded = expandedRequest === requestId;
                                  return (
                                    <Reorder.Item value={item} key={requestId} dragListener={!groupingMode} className="relative">
                                      <Card onClick={() => { if (groupingMode) { if (isSelected) { setPendingGroup(prev => prev.filter(p => !(p.studentId === est.id && p.temaIndex === index))); } else { setPendingGroup(prev => [...prev, { studentId: est.id, temaIndex: index }]); } } }}
                                        className={cn("relative group transition-all cursor-pointer", isSelected ? "border-brand-green bg-brand-green/5 ring-1 ring-brand-green" : "hover:border-white/20", isInGroup && !isSelected && "opacity-50 border-dashed", tema.urgente && !isSelected && "border-red-500/30 bg-red-500/5", tema.marcadoDudoso && !isSelected && "border-amber-500/30 bg-amber-500/5", tema.noAgrupar && !isSelected && "border-red-400/30 bg-red-400/5")}
                                      >
                                        <div className="flex justify-between items-start">
                                          <div className="space-y-1">
                                            <div className="flex items-center gap-2 flex-wrap">
                                              <span className="font-bold text-sm">{est.nombre}</span>
                                              {tema.urgente && <span className="text-[8px] bg-red-500 text-white px-1.5 py-0.5 rounded-full font-bold">URGENTE</span>}
                                              {tema.marcadoDudoso && <span className="text-[8px] bg-amber-500 text-brand-dark px-1.5 py-0.5 rounded-full font-bold flex items-center gap-1"><HelpCircle size={8} /> DUDOSO</span>}
                                              {tema.noAgrupar && <span className="text-[8px] bg-red-400 text-brand-dark px-1.5 py-0.5 rounded-full font-bold flex items-center gap-1"><Lock size={8} /> CONFLICTO</span>}
                                              {isInGroup && <span className="text-[8px] bg-brand-green/20 text-brand-green px-1.5 py-0.5 rounded-full font-bold border border-brand-green/30">AGRUPADO</span>}
                                            </div>
                                            <p className="text-xs font-medium text-white/90">{tema.tema}</p>
                                            <p className="text-[10px] text-white/40 line-clamp-1">{tema.subtemas.join(', ')}</p>
                                          </div>
                                          <div className="flex items-center gap-2">
                                            <div className="flex flex-col gap-0.5 mr-2">
                                              <button onClick={(e) => { e.stopPropagation(); moverPrioridad(est.id, index, 'subir'); }} className="text-white/20 hover:text-brand-green transition-colors" title="Subir prioridad"><ChevronUp size={12} /></button>
                                              <button onClick={(e) => { e.stopPropagation(); moverPrioridad(est.id, index, 'bajar'); }} className="text-white/20 hover:text-brand-green transition-colors" title="Bajar prioridad"><ChevronDown size={12} /></button>
                                              <button onClick={(e) => { e.stopPropagation(); toggleDudoso(est.id, index); }} className={cn("transition-colors mt-1", tema.marcadoDudoso ? "text-amber-500" : "text-white/20 hover:text-amber-500")} title="Marcar como dudoso"><HelpCircle size={12} /></button>
                                              <button onClick={(e) => { e.stopPropagation(); toggleNoAgrupar(est.id, index); }} className={cn("transition-colors mt-1", tema.noAgrupar ? "text-red-400" : "text-white/20 hover:text-red-400")} title="No agrupar con otros marcados"><Lock size={12} /></button>
                                            </div>
                                            <div className="text-right mr-2">
                                              <p className="font-bold text-brand-green text-sm">{tema.horas}h</p>
                                            </div>
                                            <Button variant="secondary" className="p-1 h-8 w-8" onClick={(e: React.MouseEvent) => { e.stopPropagation(); setExpandedRequest(isExpanded ? null : requestId); }}>
                                              <ChevronRight size={14} className={cn("transition-transform", isExpanded ? "rotate-90" : "")} />
                                            </Button>
                                          </div>
                                        </div>
                                        {isExpanded && (
                                          <div className="mt-4 pt-4 border-t border-white/5 space-y-4">
                                            <div className="grid grid-cols-2 gap-4 text-[10px]">
                                              <div><p className="text-white/40 uppercase font-bold mb-1">Tipos de Clase:</p><p className="text-white/80">{tema.tiposClase.join(', ')}</p></div>
                                              {tema.fechaExamen && <div><p className="text-white/40 uppercase font-bold mb-1">Fecha Examen:</p><p className="text-red-400 font-bold">{tema.fechaExamen}</p></div>}
                                            </div>
                                            <div>
                                              <p className="text-white/40 uppercase font-bold mb-2 text-[10px]">Disponibilidad:</p>
                                              <div className="grid grid-cols-5 gap-0.5">
                                                {DIAS.map(dia => (
                                                  <div key={dia} className="space-y-0.5">
                                                    <p className="text-[8px] text-center text-white/20 uppercase font-bold">{dia.slice(0, 2)}</p>
                                                    <div className="flex flex-col gap-0.5">
                                                      {HORAS.map(hora => {
                                                        const slot = `${dia}-${hora}`;
                                                        const isAvailable = est.disponibilidad.includes(slot);
                                                        return <div key={slot} className={cn("h-1.5 rounded-[1px]", isAvailable ? "bg-brand-green/40" : "bg-white/5")} title={`${dia} ${hora}`} />;
                                                      })}
                                                    </div>
                                                  </div>
                                                ))}
                                              </div>
                                            </div>
                                            {tema.comentarios && <div className="bg-white/5 p-2 rounded-lg italic text-[10px] text-white/60">"{tema.comentarios}"</div>}
                                            <div className="flex justify-between items-center pt-2">
                                              <div className="text-[10px] text-white/40"><p>{est.email}</p><p>{est.telefono}</p></div>
                                              <div className="flex gap-2">
                                                <Button variant="secondary" className="p-1 h-7 w-7" onClick={() => setEditingStudent({ estId: est.id, temaIdx: index })}><Edit2 size={12} /></Button>
                                                <DeleteButton onDelete={() => eliminarSolicitud(est.id, index)} size={12} className="h-7 w-7 p-0" />
                                              </div>
                                            </div>
                                          </div>
                                        )}
                                      </Card>
                                    </Reorder.Item>
                                  );
                                })}
                                {bach1.length === 0 && <div className="py-8 text-center text-white/10 italic text-xs border border-dashed border-white/10 rounded-2xl">Sin solicitudes</div>}
                              </Reorder.Group>
                            </div>

                            {/* 2º Bachillerato */}
                            <div className="space-y-4">
                              <div className="flex items-center justify-between mb-2">
                                <h4 className="text-xs font-bold text-white/40 uppercase tracking-widest">2º Bachillerato</h4>
                                <span className="text-[10px] bg-white/5 px-2 py-0.5 rounded text-white/40">{bach2.length} solicitudes</span>
                              </div>
                              <Reorder.Group axis="y" values={bach2} onReorder={reordenarSolicitudes} className="space-y-3">
                                {bach2.map((item) => {
                                  const { est, tema, index } = item;
                                  const requestId = `${est.id}-${index}`;
                                  const isSelected = pendingGroup.some(p => p.studentId === est.id && p.temaIndex === index);
                                  const isInGroup = manualGroups.some(g => g.requests.some(p => p.studentId === est.id && p.temaIndex === index));
                                  const isExpanded = expandedRequest === requestId;
                                  return (
                                    <Reorder.Item value={item} key={requestId} dragListener={!groupingMode} className="relative">
                                      <Card onClick={() => { if (groupingMode) { if (isSelected) { setPendingGroup(prev => prev.filter(p => !(p.studentId === est.id && p.temaIndex === index))); } else { setPendingGroup(prev => [...prev, { studentId: est.id, temaIndex: index }]); } } }}
                                        className={cn("relative group transition-all cursor-pointer", isSelected ? "border-brand-green bg-brand-green/5 ring-1 ring-brand-green" : "hover:border-white/20", isInGroup && !isSelected && "opacity-50 border-dashed", tema.urgente && !isSelected && "border-red-500/30 bg-red-500/5", tema.marcadoDudoso && !isSelected && "border-amber-500/30 bg-amber-500/5", tema.noAgrupar && !isSelected && "border-red-400/30 bg-red-400/5")}
                                      >
                                        <div className="flex justify-between items-start">
                                          <div className="space-y-1">
                                            <div className="flex items-center gap-2 flex-wrap">
                                              <span className="font-bold text-sm">{est.nombre}</span>
                                              {tema.urgente && <span className="text-[8px] bg-red-500 text-white px-1.5 py-0.5 rounded-full font-bold">URGENTE</span>}
                                              {tema.marcadoDudoso && <span className="text-[8px] bg-amber-500 text-brand-dark px-1.5 py-0.5 rounded-full font-bold flex items-center gap-1"><HelpCircle size={8} /> DUDOSO</span>}
                                              {tema.noAgrupar && <span className="text-[8px] bg-red-400 text-brand-dark px-1.5 py-0.5 rounded-full font-bold flex items-center gap-1"><Lock size={8} /> CONFLICTO</span>}
                                              {isInGroup && <span className="text-[8px] bg-brand-green/20 text-brand-green px-1.5 py-0.5 rounded-full font-bold border border-brand-green/30">AGRUPADO</span>}
                                            </div>
                                            <p className="text-xs font-medium text-white/90">{tema.tema}</p>
                                            <p className="text-[10px] text-white/40 line-clamp-1">{tema.subtemas.join(', ')}</p>
                                          </div>
                                          <div className="flex items-center gap-2">
                                            <div className="flex flex-col gap-0.5 mr-2">
                                              <button onClick={(e) => { e.stopPropagation(); moverPrioridad(est.id, index, 'subir'); }} className="text-white/20 hover:text-brand-green transition-colors" title="Subir prioridad"><ChevronUp size={12} /></button>
                                              <button onClick={(e) => { e.stopPropagation(); moverPrioridad(est.id, index, 'bajar'); }} className="text-white/20 hover:text-brand-green transition-colors" title="Bajar prioridad"><ChevronDown size={12} /></button>
                                              <button onClick={(e) => { e.stopPropagation(); toggleDudoso(est.id, index); }} className={cn("transition-colors mt-1", tema.marcadoDudoso ? "text-amber-500" : "text-white/20 hover:text-amber-500")} title="Marcar como dudoso"><HelpCircle size={12} /></button>
                                              <button onClick={(e) => { e.stopPropagation(); toggleNoAgrupar(est.id, index); }} className={cn("transition-colors mt-1", tema.noAgrupar ? "text-red-400" : "text-white/20 hover:text-red-400")} title="No agrupar con otros marcados"><Lock size={12} /></button>
                                            </div>
                                            <div className="text-right mr-2">
                                              <p className="font-bold text-brand-green text-sm">{tema.horas}h</p>
                                            </div>
                                            <Button variant="secondary" className="p-1 h-8 w-8" onClick={(e: React.MouseEvent) => { e.stopPropagation(); setExpandedRequest(isExpanded ? null : requestId); }}>
                                              <ChevronRight size={14} className={cn("transition-transform", isExpanded ? "rotate-90" : "")} />
                                            </Button>
                                          </div>
                                        </div>
                                        {isExpanded && (
                                          <div className="mt-4 pt-4 border-t border-white/5 space-y-4">
                                            <div className="grid grid-cols-2 gap-4 text-[10px]">
                                              <div><p className="text-white/40 uppercase font-bold mb-1">Tipos de Clase:</p><p className="text-white/80">{tema.tiposClase.join(', ')}</p></div>
                                              {tema.fechaExamen && <div><p className="text-white/40 uppercase font-bold mb-1">Fecha Examen:</p><p className="text-red-400 font-bold">{tema.fechaExamen}</p></div>}
                                            </div>
                                            <div>
                                              <p className="text-white/40 uppercase font-bold mb-2 text-[10px]">Disponibilidad:</p>
                                              <div className="grid grid-cols-5 gap-0.5">
                                                {DIAS.map(dia => (
                                                  <div key={dia} className="space-y-0.5">
                                                    <p className="text-[8px] text-center text-white/20 uppercase font-bold">{dia.slice(0, 2)}</p>
                                                    <div className="flex flex-col gap-0.5">
                                                      {HORAS.map(hora => {
                                                        const slot = `${dia}-${hora}`;
                                                        const isAvailable = est.disponibilidad.includes(slot);
                                                        return <div key={slot} className={cn("h-1.5 rounded-[1px]", isAvailable ? "bg-brand-green/40" : "bg-white/5")} title={`${dia} ${hora}`} />;
                                                      })}
                                                    </div>
                                                  </div>
                                                ))}
                                              </div>
                                            </div>
                                            {tema.comentarios && <div className="bg-white/5 p-2 rounded-lg italic text-[10px] text-white/60">"{tema.comentarios}"</div>}
                                            <div className="flex justify-between items-center pt-2">
                                              <div className="text-[10px] text-white/40"><p>{est.email}</p><p>{est.telefono}</p></div>
                                              <div className="flex gap-2">
                                                <Button variant="secondary" className="p-1 h-7 w-7" onClick={() => setEditingStudent({ estId: est.id, temaIdx: index })}><Edit2 size={12} /></Button>
                                                <DeleteButton onDelete={() => eliminarSolicitud(est.id, index)} size={12} className="h-7 w-7 p-0" />
                                              </div>
                                            </div>
                                          </div>
                                        )}
                                      </Card>
                                    </Reorder.Item>
                                  );
                                })}
                                {bach2.length === 0 && <div className="py-8 text-center text-white/10 italic text-xs border border-dashed border-white/10 rounded-2xl">Sin solicitudes</div>}
                              </Reorder.Group>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                    {estudiantes.filter(e => !e.noNecesitaClase && e.temas.length > 0).length === 0 && (
                      <div className="py-24 text-center text-white/10 italic border border-dashed border-white/10 rounded-3xl">No hay solicitudes activas para mostrar por asignatura.</div>
                    )}
                    {solicitudesSubTab === 'todas' && estudiantes.filter(e => e.noNecesitaClase).length > 0 && (
                      <div className="space-y-4">
                        <div className="flex items-center gap-4">
                          <div className="h-px flex-1 bg-white/10"></div>
                          <h3 className="text-sm font-bold text-white/40 px-4 py-1 bg-white/5 rounded-full border border-white/10">No necesitan clase esta semana</h3>
                          <div className="h-px flex-1 bg-white/10"></div>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                          {estudiantes.filter(e => e.noNecesitaClase && (!solicitudesSearch || e.nombre.toLowerCase().includes(solicitudesSearch.toLowerCase()))).map(est => (
                            <Card key={est.id} className="bg-white/5 border-white/5 flex justify-between items-center py-4">
                              <div className="flex items-center gap-3">
                                <div className="w-10 h-10 bg-white/10 rounded-full flex items-center justify-center text-white/40">
                                  <User size={20} />
                                </div>
                                <div>
                                  <p className="font-bold text-white/90">{est.nombre}</p>
                                  <p className="text-[10px] text-white/40 uppercase font-bold">{est.curso}</p>
                                </div>
                              </div>
                              <DeleteButton onDelete={() => { const updated = { ...est, noNecesitaClase: false }; setEstudiantes(prev => prev.map(e => e.id === est.id ? updated : e)); }} size={14} />
                            </Card>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

              </div>
            )}
          </motion.div>
        </div>
      </main>

      {/* ── Modal: Editar solicitud de alumno ─────────────────────────────── */}
      {editingStudent && editTemaForm && (() => {
        const est = estudiantes.find(e => e.id === editingStudent.estId);
        if (!est) return null;
        return (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
            <Card className="max-w-lg w-full space-y-5 max-h-[90vh] overflow-y-auto custom-scrollbar">
              <div className="flex justify-between items-center">
                <div>
                  <h3 className="font-bold text-lg">Editar Solicitud</h3>
                  <p className="text-xs text-white/40">{est.nombre} · {editTemaForm.asignatura}</p>
                </div>
                <button onClick={() => setEditingStudent(null)} className="text-white/30 hover:text-white transition-colors"><X size={20} /></button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Tema</label>
                  <Input value={editTemaForm.tema} onChange={(v: string) => setEditTemaForm(f => f ? { ...f, tema: v } : f)} />
                </div>

                <div>
                  <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Subtemas <span className="text-white/20 normal-case font-normal">(uno por línea)</span></label>
                  <textarea
                    value={editTemaForm.subtemas.join('\n')}
                    onChange={e => setEditTemaForm(f => f ? { ...f, subtemas: e.target.value.split('\n').filter(s => s.trim()) } : f)}
                    rows={3}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white resize-none focus:border-brand-green/50 outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Horas</label>
                    <input
                      type="number" min={1} max={20}
                      value={editTemaForm.horas}
                      onChange={e => setEditTemaForm(f => f ? { ...f, horas: Number(e.target.value) } : f)}
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:border-brand-green/50 outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Nivel (0-10)</label>
                    <input
                      type="number" min={0} max={10}
                      value={editTemaForm.nota}
                      onChange={e => setEditTemaForm(f => f ? { ...f, nota: Number(e.target.value) } : f)}
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:border-brand-green/50 outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Fecha de examen</label>
                  <input
                    type="date"
                    value={editTemaForm.fechaExamen || ''}
                    onChange={e => setEditTemaForm(f => f ? { ...f, fechaExamen: e.target.value || null } : f)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:border-brand-green/50 outline-none"
                  />
                </div>

                <div>
                  <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Comentarios</label>
                  <textarea
                    value={editTemaForm.comentarios}
                    onChange={e => setEditTemaForm(f => f ? { ...f, comentarios: e.target.value } : f)}
                    rows={2}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white resize-none focus:border-brand-green/50 outline-none"
                    placeholder="Qué le cuesta más..."
                  />
                </div>

                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editTemaForm.urgente}
                    onChange={e => setEditTemaForm(f => f ? { ...f, urgente: e.target.checked } : f)}
                    className="accent-red-500 w-4 h-4"
                  />
                  <span className="text-sm font-bold text-red-400">Marcar como urgente</span>
                </label>
              </div>

              <div className="flex gap-3 pt-2">
                <Button className="flex-1" onClick={guardarEdicionTema}>Guardar cambios</Button>
                <Button variant="secondary" onClick={() => setEditingStudent(null)}>Cancelar</Button>
              </div>
            </Card>
          </div>
        );
      })()}

      {showAddClaseManual && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <Card className="max-w-lg w-full space-y-6 relative">
            <button 
              onClick={() => setShowAddClaseManual(null)}
              className="absolute top-4 right-4 text-white/40 hover:text-white"
            >
              <LogOut size={24} className="rotate-45" />
            </button>
            <h2 className="text-2xl font-bold">Añadir Clase Manual</h2>
            <p className="text-sm text-white/40">Slot: {showAddClaseManual.slot}</p>

            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-white/60">Asignatura</label>
                <select 
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white"
                  value={manualClaseData.asignatura}
                  onChange={(e) => setManualClaseData({...manualClaseData, asignatura: e.target.value})}
                >
                  <option value="">Seleccionar...</option>
                  {Object.keys(TEMARIOS).map(m => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>

              <Input 
                label="Tema" 
                value={manualClaseData.tema} 
                onChange={(v: string) => setManualClaseData({...manualClaseData, tema: v})} 
              />
              
              <Input 
                label="Subtema" 
                value={manualClaseData.subtema} 
                onChange={(v: string) => setManualClaseData({...manualClaseData, subtema: v})} 
              />

              <div className="space-y-2">
                <label className="text-sm font-medium text-white/60">Profesor</label>
                <select 
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white"
                  value={manualClaseData.profesorId}
                  onChange={(e) => setManualClaseData({...manualClaseData, profesorId: Number(e.target.value)})}
                >
                  <option value={0}>Seleccionar...</option>
                  {profesores.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-white/60">
                  Alumnos <span className="text-brand-green font-bold">({manualClaseData.alumnosIds.length} seleccionados)</span>
                </label>
                <div className="max-h-40 overflow-y-auto bg-white/5 rounded-xl p-2 border border-white/10 space-y-1">
                  {estudiantes.filter(e => !e.noNecesitaClase).map(e => {
                    const checked = manualClaseData.alumnosIds.includes(e.id);
                    return (
                      <label key={e.id} className="flex items-center gap-2 cursor-pointer px-2 py-1 rounded-lg hover:bg-white/5 transition-colors">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            const ids = checked
                              ? manualClaseData.alumnosIds.filter(id => id !== e.id)
                              : [...manualClaseData.alumnosIds, e.id];
                            setManualClaseData({ ...manualClaseData, alumnosIds: ids });
                          }}
                          className="accent-brand-green"
                        />
                        <span className="text-xs text-white/80 flex-1">{e.nombre} {e.apellidos || ''}</span>
                        <span className="text-[10px] text-white/30">{e.curso}</span>
                      </label>
                    );
                  })}
                  {estudiantes.filter(e => !e.noNecesitaClase).length === 0 && (
                    <p className="text-[10px] text-white/30 text-center py-2">No hay alumnos disponibles</p>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-white/60">Capacidad máxima</label>
                <input
                  type="number" min={1} max={10}
                  value={manualClaseData.capacidadMax}
                  onChange={(e) => setManualClaseData({ ...manualClaseData, capacidadMax: Number(e.target.value) })}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white"
                />
              </div>
            </div>

            <Button className="w-full" onClick={() => {
              const prof = profesores.find(p => p.id === manualClaseData.profesorId);
              if (!prof || !manualClaseData.asignatura) {
                alert('Completa los campos obligatorios');
                return;
              }

              const selectedAlumnos = estudiantes.filter(e => manualClaseData.alumnosIds.includes(e.id));

              const nuevaClase: ClasePlanificada = {
                tipo: 'Manual',
                curso: selectedAlumnos[0]?.curso || 'Varios',
                asignatura: manualClaseData.asignatura,
                tema: manualClaseData.tema,
                subtema: manualClaseData.subtema,
                nivelGrupo: 'Manual',
                estudiantes: selectedAlumnos,
                nombresAlumnos: selectedAlumnos.map(a => a.nombre),
                tiposClase: ['Manual'],
                profesor: prof,
                slot: showAddClaseManual.slot,
                capacidad: manualClaseData.capacidadMax,
                urgente: false,
                esPrueba: false,
                esIndividual: manualClaseData.capacidadMax === 1,
                comentarios: [],
                archivos: []
              };

              setClasesPlanificadas([...clasesPlanificadas, nuevaClase]);
              setShowAddClaseManual(null);
              setManualClaseData({ asignatura: '', tema: '', subtema: '', profesorId: 0, alumnosIds: [], capacidadMax: 5 });
            }}>Añadir Clase</Button>
          </Card>
        </div>
      )}
    </div>
  );

  if (screen === 'dashboard') {
    return (
      <>
        {renderDashboard()}
      </>
    );
  }

  return (
    <div className="min-h-screen bg-brand-dark text-white p-4 md:p-8 custom-scrollbar">
      {/* ── Stripe notification banner ─────────────────────────────────────────── */}
      <AnimatePresence>
        {stripeNotification && (
          <motion.div
            initial={{ opacity: 0, y: -40 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -40 }}
            className={`fixed top-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-6 py-4 rounded-2xl shadow-2xl border text-sm font-bold
              ${stripeNotification === 'success'
                ? 'bg-brand-green text-brand-dark border-brand-green'
                : 'bg-red-500/20 text-white border-red-500/30'}`}
          >
            {stripeNotification === 'success'
              ? <><CheckCircle2 size={20} /> ¡Pago completado! Tus créditos serán acreditados en breve.</>
              : <><AlertCircle size={20} /> Pago cancelado. Puedes intentarlo de nuevo cuando quieras.</>}
            <button onClick={() => setStripeNotification(null)} className="ml-2 opacity-60 hover:opacity-100"><X size={16} /></button>
          </motion.div>
        )}
      </AnimatePresence>
      <main className="max-w-7xl mx-auto">
        <AnimatePresence mode="wait">
          <motion.div
            key={screen}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.3 }}
          >
            {screen === 'recuperar-contrasena' && renderRecuperarContrasena()}
            {screen === 'inicial' && renderInitial()}
            {screen === 'opciones-nuevo' && renderOpcionesNuevo()}
            {screen === 'opciones-recurrente' && renderOpcionesRecurrente()}
            {screen === 'login-alumno' && renderLoginAlumno()}
            {screen === 'login-admin' && renderLoginAdmin()}
            {screen === 'login-entrenador' && renderLoginEntrenador()}
            {screen === 'menu-alumno-prueba' && renderMenuAlumnoPrueba()}
            {screen === 'menu-alumno-recurrente' && renderMenuAlumnoRecurrente()}
            {screen === 'perfil' && renderPerfil()}
            {screen === 'mis-solicitudes' && renderMisSolicitudes()}
            {screen === 'horario-semanal' && renderHorarioSemanal()}
            {screen === 'mis-reservas' && renderMisReservas()}
            {screen === 'tienda' && renderTienda()}
            {screen === 'disponibilidad' && renderDisponibilidad()}
            {screen === 'asignatura' && renderAsignatura()}
            {screen === 'bloques' && renderBloques()}
            {screen === 'temas' && renderTemas()}
            {screen === 'subtemas' && renderSubtemas()}
            {screen === 'detalles' && renderDetalles()}
            {screen === 'confirmacion' && (
              <Card className="max-w-2xl mx-auto space-y-8">
                <h2 className="text-2xl font-bold">Resumen de tu Solicitud</h2>
                <div className="space-y-4">
                  {estudianteActual?.temas.map((t, i) => (
                    <div key={i} className="p-4 bg-white/5 rounded-xl border border-white/10 flex justify-between items-center">
                      <div>
                        <div className="flex justify-between items-start mb-2">
                          <span className="font-bold text-brand-green">{t.asignatura}</span>
                          <span className="text-xs bg-white/10 px-2 py-1 rounded-full ml-2">{t.horas}h solicitadas</span>
                        </div>
                        <p className="text-sm font-medium">{t.tema}</p>
                        <p className="text-xs text-white/40 mt-1">{(t.subtemas || []).join(', ')}</p>
                      </div>
                      <div className="flex gap-2">
                        <Button variant="secondary" className="px-3 py-2" onClick={() => {
                          const cursoKey = t.curso;
                          let bloqueEncontrado = '';
                          for (const b of Object.keys(TEMARIOS[t.asignatura][cursoKey])) {
                            if (TEMARIOS[t.asignatura][cursoKey][b][t.tema]) {
                              bloqueEncontrado = b;
                              break;
                            }
                          }

                          setRequestData({
                            asignatura: t.asignatura,
                            bloques: [bloqueEncontrado],
                            temas: [t.tema],
                            subtemas: t.subtemas.map(s => ({ bloque: bloqueEncontrado, tema: t.tema, subtema: s })),
                            nivel: t.nota,
                            horas: t.horas,
                            fechaExamen: t.fechaExamen || '',
                            tiposClase: t.tiposClase,
                            comentarios: t.comentarios,
                            archivos: t.archivos || []
                          });
                          setEditingTemaIndex(i);
                          setScreen('subtemas');
                        }}>
                          <Settings size={16} />
                        </Button>
                        <Button variant="danger" className="px-3 py-2" onClick={() => {
                          if (confirm('¿Eliminar esta solicitud?')) {
                            const updatedTemas = [...estudianteActual!.temas];
                            updatedTemas.splice(i, 1);
                            const updated = { ...estudianteActual!, temas: updatedTemas };
                            setEstudianteActual(updated);
                            setEstudiantes(prev => prev.map(e => e.id === updated.id ? updated : e));
                          }
                        }}>
                          <Trash2 size={16} />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="flex gap-4">
                  <Button variant="secondary" className="flex-1" onClick={() => {
                    setRequestData(INITIAL_REQUEST_DATA);
                    setScreen('asignatura');
                  }}>Solicitar Otra</Button>
                  <Button className="flex-1" onClick={() => {
                    // No reseteamos esNuevo/tienePrueba aquí para que el admin lo vea en la planificación
                    setRequestData(INITIAL_REQUEST_DATA);
                    setScreen('gracias');
                    // Fire Make webhook: solicitud planificador or prueba
                    if (estudianteActual) {
                      if (estudianteActual.tienePrueba) {
                        notificationService.confirmacionSolicitudPrueba(estudianteActual).catch(console.error);
                      } else {
                        notificationService.confirmacionSolicitud(estudianteActual).catch(console.error);
                      }
                      databaseService.saveRequest(
                        estudianteActual.id,
                        estudianteActual.temas[estudianteActual.temas.length - 1]
                      ).catch(console.error);
                    }
                  }}>Finalizar Solicitud</Button>
                </div>
              </Card>
            )}
            {screen === 'gracias' && (
              <div className="max-w-md mx-auto text-center space-y-8 py-12">
                <div className="h-20 w-20 bg-brand-green/20 rounded-full flex items-center justify-center text-brand-green mx-auto">
                  <CheckCircle2 size={40} />
                </div>
                <div className="space-y-4">
                  <h2 className="text-4xl font-bold">¡Solicitud Enviada!</h2>
                  <p className="text-white/60">Hemos recibido tu solicitud correctamente. Te contactaremos pronto con la planificación.</p>
                </div>
                <Button className="w-full" onClick={() => {
                  if (estudianteActual?.rol === 'alumno_prueba') {
                    setScreen('menu-alumno-prueba');
                  } else {
                    setScreen('menu-alumno-recurrente');
                  }
                }}>Volver al Menú</Button>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </main>

    </div>
  );
}
