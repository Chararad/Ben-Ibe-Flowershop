(() => {
    function goToLogin(email = ''){
        const query = email ? `?openLogin=1&email=${encodeURIComponent(email)}` : `?openLogin=1`;
        location.href = `../index.html${query}`;
    }
    const $ = (s, r = document) => r.querySelector(s);
    const check = (rules, id) => {
        const e = $('#' + id), m = rules[id](e.value);
        $('#' + id + '-e').textContent = m;
        e.classList.toggle('bad', !!m);
        e.setAttribute('aria-invalid', !!m); return !m;
    };
    const validate = rules =>{
        const ids = Object.keys(rules), ok = ids.map(id => check(rules, id));
        const bad = ids.find((id, i) => !ok[i]);
        if(bad)
            $('#' + bad).focus();
        return !bad;
    };
    const wire = rules => Object.keys(rules).forEach(id => $('#' + id).addEventListener('blur', () => check(rules, id)));
    const EMAIL = v => /^\S+@\S+\.\S+$/.test(v.trim()) ? '' : 'Enter a valid email address';

    document.querySelectorAll('.eye').forEach(b => b.addEventListener('click', () =>{
        const i = document.getElementById(b.dataset.for), show = i.type === 'password';
        i.type = show ? 'text' : 'password';
        i.classList.toggle('has-eye', true);
        b.setAttribute('aria-pressed', show);
        b.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
        b.classList.toggle('on', show);
    }));

    const reg = $('#register-form');
    if(reg){
        const rules = {
            'rg-first' : v => v.trim() ? '' : 'First name is required',
            'rg-last': v => v.trim() ? '' : 'Last name is required.',
            'rg-email': EMAIL,
            'rg-pass': v => v.length >= 8 && /[A-Za-z]/.test(v) && /\d/.test(v) ? '' : 'Use at least 8 characters with a letter and a number.',
            'rg-pass2': v => v && v === $('#rg-pass').value ? '' : 'Passwords do not match.' 
        };
        wire(rules);
        
        

        reg.addEventListener('submit', async (e) =>{
            e.preventDefault();
            
            console.log("Submitted Form")
            const firstName = $('#rg-first').value.trim();
            const lastName = $('#rg-last').value.trim();
            const email = $('#rg-email').value.trim();
            const pass = $('#rg-pass').value;

            console.log({firstName, lastName, email, pass})
            if(!validate(rules)) return;

            const res = await fetch('/api/auth/register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json'},
                body: JSON.stringify({
                    firstName: firstName,
                    lastName: lastName,
                    email: email,
                    password: pass
                })
            });
            console.log({firstName, lastName, email, pass})
            const data = await res.json();
            console.log("Awaiting")
            if(!res.ok){
                $('#rg-status').textContent = data.error;
                if(res.status === 409){
                    setTimeout(() => goToLogin(email), 1200)
                }
                return;
            }
            console.log("Redirecting");

            $('#rg-status').textContent = "Verification code sent! Redirecting...";
            sessionStorage.setItem('pending_verify_email', email);
            setTimeout (() => { 
                location.href = `/html/otp.html?email=${encodeURIComponent(email)}`;
            }, 800);
 
        });
    }

    const AR = document.getElementById('ar');
    AR.addEventListener('click', (e) =>{
        e.preventDefault();
        goToLogin();
    })


    //Sign In To Google
    const gbtn = $('#rg-google');
    if (gbtn && window.BenIbeGoogle) gbtn.addEventListener('click', () => {
        gbtn.disabled = true;
        BenIbeGoogle.signIn().then(user => {
            $('#rg-status').textContent = user.demo ? 'Signed in with Google (demo – no real account). Taking you to your profile…' : 'Signed in as ' + user.email + '. Taking you to your profile…';
            setTimeout(() => { location.href = 'profile.html'; }, 1200);
        }).catch(err => {
            gbtn.disabled = false;
            $('#rg-status').textContent = err.message === 'cancelled' ? 'Google sign-in was cancelled.' : 'Google sign-in failed. Please try again.';
        });
    });

    const rst = $('#reset-form');
    if (rst) {
        const rules = { 'rs-email': EMAIL }; wire(rules);
        rst.addEventListener('submit', e => { e.preventDefault(); $('#rs-status').textContent = ''; if (validate(rules)) $('#rs-status').textContent = 'Email Sent!'; });
    }

})();