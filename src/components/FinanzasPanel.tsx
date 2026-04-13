import React, { useState, useEffect } from 'react';
import {
  Download,
  CreditCard,
  Landmark,
  Banknote,
  RefreshCw,
  AlertTriangle,
  Users,
  Settings,
  FileSpreadsheet,
  ExternalLink,
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend
} from 'recharts';
import * as XLSX from 'xlsx';
import { Factura, Estudiante } from '../types';
import { Card, Button, cn } from './UI';
import { supabase } from '../services/externalServices';

interface FinanzasPanelProps {
  facturas: Factura[];
  estudiantes: Estudiante[];
}

interface FacturaRow {
  id: string;
  cliente_nombre: string | null;
  cliente_apellidos: string | null;
  descripcion_pack: string | null;
  fecha: string;
  monto: number;
  estado: string;
  metodo_pago: string | null;
  url: string | null;
}

interface BeneficioRow  { mes: string; ingresos: number; gastos: number; beneficio: number; }
interface VentasPackRow  { descripcion_pack: string; num_ventas: number; ingresos: number; }
interface MetodoPagoRow  { metodo_pago: string; num_facturas: number; pct: number; }

const METODO_ICONS: Record<string, React.ElementType> = {
  tarjeta: CreditCard, debito_directo: Landmark, transferencia: Banknote, efectivo: Banknote,
};
const METODO_LABELS: Record<string, string> = {
  tarjeta: 'Tarjeta Crédito/Débito', debito_directo: 'Débito Directo (IBAN)',
  transferencia: 'Transferencia/Efectivo', efectivo: 'Efectivo',
};
const CHART_COLORS = ['#00ff9d', '#00d1ff', '#ff00ff', '#ffaa00', '#ff6b6b'];

function currentMonthISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
function fmtEur(n: number) { return n.toLocaleString('es-ES', { minimumFractionDigits: 0 }) + '€'; }
function mesNumero(mes: string): string {
  const map: Record<string, string> = {
    Enero: '01', Febrero: '02', Marzo: '03', Abril: '04', Mayo: '05', Junio: '06',
    Julio: '07', Agosto: '08', Septiembre: '09', Octubre: '10', Noviembre: '11', Diciembre: '12',
  };
  return map[mes] ?? '';
}

