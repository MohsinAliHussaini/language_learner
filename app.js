// Lingua path: tiny vanilla-JS engine. No framework, no build step, no server.
// State lives in localStorage under one key. Course content lives in data/*.js.
{
const C = window.COURSES, KEY = 'lingua-v1', PASS = 80;
let S; try { S = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { S = {}; }
const fix = () => { S.c ||= {}; S.xp ||= 0; S.streak ||= { n: 0, d: '' }; if (S.translit === undefined) S.translit = true; if (S.speak === undefined) S.speak = true; };
fix();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = a => a[Math.random() * a.length | 0];
const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const today = () => ymd(new Date());
const isYesterday = d => d === ymd(new Date(Date.now() - 864e5));

// ---------- expand compact course data ----------
const line = x => Array.isArray(x) ? { tx: x[0], tr: x[1] || '', en: x[2] } : x;
const G = window.GRAMMAR || {};
for (const c of Object.values(C)) for (const lv of c.levels) for (const l of lv.lessons || []) {
  l.items = (l.items || []).map(line);
  l.sentences = (l.sentences || []).map(s => Array.isArray(s) ? { tokens: s[0].split('|'), en: s[1] } : s);
  l.dialogue = (l.dialogue || []).map(p => ({ q: line(p[0]), a: line(p[1]) }));
  const g = (G[c.id] || {})[l.id];
  if (g) l.grammar = { t: g.t, x: g.x, ex: (g.ex || []).map(line), q: (g.q || []).map(q => ({ prompt: q[0], ans: q[1], wrong: q[2], en: q[3] || '' })) };
  if (l.story && !l.story.ready) { l.story.lines = l.story.lines.map(line); l.story.questions = l.story.questions.map(q => ({ q: q[0], ans: q[1], wrong: q[2] })); l.story.ready = true; }
}
const AR = /[\u0600-\u06FF]/;

// ---------- course helpers ----------
const cs = id => (S.c[id] ||= { done: {}, items: {} });
const lessonsOf = c => c.levels.filter(l => !l.locked).flatMap(l => l.lessons);
const itemsOf = l => [...l.items.map((it, i) => ({ ...it, id: l.id + '#' + i, lesson: l.id })), ...(l.story ? l.story.lines.map((it, i) => ({ ...it, id: l.id + '@' + i, lesson: l.id })) : [])];
const gramOf = l => l.grammar ? l.grammar.q.map(g => ({ type: 'gram', g, lesson: l.id })) : [];
const pairsOf = l => l.dialogue.map((p, i) => ({ ...p, id: l.id + '~' + i, lesson: l.id }));
const passed = (c, l) => (cs(c.id).done[l.id] || 0) >= PASS;
const isOpen = (c, l) => { const ls = lessonsOf(c), i = ls.indexOf(l); return i === 0 || passed(c, ls[i - 1]) || cs(c.id).done[l.id] != null; };
const doneLessons = c => lessonsOf(c).filter(l => cs(c.id).done[l.id] != null);
const learned = c => doneLessons(c).flatMap(itemsOf);
const pctDone = c => { const ls = lessonsOf(c); return ls.length ? Math.round(100 * ls.filter(l => passed(c, l)).length / ls.length) : 0; };
const nextLesson = c => lessonsOf(c).find(l => !passed(c, l) && isOpen(c, l));
// Spaced repetition (Leitner boxes 1–5): low box + long time unseen = shows up first.
const weakest = (c, pool, n) => {
  const st = cs(c.id).items, now = Date.now();
  return pool.map(it => { const s = st[it.id] || { b: 0, t: 0 }; return { it, k: s.b * 10 - Math.min(30, (now - (s.t || 0)) / 864e5) + Math.random() * 6 }; })
    .sort((a, b) => a.k - b.k).slice(0, n).map(x => x.it);
};
const mark = (c, it, ok) => { if (!it || !it.id || it.id.includes('~')) return; const st = cs(c.id).items, s = st[it.id] || { b: 0, t: 0 }; s.b = ok ? Math.min(5, s.b + 1) : 1; s.t = Date.now(); st[it.id] = s; };

// ---------- speech out (TTS) ----------
const hasTTS = 'speechSynthesis' in window;
let voices = [];
const loadV = () => { try { voices = speechSynthesis.getVoices(); } catch (e) {} };
if (hasTTS) { loadV(); try { speechSynthesis.onvoiceschanged = loadV; } catch (e) {} }
const voiceFor = c => voices.find(v => v.lang.toLowerCase().startsWith(c.tts));
const say = (c, text) => {
  if (!hasTTS) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/[؟?…]/g, '')), v = voiceFor(c);
    if (v) u.voice = v; u.lang = v ? v.lang : c.sr; u.rate = 0.8;
    speechSynthesis.speak(u);
  } catch (e) {}
};

