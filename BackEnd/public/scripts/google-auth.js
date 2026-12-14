function notify(message, type = 'info'){
    if(typeof showToast === 'function'){
        showToast(message, type);
    }
    else{
        console.log(`[${type}] ${message}`);
    }
}
async function handleGoogleCredentialResponse(response){
    try{
        const res = await fetch('/api/auth/google', {
            method: 'POST',
            headers: { 'Content-Type' : 'application/json'},
            credentials: 'include',
            body: JSON.stringify({
                credential: response.credential
            })
        });

        const data = await res.json();

        if(!res.ok){
            notify(data.error || 'Google sign-in failed.', 'error');
            return ;
        }
        showToast('Signed in with google!', 'success')
        setTimeout(() => {
            location.href = '/index.html';
        }, 600);
    }
    catch(err){
        console.error('Google auth error: ', err);
        notify('Unable to complete Google sign-in')
    }
}

window.addEventListener('load', async () =>{
    if(!window.google?.accounts?.id) return;

    const cfgRes = await fetch('/api/auth/google-config');
    const { clientId } = await cfgRes.json();
    if(!clientId) return;

    google.accounts.id.initialize({
        client_id: clientId,
        callback: handleGoogleCredentialResponse
    });

    const registerBtn = document.getElementById('rg-google');
    if (registerBtn) {
        google.accounts.id.renderButton(registerBtn, {
            theme: 'outline',
            size: 'large',
            text: 'signup_with',
            width: 350
        });
    }

    const loginBtn = document.getElementById('login-google');
    if (loginBtn) {
        google.accounts.id.renderButton(loginBtn, {
            theme: 'outline',
            size: 'large',
            text: 'continue_with',
            width: 320
        });
    }
})
