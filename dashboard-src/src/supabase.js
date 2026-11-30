import { createClient } from '@supabase/supabase-js';

// Public Supabase URL & anon key (safe for client-side use with RLS, matches root config.js)
const FALLBACK_SUPABASE_URL = 'https://hqndjpegyprivhccxzip.supabase.co';
const FALLBACK_SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhxbmRqcGVneXByaXZoY2N4emlwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAxMTg4OTgsImV4cCI6MjA5NTY5NDg5OH0.K4X6WbCfxOZ4kluARF0KBwap_EzyNTETN_ovZvtYuo0';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || FALLBACK_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || FALLBACK_SUPABASE_ANON_KEY;

export const supabase = (supabaseUrl && supabaseAnonKey)
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;
