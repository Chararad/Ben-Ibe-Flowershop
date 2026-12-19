require('dotenv').config({ path: './Secret.env'});
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.SupabaseUrl;
const supabaseKey = process.env.SupabaseServiceKey;

if(!supabaseKey || !supabaseUrl)
    throw new Error("Missing Supabase Url/Key in .env");

const supabaseAuth = createClient(supabaseUrl, supabaseKey, {
    auth: {
        autoRefreshToken : false,
        persistSession : false
    }
});

const supabaseAdmin = createClient(supabaseUrl, supabaseKey, {
    auth: {
        autoRefreshToken: false,
        persistSession: false
    }
});

module.exports = { supabaseAuth, supabaseAdmin };

