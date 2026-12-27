import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

export const isSupabaseConfigured = Boolean(url && key && !url.includes('YOUR_PROJECT_REF') && !key.includes('your_key'))
export const supabase = isSupabaseConfigured ? createClient(url!, key!) : null
// Owner dashboard auth is isolated from customer sessions by a separate storage key.
export const ownerSupabase = isSupabaseConfigured ? createClient(url!, key!, { auth: { storageKey: 'ma-gifts-owner-auth', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }) : null
