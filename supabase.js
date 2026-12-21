const SUPABASE_URL = "https://wplrmekosprsrfaksfwn.supabase.co";

const SUPABASE_KEY = "sb_publishable_FhGXqNdY5869zhV8AIPokQ_bg36IfHc";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

console.log("Supabase client initialized");