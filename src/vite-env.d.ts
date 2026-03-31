/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string
  readonly VITE_SUPABASE_ANON_KEY: string
  readonly VITE_GHL_API_KEY: string
  readonly VITE_GHL_LOCATION_ID: string
  readonly VITE_GHL_CALENDAR_ID: string
  readonly VITE_AI_ENDPOINT: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
