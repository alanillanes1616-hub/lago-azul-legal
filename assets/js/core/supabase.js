import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm';

const SUPABASE_URL = 'https://dgdlrhtarbnguzjcplxj.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_hDkF1eHHZPQJ7gvDBG3Z7A_J-zUYbsN';

export const db = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
