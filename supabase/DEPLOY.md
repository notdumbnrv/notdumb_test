# Despliegue de Edge Functions

## 1. Instalar Supabase CLI
```bash
npm install -g supabase
supabase login
supabase link --project-ref krqauauxsdletwsukvus
```

## 2. Desplegar las funciones
```bash
supabase functions deploy create-checkout-session
supabase functions deploy stripe-webhook
```

## 3. Añadir Secrets en Supabase Dashboard
Dashboard → Edge Functions → Secrets → Add new secret

| Secret | Valor |
|--------|-------|
| `STRIPE_SECRET_KEY` | `sk_live_...` (de Stripe Dashboard) |
| `STRIPE_WEBHOOK_SECRET` | `whsec_...` (se genera en paso 4) |
| `MAKE_WEBHOOK_COMPRA` | URL del webhook de Make para confirmación de compra |

## 4. Registrar el webhook en Stripe
1. Ve a https://dashboard.stripe.com/webhooks
2. Añadir endpoint:
   - URL: `https://krqauauxsdletwsukvus.supabase.co/functions/v1/stripe-webhook`
   - Evento: `checkout.session.completed`
3. Copia el "Signing secret" (whsec_...) y ponlo en Supabase Secrets como `STRIPE_WEBHOOK_SECRET`

## 5. Edge Function: cleanup-apuntes (limpieza automática)

### Desplegar
```bash
supabase functions deploy cleanup-apuntes --no-verify-jwt
```

El flag `--no-verify-jwt` es necesario porque la llama pg_cron con el service_role key directamente.

### Programar con pg_cron
Ejecuta este SQL en **Supabase Dashboard → SQL Editor**:

```sql
-- Activar extensiones necesarias (si no están activas)
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Guardar el service_role key como setting de sesión
-- (reemplaza <SERVICE_ROLE_KEY> con el valor real de Supabase Dashboard → Settings → API)
ALTER DATABASE postgres SET app.service_role_key = '<SERVICE_ROLE_KEY>';

-- Programar la limpieza diaria a las 2:00 AM UTC
SELECT cron.schedule(
  'cleanup-apuntes',
  '0 2 * * *',
  $$
  SELECT net.http_post(
    url     := 'https://krqauauxsdletwsukvus.supabase.co/functions/v1/cleanup-apuntes',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || current_setting('app.service_role_key'),
      'Content-Type',  'application/json'
    ),
    body    := '{}'::jsonb
  ) AS request_id;
  $$
);

-- Verificar que quedó registrado
SELECT * FROM cron.job WHERE jobname = 'cleanup-apuntes';
```

### Ejecutar manualmente para probar
```sql
SELECT net.http_post(
  url     := 'https://krqauauxsdletwsukvus.supabase.co/functions/v1/cleanup-apuntes',
  headers := jsonb_build_object(
    'Authorization', 'Bearer ' || current_setting('app.service_role_key'),
    'Content-Type',  'application/json'
  ),
  body    := '{}'::jsonb
) AS request_id;
```

### Ver el log de la última ejecución
En Supabase Dashboard → Edge Functions → cleanup-apuntes → Logs

### Borrar el cron si hace falta
```sql
SELECT cron.unschedule('cleanup-apuntes');
```

## 6. Añadir la clave pública de Stripe al frontend
En `software-notdumb/.env.local`:
```
VITE_STRIPE_PUBLISHABLE_KEY=pk_live_...
```