const playAll = (c, lines) => {
  if (!hasTTS) return;
  try {
    speechSynthesis.cancel();
    const v = voiceFor(c), hl = i => { document.querySelectorAll('.sl.on').forEach(e => e.classList.remove('on')); const el = document.getElementById('sl' + i); if (el) { el.classList.add('on'); el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } };
    lines.forEach((x, i) => {
      const u = new SpeechSynthesisUtterance(x.tx.replace(/[؟?…]/g, ''));
      if (v) u.voice = v; u.lang = v ? v.lang : c.sr; u.rate = 0.8;
      u.onstart = () => hl(i);
      if (i === lines.length - 1) u.onend = () => hl(-1);
      speechSynthesis.speak(u);
    });
  } catch (e) {}
};

// ---------- speech in (recognition) ----------
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const canSpeak = () => !!SR && S.speak;
const normTxt = s => s.toLowerCase().normalize('NFC')
  .replace(/[\u064B-\u0652\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
  .replace(/ß/g, 'ss').replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
const lev = (a, b) => { const m = a.length, n = b.length, d = Array.from({ length: n + 1 }, (_, j) => j); for (let i = 1; i <= m; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= n; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t; } } return d[n]; };
const sim = (a, b) => { a = normTxt(a); b = normTxt(b); if (!a || !b) return 0; if (a.includes(b)) return 1; return 1 - lev(a, b) / Math.max(a.length, b.length); };
const speakable = it => it && normTxt(it.tx).replace(/\s/g, '').length >= 2;

// ---------- install (PWA) ----------
let installEvt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; if (view === 'home') render(); });
if ('serviceWorker' in navigator) { try { navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (e) {} }

// ---------- routing ----------
let view = 'home', courseId = null, sess = null, rec = null;
const go = h => { if (location.hash === '#' + h) route(); else location.hash = h; };
function route() {
  const h = location.hash.slice(1);
  if (h.startsWith('course-') && C[h.slice(7)]) { view = 'course'; courseId = h.slice(7); sess = null; }
  else if (h.startsWith('grammar-') && C[h.slice(8)]) { view = 'grammar'; courseId = h.slice(8); sess = null; }
  else if (h === 'practice' && sess) view = 'sess';
  else { view = 'home'; sess = null; }
  if (hasTTS) try { speechSynthesis.cancel(); } catch (e) {}
  if (rec) try { rec.abort(); } catch (e) {}
  render(); scrollTo(0, 0);
}
addEventListener('hashchange', route);

function bar(back) {
  $('bar').innerHTML = (back ? `<button class="back" data-go="${back}" aria-label="Back">←</button>` : '') +
    `<span class="brand">Lingua path</span><span class="chip" title="Day streak">🔥 ${S.streak.d === today() || isYesterday(S.streak.d) ? S.streak.n : 0}</span><span class="chip" title="Experience points">${S.xp} XP</span>`;
}
function render() {
  if (view === 'home') return home();
  if (view === 'course') return course(C[courseId]);
  if (view === 'grammar') return grammarPage(C[courseId]);
  if (view === 'sess') return sessView();
}
const sw = (id, on, label) => `<div class="toggle"><span>${label}</span><button class="sw" role="switch" aria-checked="${on}" id="${id}" aria-label="${label}"></button></div>`;

// ---------- home ----------
function home() {
  bar();
  $('hero').innerHTML = `<h1 class="hero-t">Speak it, step by step</h1><p class="hero-p">Each lesson builds on the last, and earlier words come back automatically, so you never have to go back to revise.</p>`;
  $('app').innerHTML = `<div class="courses">${Object.values(C).map(c => {
    const p = pctDone(c), ls = lessonsOf(c), words = ls.reduce((n, l) => n + l.items.length, 0);
    return `<button class="card course" data-go="course-${c.id}"><div class="n ${c.rtl ? 'ar' : ''}" ${c.rtl ? 'lang="ar"' : ''}>${esc(c.native)}</div><h2>${esc(c.name)}</h2><p class="mute small">${esc(c.blurb)}</p><div class="prog" style="background:var(--line)"><i style="width:${p}%"></i></div><p class="small mute">${p}% · ${c.levels.length} levels · ${ls.length} lessons · ${words} words & phrases</p></button>`;
  }).join('')}</div>
  <div class="card" style="margin-top:16px">
    ${sw('tl', S.translit, 'Show transliteration / hints')}
    ${SR ? sw('sp', S.speak, 'Speaking exercises (microphone)') : ''}
    <p class="small mute" style="margin:4px 0 0">${hasTTS ? 'Audio uses your device voice. On Android: Settings → Text-to-speech → install Arabic and German voice data.' : 'Audio is not supported in this browser.'}${SR ? '' : ' Speaking exercises need Chrome on Android or desktop.'}</p>
  </div>
  <details class="card" style="margin-top:16px"><summary><b>Backup & restore progress</b></summary>
    <p class="small mute">Progress is saved on this device. Copy the backup code to keep it safe or move it to another phone.</p>
    <textarea id="bk" rows="4" style="width:100%;font:13px monospace;border-radius:10px;padding:8px" aria-label="Backup code"></textarea>
    <div style="display:flex;gap:10px;margin-top:8px;flex-wrap:wrap"><button class="btn" id="bc">Copy backup code</button><button class="btn ghost" id="br">Restore from code</button></div>
    <p class="small" id="bm" role="status"></p></details>
  ${installEvt ? `<button class="btn wide" id="inst" style="margin-top:16px">Install app on this device</button>` : ''}`;
  $('tl').onclick = () => { S.translit = !S.translit; save(); home(); };
  if ($('sp')) $('sp').onclick = () => { S.speak = !S.speak; save(); home(); };
  $('bc').onclick = async () => {
    const code = JSON.stringify(S); $('bk').value = code; $('bk').select();
    try { await navigator.clipboard.writeText(code); $('bm').textContent = 'Copied. Paste it into a note or message to yourself.'; } catch (e) { $('bm').textContent = 'Select the text above and copy it.'; }
  };
  $('br').onclick = () => {
    try { const d = JSON.parse($('bk').value); if (!d || typeof d.c !== 'object') throw 0; S = d; fix(); save(); $('bm').textContent = 'Progress restored.'; bar(); }
    catch (e) { $('bm').textContent = 'That code is not valid. Paste the full backup code first.'; }
  };
  if ($('inst')) $('inst').onclick = async () => { try { installEvt.prompt(); await installEvt.userChoice; } catch (e) {} installEvt = null; home(); };
}

// ---------- course map ----------
function course(c) {
  bar('home');
  const p = pctDone(c), nx = nextLesson(c);
  $('hero').innerHTML = `<div class="hero-ar ${c.rtl ? 'ar' : 'hero-t'}" ${c.rtl ? 'lang="ar"' : ''}>${esc(c.native)}</div><p class="hero-p">${esc(c.name)} · ${p}% complete</p><div class="prog"><i style="width:${p}%"></i></div>
    <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:14px">${nx ? `<button class="btn" id="cont">${cs(c.id).done[nx.id] == null && nx === lessonsOf(c)[0] ? 'Start' : 'Continue'}: ${esc(nx.title)}</button>` : ''}
    <button class="btn ghost" style="color:#fff;border-color:#ffffff55" data-go="grammar-${c.id}">📘 Grammar</button></div>`;
  const ls = lessonsOf(c), pool = learned(c);
  let num = 0;
  $('app').innerHTML = (pool.length >= 4 ? `<div class="review"><div><b>Daily review</b><div class="small mute">${pool.length} words learned · weakest ones first</div></div><button class="btn" id="rev">Review</button></div>` : '') +
    c.levels.map(lv => {
      const lp = lv.lessons.filter(l => passed(c, l)).length;
      return `<section class="level"><h2>${esc(lv.title)}</h2><p class="mute small">${esc(lv.desc)} · ${lp}/${lv.lessons.length} passed</p><div class="path">${lv.lessons.map(l => {
        num++; const open = isOpen(c, l), sc = cs(c.id).done[l.id], done = passed(c, l);
        return `<button class="lesson ${done ? 'done' : open ? 'open' : 'lock'}" ${open ? `data-lesson="${l.id}"` : 'aria-disabled="true"'} id="L-${l.id}"><span class="dot">${done ? '✓' : open ? num : '🔒'}</span><span><b>${esc(l.title)}</b><span class="small mute">${l.story ? '📖 Reading & listening · ' : ''}${esc(l.goal)}${l.grammar ? ' · 📘 grammar' : ''}${l.dialogue.length ? ' · 💬 dialogue' : ''}</span></span>${sc != null ? `<span class="score">${sc}%</span>` : ''}</button>`;
      }).join('')}</div></section>`;
    }).join('');
  if ($('rev')) $('rev').onclick = () => start(c, null);
  if ($('cont')) $('cont').onclick = () => start(c, nx);
  $('app').querySelectorAll('[data-lesson]').forEach(b => b.onclick = () => start(c, ls.find(l => l.id === b.dataset.lesson)));
}

// ---------- grammar reference ----------
function grammarPage(c) {
  bar('course-' + c.id);
  $('hero').innerHTML = `<h1 class="hero-t">📘 ${esc(c.name)} grammar</h1><p class="hero-p">Every grammar point in the course, in order. Practise them inside the lessons; they also come back in reviews.</p>
    <input id="gs" type="search" placeholder="Search grammar…" aria-label="Search grammar" style="width:100%;font:16px Rubik,sans-serif;padding:12px 14px;border-radius:12px;border:0;min-height:44px">`;
  const draw = f => {
    f = (f || '').toLowerCase();
    $('app').innerHTML = c.levels.map(lv => {
      const ls = lv.lessons.filter(l => l.grammar && (!f || (l.grammar.t + ' ' + l.grammar.x + ' ' + l.title).toLowerCase().includes(f)));
      return ls.length ? `<section class="level"><h2>${esc(lv.title)}</h2>${ls.map(l => `<details class="card gram"><summary><b>${esc(l.grammar.t)}</b><span class="small mute"> · ${esc(l.title)}${passed(c, l) ? ' ✓' : ''}</span></summary>${gramBody(c, l.grammar, l.id)}</details>`).join('')}</section>` : '';
    }).join('') || '<p class="mute">No grammar point matches that search.</p>';
    wireSay(c);
  };
  draw(); $('gs').oninput = e => draw(e.target.value);
}
const gramBody = (c, g, key) => `<p>${esc(g.x)}</p>${g.ex.map((e, i) => `<div class="exr"><button class="mini" data-sayt="${esc(e.tx.replace(/→|\/|·/g, ' , '))}" aria-label="Play">▶</button><div><bdi class="${AR.test(e.tx) ? 'ar' : ''}" dir="auto" style="font-size:${AR.test(e.tx) ? 22 : 17}px;font-weight:500">${esc(e.tx)}</bdi>${trLine(e, 'tr small')}<div class="small mute">${esc(e.en)}</div></div></div>`).join('')}`;
function wireSay(c) { $('app').querySelectorAll('[data-sayt]').forEach(b => b.onclick = () => say(c, b.dataset.sayt)); }

// ---------- session building ----------
function mk(c, type, it, rev) { if (type === 'listen' && !voiceFor(c)) type = 'tx2en'; return { type, it, rev: !!rev }; }
function start(c, l) {
  const ls = lessonsOf(c);
  let fresh = [], review, sents = [], pairs = [], prev, grams = [], comps = [];
  if (l) {
    prev = ls.slice(0, ls.indexOf(l));
    fresh = itemsOf(l);
    const prevItems = prev.flatMap(itemsOf);
    review = weakest(c, prevItems, Math.min(prevItems.length, Math.max(4, Math.round(fresh.length * 0.6))));
    sents = l.sentences.map(s => ({ s }));
    const ps = prev.flatMap(x => x.sentences);
    if (ps.length) sents.push({ s: pick(ps), rev: true });
    pairs = pairsOf(l).map(p => ({ p }));
    const pp = prev.flatMap(pairsOf);
    if (pp.length) pairs.push({ p: pick(pp), rev: true });
    grams = gramOf(l);
    const pg = prev.flatMap(gramOf);
    if (pg.length) grams.push({ ...pick(pg), rev: true });
    if (l.story) comps = l.story.questions.map(s => ({ type: 'comp', s }));
  } else {
    prev = doneLessons(c);
    review = weakest(c, learned(c), Math.min(14, learned(c).length));
    shuffle(prev.flatMap(x => x.sentences)).slice(0, 3).forEach(s => sents.push({ s, rev: true }));
    shuffle(prev.flatMap(pairsOf)).slice(0, 2).forEach(p => pairs.push({ p, rev: true }));
    grams = shuffle(prev.flatMap(gramOf)).slice(0, 2).map(g => ({ ...g, rev: true }));
  }
  const secondPass = l && l.story ? shuffle(fresh).slice(0, 3).map(it => mk(c, 'listen', it)) : fresh.map(it => mk(c, pick(['en2tx', 'listen']), it));
  const a = shuffle([...fresh.map(it => mk(c, 'tx2en', it)), ...review.map(it => mk(c, pick(['tx2en', 'en2tx', 'listen']), it, true))]);
  const b = shuffle([...secondPass, ...comps, ...grams, ...sents.map(x => ({ type: 'build', s: x.s, rev: !!x.rev })), ...pairs.map(x => ({ type: 'reply', p: x.p, rev: !!x.rev }))]);
  // speaking: one new thing + one review thing, said out loud
  const spk = [];
  if (SR) {
    const newSay = [...l ? l.sentences.map(s => ({ s })) : [], ...fresh.filter(speakable).map(it => ({ it }))];
    const oldSay = [...sents.filter(x => x.rev), ...review.filter(speakable).map(it => ({ it, rev: true }))];
    if (newSay.length) spk.push({ type: 'speak', ...pick(newSay) });
    if (oldSay.length) spk.push({ type: 'speak', ...pick(oldSay), rev: true });
  }
  const queue = [...a, ...b, ...spk];
  const learn = !l ? [] : [...(l.story ? [{ story: true }] : fresh), ...(l.grammar ? [{ gram: true }] : []), ...(l.dialogue.length ? [{ conv: true }] : [])];
  sess = { c, l, learn, li: 0, phase: learn.length ? 'learn' : 'quiz', queue, qi: 0, right: 0 };
  prune();
  go('practice');
}
// drop speaking questions when the mic is off; total = questions that count
function prune() {
  if (!canSpeak() || sess.noSpeak) sess.queue = sess.queue.filter((q, i) => i < sess.qi || q.type !== 'speak');
  sess.total = sess.queue.filter(q => !q.retry).length;
}

// ---------- session view ----------
function sessView() {
  bar('course-' + sess.c.id);
  if (sess.phase === 'learn') return learnView();
  if (sess.phase === 'done') return resultView();
  quizView();
}
function heroProgress(label, frac) {
  $('hero').innerHTML = `<p class="hero-p" style="margin:14px 0 8px">${esc(label)}</p><div class="prog"><i style="width:${Math.round(frac * 100)}%"></i></div>`;
}
const txCls = c => c.rtl ? 'ar' : 'latin';
const txAttr = c => c.rtl ? 'lang="ar" dir="rtl"' : '';
const trLine = (it, cls = 'tr') => S.translit && it.tr ? `<div class="${cls}">${esc(it.tr)}</div>` : '';

function learnView() {
  const { c, l, learn } = sess, it = learn[sess.li], last = sess.li === learn.length - 1;
  const nWords = learn.filter(x => x.tx).length;
  heroProgress(`${l.title} · ${it.story ? 'read & listen' : it.gram ? 'grammar' : it.conv ? 'conversation' : `new words ${sess.li + 1} of ${nWords}`}`, (sess.li + 1) / learn.length / 3);
  const body = it.story
    ? `<div class="card" style="text-align:start"><div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:12px"><h3 style="margin-inline-end:auto">📖 Read, then listen</h3><button class="btn" id="pa">▶ Play all</button></div>
       <p class="small mute" style="margin-top:0">Tap a line to show or hide its meaning.</p>
       ${l.story.lines.map((x, i) => `<div class="sl" data-i="${i}" id="sl${i}"><button class="mini" data-sayt="${esc(x.tx)}" aria-label="Play line">▶</button><div style="flex:1"><div class="${txCls(c)}" ${txAttr(c)} style="font-size:${c.rtl ? 24 : 18}px">${esc(x.tx)}</div><div class="slx" hidden>${trLine(x, 'tr small')}<div class="small mute">${esc(x.en)}</div></div></div></div>`).join('')}
       <button class="btn ghost" id="sa" style="margin-top:8px">Show all meanings</button></div>`
    : it.gram ? `<div class="card gram" style="text-align:start"><h3 style="margin-bottom:6px">📘 ${esc(l.grammar.t)}</h3>${gramBody(c, l.grammar)}</div>`
    : it.conv
    ? `<div class="card" style="text-align:start"><h3 style="margin-bottom:12px">💬 Conversation</h3>${l.dialogue.map((p, i) => [p.q, p.a].map((x, k) =>
        `<div class="bub ${k ? 'me' : ''}"><button class="mini" data-say="${i}-${k}" aria-label="Play">▶</button><div><div class="${txCls(c)}" ${txAttr(c)} style="font-size:${c.rtl ? 24 : 18}px">${esc(x.tx)}</div>${trLine(x, 'tr small')}<div class="small mute">${esc(x.en)}</div></div></div>`).join('')).join('')}
       <p class="small mute">In practice, you'll choose the right reply.</p></div>`
    : `<div class="card"><div class="big ${txCls(c)}" ${txAttr(c)}>${esc(it.tx)}</div>${trLine(it)}
      <p style="font-size:20px;margin:10px 0 16px">${esc(it.en)}</p><button class="play" id="pl" aria-label="Play audio">▶</button></div>`;
  $('app').innerHTML = `<div class="learn">${sess.li === 0 ? `<div class="note">💡 ${esc(l.tip)}</div>` : ''}${body}
    ${last && sess.queue.some(q => q.rev) ? `<p class="small mute" style="text-align:center">Practice will also bring back words from earlier lessons.</p>` : ''}
    <div style="display:flex;gap:10px;margin-top:16px">
      <button class="btn ghost" id="pv" ${sess.li ? '' : 'disabled'} style="flex:1">Back</button>
      <button class="btn" id="nx" style="flex:2">${last ? 'Start practice' : 'Next'}</button></div></div>`;
  if (it.conv) $('app').querySelectorAll('[data-say]').forEach(b => b.onclick = () => { const [i, k] = b.dataset.say.split('-'); say(c, l.dialogue[i][k === '0' ? 'q' : 'a'].tx); });
  else if (it.gram) wireSay(c);
  else if (it.story) {
    wireSay(c);
    $('app').querySelectorAll('.sl').forEach(d => d.onclick = e => { if (e.target.closest('button')) return; const x = d.querySelector('.slx'); x.hidden = !x.hidden; });
    $('sa').onclick = () => { const hs = [...$('app').querySelectorAll('.slx')], show = hs.some(x => x.hidden); hs.forEach(x => x.hidden = !show); $('sa').textContent = show ? 'Hide all meanings' : 'Show all meanings'; };
    $('pa').onclick = () => playAll(c, l.story.lines);
  }
  else { $('pl').onclick = () => say(c, it.tx); say(c, it.tx); }
  $('pv').onclick = () => { sess.li--; learnView(); };
  $('nx').onclick = () => { if (last) sess.phase = 'quiz'; else sess.li++; sessView(); scrollTo(0, 0); };
}

function upto(c) { const ls = lessonsOf(c); return sess.l ? ls.slice(0, ls.indexOf(sess.l) + 1) : doneLessons(c); }
function options(c, it, field) {
  const ls = lessonsOf(c), same = itemsOf(ls.find(x => x.id === it.lesson)), all = upto(c).flatMap(itemsOf);
  const seen = new Set([it[field]]), out = [it];
  for (const o of [...shuffle(same), ...shuffle(all)]) { if (out.length >= 4) break; if (!seen.has(o[field])) { seen.add(o[field]); out.push(o); } }
  return shuffle(out);
}
function replyOptions(c, p) {
  const ls = lessonsOf(c), same = pairsOf(ls.find(x => x.id === p.lesson)).map(x => x.a), all = upto(c).flatMap(pairsOf).map(x => x.a);
  const seen = new Set([p.a.tx]), out = [p.a];
  for (const o of [...shuffle(same), ...shuffle(all), ...shuffle(upto(c).flatMap(itemsOf))]) { if (out.length >= 3) break; if (!seen.has(o.tx)) { seen.add(o.tx); out.push(o); } }
  return shuffle(out);
}

function quizView() {
  const { c } = sess, q = sess.queue[sess.qi];
  heroProgress(`${sess.l ? sess.l.title : 'Daily review'} · ${Math.min(sess.qi + 1, sess.queue.length)} of ${sess.queue.length}`, 1 / 3 + (sess.qi / sess.queue.length) * 2 / 3);
  const badge = q.rev ? `<span class="rev">Review from earlier</span>` : '';
  if (q.type === 'build') return buildView(q, badge);
  if (q.type === 'reply') return replyView(q, badge);
  if (q.type === 'speak') return speakView(q, badge);
  if (q.type === 'gram' || q.type === 'comp') return textQView(q, badge);
  const field = q.type === 'tx2en' ? 'en' : 'tx';
  q.opts ||= options(c, q.it, field);
  const ask = q.type === 'tx2en'
    ? `<div class="qtype">What does this mean?</div><div class="big ${txCls(c)}" ${txAttr(c)}>${esc(q.it.tx)}</div>${trLine(q.it)}<button class="play" id="pl" aria-label="Play audio" style="margin-top:10px">▶</button>`
    : q.type === 'en2tx'
      ? `<div class="qtype">Choose the ${esc(c.name)}</div><div class="big latin">${esc(q.it.en)}</div>`
      : `<div class="qtype">What do you hear?</div><button class="play huge" id="pl" aria-label="Play audio">▶</button>`;
  $('app').innerHTML = `<div class="q">${badge}${ask}<div class="opts">${q.opts.map((o, i) =>
    `<button class="opt ${field === 'tx' && c.rtl ? 'ar' : ''}" data-i="${i}" ${field === 'tx' ? txAttr(c) : ''}>${esc(o[field])}</button>`).join('')}</div></div><div id="fb"></div>`;
  if ($('pl')) { $('pl').onclick = () => say(c, q.it.tx); if (q.type !== 'en2tx') say(c, q.it.tx); }
  wireOpts(q, q.opts.findIndex(o => o.id === q.it.id), ok => { mark(c, q.it, ok); answer(ok, q, q.it.tx, `${S.translit && q.it.tr ? q.it.tr + ' · ' : ''}${q.it.en}`); });
}
function wireOpts(q, right, done) {
  $('app').querySelectorAll('.opt').forEach(b => b.onclick = () => {
    if (sess.locked) return;
    const ok = +b.dataset.i === right;
    b.classList.add(ok ? 'right' : 'wrong');
    if (!ok) $('app').querySelector(`.opt[data-i="${right}"]`).classList.add('right');
    done(ok);
  });
}

// grammar fill-in and story comprehension: plain text options
function textQView(q, badge) {
  const { c } = sess, g = q.type === 'gram';
  const ans = g ? q.g.ans : q.s.ans;
  const m = g && q.g.prompt.match(/^(.*?)\s*\(([^)]*)\)\s*$/), main = g ? (m ? m[1] : q.g.prompt) : '', hint = m ? m[2] : '';
  q.opts ||= shuffle([ans, ...(g ? q.g.wrong : q.s.wrong)]);
  const optHtml = o => AR.test(o) ? `<button class="opt ar" dir="rtl" lang="ar" data-i="__">${esc(o)}</button>` : `<button class="opt" data-i="__">${esc(o)}</button>`;
  $('app').innerHTML = `<div class="q">${badge}<div class="qtype">${g ? '📘 Grammar: fill the gap' : '📖 Story question'}</div>
    ${g ? `<div class="${AR.test(main) ? 'ar' : ''}" dir="auto" style="font-size:${AR.test(main) ? 32 : 22}px;font-weight:500;line-height:1.5">${esc(main).replace('___', '<span class="blank">___</span>')}</div>${hint ? `<p style="font-size:18px;margin:4px 0">${esc(hint)}</p>` : ''}${q.g.en ? `<p class="mute">${esc(q.g.en)}</p>` : ''}`
        : `<div class="big latin" style="font-size:24px">${esc(q.s.q)}</div>`}
    <div class="opts">${q.opts.map((o, i) => optHtml(o).replace('__', i)).join('')}</div></div><div id="fb"></div>`;
  wireOpts(q, q.opts.indexOf(ans), ok => g ? answer(ok, q, main.replace('___', ans), [hint, q.g.en].filter(Boolean).join(' · ')) : answer(ok, q, '', ans));
}

