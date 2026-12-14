// What the page does: auth, company grid customization, calendar, grid, posts, checklist
const $ = id => document.getElementById(id),
  esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');

// Default content pillars in brown & cream/white tones
const DEFAULT_PILLARS = {
  "Brand story": "#3b2314",
  "Teaser": "#7c4d2b",
  "Community": "#5c3a24",
  "Product": "#a47148",
  "Education": "#8c583a"
};
const TYPES = ["Single image", "Carousel", "Reel", "Story"];

let posts = {}, todos = {}, brand = {}, setup = {}, topics = null, db = null, assets = null, sel = null, confirmDel = false, urls = {};
let unsubscribers = [];

const now = new Date(),
  pad = n => String(n).padStart(2, '0'),
  today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
let month = today.slice(0, 7);
let view = 'posts'; // 'posts' or 'reels'

const activePillars = () => (topics && Object.keys(topics).length ? topics : DEFAULT_PILLARS);
const label = (m, o) => new Date(m + '-15T12:00').toLocaleDateString('en-US', o);
const nice = d => new Date(d + 'T12:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
const inMonth = () => Object.entries(posts).filter(([, p]) => (p.date || '').startsWith(month)).sort((a, b) => a[1].date.localeCompare(b[1].date));
const inView = () => inMonth().filter(([, p]) => (p.type === 'Reel') === (view === 'reels'));
const src = i => i;
const say = t => $('status').textContent = t;
const fail = () => say("That change didn't save. Check your connection and try again.");

const timers = {};
function save(col, id, data) {
  if (!db) return;
  const k = col + '/' + id;
  clearTimeout(timers[k]);
  timers[k] = setTimeout(() => db.doc(k).set(data).catch(fail), 350);
}
function remove(col, id) {
  clearTimeout(timers[col + '/' + id]);
  if (db) db.doc(col + '/' + id).delete().catch(fail);
}
const newId = () => 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

function tile(id, p) {
  const pillars = activePillars();
  const im = (p.images || [])[0];
  const statusClass = p.status === 'ok' ? 'status-ok' : (p.status === 'change' ? 'status-change' : '');
  const bg = pillars[p.pillar] || '#d8c3a5';
  return `<button class="tile ${statusClass}" data-open="${esc(id)}" draggable="true" style="background:${esc(bg)}" title="${esc(p.title)}">${im ? `<img src="${esc(src(im))}" alt="">` : esc(p.title) + (p.type === 'Reel' ? ' ▶' : '')}<i class="dot ${esc(p.status)}"></i></button>`;
}

function renderMix() {
  const list = inMonth();
  const pillars = activePillars();
  $('mix').innerHTML = Object.entries(pillars).map(([n, c]) => {
    const k = list.filter(([, p]) => p.pillar === n).length;
    return `<div class="pill">${esc(n)} / ${k}<div class="bar"><i style="width:${list.length ? k / list.length * 100 : 0}%;background:${esc(c)}"></i></div></div>`;
  }).join('');

  if ($('topicList')) {$('topicList').innerHTML = Object.entries(pillars).map(([n, c]) => `
      <div class="topic-row">
        <i class="topic-swatch" style="background:${esc(c)}"></i>
        <span>${esc(n)}</span>
        <button type="button" class="link" data-deltopic="${esc(n)}" aria-label="Remove topic">×</button>
      </div>
    `).join('');
  }
}

function renderViews() {
  const monthList = inMonth(), list = inView();
  document.body.classList.toggle('reels', view === 'reels');
  $('view').value = view;
  $('add').textContent = view === 'reels' ? '+ Add a reel' : '+ Add a post';
  if (!list.some(([i]) => i === sel)) sel = list[0]?.[0] || null;
  $('mName').textContent = label(month, { month: 'long' });$('sAll').textContent = monthList.length;
  const ok = monthList.filter(([, p]) => p.status === 'ok').length;
  $('sOk').textContent = ok;
  $('sWait').textContent = monthList.length - ok;

  const [y, m] = month.split('-').map(Number);
  let h = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'].map(d => `<span>${d}</span>`).join('') + '<div></div>'.repeat(new Date(y, m - 1, 1).getDay());
  for (let d = 1; d <= new Date(y, m, 0).getDate(); d++) {
    const date = `${month}-${pad(d)}`;
    h += `<div class="day ${date === today ? 'today' : ''}" data-date="${date}">${d}${list.filter(([, p]) => p.date === date).map(([i, p]) => tile(i, p)).join('')}</div>`;
  }
  $('cal').innerHTML = h;
  $('grid').innerHTML = [...list].reverse().map(([i, p]) => tile(i, p)).join('');$('list').innerHTML = list.map(([i, p]) => `<button class="row ${i === sel ? 'on' : ''}" data-open="${esc(i)}">${tile(i, p).replace('<button', '<span').replace('</button>', '</span>').replace(/data-open="[^"]*"/, '')}<span><b>${esc(p.title || 'Untitled')}</b><small>${nice(p.date)} · ${esc(p.type)}</small></span></button>`).join('') || '<p class="note">Nothing here this month yet. Tap the add button.</p>';
  renderMix();

  // Calendar year dropdown (Jan–Dec of selected year, plus any post months outside it)
  const calYear = month.slice(0, 4);
  const months = new Set();
  for (let mo = 1; mo <= 12; mo++) months.add(`${calYear}-${pad(mo)}`);
  Object.values(posts).forEach(p => { if ((p.date || '').length >= 7) months.add(p.date.slice(0, 7)); });
  $('month').innerHTML = [...months].sort().map(v => `<option value="${v}" ${v === month ? 'selected' : ''}>${label(v, { month: 'long', year: 'numeric' })}</option>`).join('');
}

function renderDetail() {
  const p = posts[sel], el = $('detail');
  const pillars = activePillars();
  confirmDel = false;
  if (!p) { el.innerHTML = '<p class="note">Pick a post to see its photos and caption.</p>'; return; }
  const opts = (a, v) => a.map(o => `<option ${o === v ? 'selected' : ''}>${esc(o)}</option>`).join('');
  const pillarKeys = Object.keys(pillars);
  el.innerHTML = `<input class="title" data-f="title" value="${esc(p.title)}" aria-label="Post title" placeholder="Post title">
  <div class="fields"><label>Date<input type="date" data-f="date" value="${esc(p.date)}"></label><label>Format<select data-f="type">${opts(TYPES, p.type)}</select></label><label>Content type<select data-f="pillar">${opts(pillarKeys, p.pillar)}</select></label></div>
  <div class="slides">${(p.images || []).map((i, n) => `<div class="slide"><img src="${esc(src(i))}" alt="Slide ${n + 1}"><button data-rm="${n}" aria-label="Remove slide">×</button></div>`).join('')}${assets ? '<label class="drop">+ Add photos<input type="file" id="file" accept="image/*" multiple hidden></label>' : '<p class="note">Photo uploads are unavailable.</p>'}</div>
  <label class="area">Caption<textarea rows="5" data-f="caption" placeholder="Write your caption">${esc(p.caption)}</textarea></label>
  <label class="area">Notes and changes<textarea rows="2" data-f="notes" placeholder="What needs fixing, shot list, ideas">${esc(p.notes)}</textarea></label>
  <div class="acts"><button class="btn fill" data-status="ok">${p.status === 'ok' ? '✓ Approved' : 'Approve'}</button><button class="btn" data-status="change">${p.status === 'change' ? '✓ Changes needed' : 'Needs changes'}</button><button class="btn" id="copy">Copy caption</button><button class="link" id="del">Delete post</button></div>`;
}

function renderTodos() {
  $('todos').innerHTML = Object.entries(todos).sort().map(([i, t]) => `<div class="todo ${t.done ? 'done' : ''}"><input type="checkbox" data-todo="${esc(i)}" ${t.done ? 'checked' : ''} aria-label="Done"><span>${esc(t.text)}</span><button class="link" data-deltodo="${esc(i)}" aria-label="Delete task">×</button></div>`).join('') || '<p class="note">Nothing yet.</p>';
}

function renderBrand() {
  for (const [id, k] of [['bName', 'name'], ['bHandle', 'handle'], ['bBio', 'bio']]) {
    if (document.activeElement !== $(id))$(id).value = brand[k] || '';
  }
  if ($('bIcon') && document.activeElement !== $('bIcon'))$('bIcon').value = brand.icon || '';
  const iconText = (brand.icon || brand.name || 'Y').trim().slice(0, 4).toUpperCase();
  for (const id of ['logo', 'logo2', 'photoPreview']) {
    $(id).textContent = brand.photo ? '' : iconText;
    $(id).style.backgroundImage = brand.photo ? `url("${brand.photo}")` : '';
  }

  // Apply company layout & theme customizations
  const root = document.documentElement.style;
  const ratio = brand.ratio || '4/5';
  const cols = brand.cols || '3';
  const gap = brand.gap || '2px';
  const primary = brand.primary || '#3b2314';
  const secondary = brand.secondary || '#7c4d2b';

  root.setProperty('--grid-ratio', ratio);
  root.setProperty('--grid-cols', cols);
  root.setProperty('--grid-gap', gap);
  root.setProperty('--brand-primary', primary);
  root.setProperty('--brand-secondary', secondary);

  if ($('bRatio'))$('bRatio').value = ratio;
  if ($('bCols'))$('bCols').value = cols;
  if ($('bGap'))$('bGap').value = gap;
  if ($('bPrimary') && document.activeElement !== $('bPrimary'))$('bPrimary').value = primary;
  if ($('bSecondary') && document.activeElement !== $('bSecondary'))$('bSecondary').value = secondary;
}

const all = () => { renderViews(); renderDetail(); renderTodos(); renderBrand(); };
const persist = () => save('posts', sel, posts[sel]);
function move(id, date) {
  posts[id] = { ...posts[id], date };
  save('posts', id, posts[id]);
  renderViews();
  if (id === sel) renderDetail();
}

document.addEventListener('click', e => {
  const t = e.target.closest('button');
  if (!t) return;
  if (t.dataset.open) {
    sel = t.dataset.open;
    renderViews();
    renderDetail();
    if (!t.classList.contains('row')) $('detail').scrollIntoView({ behavior: 'smooth', block: 'start' });
  } else if (t.id === 'add') {
    const id = newId();
    const firstPillar = Object.keys(activePillars())[0] || 'Product';
    posts[id] = { date: month === today.slice(0, 7) ? today : month + '-01', title: view === 'reels' ? 'New reel' : 'New post', type: view === 'reels' ? 'Reel' : TYPES[0], pillar: firstPillar, status: 'wait', caption: '', notes: '', images: [] };
    sel = id;
    persist();
    renderViews();
    renderDetail();
    $('detail').scrollIntoView({ behavior: 'smooth' });
  } else if (t.dataset.status) {
    const s = t.dataset.status;
    posts[sel] = { ...posts[sel], status: posts[sel].status === s ? 'wait' : s };
    persist();
    renderViews();
    renderDetail();
  } else if (t.dataset.rm !== undefined) {
    const im = [...posts[sel].images];
    im.splice(+t.dataset.rm, 1);
    posts[sel] = { ...posts[sel], images: im };
    persist();
    renderViews();
    renderDetail();
  } else if (t.id === 'copy') {
    const c = posts[sel].caption || '';
    navigator.clipboard.writeText(c).then(() => t.textContent = 'Copied ✓').catch(() => t.textContent = 'Select the text to copy');
  } else if (t.id === 'del') {
    if (!confirmDel) { confirmDel = true; t.textContent = 'Tap again to delete'; return; }
    remove('posts', sel);
    delete posts[sel];
    sel = null;
    renderViews();
    renderDetail();
  } else if (t.dataset.deltodo) {
    remove('todos', t.dataset.deltodo);
    delete todos[t.dataset.deltodo];
    renderTodos();
  } else if (t.dataset.deltopic) {
    const next = { ...activePillars() };
    delete next[t.dataset.deltopic];
    if (Object.keys(next).length) {
      topics = next;
      save('meta', 'topics', topics);
      renderMix();
      renderDetail();
    }
  }
});

document.addEventListener('input', e => {
  const f = e.target.dataset.f;
  if (f && posts[sel] && (e.target.value !== '' || ['title', 'caption', 'notes'].includes(f))) {
    posts[sel] = { ...posts[sel], [f]: e.target.value };
    if (f === 'type') view = e.target.value === 'Reel' ? 'reels' : 'posts';
    if (f === 'date') month = e.target.value.slice(0, 7);
    persist();
    renderViews();
  }
  const brandKeys = { bName: 'name', bHandle: 'handle', bBio: 'bio', bIcon: 'icon', bPrimary: 'primary', bSecondary: 'secondary' };
  const k = brandKeys[e.target.id];
  if (k) {
    brand = { ...brand, [k]: e.target.value };
    save('meta', 'brand', brand);
    renderBrand();
  }
});

document.addEventListener('change', async e => {
  const t = e.target;
  if (t.id === 'view') {
    view = t.value;
    sel = null;
    renderViews();
    renderDetail();
  } else if (t.id === 'month') {
    month = t.value;
    sel = null;
    renderViews();
    renderDetail();
  } else if (['bRatio', 'bCols', 'bGap'].includes(t.id)) {
    const map = { bRatio: 'ratio', bCols: 'cols', bGap: 'gap' };
    brand = { ...brand, [map[t.id]]: t.value };
    save('meta', 'brand', brand);
    renderBrand();
  } else if (t.dataset.todo) {
    const i = t.dataset.todo;
    todos[i] = { ...todos[i], done: t.checked };
    save('todos', i, todos[i]);
    renderTodos();
  } else if (t.id === 'file') {
    const id = sel;
    say('Uploading to cloud…');
    try {
      for (const f of t.files) {
        const r = await assets.upload(f);
        urls[r.id] = r.url;
        posts[id] = { ...posts[id], images: [...(posts[id].images || []), r.id] };
        save('posts', id, posts[id]);
      }
      say('Photos synced.');
    } catch (err) {
      say('Upload failed: ' + (err.message || 'check storage rules'));
    }
    renderViews();
    renderDetail();
  }
});

if ($('topicForm')) {$('topicForm').addEventListener('submit', e => {
    e.preventDefault();
    const name = $('newTopic').value.trim();
    if (!name) return;
    const color = $('newTopicColor').value || '#7c4d2b';
    topics = { ...activePillars(), [name]: color };
    save('meta', 'topics', topics);
    $('newTopic').value = '';
    renderMix();
    renderDetail();
  });
}

if ($('emailForm')) {$('emailForm').addEventListener('submit', async e => {
    e.preventDefault();
    const nextEmail = $('newEmail').value.trim();
    const pass = $('currentPassForEmail').value;
    const user = auth.currentUser;
    if (!user || !nextEmail || !pass) {
      $('emailMsg').textContent = 'Enter a new email and your current password.';
      return;
    }
    try {
      const cred = firebase.auth.EmailAuthProvider.credential(user.email, pass);
      await user.reauthenticateWithCredential(cred);
      await user.verifyBeforeUpdateEmail(nextEmail);
      $('emailMsg').textContent = `Verification link sent to ${nextEmail}. Confirm it to finish updating.`;
      $('newEmail').value = '';$('currentPassForEmail').value = '';
    } catch (err) {
      $('emailMsg').textContent = err.message;
    }
  });
}

$('todoForm').addEventListener('submit', e => {
  e.preventDefault();
  const v = $('newTodo').value.trim();
  if (!v) return;
  const i = newId();
  todos[i] = { text: v, done: false };
  save('todos', i, todos[i]);
  $('newTodo').value = '';
  renderTodos();
});

let drag = null;
document.addEventListener('dragstart', e => { drag = e.target.closest?.('[data-open]')?.dataset.open; if (drag) e.dataTransfer.setData('text', drag); });
document.addEventListener('dragover', e => { const d = e.target.closest?.('.day'); if (d && drag) { e.preventDefault(); d.classList.add('over'); } });
document.addEventListener('dragleave', e => e.target.closest?.('.day')?.classList.remove('over'));
document.addEventListener('drop', e => { const d = e.target.closest?.('.day'); if (d && drag) { e.preventDefault(); move(drag, d.dataset.date); } drag = null; });

const STAGES = [
  ["Your brand", [["Approve your design system", "Customize your colors, grid ratio, and fonts in the panel above."], ["Build your photo index", "Upload your best photos and note what each one shows."], ["Approve your brand voice", "Paste 5 to 10 past captions and describe how you sound."]]],
  ["Connect and audit", [["Connect your tools", "Pick a scheduling tool, or post by hand."], ["Sign in as your brand account", "Do this yourself inside the tool you connect. Never save a password in these notes."], ["Review your Instagram audit", "Look over your profile, grid and insights."], ["Approve your 5 pillars", "Pillars are the 5 kinds of content you rotate."], ["Approve your proven formats (3 to 10)", "The post layouts that have worked best for you."], ["See your first post", "Draft one post for you to react to."]]],
  ["Inspiration", [["Share 6 accounts you admire", "List the handles here or save screenshots."], ["Share 6 posts you admire", "Note what you like about each."], ["Set up your recurring series (optional)", "A weekly theme you repeat."], ["See what's working this week", "Look up current trends for your niche."]]],
  ["Go live", [["Choose your posts per month and formats", "For example: 12 posts, 4 of them reels."], ["Your Social Plan page is built", "This page."], ["Choose your schedules", "The days you want to post. Reminders go in your phone calendar."], ["Get your first month's plan", "Draft the month and add it to your calendar."]]]
];

function renderSetup() {
  let n = 0;
  $('stages').innerHTML = STAGES.map(([name, steps]) => `<div><h3>${name}</h3>${steps.map(([t, how]) => {
    const k = 's' + (++n), v = setup[k] || {};
    return `<div class="step"><label><input type="checkbox" data-step="${k}" ${v.done ? 'checked' : ''}><span>${esc(t)}</span></label><details data-d="${k}"><summary>how + your notes</summary>${esc(how)}<textarea rows="2" data-note="${k}" placeholder="Save your answer or the result here">${esc(v.note)}</textarea></details></div>`;
  }).join('')}</div>`).join('');
  progress();
}

function progress() {
  const total = STAGES.reduce((a, [, s]) => a + s.length, 0),
    done = Object.values(setup).filter(v => v.done).length;
  $('progText').textContent = `${done} of ${total} steps done`;
  $('progBar').style.width = done / total * 100 + '%';
}

document.addEventListener('change', e => {
  const k = e.target.dataset.step;
  if (k) { setup[k] = { ...setup[k], done: e.target.checked }; save('setup', k, setup[k]); progress(); }
});
document.addEventListener('input', e => {
  const k = e.target.dataset.note;
  if (k) { setup[k] = { ...setup[k], note: e.target.value }; save('setup', k, setup[k]); }
});

// ---------- Login, sign up, sign out ----------
const read = s => Object.fromEntries(s.docs.map(d => [d.id, { ...d.data() }]));
const typing = () => /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);

