/* Ben Ibe Flowers - "Continue with Google" for the login popup and the register page.
 *
 * SETUP (once): create an OAuth Client ID of type "Web application" in the Google Cloud Console
 * (APIs & Services > Credentials), add your site address under "Authorized JavaScript origins"
 * (for local testing: http://localhost:8000), then paste the client ID below.
 *
 * While GOOGLE_CLIENT_ID is empty the button runs in DEMO mode: it only signs you in on this browser tab.
 * With a client ID, Google's own popup opens and the name and email of the chosen account are read.
 * NOTE: this is front-end only. A real site must send the Google token to the server and verify it there
 * before it creates a session or an account.
 */
(() => {
  'use strict';

  const GOOGLE_CLIENT_ID = '';                 // <- paste your client ID here
  const SESSION_KEY = 'benibe.demoUser';       // same flag components.js uses for "logged in"
  const USER_KEY = 'benibe.googleUser';        // { name, email, picture } of the Google account

  let gisPromise;
  function loadGoogle() {
    if (window.google && google.accounts && google.accounts.oauth2) return Promise.resolve();
    if (!gisPromise) gisPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true;
      s.onload = resolve;
      s.onerror = () => { gisPromise = null; reject(new Error('load')); };
      document.head.appendChild(s);
    });
    return gisPromise;
  }

  function finish(user) {
    try {
      sessionStorage.setItem(SESSION_KEY, '1');
      sessionStorage.setItem(USER_KEY, JSON.stringify(user));
    } catch (e) { /* storage blocked */ }
  }

  /* signIn(): resolves with { name, email, picture, demo } or rejects with Error('cancelled' | 'failed' | 'load') */
  function signIn() {
    if (!GOOGLE_CLIENT_ID) {
      const user = { name: 'Demo Google User', email: 'demo.user@gmail.com', picture: '', demo: true };
      finish(user);
      return Promise.resolve(user);
    }
    return loadGoogle().then(() => new Promise((resolve, reject) => {
      const client = google.accounts.oauth2.initTokenClient({
        client_id: GOOGLE_CLIENT_ID,
        scope: 'openid email profile',
        callback: res => {
          if (!res || res.error) { reject(new Error('cancelled')); return; }
          fetch('https://www.googleapis.com/oauth2/v3/userinfo', { headers: { Authorization: 'Bearer ' + res.access_token } })
            .then(r => { if (!r.ok) throw new Error('failed'); return r.json(); })
            .then(p => { const user = { name: p.name || '', email: p.email || '', picture: p.picture || '', demo: false }; finish(user); resolve(user); })
            .catch(() => reject(new Error('failed')));
        },
        error_callback: () => reject(new Error('cancelled'))
      });
      client.requestAccessToken();
    }));
  }

  window.BenIbeGoogle = { signIn, isDemo: !GOOGLE_CLIENT_ID };
})();