function replyView(q, badge) {
  const { c } = sess, p = q.p;
  q.opts ||= replyOptions(c, p);
  $('app').innerHTML = `<div class="q">${badge}<div class="qtype">💬 They say… choose your reply</div>
    <div class="bub" style="text-align:start"><button class="mini" id="pl" aria-label="Play">▶</button><div><div class="${txCls(c)}" ${txAttr(c)} style="font-size:${c.rtl ? 28 : 20}px">${esc(p.q.tx)}</div>${trLine(p.q, 'tr small')}<div class="small mute">${esc(p.q.en)}</div></div></div>
    <div class="opts">${q.opts.map((o, i) => `<button class="opt ${c.rtl ? 'ar' : ''}" data-i="${i}" ${txAttr(c)}>${esc(o.tx)}${S.translit && o.tr ? `<div class="small mute" dir="ltr" style="font-family:Rubik,sans-serif">${esc(o.tr)}</div>` : ''}</button>`).join('')}</div></div><div id="fb"></div>`;
  $('pl').onclick = () => say(c, p.q.tx); say(c, p.q.tx);
  wireOpts(q, q.opts.indexOf(p.a), ok => answer(ok, q, p.a.tx, p.a.en));
}

function buildView(q, badge) {
  const { c } = sess;
  if (!q.bank) {
    const pool = shuffle(upto(c).flatMap(itemsOf).map(x => x.tx).filter(t => !t.includes(' ') && !q.s.tokens.includes(t)));
    q.bank = shuffle([...q.s.tokens, ...pool.slice(0, 2)]).map((t, i) => ({ t, i }));
  }
  const ans = [];
  $('app').innerHTML = `<div class="q">${badge}<div class="qtype">Build the sentence</div><div class="big latin" style="font-size:26px">${esc(q.s.en)}</div>
    <div class="line ${txCls(c)}" id="ln" ${txAttr(c)}></div>
    <div class="bank ${txCls(c)}" id="bk" ${txAttr(c)}>${q.bank.map(b => `<button class="tok" data-i="${b.i}">${esc(b.t)}</button>`).join('')}</div>
    <button class="btn wide" id="ck" style="margin-top:24px" disabled>Check</button></div><div id="fb"></div>`;
  const draw = () => {
    $('ln').innerHTML = ans.map(i => `<button class="tok" data-a="${i}">${esc(q.bank[i].t)}</button>`).join('');
    $('bk').querySelectorAll('.tok').forEach(b => b.disabled = ans.includes(+b.dataset.i));
    $('ck').disabled = !ans.length;
    $('ln').querySelectorAll('.tok').forEach(b => b.onclick = () => { if (sess.locked) return; ans.splice(ans.indexOf(+b.dataset.a), 1); draw(); });
  };
  $('bk').querySelectorAll('.tok').forEach(b => b.onclick = () => { if (sess.locked) return; ans.push(+b.dataset.i); say(c, q.bank[+b.dataset.i].t); draw(); });
  $('ck').onclick = () => {
    if (sess.locked) return;
    const ok = ans.map(i => q.bank[i].t).join(' ') === q.s.tokens.join(' ');
    answer(ok, q, q.s.tokens.join(' '), q.s.en);
  };
}

