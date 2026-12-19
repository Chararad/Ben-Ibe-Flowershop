require('dotenv').config({ path: './Secret.env'});
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.SupabaseUrl;
const supabaseKey = process.env.SupabasePublishableKey;

if(!supabaseKey || !supabaseUrl)
    throw new Error("Missing Supabase Url/Key in .env");

const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: {
        autoRefreshToken : false,
        persistSession : false
    }
});

module.exports = supabase;

