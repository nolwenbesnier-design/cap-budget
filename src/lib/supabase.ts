import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const cle = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

/** null quand l'application n'est pas reliée à Supabase : elle tourne alors en mode démo. */
export const supabase = url && cle ? createClient(url, cle) : null