function speakView(q, badge) {
  const { c } = sess, t = q.it ? q.it : { tx: q.s.tokens.join(' '), tr: '', en: q.s.en };
  let tries = 0;
  $('app').innerHTML = `<div class="q">${badge}<div class="qtype">🎙 Say it out loud</div>
    <div class="big ${txCls(c)}" ${txAttr(c)} style="font-size:${t.tx.length > 12 ? 34 : 52}px">${esc(t.tx)}</div>${trLine(t)}<p class="mute">${esc(t.en)}</p>
    <div style="display:flex;gap:14px;justify-content:center;align-items:center"><button class="play" id="pl" aria-label="Listen first">▶</button><button class="play huge mic" id="mc" aria-label="Tap and speak">🎙</button></div>
    <p id="st" class="small" role="status" style="min-height:44px">Listen, then tap the microphone and say it.</p>
    <button class="btn ghost" id="sk">I can't speak right now</button></div><div id="fb"></div>`;
  $('pl').onclick = () => say(c, t.tx);
  $('sk').onclick = () => { if (sess.locked) return; sess.noSpeak = true; prune(); if (sess.qi >= sess.queue.length) finish(); sessView(); };
  $('mc').onclick = () => {
    if (sess.locked) return;
    try { if (hasTTS) speechSynthesis.cancel(); rec = new SR(); } catch (e) { $('st').textContent = 'Speech recognition is not available here.'; return; }
    rec.lang = c.sr; rec.maxAlternatives = 5; rec.interimResults = false;
    $('mc').classList.add('on'); $('st').textContent = 'Listening…';
    rec.onresult = e => {
      const alts = [...e.results[0]].map(a => a.transcript), best = Math.max(...alts.map(a => sim(a, t.tx)));
      const ok = best >= 0.7; tries++;
      if (ok || tries >= 2) { mark(c, q.it, ok); answer(ok, q, t.tx, ok ? `You said: “${alts[0]}”` : `I heard: “${alts[0]}”. Listen and copy the sound.`); }
      else $('st').textContent = `I heard “${alts[0]}”. Try once more, a little slower.`;
    };
    rec.onerror = e => { $('st').textContent = e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'Microphone is blocked. Allow it in Chrome settings, or tap "I can\'t speak right now".' : "Didn't catch that. Tap the microphone and try again."; };
    rec.onend = () => { const m = $('mc'); if (m) m.classList.remove('on'); };
    try { rec.start(); } catch (e) {}
  };
}