// Forget the last account's data
function clearData() {
  unsubscribers.forEach(stop => stop());
  unsubscribers = [];
  Object.values(timers).forEach(clearTimeout);
  posts = {}; todos = {}; brand = {}; setup = {}; topics = null; sel = null; db = null;
}

// Load this account's data and keep it in sync
function startSync(uid) {
  db = makeDatabase(uid);
  assets = makePhotoStore();
  const problem = err => say("Couldn't load your data: " + err.message);
  unsubscribers = [
    db.collection('posts').onSnapshot(s => { posts = read(s); renderViews(); if (!typing()) renderDetail(); say('Synced.'); }, problem),
    db.collection('todos').onSnapshot(s => { todos = read(s); renderTodos(); }, problem),
    db.collection('setup').onSnapshot(s => { setup = read(s); if (!typing()) renderSetup(); else progress(); }, problem),
    db.doc('meta/brand').onSnapshot(s => { brand = s.exists ? { ...s.data() } : {}; renderBrand(); }, problem),
    db.doc('meta/topics').onSnapshot(s => { topics = s.exists ? { ...s.data() } : null; renderMix(); if (!typing()) renderDetail(); }, problem)
  ];
}

auth.onAuthStateChanged(user => {
  clearData();
  $('authGate').hidden = !!user;
  $('appShell').hidden = !user;
  if ($('userBadge')) $('userBadge').textContent = user ? user.email : '';
  renderSetup();
  all();
  if (user) startSync(user.uid);
});

