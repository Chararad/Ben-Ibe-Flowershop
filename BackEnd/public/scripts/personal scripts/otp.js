    /* Ben Ibe Flowers - Verify email (OTP) page: html/otp.html + css/main/otp.css.
    Handles the 8 code boxes and the Resend wait. Creating, emailing and checking the code belong on the server.
    Opened from register.html as otp.html?email=... */
(() => {
    const $ = (s, r = document) => r.querySelector(s);
    const form = $('#otp-form'), boxes = [...document.querySelectorAll('.otp-row input')], row = $('.otp-row');
    const err = $('#otp-e'), status = $('#otp-status'), resend = $('#otp-resend'), submit = form.querySelector('.dark-btn');
    const WAIT = 60;

    const email = (new URLSearchParams(location.search).get('email') || sessionStorage.getItem('pending_verify_email') || '' ).trim();
    if (email) $('#otp-email').textContent = email;

    const value = () => boxes.map(b => b.value).join('');
    const clear = () => { boxes.forEach(b => { b.value = ''; b.classList.remove('bad'); }); boxes[0].focus(); };
    const fail = msg => {
        err.textContent = msg; boxes.forEach(b => b.classList.add('bad'));
        row.classList.remove('shake'); void row.offsetWidth; row.classList.add('shake');
    };

    // Typing: digits only, jump to the next box, Backspace goes back, arrows move, paste fills all boxes
    boxes.forEach((b, i) => {
        b.addEventListener('input', () => {
        b.value = b.value.replace(/\D/g, '').slice(-1);
        err.textContent = ''; boxes.forEach(x => x.classList.remove('bad'));
        if (b.value && i < boxes.length - 1) boxes[i + 1].focus();
        });
        b.addEventListener('keydown', e => {
        if (e.key === 'Backspace' && !b.value && i > 0) { boxes[i - 1].value = ''; boxes[i - 1].focus(); }
        else if (e.key === 'ArrowLeft' && i > 0) { e.preventDefault(); boxes[i - 1].focus(); }
        else if (e.key === 'ArrowRight' && i < boxes.length - 1) { e.preventDefault(); boxes[i + 1].focus(); }
        });
        b.addEventListener('focus', () => b.select());
        b.addEventListener('paste', e => {
        const d = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, boxes.length);
        if (!d) return;
        e.preventDefault(); err.textContent = ''; boxes.forEach(x => x.classList.remove('bad'));
        [...d].forEach((ch, k) => { boxes[k].value = ch; });
        boxes[Math.min(d.length, boxes.length - 1)].focus();
        });
    });

    form.addEventListener('submit', async (e) => {
        e.preventDefault(); status.textContent = '';
        const v = value();
        if (v.length < boxes.length) { fail('Enter all 8 digits.'); boxes.find(b => !b.value).focus(); return; }
        // TODO (backend): send email + v to the server and continue only if it accepts the code; otherwise call fail()
        err.textContent = ''; boxes.forEach(b => { b.disabled = true; });
        submit.disabled = true; resend.disabled = true;

        try{
            const res = await fetch('/api/auth/verify-otp', {
                method: 'POST',
                headers: { 'Content-Type' : 'application/json'},
                body: JSON.stringify({
                    email: email,
                    token: v
                })
            });

            const data = await res.json();

            if(!res.ok){
                boxes.forEach(b => { b.disabled = false; });
                submit.disabled = false;
                resend.disabled = false;
                fail(data.error || 'Invalid or expired code.');
                boxes[0].focus();
                return;
            }

            sessionStorage.removeItem('pending_verify_email');
            status.textContent = 'Verification Successful';
            setTimeout(() => {
                location.href = '/index.html';
            }, 800);

        }
        catch(networkErr){
            boxes.forEach(b => { b.disabled = false; });
            submit.disabled = false;
            resend.disabled = false;
            fail('Network error. Please try again.');
        }
        
    });

    // Resend: 30-second wait before it can be used again
    let timer;
    const countdown = () => {
        let left = WAIT; clearInterval(timer); resend.disabled = true;
        const tick = () => { resend.textContent = left > 0 ? 'Resend code in ' + left + 's' : 'Resend code'; if (left-- <= 0) { clearInterval(timer); resend.disabled = false; } };
        tick(); timer = setInterval(tick, 1000);
    };

    resend.addEventListener('click', async (e) => {
        e.preventDefault();

        if(!email){
            fail('Missing email. Please register again.');
            return;
        }
        clear(); err.textContent = ''; status.textContent = 'Sending...';
        resend.disabled = true;

        try{
            const res = await fetch('/api/auth/resend-otp', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    email: email
                })
            });

            const data = await res.json();

            if(!res.ok){
                status.textContent = '';
                resend.disabled = false;
                fail(data.error || 'Could not resend code.');
                return;  
            }

            status.textContent = 'A new code was sent.'; countdown();
        }
        catch{
            status.textContent = '';
            resend.disabled = false;
            fail('Network error. Please try again');
        }
    });

    countdown(); boxes[0].focus();
    })();

    //New JS