function answer(ok, q, tx, rest) {
  const { c } = sess;
  sess.locked = true;
  if (!q.retry && ok) sess.right++;
  if (!ok && !q.retry) sess.queue.push({ ...q, retry: true, opts: null, bank: null });
  if (ok && tx && q.type !== 'speak' && (!c.rtl || AR.test(tx))) say(c, tx);
  $('fb').innerHTML = `<div class="feed ${ok ? 'ok' : 'no'}" id="fd"><div class="wrap"><h3>${ok ? 'Correct!' : 'Not quite'}</h3>
    <p>${tx ? `<bdi class="${AR.test(tx) ? 'ar' : ''}" dir="auto" style="font-size:${AR.test(tx) ? 24 : 18}px">${esc(tx)}</bdi><br>` : ''}${esc(rest)}${!ok ? '<br><span class="small mute">This one will come back before the lesson ends.</span>' : ''}</p>
    <button class="btn wide" id="cn">Continue</button></div></div>`;
  requestAnimationFrame(() => $('fd').classList.add('show'));
  $('cn').focus();
  $('cn').onclick = () => {
    sess.locked = false; sess.qi++;
    if (sess.noSpeak) prune();
    if (sess.qi >= sess.queue.length) finish();
    sessView(); scrollTo(0, 0);
  };
  save();
}