async function signIn(action) {
  $('authError').textContent = '';
  if (!$('authForm').reportValidity()) return;
  try {
    await auth[action]($('authEmail').value.trim(), $('authPass').value);
    $('authPass').value = '';
  } catch (err) {
    $('authError').textContent = err.message;
  }
}

$('authForm').addEventListener('submit', e => { e.preventDefault(); signIn('signInWithEmailAndPassword'); });
$('btnSignup').addEventListener('click', () => signIn('createUserWithEmailAndPassword'));
$('btnLogout').addEventListener('click', () => auth.signOut());

// ---------- Account window (click the top-left icon) ----------
$('logo').addEventListener('click', () => {
  $('currentEmail').textContent = auth.currentUser?.email || '';
  $('photoMsg').textContent = $('emailMsg').textContent = '';
  $('account').showModal();
});
$('closeAccount').addEventListener('click', () => $('account').close());

function setPhoto(photo) {
  brand = { ...brand, photo };
  save('meta', 'brand', brand);
  renderBrand();
}
$('removePhoto').addEventListener('click', () => setPhoto(''));
$('photoFile').addEventListener('change', async e => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    // Crop to a square and shrink, so it saves quickly
    const img = await createImageBitmap(file);
    const side = Math.min(img.width, img.height);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    canvas.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 256, 256);
    setPhoto(canvas.toDataURL('image/jpeg', 0.8));
    $('photoMsg').textContent = 'Photo updated.';
  } catch (err) {
    $('photoMsg').textContent = "That photo couldn't be opened. Try a JPG or PNG.";
  }
  e.target.value = '';
});
