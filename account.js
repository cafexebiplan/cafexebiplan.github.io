// Accounts and online saving (Supabase). Each account can reach only its own rows; the database enforces it.
const SUPABASE_URL = 'https://emzuuuhyslmojyzyksxh.supabase.co', SUPABASE_KEY = 'sb_publishable_NEG5YNqHlFalzkrnpOiYWA_SMle561X'; // the public browser key, safe to publish
{
let ready; const planner = new Promise(f => ready = f);
window.claude = { use: n => n === 'db' ? planner : Promise.resolve(null) };
const $ = i => document.getElementById(i), KEY = 'xebi-plan', bar = t => $('a-msg').textContent = t || '';
const sb = window.supabase?.createClient(SUPABASE_URL, SUPABASE_KEY);
const must = r => { if (r.error) throw r.error; return r.data; };
const localPlan = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
let mode = 'in', started = false, uid = null, writes = 0, next = null, recovering = false;

document.body.insertAdjacentHTML('afterbegin', `<style>#gate{position:fixed;inset:0;z-index:20;background:#4a1d73;display:grid;place-items:center;padding:16px;overflow:auto}#gate .card{width:min(420px,100%);background:var(--bg);color:var(--ink);border-radius:20px;padding:28px}#gate h1{font-size:34px;margin-bottom:8px}#g-form{display:grid;gap:14px;margin-top:18px}#g-links{display:flex;flex-wrap:wrap;gap:4px 18px;margin-top:12px}#g-links button{border:0;padding-inline:0}#g-msg:not(:empty){margin-top:14px;font-weight:500}button:disabled{opacity:.5}</style>
<div id="gate"><div class="card"><h1>Cafe Xebi</h1><p id="g-text">Loading…</p><form id="g-form" hidden><label id="g-eml">Email<input id="g-email" type="email" autocomplete="email" required></label><label id="g-pwl">Password<input id="g-pw" type="password" minlength="8" required></label><button class="main" id="g-go"></button></form><p id="g-msg" role="alert"></p><div id="g-links" hidden><button id="g-swap"></button><button id="g-forgot">Forgot password</button><button id="g-skip">Continue without an account</button></div></div></div>`);

const say = t => $('g-msg').textContent = t || '';
const why = e => ({ invalid_credentials: 'The email or password is not correct.', user_already_exists: 'This email already has an account. Sign in instead.', email_exists: 'This email already has an account. Sign in instead.', weak_password: 'Use a stronger password with at least 8 characters.', same_password: 'Choose a password you have not used here before.', email_address_invalid: 'Check the email address.', email_not_confirmed: 'Confirm your email first. Check your inbox and spam folder.', email_address_not_authorized: 'Reset emails are not available for this address yet. Ask the owner for help.', over_email_send_rate_limit: 'Too many emails were sent. Try again in an hour.', over_request_rate_limit: 'Too many tries. Wait a few minutes, then try again.', signup_disabled: 'New accounts are turned off.' })[e?.code] || (navigator.onLine ? 'That did not work. Please try again.' : 'No connection. Check your internet, then try again.');

function form(m) {
  mode = m; $('gate').hidden = false;
  $('g-text').textContent = { in: 'Sign in to open your plan on any device.', up: 'Create an account to save your plan online.', forgot: 'Enter your email to get a link that resets your password.', reset: 'Choose a new password.' }[m];
  $('g-go').textContent = { in: 'Sign in', up: 'Create account', forgot: 'Send reset link', reset: 'Save password' }[m];
  $('g-swap').textContent = m === 'in' ? 'Create an account' : 'Back to sign in';
  $('g-forgot').hidden = m !== 'in'; $('g-links').hidden = m === 'reset'; $('g-form').hidden = false;
  $('g-eml').hidden = $('g-email').disabled = m === 'reset'; $('g-pwl').hidden = $('g-pw').disabled = m === 'forgot';
  $('g-pw').autocomplete = m === 'in' ? 'current-password' : 'new-password'; say('');
}

async function rows() {
  const all = [];
  for (let i = 0; ; i += 1000) { const d = must(await sb.from('plan').select('id,data').order('id').range(i, i + 999)); all.push(...d); if (d.length < 1000) return all; }
}
async function refresh() {
  const w = writes, d = await rows(); if (w !== writes || !next) return; // skip if something was saved meanwhile
  next({ docs: d.map(r => ({ id: r.id, data: () => r.data })), empty: !d.length, metadata: { fromCache: false } }); return d;
}
async function write(id, data) {
  writes++;
  try { must(data ? await sb.from('plan').upsert({ user_id: uid, id, data, updated_at: new Date().toISOString() }) : await sb.from('plan').delete().eq('user_id', uid).eq('id', id)); } finally { writes++; }
}
async function replaceAll(p) {
  writes++;
  try { const old = await rows(), now = new Date().toISOString(); must(await sb.from('plan').upsert(Object.entries(p).map(([id, data]) => ({ user_id: uid, id, data, updated_at: now })))); const gone = old.map(r => r.id).filter(i => !(i in p)); for (let i = 0; i < gone.length; i += 100) must(await sb.from('plan').delete().eq('user_id', uid).in('id', gone.slice(i, i + 100))); } finally { writes++; }
}

function open(user) {
  if (started) return; started = true; uid = user.id; $('gate').hidden = true;
  $('acct').querySelector('span').textContent = user.email;
  $('a-out').hidden = false; $('a-in').hidden = true;
  ready({ collection: () => ({ onSnapshot: (ok, bad) => { next = ok; refresh().then(d => { if (d && !d.length && localPlan()) offerMove(); }).catch(bad); const again = () => { if (!document.hidden) refresh().catch(() => {}); }; addEventListener('focus', again); setInterval(again, 60000); } }), doc: p => ({ set: v => write(p.slice(5), v), delete: () => write(p.slice(5), null) }) });
}
function offerMove() {
  bar('This browser has a plan saved without an account. '); const b = document.createElement('button'); b.textContent = 'Move it to my account'; b.id = 'a-move'; $('a-msg').append(b);
  b.onclick = async () => { b.disabled = true; try { await replaceAll(localPlan()); localStorage.removeItem(KEY); location.reload(); } catch { bar('The plan could not be moved. Please try again.'); } };
}
// Used by the backup buttons.
window.xebiCloud = { active: () => started, plan: async () => Object.fromEntries((await rows()).map(r => [r.id, r.data])), replaceAll };

$('acct').querySelector('div').insertAdjacentHTML('beforeend', '<button id="a-in" hidden>Sign in or create an account</button><button id="a-out" hidden>Sign out</button>');
$('a-out').onclick = async () => { await sb.auth.signOut({ scope: 'local' }); location.reload(); };
$('a-in').onclick = () => { try { localStorage.removeItem('xebi-skip'); } catch {} location.reload(); };
const skip = () => { $('gate').hidden = true; $('a-in').hidden = !sb; ready(null); };
$('g-skip').onclick = () => { try { localStorage.setItem('xebi-skip', '1'); } catch {} skip(); };
$('g-swap').onclick = () => form(mode === 'in' ? 'up' : 'in'); $('g-forgot').onclick = () => form('forgot');
$('g-form').onsubmit = async e => {
  e.preventDefault(); const email = $('g-email').value.trim(), password = $('g-pw').value; $('g-go').disabled = true; say('');
  try {
    if (mode === 'forgot') { must(await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname })); form('in'); say('If this email has an account, a reset link is on its way.'); }
    else if (mode === 'reset') { const d = must(await sb.auth.updateUser({ password })); recovering = false; open(d.user); }
    else if (mode === 'up') { const d = must(await sb.auth.signUp({ email, password })); if (d.session) open(d.user); else { form('in'); say('Check your email to confirm your account, then sign in.'); } }
    else open(must(await sb.auth.signInWithPassword({ email, password })).user);
    $('g-pw').value = '';
  } catch (x) { console.error(x); say(why(x)); }
  $('g-go').disabled = false;
};
if (!sb) skip();
else {
  sb.auth.onAuthStateChange((ev, s) => { if (ev === 'PASSWORD_RECOVERY') { recovering = true; setTimeout(() => form('reset')); } else if (started && (!s || s.user.id !== uid)) location.reload(); });
  sb.auth.getSession().then(({ data }) => setTimeout(() => { if (recovering) return; let s; try { s = localStorage.getItem('xebi-skip'); } catch {} if (data.session) open(data.session.user); else if (s) skip(); else form('in'); }, 50));
}
}
