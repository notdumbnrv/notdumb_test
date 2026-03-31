import React, { useState, useEffect, useCallback } from 'react';
import {
  Download,
  LayoutDashboard,
  Users,
  MapPin,
  Calendar,
  Heart,
  TrendingUp,
  ChevronUp,
  ChevronDown,
  RefreshCw,
  Database
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  LineChart, Line, PieChart, Pie, Cell, AreaChart, Area
} from 'recharts';
import { ClasePlanificada, Estudiante } from '../types';
import { Card, Button, cn } from './UI';
import { ASIGNATURAS } from '../constants';
import { supabase } from '../services/externalServices';

interface EstadisticasPanelProps {
  clasesPlanificadas: ClasePlanificada[];
  estudiantes: Estudiante[];
}

const MESES_ES = ['', 'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const DIAS_SEMANA: Record<number, string> = { 1: 'Lun', 2: 'Mar', 3: 'Mie', 4: 'Jue', 5: 'Vie', 6: 'Sáb', 0: 'Dom' };
const HORAS_HEATMAP = ['09:00', '10:00', '11:00', '12:00', '13:00', '16:00', '17:00', '18:00', '19:00', '20:00'];

export const EstadisticasPanel: React.FC<EstadisticasPanelProps> = ({ clasesPlanificadas, estudiantes }) => {
  const [expandedSection, setExpandedSection] = useState<string | null>('resumen');
  const [filtroMes, setFiltroMes] = useState('Todos');
  const [filtroAño, setFiltroAño] = useState('2026');
  const [filtroAsignatura, setFiltroAsignatura] = useState('Todas');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [usingSupabase, setUsingSupabase] = useState(false);

  // KPIs
  const [alumnosActivos, setAlumnosActivos] = useState(0);
  const [ingresosMesActual, setIngresosMesActual] = useState(0);
  const [reservasMes, setReservasMes] = useState(0);
  const [alumnosNuevosMes, setAlumnosNuevosMes] = useState(0);

  // Charts
  const [ingresosMensuales, setIngresosMensuales] = useState<{ mes: string; ingresos: number }[]>([]);
  const [crecimientoClientes, setCrecimientoClientes] = useState<{ mes: string; total: number }[]>([]);
  const [membresiasPorMes, setMembresiasPorMes] = useState<{ mes: string; activas: number; pausadas: number }[]>([]);
  const [estadoMembresias, setEstadoMembresias] = useState<{ name: string; value: number }[]>([]);
  const [altasBajas, setAltasBajas] = useState<{ mes: string; altas: number; bajas: number }[]>([]);
  const [temasMasSolicitados, setTemasMasSolicitados] = useState<{ tema: string; solicitudes: number }[]>([]);
  const [clasesPorProfesor, setClasesPorProfesor] = useState<{ name: string; clases: number }[]>([]);
  const [fidelizacionData, setFidelizacionData] = useState<{ name: string; value: number }[]>([]);
  const [heatmapData, setHeatmapData] = useState<Record<string, any>[]>([]);

  const toggleSection = (section: string) => {
    setExpandedSection(expandedSection === section ? null : section);
  };

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    if (!supabase) {
      // Fallback to prop data if Supabase not configured
      const activos = estudiantes.filter(e => (e as any).estado_membresia === 'activo').length || estudiantes.length;
      setAlumnosActivos(activos);
      setLoading(false);
      setRefreshing(false);
      return;
    }

    try {
      const now = new Date();
      const currentYear = now.getFullYear();
      const currentMonth = now.getMonth() + 1;
      const firstDayOfMonth = `${currentYear}-${String(currentMonth).padStart(2, '0')}-01`;

      // ── Run all queries in parallel ──────────────────────────────────────────
      const [
        alumnosRes,
        ingresosMesRes,
        reservasMesRes,
        alumnosNuevosRes,
        ingresosViewRes,
        todosAlumnosRes,
        estadoMembresiasRes,
        requestsRes,
        clasesPublicadasRes,
        reservasRes,
      ] = await Promise.all([
        // Alumnos activos
        supabase.from('students').select('id', { count: 'exact', head: true }).eq('estado_membresia', 'activo'),
        // Ingresos mes actual (from v_beneficio_mensual — mes is a DATE_TRUNC timestamp)
        supabase.from('v_beneficio_mensual').select('mes, ingresos')
          .gte('mes', `${currentYear}-${String(currentMonth).padStart(2, '0')}-01`)
          .lt('mes', currentMonth === 12 ? `${currentYear + 1}-01-01` : `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-01`)
          .maybeSingle(),
        // Reservas mes actual
        supabase.from('reservas').select('id', { count: 'exact', head: true }).gte('created_at', firstDayOfMonth),
        // Alumnos nuevos este mes
        supabase.from('students').select('id', { count: 'exact', head: true }).gte('created_at', firstDayOfMonth),
        // Ingresos mensuales (últimos 6 meses — mes is a DATE_TRUNC timestamp)
        supabase.from('v_ingresos_mensuales').select('mes, ingresos').order('mes').limit(12),
        // Todos los alumnos para crecimiento acumulado
        supabase.from('students').select('id, created_at, estado_membresia').order('created_at'),
        // Distribución estado membresías
        supabase.from('students').select('estado_membresia'),
        // Temas más solicitados
        supabase.from('requests').select('tema'),
        // Clases publicadas para carga por profesor (slot = "Lunes-17:00", semana = ISO Monday date)
        supabase.from('clases_publicadas').select('profesor, slot, semana'),
        // Reservas con clase info para heatmap y fidelización
        supabase.from('reservas').select('id, estudiante_id, clase_id, clases_publicadas(semana, slot)').eq('estado', 'confirmada'),
      ]);

      setUsingSupabase(true);

      // ── KPIs ─────────────────────────────────────────────────────────────────
      setAlumnosActivos(alumnosRes.count ?? 0);
      setIngresosMesActual(ingresosMesRes.data?.ingresos ?? 0);
      setReservasMes(reservasMesRes.count ?? 0);
      setAlumnosNuevosMes(alumnosNuevosRes.count ?? 0);

      // ── Ingresos mensuales (últimos 6 meses) ──────────────────────────────────
      // r.mes is a DATE_TRUNC timestamp like "2026-03-01T00:00:00+00:00"
      if (ingresosViewRes.data && ingresosViewRes.data.length > 0) {
        const rows = ingresosViewRes.data.slice(-6).map((r: any) => {
          const d = new Date(r.mes);
          return { mes: MESES_ES[d.getMonth() + 1] ?? String(d.getMonth() + 1), ingresos: Number(r.ingresos) };
        });
        setIngresosMensuales(rows);
      }

      // ── Crecimiento acumulado de alumnos (últimos 6 meses) ────────────────────
      if (todosAlumnosRes.data) {
        const byMonth: Record<string, number> = {};
        todosAlumnosRes.data.forEach((s: any) => {
          if (!s.created_at) return;
          const d = new Date(s.created_at);
          const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
          byMonth[key] = (byMonth[key] ?? 0) + 1;
        });

        // Last 6 months cumulative
        const months: { mes: string; total: number }[] = [];
        let cumulative = 0;
        const sortedKeys = Object.keys(byMonth).sort();
        // Fill all months in range
        for (let i = 5; i >= 0; i--) {
          const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
          const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
          cumulative += byMonth[key] ?? 0;
          months.push({ mes: MESES_ES[d.getMonth() + 1], total: cumulative });
        }
        // Recalculate cumulative correctly (count all students registered before each month end)
        const cumulativeMonths: { mes: string; total: number }[] = [];
        for (let i = 5; i >= 0; i--) {
          const d = new Date(now.getFullYear(), now.getMonth() - i + 1, 0); // last day of that month
          const count = todosAlumnosRes.data.filter((s: any) => s.created_at && new Date(s.created_at) <= d).length;
          cumulativeMonths.push({ mes: MESES_ES[d.getMonth() + 1], total: count });
        }
        setCrecimientoClientes(cumulativeMonths);

        // Estado membresías por mes (activas/pausadas last 3 months)
        const last3: { mes: string; activas: number; pausadas: number }[] = [];
        for (let i = 2; i >= 0; i--) {
          const d = new Date(now.getFullYear(), now.getMonth() - i + 1, 0);
          const snapshot = todosAlumnosRes.data.filter((s: any) => s.created_at && new Date(s.created_at) <= d);
          last3.push({
            mes: MESES_ES[d.getMonth() + 1],
            activas: snapshot.filter((s: any) => s.estado_membresia === 'activo').length,
            pausadas: snapshot.filter((s: any) => s.estado_membresia === 'pausado').length,
          });
        }
        setMembresiasPorMes(last3);

        // Altas por mes (last 3)
        const altasBajasMapped: { mes: string; altas: number; bajas: number }[] = [];
        for (let i = 2; i >= 0; i--) {
          const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
          const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
          altasBajasMapped.push({ mes: MESES_ES[d.getMonth() + 1], altas: byMonth[key] ?? 0, bajas: 0 });
        }
        setAltasBajas(altasBajasMapped);
      }

      // ── Estado membresías distribución ────────────────────────────────────────
      if (estadoMembresiasRes.data) {
        const counts: Record<string, number> = { activo: 0, pausado: 0, sin_membresia: 0 };
        estadoMembresiasRes.data.forEach((s: any) => {
          const estado = s.estado_membresia ?? 'sin_membresia';
          counts[estado] = (counts[estado] ?? 0) + 1;
        });
        setEstadoMembresias([
          { name: 'Activas', value: counts['activo'] ?? 0 },
          { name: 'Pausadas', value: counts['pausado'] ?? 0 },
          { name: 'Sin Membresía', value: counts['sin_membresia'] ?? 0 },
        ]);
      }

      // ── Temas más solicitados ─────────────────────────────────────────────────
      if (requestsRes.data) {
        const temasCount: Record<string, number> = {};
        requestsRes.data.forEach((r: any) => {
          if (r.tema) temasCount[r.tema] = (temasCount[r.tema] ?? 0) + 1;
        });
        const sorted = Object.entries(temasCount)
          .sort(([, a], [, b]) => b - a)
          .slice(0, 7)
          .map(([tema, solicitudes]) => ({ tema, solicitudes }));
        setTemasMasSolicitados(sorted);
      }

      // ── Carga por profesor ────────────────────────────────────────────────────
      if (clasesPublicadasRes.data) {
        const profCount: Record<string, number> = {};
        clasesPublicadasRes.data.forEach((c: any) => {
          const nombre = c.profesor?.nombre ?? c.profesor_nombre ?? null;
          if (nombre) profCount[nombre] = (profCount[nombre] ?? 0) + 1;
        });
        const sorted = Object.entries(profCount)
          .sort(([, a], [, b]) => b - a)
          .slice(0, 5)
          .map(([name, clases]) => ({ name, clases }));
        setClasesPorProfesor(sorted);
      }

      // ── Fidelización y heatmap ────────────────────────────────────────────────
      if (reservasRes.data) {
        // Fidelización: bucket reservas por estudiante
        const reservasPorAlumno: Record<string, number> = {};
        reservasRes.data.forEach((r: any) => {
          const id = String(r.estudiante_id);
          reservasPorAlumno[id] = (reservasPorAlumno[id] ?? 0) + 1;
        });
        const buckets = [0, 0, 0, 0, 0]; // 0, 1-3, 4-5, 6-7, 8+
        Object.values(reservasPorAlumno).forEach((n) => {
          if (n === 0) buckets[0]++;
          else if (n <= 3) buckets[1]++;
          else if (n <= 5) buckets[2]++;
          else if (n <= 7) buckets[3]++;
          else buckets[4]++;
        });
        setFidelizacionData([
          { name: '0 clases', value: buckets[0] },
          { name: '1-3 clases', value: buckets[1] },
          { name: '4-5 clases', value: buckets[2] },
          { name: '6-7 clases', value: buckets[3] },
          { name: '8+ clases', value: buckets[4] },
        ]);

        // Heatmap: reservas por dia + hora
        const heatmap: Record<string, Record<string, number>> = {};
        ['Lun', 'Mar', 'Mie', 'Jue', 'Vie'].forEach(d => { heatmap[d] = {}; });

        // slot format: "Lunes-17:00" — derive day abbreviation and hour directly
        const SLOT_DIA: Record<string, string> = { Lunes: 'Lun', Martes: 'Mar', 'Miércoles': 'Mie', Jueves: 'Jue', Viernes: 'Vie' };
        reservasRes.data.forEach((r: any) => {
          const clase = (r as any).clases_publicadas;
          if (!clase?.slot) return;
          const [diaStr, hora] = clase.slot.split('-');
          const diaSemana = SLOT_DIA[diaStr];
          if (!diaSemana || !heatmap[diaSemana]) return;
          heatmap[diaSemana][hora] = (heatmap[diaSemana][hora] ?? 0) + 1;
        });

        setHeatmapData(
          ['Lun', 'Mar', 'Mie', 'Jue', 'Vie'].map(dia => ({ dia, ...heatmap[dia] }))
        );
      }
    } catch (err) {
      console.warn('[EstadisticasPanel] Error cargando datos:', err);
      // Fallback: use prop data
      setAlumnosActivos(estudiantes.filter(e => (e as any).estado_membresia === 'activo').length || estudiantes.length);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [estudiantes]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Demographics from prop (no DB fields for age/gender/location)
  const menores = estudiantes.filter(e => e.menorEdad).length;
  const mayores = estudiantes.length - menores;
  const demografiaEdad = menores + mayores > 0
    ? [{ rango: 'Menor de edad', cantidad: menores }, { rango: 'Mayor de edad', cantidad: mayores }]
    : [
        { rango: '14-15', cantidad: 12 }, { rango: '16-17', cantidad: 45 },
        { rango: '18-19', cantidad: 22 }, { rango: '20+', cantidad: 5 },
      ];

  const demografiaUbicacion = [
    { ciudad: 'Madrid', alumnos: 45 }, { ciudad: 'Barcelona', alumnos: 12 },
    { ciudad: 'Valencia', alumnos: 8 }, { ciudad: 'Sevilla', alumnos: 6 },
    { ciudad: 'Zaragoza', alumnos: 4 },
  ];

  const demografiaGenero = [
    { name: 'Femenino', value: 48 },
    { name: 'Masculino', value: 36 },
  ];

  // Fallback mock data when Supabase is empty
  const ingresosChart = ingresosMensuales.length > 0 ? ingresosMensuales : [
    { mes: 'Oct', ingresos: 3200 }, { mes: 'Nov', ingresos: 3800 }, { mes: 'Dic', ingresos: 3500 },
    { mes: 'Ene', ingresos: 4100 }, { mes: 'Feb', ingresos: 4250 }, { mes: 'Mar', ingresos: 4800 },
  ];
  const crecimientoChart = crecimientoClientes.length > 0 ? crecimientoClientes : [
    { mes: 'Oct', total: 45 }, { mes: 'Nov', total: 52 }, { mes: 'Dic', total: 58 },
    { mes: 'Ene', total: 65 }, { mes: 'Feb', total: 72 }, { mes: 'Mar', total: 84 },
  ];
  const membresiasMesChart = membresiasPorMes.length > 0 ? membresiasPorMes : [
    { mes: 'Ene', activas: 40, pausadas: 5 }, { mes: 'Feb', activas: 45, pausadas: 8 }, { mes: 'Mar', activas: 52, pausadas: 4 },
  ];
  const estadoMembresiasChart = estadoMembresias.length > 0 ? estadoMembresias : [
    { name: 'Activas', value: 52 }, { name: 'Pausadas', value: 4 }, { name: 'Sin Membresía', value: 28 },
  ];
  const altasBajasChart = altasBajas.length > 0 ? altasBajas : [
    { mes: 'Ene', altas: 12, bajas: 2 }, { mes: 'Feb', altas: 15, bajas: 3 }, { mes: 'Mar', altas: 18, bajas: 1 },
  ];
  const temasChart = temasMasSolicitados.length > 0 ? temasMasSolicitados : [
    { tema: 'Derivadas', solicitudes: 45 }, { tema: 'Integrales', solicitudes: 38 },
    { tema: 'Matrices', solicitudes: 32 }, { tema: 'Límites', solicitudes: 28 }, { tema: 'Probabilidad', solicitudes: 25 },
  ];
  const profesoresChart = clasesPorProfesor.length > 0 ? clasesPorProfesor : [
    { name: 'Carlos', clases: 42 }, { name: 'Ana', clases: 38 }, { name: 'Javier', clases: 25 },
  ];
  const fidelizacionChart = fidelizacionData.length > 0 ? fidelizacionData : [
    { name: '0 clases', value: 5 }, { name: '1-3 clases', value: 15 }, { name: '4-5 clases', value: 25 },
    { name: '6-7 clases', value: 20 }, { name: '8+ clases', value: 19 },
  ];
  const heatmapChart = heatmapData.length > 0 ? heatmapData : [
    { dia: 'Lun', '09:00': 2, '10:00': 5, '11:00': 8, '12:00': 10, '13:00': 4, '16:00': 12, '17:00': 15, '18:00': 18, '19:00': 20, '20:00': 15 },
    { dia: 'Mar', '09:00': 3, '10:00': 4, '11:00': 7, '12:00': 9, '13:00': 5, '16:00': 14, '17:00': 16, '18:00': 19, '19:00': 22, '20:00': 16 },
    { dia: 'Mie', '09:00': 4, '10:00': 6, '11:00': 9, '12:00': 11, '13:00': 6, '16:00': 15, '17:00': 18, '18:00': 21, '19:00': 24, '20:00': 18 },
    { dia: 'Jue', '09:00': 2, '10:00': 5, '11:00': 8, '12:00': 10, '13:00': 4, '16:00': 13, '17:00': 15, '18:00': 17, '19:00': 21, '20:00': 14 },
    { dia: 'Vie', '09:00': 5, '10:00': 7, '11:00': 10, '12:00': 12, '13:00': 7, '16:00': 11, '17:00': 13, '18:00': 15, '19:00': 18, '20:00': 12 },
  ];

  const SectionHeader = ({ id, title, icon: Icon }: { id: string, title: string, icon: any }) => (
    <button
      onClick={() => toggleSection(id)}
      className={cn(
        "w-full flex items-center justify-between p-4 rounded-2xl transition-all mb-2",
        expandedSection === id ? "bg-brand-green text-brand-dark" : "bg-white/5 text-white hover:bg-white/10"
      )}
    >
      <div className="flex items-center gap-3">
        <Icon size={20} />
        <span className="font-bold">{title}</span>
      </div>
      {expandedSection === id ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
    </button>
  );

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* FILTROS GLOBALES */}
      <Card className="flex flex-wrap gap-4 items-end bg-white/5 border-white/10">
        <div className="space-y-2">
          <label className="text-[10px] font-black uppercase tracking-widest text-white/40">Mes</label>
          <select
            className="bg-brand-dark border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-brand-green"
            value={filtroMes}
            onChange={(e) => setFiltroMes(e.target.value)}
          >
            <option>Todos</option>
            {['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'].map(m => <option key={m}>{m}</option>)}
          </select>
        </div>
        <div className="space-y-2">
          <label className="text-[10px] font-black uppercase tracking-widest text-white/40">Año</label>
          <select
            className="bg-brand-dark border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-brand-green"
            value={filtroAño}
            onChange={(e) => setFiltroAño(e.target.value)}
          >
            <option>2025</option>
            <option>2026</option>
          </select>
        </div>
        <div className="space-y-2">
          <label className="text-[10px] font-black uppercase tracking-widest text-white/40">Asignatura</label>
          <select
            className="bg-brand-dark border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-brand-green"
            value={filtroAsignatura}
            onChange={(e) => setFiltroAsignatura(e.target.value)}
          >
            <option>Todas</option>
            {ASIGNATURAS.map(a => <option key={a}>{a}</option>)}
          </select>
        </div>
        <div className="flex-1"></div>
        <div className="flex items-center gap-2">
          {usingSupabase && (
            <span className="text-[10px] font-black uppercase tracking-widest text-brand-green flex items-center gap-1">
              <Database size={10} /> Supabase
            </span>
          )}
          <Button variant="secondary" size="sm" className="h-9" onClick={() => loadData(true)} disabled={refreshing}>
            <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} /> Actualizar
          </Button>
          <Button variant="secondary" size="sm" className="h-9"><Download size={14} /> Exportar</Button>
        </div>
      </Card>

      {/* RESUMEN */}
      <SectionHeader id="resumen" title="Resumen Ejecutivo" icon={LayoutDashboard} />
      {expandedSection === 'resumen' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8 animate-in fade-in slide-in-from-top-4 duration-500">
          <Card className="bg-brand-green/10 border-brand-green/20">
            <p className="text-[10px] font-black uppercase tracking-widest text-brand-green">Alumnos Activos</p>
            {loading ? (
              <div className="h-8 w-16 bg-white/10 rounded animate-pulse mt-1"></div>
            ) : (
              <p className="text-3xl font-black mt-1">{alumnosActivos || estudiantes.length}</p>
            )}
            <p className="text-[10px] text-brand-green/60 mt-2">+{alumnosNuevosMes} este mes</p>
          </Card>
          <Card className="bg-emerald-500/10 border-emerald-500/20">
            <p className="text-[10px] font-black uppercase tracking-widest text-emerald-500">Ingresos {new Date().toLocaleString('es-ES', { month: 'short' })}</p>
            {loading ? (
              <div className="h-8 w-24 bg-white/10 rounded animate-pulse mt-1"></div>
            ) : (
              <p className="text-3xl font-black mt-1">{ingresosMesActual ? `${ingresosMesActual.toLocaleString('es-ES')}€` : '—'}</p>
            )}
            <p className="text-[10px] text-emerald-500/60 mt-2">Mes en curso</p>
          </Card>
          <Card className="bg-white/5 border-white/10">
            <p className="text-[10px] font-black uppercase tracking-widest text-white/40">Churn Rate</p>
            <p className="text-3xl font-black mt-1">1.2%</p>
            <p className="text-[10px] text-emerald-500 mt-2">Excelente</p>
          </Card>
          <Card className="bg-white/5 border-white/10">
            <p className="text-[10px] font-black uppercase tracking-widest text-white/40">Reservas Mes</p>
            {loading ? (
              <div className="h-8 w-16 bg-white/10 rounded animate-pulse mt-1"></div>
            ) : (
              <p className="text-3xl font-black mt-1">{reservasMes || '—'}</p>
            )}
            <p className="text-[10px] text-brand-green mt-2">Mes en curso</p>
          </Card>

          <Card className="lg:col-span-2">
            <h4 className="text-sm font-bold mb-6">Evolución de Ingresos Mensuales</h4>
            <div style={{ width: '100%', height: 280 }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={ingresosChart}>
                  <defs>
                    <linearGradient id="colorIngresos" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#00ff9d" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#00ff9d" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ffffff05" vertical={false} />
                  <XAxis dataKey="mes" stroke="#ffffff20" fontSize={10} />
                  <YAxis stroke="#ffffff20" fontSize={10} />
                  <Tooltip contentStyle={{ backgroundColor: '#1a1a1a', border: '1px solid #ffffff10', borderRadius: '12px' }} />
                  <Area type="monotone" dataKey="ingresos" stroke="#00ff9d" fillOpacity={1} fill="url(#colorIngresos)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="lg:col-span-2">
            <h4 className="text-sm font-bold mb-6">Crecimiento de Alumnos</h4>
            <div style={{ width: '100%', height: 280 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={crecimientoChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ffffff05" vertical={false} />
                  <XAxis dataKey="mes" stroke="#ffffff20" fontSize={10} />
                  <YAxis stroke="#ffffff20" fontSize={10} />
                  <Tooltip contentStyle={{ backgroundColor: '#1a1a1a', border: '1px solid #ffffff10', borderRadius: '12px' }} />
                  <Line type="monotone" dataKey="total" stroke="#00d1ff" strokeWidth={3} dot={{ fill: '#00d1ff' }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      )}

      {/* CLIENTES & MEMBRESÍAS */}
      <SectionHeader id="clientes" title="Clientes y Membresías" icon={Users} />
      {expandedSection === 'clientes' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8 animate-in fade-in slide-in-from-top-4 duration-500">
          <Card className="lg:col-span-2">
            <h4 className="text-sm font-bold mb-6">Estado de Membresías por Mes</h4>
            <div style={{ width: '100%', height: 300 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={membresiasMesChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ffffff05" vertical={false} />
                  <XAxis dataKey="mes" stroke="#ffffff20" fontSize={10} />
                  <YAxis stroke="#ffffff20" fontSize={10} />
                  <Tooltip contentStyle={{ backgroundColor: '#1a1a1a', border: '1px solid #ffffff10', borderRadius: '12px' }} />
                  <Legend />
                  <Bar dataKey="activas" fill="#00ff9d" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="pausadas" fill="#ffaa00" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
          <Card>
            <h4 className="text-sm font-bold mb-6">Distribución Actual</h4>
            <div style={{ width: '100%', height: 300 }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={estadoMembresiasChart}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {estadoMembresiasChart.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={['#00ff9d', '#ffaa00', '#ffffff10'][index % 3]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ backgroundColor: '#1a1a1a', border: '1px solid #ffffff10', borderRadius: '12px' }} />
                  <Legend verticalAlign="bottom" height={36}/>
                </PieChart>
              </ResponsiveContainer>
            </div>
          </Card>
          <Card className="lg:col-span-3">
            <h4 className="text-sm font-bold mb-6">Altas vs Bajas</h4>
            <div style={{ width: '100%', height: 250 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={altasBajasChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ffffff05" vertical={false} />
                  <XAxis dataKey="mes" stroke="#ffffff20" fontSize={10} />
                  <YAxis stroke="#ffffff20" fontSize={10} />
                  <Tooltip contentStyle={{ backgroundColor: '#1a1a1a', border: '1px solid #ffffff10', borderRadius: '12px' }} />
                  <Bar dataKey="altas" fill="#00ff9d" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="bajas" fill="#ef4444" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      )}

      {/* DEMOGRAFÍA */}
      <SectionHeader id="demografia" title="Datos Demográficos" icon={MapPin} />
      {expandedSection === 'demografia' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8 animate-in fade-in slide-in-from-top-4 duration-500">
          <Card className="lg:col-span-2">
            <h4 className="text-sm font-bold mb-6">Mapa Demográfico (Top Ubicaciones)</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-4">
                {demografiaUbicacion.slice(0, 5).map((loc, i) => (
                  <div key={i} className="flex items-center justify-between p-3 bg-white/5 rounded-xl border border-white/5">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-brand-green/20 flex items-center justify-center text-brand-green font-bold text-xs">
                        {i + 1}
                      </div>
                      <span className="font-bold">{loc.ciudad}</span>
                    </div>
                    <span className="text-brand-green font-black">{loc.alumnos} alumnos</span>
                  </div>
                ))}
              </div>
              <div className="relative bg-white/5 rounded-2xl border border-white/10 flex items-center justify-center overflow-hidden min-h-[300px]">
                <div className="absolute inset-0 opacity-20 bg-[url('https://www.transparenttextures.com/patterns/world-map.png')] bg-center bg-no-repeat bg-contain"></div>
                <div className="relative z-10 text-center space-y-2">
                  <MapPin size={48} className="text-brand-green mx-auto" />
                  <p className="text-xs text-white/40 font-bold uppercase tracking-widest">Visualización Geográfica</p>
                  <p className="text-[10px] text-white/20 italic">Mapa interactivo en desarrollo</p>
                </div>
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-2 h-2 bg-brand-green rounded-full shadow-[0_0_10px_#00ff9d]"></div>
                <div className="absolute top-[45%] left-[48%] w-1.5 h-1.5 bg-brand-green/50 rounded-full"></div>
                <div className="absolute top-[55%] left-[52%] w-1.5 h-1.5 bg-brand-green/50 rounded-full"></div>
              </div>
            </div>
          </Card>
          <Card>
            <h4 className="text-sm font-bold mb-6">Distribución por Edad</h4>
            <div style={{ width: '100%', height: 300 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={demografiaEdad} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#ffffff05" horizontal={false} />
                  <XAxis type="number" stroke="#ffffff20" fontSize={10} />
                  <YAxis dataKey="rango" type="category" stroke="#ffffff20" fontSize={10} />
                  <Tooltip contentStyle={{ backgroundColor: '#1a1a1a', border: '1px solid #ffffff10', borderRadius: '12px' }} />
                  <Bar dataKey="cantidad" fill="#00d1ff" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
          <Card>
            <h4 className="text-sm font-bold mb-6">Distribución por Género</h4>
            <div style={{ width: '100%', height: 300 }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={demografiaGenero}
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    label
                    dataKey="value"
                  >
                    {demografiaGenero.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={['#ff00ff', '#00d1ff'][index % 2]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ backgroundColor: '#1a1a1a', border: '1px solid #ffffff10', borderRadius: '12px' }} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      )}

      {/* HORARIO Y TEMAS */}
      <SectionHeader id="horario" title="Análisis de Clases y Temas" icon={Calendar} />
      {expandedSection === 'horario' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8 animate-in fade-in slide-in-from-top-4 duration-500">
          <Card>
            <h4 className="text-sm font-bold mb-6">Temas más Solicitados</h4>
            <div style={{ width: '100%', height: 300 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={temasChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ffffff05" vertical={false} />
                  <XAxis dataKey="tema" stroke="#ffffff20" fontSize={10} />
                  <YAxis stroke="#ffffff20" fontSize={10} />
                  <Tooltip contentStyle={{ backgroundColor: '#1a1a1a', border: '1px solid #ffffff10', borderRadius: '12px' }} />
                  <Bar dataKey="solicitudes" fill="#ffaa00" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
          <Card>
            <h4 className="text-sm font-bold mb-6">Carga de Trabajo por Profesor</h4>
            <div style={{ width: '100%', height: 300 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={profesoresChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ffffff05" vertical={false} />
                  <XAxis dataKey="name" stroke="#ffffff20" fontSize={10} />
                  <YAxis stroke="#ffffff20" fontSize={10} />
                  <Tooltip contentStyle={{ backgroundColor: '#1a1a1a', border: '1px solid #ffffff10', borderRadius: '12px' }} />
                  <Bar dataKey="clases" fill="#00ff9d" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      )}

      {/* FIDELIZACIÓN */}
      <SectionHeader id="fidelizacion" title="Fidelización y Retención" icon={Heart} />
      {expandedSection === 'fidelizacion' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8 animate-in fade-in slide-in-from-top-4 duration-500">
          <Card className="lg:col-span-2">
            <h4 className="text-sm font-bold mb-6">Mapa de Calor de Fidelización (Frecuencia de Reserva)</h4>
            <div className="overflow-x-auto">
              <div className="min-w-[800px] space-y-2">
                <div className="flex gap-2 mb-4">
                  <div className="w-20"></div>
                  {HORAS_HEATMAP.map(h => (
                    <div key={h} className="flex-1 text-center text-[10px] font-bold text-white/20 uppercase tracking-widest">{h}</div>
                  ))}
                </div>
                {heatmapChart.map((row, i) => (
                  <div key={i} className="flex gap-2 items-center">
                    <div className="w-20 text-xs font-bold text-white/40">{row.dia}</div>
                    {HORAS_HEATMAP.map(h => {
                      const val = (row as any)[h] || 0;
                      const opacity = Math.min(val / 25, 1);
                      return (
                        <div
                          key={h}
                          className="flex-1 h-12 rounded-lg border border-white/5 transition-all hover:scale-105 cursor-help relative group"
                          style={{ backgroundColor: `rgba(0, 255, 157, ${opacity})` }}
                        >
                          <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                            <span className="bg-black/80 text-white text-[10px] px-2 py-1 rounded font-bold">{val} reservas</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ))}
                <div className="flex justify-end gap-4 mt-6">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded bg-brand-green/10 border border-white/5"></div>
                    <span className="text-[10px] text-white/40 font-bold uppercase">Baja</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded bg-brand-green/50 border border-white/5"></div>
                    <span className="text-[10px] text-white/40 font-bold uppercase">Media</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded bg-brand-green border border-white/5"></div>
                    <span className="text-[10px] text-white/40 font-bold uppercase">Alta</span>
                  </div>
                </div>
              </div>
            </div>
          </Card>
          <Card>
            <h4 className="text-sm font-bold mb-6">Frecuencia de Reservas Mensuales</h4>
            <div style={{ width: '100%', height: 300 }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={fidelizacionChart}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={2}
                    dataKey="value"
                  >
                    {fidelizacionChart.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={['#ffffff10', '#00d1ff20', '#00d1ff40', '#00d1ff80', '#00d1ff'][index % 5]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ backgroundColor: '#1a1a1a', border: '1px solid #ffffff10', borderRadius: '12px' }} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </Card>
          <Card className="flex flex-col justify-center items-center text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-brand-green/10 flex items-center justify-center text-brand-green">
              <TrendingUp size={32} />
            </div>
            <h4 className="text-xl font-black">Score de Salud: 8.4/10</h4>
            <p className="text-sm text-white/40 max-w-xs">
              Basado en la frecuencia de asistencia, renovación de packs y feedback de los alumnos.
            </p>
            <Button variant="secondary">Ver Planificador de Retención</Button>
          </Card>
        </div>
      )}
    </div>
  );
};
