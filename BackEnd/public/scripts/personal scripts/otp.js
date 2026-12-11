/* Ben Ibe Flowers – Verify email (OTP) page, frontend demo.
No email is sent: a random 6-digit code is made in the browser and shown in the demo note at the bottom.
A real site creates the code on the server, emails it (Resend) and checks it there.
Opened from register.html as verify-otp.html?email=... */
(() => {
    const $ = (s, r = document) => r.querySelector(s);
    const form = $('#otp-form'), boxes = [...document.querySelectorAll('.otp-row input')], row = $('.otp-row');
    const err = $('#otp-e'), status = $('#otp-status'), resend = $('#otp-resend'), submit = form.querySelector('.dark-btn');
    const KEY = 'benibe.otp', LIFE = 5 * 60 * 1000, WAIT = 30, MAX_TRIES = 5;

    const email = (new URLSearchParams(location.search).get('email') || '').trim();
    if (email) $('#otp-email').textContent = email;

    let state; try { state = JSON.parse(sessionStorage.getItem(KEY)); } catch (e) { state = null; }
    const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage blocked */ } };
    const issue = () => { state = { email, code: String(Math.floor(100000 + Math.random() * 900000)), expires: Date.now() + LIFE, tries: 0 }; save(); showDemo(); };
    const showDemo = () => { $('#otp-demo').innerHTML = 'Demo only &ndash; no email is sent. Your code is <b>' + state.code + '</b>.'; };

    if (!state || state.email !== email) issue(); else showDemo();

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

    form.addEventListener('submit', e => {
        e.preventDefault(); status.textContent = '';
        const v = value();
        if (v.length < boxes.length) { fail('Enter all 6 digits.'); boxes[v.length].focus(); return; }
        if (state.tries >= MAX_TRIES) { fail('Too many wrong tries. Request a new code.'); return; }
        if (Date.now() > state.expires) { fail('This code has expired. Request a new one.'); return; }
        if (v !== state.code) {
            state.tries++; save();
            fail(state.tries >= MAX_TRIES ? 'Too many wrong tries. Request a new code.' : 'That code is not right. ' + (MAX_TRIES - state.tries) + ' tr' + (MAX_TRIES - state.tries === 1 ? 'y' : 'ies') + ' left.');
            return;
        }
        try { 
            sessionStorage.removeItem(KEY); 
        } 
        catch (x) { /* storage blocked */ }
        err.textContent = ''; boxes.forEach(b => { b.disabled = true; });
        submit.disabled = true; resend.disabled = true;
        status.textContent = 'Email verified (demo – nothing was saved). Taking you to log in…';
        setTimeout(() => { location.href = 'index.html#login'; }, 1800);
    });

    // Resend: new code, 30-second wait before the next one
    let timer;
    const countdown = () => {
        let left = WAIT; clearInterval(timer); resend.disabled = true;
        const tick = () => { resend.textContent = left > 0 ? 'Resend code in ' + left + 's' : 'Resend code'; if (left-- <= 0) { clearInterval(timer); resend.disabled = false; } };
        tick(); timer = setInterval(tick, 1000);
    };
    resend.addEventListener('click', () => {
        issue(); clear(); err.textContent = ''; status.textContent = 'A new code was sent.'; countdown();
    });

    countdown(); boxes[0].focus();
    })();
