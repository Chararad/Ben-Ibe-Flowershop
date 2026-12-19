const { supabaseAuth, supabaseAdmin } = require('..config/supabaseAdmin');

exports.login = async (email, password) =>{
    const normalizedEmail = email.toLowerCase().trim();

    const { data: existingUser } = await supabaseAdmin
        .from('users')
        .select('locked_until, account_status')
        .eq('email', normalizedEmail)
        .maybeSingle();

    if(existingUser?.locked_until && new Date(existingUser.lockedUntil) > new Date()){
        const error = new Error('Account temporarily locked.');
        error.status = 429;
        throw error;
    }

    if(existingUser?.account_status?.toLowerCase() === 'suspended'){
        const error = new Error('Your account has been suspended');
        error.status = 403;
        throw error;
    }

    const { data, error } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password
    });

    if(error || !data?.user){
        await supabaseAdmin.rpc('record_failed_login', {
            target_email: normalizedEmail
        });

        const authError = new Error('Invalid email or password.');
        authError.status = 401;
        throw authError;
    }

    await supabaseAdmin
        .from('users')
        .update({
            last_login_at: new Date().toISOString(),
            account_status: 'Active'
        })
        .eq('auth_id', data.user.id);

    return;
};