export const FinanzasPanel: React.FC<FinanzasPanelProps> = ({ facturas: facturasLocal, estudiantes }) => {
  const [finanzasTab, setFinanzasTab]   = useState<'facturas' | 'ventas' | 'suscripciones'>('facturas');
  const [filtroMes, setFiltroMes]       = useState('Todos');
  const [filtroEstado, setFiltroEstado] = useState('Todos');
  const [loading, setLoading]           = useState(false);
  const [showConfig, setShowConfig]     = useState(false);
  const [showDescargaMasiva, setShowDescargaMasiva] = useState(false);
  const [selectedPDFs, setSelectedPDFs] = useState<Set<string>>(new Set());

  // Serie de facturación (localStorage)
  const [seriePrefix, setSeriePrefix] = useState<string>(
    () => localStorage.getItem('factura_serie_prefix') || 'A'
  );
  const [serieAnio, setSerieAnio] = useState<string>(
    () => localStorage.getItem('factura_serie_anio') || String(new Date().getFullYear())
  );
  const [serieContador, setSerieContador] = useState<number>(
    () => Number(localStorage.getItem('factura_serie_contador') || '1')
  );

  const guardarSerie = () => {
    localStorage.setItem('factura_serie_prefix', seriePrefix);
    localStorage.setItem('factura_serie_anio', serieAnio);
    localStorage.setItem('factura_serie_contador', String(serieContador));
    setShowConfig(false);
  };

  // Supabase state
  const [facturasSB, setFacturasSB]   = useState<FacturaRow[]>([]);
  const [beneficio, setBeneficio]     = useState<BeneficioRow | null>(null);
  const [ventasPack, setVentasPack]   = useState<VentasPackRow[]>([]);
  const [metodosPago, setMetodosPago] = useState<MetodoPagoRow[]>([]);
  const [lastFetch, setLastFetch]     = useState<Date | null>(null);

  const fetchAll = async () => {
    if (!supabase) return;
    setLoading(true);
    try {
      const thisMes = currentMonthISO();
      const [factRes, benRes, ventRes, metRes] = await Promise.all([
        supabase.from('facturas').select('*').order('fecha', { ascending: false }),
        supabase.from('v_beneficio_mensual').select('*').eq('mes', thisMes + '-01').maybeSingle(),
        supabase.from('v_ventas_por_pack').select('*'),
        supabase.from('v_metodos_pago').select('*'),
      ]);
      if (factRes.data)  setFacturasSB(factRes.data as FacturaRow[]);
      if (benRes.data)   setBeneficio(benRes.data as BeneficioRow);
      if (ventRes.data)  setVentasPack(ventRes.data as VentasPackRow[]);
      if (metRes.data)   setMetodosPago(metRes.data as MetodoPagoRow[]);
      setLastFetch(new Date());
    } catch (err) {
      console.error('[FinanzasPanel] fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAll(); }, []);

  const usingSB = facturasSB.length > 0;

  const facturasFiltradas: FacturaRow[] = usingSB
    ? facturasSB.filter(f => {
        const num = mesNumero(filtroMes);
        const mesMatch = filtroMes === 'Todos' || (num && f.fecha.slice(5, 7) === num);
        const estadoMatch = filtroEstado === 'Todos' || f.estado === filtroEstado.toLowerCase().replace(' ', '_');
        return mesMatch && estadoMatch;
      })
    : [];

  const ingresosMes = beneficio?.ingresos  ?? 0;
  const gastosMes   = beneficio?.gastos    ?? 0;
  const beneficioN  = beneficio?.beneficio ?? 0;

  const ventasData = ventasPack.length > 0
    ? ventasPack.map(v => ({ name: v.descripcion_pack ?? 'Sin nombre', ventas: v.num_ventas, ingresos: v.ingresos }))
    : [{ name: 'Plan Básico', ventas: 0, ingresos: 0 }, { name: 'Plan Pro', ventas: 0, ingresos: 0 }, { name: 'Plan Premium', ventas: 0, ingresos: 0 }];

  // ── Helper: enrich factura with student data ─────────────────────────────────
  const enrichWithStudent = (f: any) => {
    const nombre = usingSB
      ? `${f.cliente_nombre ?? ''} ${f.cliente_apellidos ?? ''}`.trim()
      : `${f.clienteNombre ?? ''} ${f.clienteApellidos ?? ''}`.trim();

    const estudiante = estudiantes.find(e =>
      `${e.nombre} ${e.apellidos ?? ''}`.trim().toLowerCase() === nombre.toLowerCase() ||
      e.nombre.toLowerCase() === nombre.toLowerCase()
    );

    return {
      nombre,
      email: estudiante?.email ?? '',
      telefono: estudiante?.telefono ?? '',
      calle: estudiante?.direccion?.calle ?? '',
      cp: estudiante?.direccion?.cp ?? '',
      ciudad: estudiante?.direccion?.ciudad ?? estudiante?.ciudad ?? '',
      pais: estudiante?.direccion?.pais ?? 'España',
    };
  };

  // ── Excel export mejorado ────────────────────────────────────────────────────
  const exportarExcel = () => {
    const lista = usingSB ? facturasFiltradas : (facturasLocal as any[]);
    const rows = lista.map((f: any) => {
      const { nombre, email, telefono, calle, cp, ciudad, pais } = enrichWithStudent(f);
      const pack = usingSB ? f.descripcion_pack : f.descripcionPack;
      return {
        'Nº Factura':      f.id,
        'Cliente':         nombre || '—',
        'Email':           email || '—',
        'Teléfono':        telefono || '—',
        'Dirección':       calle || '—',
        'CP':              cp || '—',
        'Ciudad':          ciudad || '—',
        'País':            pais,
        'Pack / Concepto': pack ?? '—',
        'Fecha':           f.fecha ? f.fecha.split('T')[0] : '—',
        'Base Imponible':  `${f.monto}€`,
        'IVA':             '0% (Actividad educativa exenta)',
        'Total':           `${f.monto}€`,
        'Estado':          f.estado ?? '—',
        'Método de pago':  (usingSB ? f.metodo_pago : f.metodoPago) ?? '—',
        'URL Factura':     f.url ?? '—',
      };
    });

    const ws = XLSX.utils.json_to_sheet(rows);
    // Auto column widths
    const colWidths = Object.keys(rows[0] ?? {}).map(k => ({ wch: Math.max(k.length, 16) }));
    ws['!cols'] = colWidths;

    const wb = XLSX.utils.book_new();
    const mesLabel = filtroMes === 'Todos' ? 'todas' : filtroMes;
    XLSX.utils.book_append_sheet(wb, ws, 'Facturas');
    XLSX.writeFile(wb, `facturas-notdumb-${mesLabel}-${new Date().getFullYear()}.xlsx`);
  };

  // ── Descarga masiva PDFs ─────────────────────────────────────────────────────
  const facturasConUrl = facturasFiltradas.filter(f => f.url && f.url !== '#');
  const togglePDF = (id: string) => setSelectedPDFs(prev => {
    const next = new Set(prev);
    next.has(id) ? next.delete(id) : next.add(id);
    return next;
  });
  const toggleAllPDFs = () => {
    if (selectedPDFs.size === facturasConUrl.length) setSelectedPDFs(new Set());
    else setSelectedPDFs(new Set(facturasConUrl.map(f => f.id)));
  };

  return (
    <div className="space-y-8">
      {/* Tabs + acciones */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div className="flex gap-4 p-1 bg-white/5 rounded-2xl border border-white/10 w-fit">
          {(['facturas', 'ventas', 'suscripciones'] as const).map(tab => (
            <button key={tab} onClick={() => setFinanzasTab(tab)} className={cn(
              'px-6 py-2 rounded-xl text-sm font-bold transition-all flex items-center gap-2',
              finanzasTab === tab ? 'bg-brand-green text-brand-dark shadow-lg' : 'text-white/40 hover:text-white'
            )}>
              {tab === 'suscripciones' && <Users size={14} />}
              {tab === 'facturas' ? 'Facturación' : tab === 'ventas' ? 'Ventas y Packs' : 'Suscripciones'}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3">
          {lastFetch && (
            <span className="text-[10px] text-white/20">
              Actualizado {lastFetch.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}
            </span>
          )}
          <Button variant="secondary" size="sm" onClick={() => setShowConfig(v => !v)}>
            <Settings size={14} /> Serie
          </Button>
          <Button variant="secondary" size="sm" onClick={fetchAll} disabled={loading}>
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            {loading ? 'Cargando...' : 'Actualizar'}
          </Button>
        </div>
      </div>

      {/* Configuración de serie */}
      {showConfig && (
        <Card className="border-brand-green/20 bg-brand-green/5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm flex items-center gap-2"><Settings size={14} className="text-brand-green" /> Configuración de Serie de Facturas</h3>
            <span className="text-xs text-white/40">Ejemplo: <span className="font-mono text-brand-green">{seriePrefix}{serieAnio}-{serieContador}</span></span>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-1">
              <label className="text-xs text-white/40">Prefijo</label>
              <input value={seriePrefix} onChange={e => setSeriePrefix(e.target.value.toUpperCase())} maxLength={6} className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-brand-green/50 font-mono" placeholder="ND" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-white/40">Año</label>
              <input value={serieAnio} onChange={e => setSerieAnio(e.target.value)} maxLength={4} className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-brand-green/50 font-mono" placeholder="2026" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-white/40">Siguiente número</label>
              <input type="number" min={1} value={serieContador} onChange={e => setSerieContador(Number(e.target.value))} className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-brand-green/50 font-mono" />
            </div>
          </div>
          <p className="text-[10px] text-white/30">La próxima factura generada tendrá el ID: <span className="font-mono text-white/60">{seriePrefix}{serieAnio}-{serieContador}</span></p>
          <div className="flex gap-2">
            <Button onClick={guardarSerie} className="text-sm">Guardar configuración</Button>
            <Button variant="secondary" onClick={() => setShowConfig(false)} className="text-sm">Cancelar</Button>
          </div>
        </Card>
      )}

      {/* ── FACTURACIÓN TAB ── */}
      {finanzasTab === 'facturas' && (
        <div className="space-y-8">
          {/* KPI cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card className="bg-emerald-500/10 border-emerald-500/20">
              <p className="text-white/40 text-xs font-bold uppercase tracking-widest">Ingresos Mes</p>
              <p className="text-3xl font-black text-emerald-500">{loading ? '...' : fmtEur(ingresosMes)}</p>
            </Card>
            <Card className="bg-red-500/10 border-red-500/20">
              <p className="text-white/40 text-xs font-bold uppercase tracking-widest">Gastos Mes</p>
              <p className="text-3xl font-black text-red-500">{loading ? '...' : fmtEur(gastosMes)}</p>
            </Card>
            <Card className="bg-brand-green/10 border-brand-green/20">
              <p className="text-white/40 text-xs font-bold uppercase tracking-widest">Beneficio Neto</p>
              <p className="text-3xl font-black text-brand-green">{loading ? '...' : fmtEur(beneficioN)}</p>
            </Card>
          </div>

          {/* Tabla facturas */}
          <Card>
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
              <h3 className="text-lg font-bold flex items-center gap-2">
                Listado de Facturas
                {usingSB && <span className="text-[10px] text-brand-green font-bold bg-brand-green/10 px-2 py-0.5 rounded-full">Supabase</span>}
                {facturasFiltradas.length > 0 && (
                  <span className="text-[10px] text-white/30 font-normal">{facturasFiltradas.length} facturas</span>
                )}
              </h3>
              <div className="flex flex-wrap gap-3">
                <select value={filtroMes} onChange={e => setFiltroMes(e.target.value)}
                  className="bg-brand-dark border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-brand-green w-36">
                  <option value="Todos">Todos los meses</option>
                  {['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'].map(m => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
                <select value={filtroEstado} onChange={e => setFiltroEstado(e.target.value)}
                  className="bg-brand-dark border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-brand-green w-36">
                  <option value="Todos">Todos los estados</option>
                  <option value="Pagada">Pagada</option>
                  <option value="No pagada">No pagada</option>
                  <option value="Pendiente">Pendiente</option>
                  <option value="Error">Error</option>
                </select>
                {/* Exportar Excel mejorado */}
                <Button variant="secondary" size="sm" onClick={exportarExcel}>
                  <FileSpreadsheet size={16} /> Excel completo
                </Button>
                {/* Descarga masiva PDFs */}
                {facturasConUrl.length > 0 && (
                  <Button variant="secondary" size="sm" onClick={() => setShowDescargaMasiva(v => !v)}
                    className="border-blue-500/30 text-blue-400 hover:bg-blue-500/10">
                    <Download size={16} /> PDFs ({facturasConUrl.length})
                  </Button>
                )}
              </div>
            </div>

            {/* Panel descarga masiva con selección */}
            {showDescargaMasiva && facturasConUrl.length > 0 && (
              <div className="mb-6 p-4 bg-blue-500/10 border border-blue-500/20 rounded-2xl space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={selectedPDFs.size === facturasConUrl.length}
                      onChange={toggleAllPDFs}
                      className="w-4 h-4 accent-blue-400 cursor-pointer"
                    />
                    <span className="text-sm font-bold text-blue-300">
                      {selectedPDFs.size === 0
                        ? `${facturasConUrl.length} facturas con PDF`
                        : `${selectedPDFs.size} de ${facturasConUrl.length} seleccionadas`}
                    </span>
                  </label>
                  <button
                    disabled={selectedPDFs.size === 0}
                    className="text-xs font-bold text-blue-400 hover:text-blue-300 underline disabled:opacity-30 disabled:cursor-not-allowed"
                    onClick={() => {
                      const seleccionadas = facturasConUrl.filter(f => selectedPDFs.has(f.id));
                      seleccionadas.forEach((f, i) => {
                        setTimeout(() => window.open(f.url!, '_blank'), i * 400);
                      });
                    }}
                  >
                    Abrir seleccionadas en nuevas pestañas
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 max-h-64 overflow-y-auto">
                  {facturasConUrl.map(f => {
                    const { nombre } = enrichWithStudent(f);
                    const checked = selectedPDFs.has(f.id);
                    return (
                      <label key={f.id} className={cn(
                        'flex items-center gap-2 px-3 py-2 rounded-xl text-xs cursor-pointer transition-colors',
                        checked ? 'bg-blue-500/20 text-white' : 'bg-white/5 text-white/60 hover:bg-white/10 hover:text-white'
                      )}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => togglePDF(f.id)}
                          className="w-3.5 h-3.5 accent-blue-400 cursor-pointer shrink-0"
                        />
                        <ExternalLink size={11} className="text-blue-400 shrink-0" />
                        <span className="truncate">{f.id} — {nombre || f.fecha?.slice(0,10)}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Barra de acción cuando hay facturas seleccionadas */}
            {selectedPDFs.size > 0 && (
              <div className="mb-4 flex items-center justify-between px-4 py-3 bg-blue-500/10 border border-blue-500/20 rounded-xl">
                <span className="text-sm font-bold text-blue-300">{selectedPDFs.size} factura{selectedPDFs.size > 1 ? 's' : ''} seleccionada{selectedPDFs.size > 1 ? 's' : ''}</span>
                <div className="flex gap-3">
                  <button onClick={() => setSelectedPDFs(new Set())} className="text-xs text-white/40 hover:text-white">Deseleccionar todo</button>
                  <button
                    className="text-xs font-bold text-blue-400 hover:text-blue-300 underline"
                    onClick={() => {
                      const seleccionadas = facturasFiltradas.filter(f => selectedPDFs.has(f.id) && f.url && f.url !== '#');
                      if (seleccionadas.length === 0) { alert('Las facturas seleccionadas no tienen PDF disponible.'); return; }
                      seleccionadas.forEach((f, i) => setTimeout(() => window.open(f.url!, '_blank'), i * 400));
                    }}
                  >
                    Abrir PDFs seleccionados
                  </button>
                </div>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="text-[10px] font-black uppercase tracking-widest text-white/20 border-b border-white/5">
                    <th className="pb-4 pr-3 w-8">
                      <input
                        type="checkbox"
                        className="w-4 h-4 accent-blue-400 cursor-pointer"
                        checked={facturasConUrl.length > 0 && facturasConUrl.every(f => selectedPDFs.has(f.id))}
                        onChange={toggleAllPDFs}
                        title="Seleccionar todas"
                      />
                    </th>
                    <th className="pb-4">Factura</th>
                    <th className="pb-4">Cliente</th>
                    <th className="pb-4">Pack / Concepto</th>
                    <th className="pb-4">Fecha</th>
                    <th className="pb-4">Importe</th>
                    <th className="pb-4">IVA</th>
                    <th className="pb-4">Estado</th>
                    <th className="pb-4 text-right">PDF</th>
                  </tr>
                </thead>
                <tbody className="text-sm">
                  {(usingSB ? facturasFiltradas : facturasLocal as any[]).map((f: any) => {
                    const { nombre, email } = enrichWithStudent(f);
                    const pack   = usingSB ? f.descripcion_pack : f.descripcionPack;
                    const metodo = usingSB ? f.metodo_pago : f.metodoPago;
                    const fecha  = f.fecha ? f.fecha.split('T')[0] : '—';
                    const estado = f.estado ?? 'pendiente';
                    const tieneUrl = f.url && f.url !== '#';
                    const checked = selectedPDFs.has(f.id);
                    return (
                      <tr key={f.id} className={cn('border-b border-white/5 transition-colors', checked ? 'bg-blue-500/5' : 'hover:bg-white/5')}>
                        <td className="py-4 pr-3">
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={!tieneUrl}
                            onChange={() => tieneUrl && togglePDF(f.id)}
                            className="w-4 h-4 accent-blue-400 cursor-pointer disabled:opacity-20 disabled:cursor-not-allowed"
                          />
                        </td>
                        <td className="py-4 font-mono text-xs text-white/60">{f.id}</td>
                        <td className="py-4">
                          <p className="font-bold">{nombre || '—'}</p>
                          <p className="text-[10px] text-white/30">{email || metodo || '—'}</p>
                        </td>
                        <td className="py-4 text-white/60 text-xs">{pack ?? '—'}</td>
                        <td className="py-4 text-white/40">{fecha}</td>
                        <td className="py-4 font-bold">{f.monto}€</td>
                        <td className="py-4 text-xs text-white/30">0%</td>
                        <td className="py-4">
                          <span className={cn(
                            'px-2 py-1 rounded text-[10px] font-bold uppercase',
                            estado === 'pagada'    ? 'bg-emerald-500/20 text-emerald-500' :
                            estado === 'no pagada' ? 'bg-red-500/20 text-red-500' :
                            estado === 'pendiente' ? 'bg-amber-500/20 text-amber-500' :
                                                     'bg-white/10 text-white/40'
                          )}>{estado}</span>
                        </td>
                        <td className="py-4 text-right">
                          {f.url && f.url !== '#'
                            ? <a href={f.url} target="_blank" rel="noreferrer" className="p-2 hover:text-brand-green transition-colors inline-block" title="Descargar PDF"><Download size={16} /></a>
                            : <button className="p-2 text-white/20 cursor-not-allowed" disabled><Download size={16} /></button>
                          }
                        </td>
                      </tr>
                    );
                  })}
                  {(usingSB ? facturasFiltradas : facturasLocal).length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-white/20 text-sm">
                        {loading ? 'Cargando facturas...' : 'No hay facturas con esos filtros.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* ── SUSCRIPCIONES TAB ── */}
      {finanzasTab === 'suscripciones' && (() => {
        const ahora = Date.now();
        const conPack = estudiantes
          .filter(e => e.membresia)
          .map(e => {
            const fechaFinTs = e.membresia!.fechaFin ? new Date(e.membresia!.fechaFin).getTime() : NaN;
            const dias = isNaN(fechaFinTs) ? 0 : Math.ceil((fechaFinTs - ahora) / (1000 * 60 * 60 * 24));
            return { e, dias };
          })
          .sort((a, b) => a.dias - b.dias);

        const vencidos = conPack.filter(x => x.dias <= 0);
        const urgentes = conPack.filter(x => x.dias > 0 && x.dias <= 7);
        const sinPack  = estudiantes.filter(e => !e.membresia && e.rol === 'alumno_recurrente');

        return (
          <div className="space-y-6">
            {(vencidos.length + urgentes.length) > 0 && (
              <div className="flex gap-3 flex-wrap">
                {vencidos.length > 0 && (
                  <div className="flex items-center gap-2 px-4 py-2 bg-red-500/10 border border-red-500/20 rounded-xl text-sm">
                    <AlertTriangle size={16} className="text-red-400" />
                    <span className="font-bold text-red-400">{vencidos.length} pack{vencidos.length > 1 ? 's' : ''} vencido{vencidos.length > 1 ? 's' : ''}</span>
                  </div>
                )}
                {urgentes.length > 0 && (
                  <div className="flex items-center gap-2 px-4 py-2 bg-amber-500/10 border border-amber-500/20 rounded-xl text-sm">
                    <AlertTriangle size={16} className="text-amber-400" />
                    <span className="font-bold text-amber-400">{urgentes.length} vence en menos de 7 días</span>
                  </div>
                )}
              </div>
            )}
            <Card>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-white/10 text-[10px] font-black uppercase tracking-widest text-white/20">
                      <th className="pb-4">Alumno</th>
                      <th className="pb-4">Pack</th>
                      <th className="pb-4">Vence</th>
                      <th className="pb-4 text-center">Días</th>
                      <th className="pb-4 text-center">Créditos</th>
                      <th className="pb-4">Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {conPack.map(({ e, dias }) => {
                      const urgente = dias <= 7;
                      const pronto  = dias > 7 && dias <= 14;
                      return (
                        <tr key={e.id} className={cn("border-b border-white/5 transition-colors",
                          urgente ? "bg-red-500/5 hover:bg-red-500/10" :
                          pronto  ? "bg-amber-500/5 hover:bg-amber-500/10" : "hover:bg-white/5"
                        )}>
                          <td className="py-3"><p className="font-bold">{e.nombre}</p><p className="text-[10px] text-white/30">{e.curso}</p></td>
                          <td className="py-3 text-white/80">{e.membresia!.nombre}</td>
                          <td className="py-3 text-white/60">{new Date(e.membresia!.fechaFin).toLocaleDateString('es-ES')}</td>
                          <td className="py-3 text-center">
                            <span className={cn("font-black text-lg", urgente ? "text-red-400" : pronto ? "text-amber-400" : "text-brand-green")}>
                              {dias <= 0 ? '⚠ vencido' : dias}
                            </span>
                          </td>
                          <td className="py-3 text-center font-bold text-brand-green">{e.creditos || 0}</td>
                          <td className="py-3">
                            <span className={cn("text-[9px] px-2 py-0.5 rounded-full font-bold uppercase",
                              e.estadoMembresia === 'activo' ? "bg-brand-green/20 text-brand-green" : "bg-red-500/20 text-red-400"
                            )}>{e.estadoMembresia || 'inactivo'}</span>
                          </td>
                        </tr>
                      );
                    })}
                    {conPack.length === 0 && (
                      <tr><td colSpan={6} className="py-12 text-center text-white/20 italic">Ningún alumno tiene pack contratado</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
            {sinPack.length > 0 && (
              <Card className="space-y-3">
                <h4 className="text-sm font-bold text-white/40 uppercase tracking-wider">Sin pack activo ({sinPack.length})</h4>
                <div className="flex flex-wrap gap-2">
                  {sinPack.map(e => (
                    <span key={e.id} className="text-xs bg-white/5 border border-white/10 rounded-full px-3 py-1 text-white/60">{e.nombre}</span>
                  ))}
                </div>
              </Card>
            )}
          </div>
        );
      })()}

      {/* ── VENTAS TAB ── */}
      {finanzasTab === 'ventas' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <Card>
              <h3 className="text-lg font-bold mb-6">Ventas por Tipo de Pack</h3>
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={ventasData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" vertical={false} />
                    <XAxis dataKey="name" stroke="#ffffff40" fontSize={10} />
                    <YAxis stroke="#ffffff40" fontSize={10} />
                    <Tooltip contentStyle={{ backgroundColor: '#1a1a1a', border: '1px solid #ffffff10', borderRadius: '12px' }} itemStyle={{ color: '#00ff9d' }} />
                    <Bar dataKey="ventas" fill="#00ff9d" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
            <Card>
              <h3 className="text-lg font-bold mb-6">Ingresos por Tipo de Pack</h3>
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={ventasData} cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="ingresos">
                      {ventasData.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                    </Pie>
                    <Tooltip contentStyle={{ backgroundColor: '#1a1a1a', border: '1px solid #ffffff10', borderRadius: '12px' }} />
                    <Legend verticalAlign="bottom" height={36} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>
          <Card>
            <h3 className="text-lg font-bold mb-6">Métodos de Pago Utilizados</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {metodosPago.length > 0
                ? metodosPago.map((m, i) => {
                    const Icon = METODO_ICONS[m.metodo_pago] ?? CreditCard;
                    return (
                      <div key={i} className="p-4 bg-white/5 rounded-2xl border border-white/5 flex items-center gap-4">
                        <div className="w-10 h-10 rounded-xl bg-brand-green/10 flex items-center justify-center text-brand-green"><Icon size={20} /></div>
                        <div>
                          <p className="text-xs text-white/40">{METODO_LABELS[m.metodo_pago] ?? m.metodo_pago}</p>
                          <p className="text-xl font-black">{m.pct}%</p>
                          <p className="text-[10px] text-white/20">{m.num_facturas} facturas</p>
                        </div>
                      </div>
                    );
                  })
                : [
                    { label: 'Tarjeta Crédito/Débito', icon: CreditCard },
                    { label: 'Débito Directo (IBAN)',   icon: Landmark  },
                    { label: 'Transferencia/Efectivo',  icon: Banknote  },
                  ].map((m, i) => (
                    <div key={i} className="p-4 bg-white/5 rounded-2xl border border-white/5 flex items-center gap-4">
                      <div className="w-10 h-10 rounded-xl bg-brand-green/10 flex items-center justify-center text-brand-green"><m.icon size={20} /></div>
                      <div><p className="text-xs text-white/40">{m.label}</p><p className="text-xl font-black">—</p></div>
                    </div>
                  ))
              }
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};