function finish() {
  const { c, l } = sess, pct = sess.total ? Math.min(100, Math.round(100 * sess.right / sess.total)) : 100, ok = pct >= PASS;
  sess.phase = 'done'; sess.pct = pct;
  if (l) { const d = cs(c.id).done; d[l.id] = Math.max(d[l.id] || 0, pct); }
  sess.xpGain = sess.right * 10 + (ok ? 20 : 0); S.xp += sess.xpGain;
  if (S.streak.d !== today()) { S.streak.n = isYesterday(S.streak.d) ? S.streak.n + 1 : 1; S.streak.d = today(); }
  save();
}

function resultView() {
  const { c, l, pct } = sess, ok = pct >= PASS, ls = lessonsOf(c), next = l ? ls[ls.indexOf(l) + 1] : null;
  const lv = l && c.levels.find(x => x.lessons.includes(l)), lvDone = lv && lv.lessons.every(x => passed(c, x));
  heroProgress(l ? l.title + ' complete' : 'Review complete', 1);
  $('app').innerHTML = `<div class="res"><div class="pct" style="color:${ok ? 'var(--tealink)' : 'var(--coral)'}">${pct}%</div>
    <p style="font-size:18px">${l ? (ok ? (lvDone ? `🎉 ${esc(lv.title)} complete!` : next ? 'Passed! Next lesson unlocked.' : 'Passed!') + (next ? '' : ` You finished the whole ${esc(c.name)} course!`) : `You need ${PASS}% to unlock the next lesson. One more try?`) : 'Nice work. Weak words get stronger every review.'}</p>
    <div class="stats"><div><b>${sess.right}/${sess.total}</b><span class="small mute">first try</span></div><div><b>+${sess.xpGain}</b><span class="small mute">XP</span></div><div><b>🔥 ${S.streak.n}</b><span class="small mute">day streak</span></div></div>
    <div style="display:grid;gap:10px">
      ${ok && next ? `<button class="btn" id="nl">Next: ${esc(next.title)}</button>` : ''}
      ${l && !ok ? `<button class="btn" id="ag">Try again</button>` : ''}
      <button class="btn ghost" data-go="course-${c.id}">Back to path</button></div></div>`;
  if ($('nl')) $('nl').onclick = () => start(c, next);
  if ($('ag')) $('ag').onclick = () => start(c, l);
}

document.addEventListener('click', e => { const g = e.target.closest('[data-go]'); if (g) go(g.dataset.go); });
route();
}
