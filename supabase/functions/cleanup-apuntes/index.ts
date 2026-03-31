/**
 * Edge Function: cleanup-apuntes
 *
 * Elimina archivos del bucket 'student-notes' que tengan más de 21 días.
 * Se ejecuta diariamente via pg_cron a las 2:00 AM.
 *
 * Desplegar:
 *   supabase functions deploy cleanup-apuntes --no-verify-jwt
 */

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { corsHeaders, json } from '../_shared/cors.ts';

const BUCKET        = 'student-notes';
const MAX_AGE_DAYS  = 21;
const MAX_AGE_MS    = MAX_AGE_DAYS * 24 * 60 * 60 * 1000;

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  // Solo permite llamadas autorizadas (pg_cron usa service_role)
  const authHeader = req.headers.get('Authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) {
    return json({ error: 'Unauthorized' }, 401);
  }

  const supabaseUrl  = Deno.env.get('SUPABASE_URL')!;
  const serviceKey   = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const supabase     = createClient(supabaseUrl, serviceKey);

  const ahora        = Date.now();
  const resultados: { eliminado: string; created_at: string }[] = [];
  const errores:    { path: string; error: string }[]           = [];

  // ── 1. Listar todos los archivos en notes/ ──────────────────────────────────
  // Storage.list no pagina más de 100 por defecto → iteramos con offset
  let offset = 0;
  const limit = 100;
  let hayMas  = true;

  while (hayMas) {
    const { data: files, error: listError } = await supabase.storage
      .from(BUCKET)
      .list('notes', { limit, offset, sortBy: { column: 'created_at', order: 'asc' } });

    if (listError) {
      console.error('[cleanup-apuntes] Error listando archivos:', listError.message);
      return json({ error: listError.message }, 500);
    }

    if (!files || files.length === 0) break;

    // ── 2. Filtrar los que tienen más de 21 días ──────────────────────────────
    const caducados = files.filter(f => {
      if (!f.created_at) return false;
      const edad = ahora - new Date(f.created_at).getTime();
      return edad > MAX_AGE_MS;
    });

    // ── 3. Eliminarlos en lote ────────────────────────────────────────────────
    if (caducados.length > 0) {
      // Los archivos están dentro de carpetas por estudiante: notes/<studentId>/<filename>
      // Storage.list('notes') devuelve las subcarpetas, no los archivos directamente.
      // Necesitamos listar cada subcarpeta.
      for (const item of caducados) {
        if (item.id === null) {
          // Es una subcarpeta — listar su contenido
          const { data: subFiles, error: subErr } = await supabase.storage
            .from(BUCKET)
            .list(`notes/${item.name}`, { limit: 1000 });

          if (subErr) {
            errores.push({ path: `notes/${item.name}`, error: subErr.message });
            continue;
          }

          const subPaths = (subFiles ?? [])
            .filter(sf => {
              if (!sf.created_at) return false;
              return (ahora - new Date(sf.created_at).getTime()) > MAX_AGE_MS;
            })
            .map(sf => `notes/${item.name}/${sf.name}`);

          if (subPaths.length > 0) {
            const { error: delErr } = await supabase.storage.from(BUCKET).remove(subPaths);
            if (delErr) {
              subPaths.forEach(p => errores.push({ path: p, error: delErr.message }));
            } else {
              subPaths.forEach(p => resultados.push({ eliminado: p, created_at: '' }));
            }
          }
        } else {
          // Es un archivo directo
          const path = `notes/${item.name}`;
          const { error: delErr } = await supabase.storage.from(BUCKET).remove([path]);
          if (delErr) {
            errores.push({ path, error: delErr.message });
          } else {
            resultados.push({ eliminado: path, created_at: item.created_at ?? '' });
          }
        }
      }
    }

    hayMas  = files.length === limit;
    offset += limit;
  }

  const resumen = {
    ejecutado_en:  new Date().toISOString(),
    eliminados:    resultados.length,
    errores:       errores.length,
    detalle:       resultados,
    fallos:        errores,
  };

  console.log('[cleanup-apuntes] ✅ Resumen:', JSON.stringify(resumen));
  return json(resumen);
});
