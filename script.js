{
/* ---------- Settings you may want to change ---------- */
const EMAIL = 'pixifyphotobooth@gmail.com';
const FORM_ENDPOINT = ''; // Optional: paste a Formspree (or similar) URL here to receive requests without opening the visitor's email app.

const $ = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = ms => new Promise(r => setTimeout(r, ms));

/* ---------- Pixel art ---------- */
const ART = {
  Heart: ['.XX...XX.','XXXX.XXXX','XXXXXXXXX','XXXXXXXXX','.XXXXXXX.','..XXXXX..','...XXX...','....X....'],
Ring: ['...XXX...','..XXXXX..','...XXX...','..XXXXX..','.XX...XX.','.X.....X.','.XX...XX.','..XXXXX..'],
  Cake: ['....X....','....X....','..XXXXX..','..X.X.X..','XXXXXXXXX','X.X.X.X.X','XXXXXXXXX','XXXXXXXXX'],
  Star: ['....X....','....X....','...XXX...','XXXXXXXXX','.XXXXXXX.','..XXXXX..','..XXXXX..','.XXX.XXX.','.X.....X.'],
  Snow: ['....X....','.X..X..X.','..X.X.X..','...XXX...','XXXXXXXXX','...XXX...','..X.X.X..','.X..X..X.','....X....'],
  Flower: ['...XXX...','..XXXXX..','.XX.X.XX.','XXXX.XXXX','XXX...XXX','XXXX.XXXX','.XX.X.XX.','..XXXXX..','...XXX...'],
};
const mask = (rows, n = 1) => {
  const w = rows[0].length, h = rows.length; let r = '';
  for (let k = 0; k < n; k++) rows.forEach((l, y) => [...l].forEach((c, x) => { if (c === 'X') r += `<rect x="${x + k * (w + 1)}" y="${y}" width="1.03" height="1.03"/>`; }));
  return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n * (w + 1) - 1} ${h}">${r}</svg>`)}")`;
};
const setMask = (el, rows, n) => { const m = mask(rows, n) + ' center/contain no-repeat'; el.style.webkitMask = m; el.style.mask = m; };
document.querySelectorAll('.stars').forEach(e => setMask(e, ART.Star, 5));

const choices = (box, list, on, start, paint) => {
  const bs = list.map((v, i) => {
    const b = document.createElement('button'); b.type = 'button';
    paint ? paint(b, v) : b.textContent = v;
    b.onclick = () => { bs.forEach(o => o.setAttribute('aria-pressed', o === b)); on(v, i); };
    b.setAttribute('aria-pressed', v === start); box.append(b); return b;
  });
  return v => bs[list.indexOf(v)]?.click();
};

/* ---------- The booth ---------- */
const PROPS = {
  None: null,
  Shades: { y: .40, w: .46, c: { X: '#17110f', W: '#fff' }, g: ['XXXXXXXXXXXXXXXXX','XXWWXXXX.XXWWXXXX','XWWXXXXX.XWWXXXXX','XXXXXXXX.XXXXXXXX','.XXXXXX...XXXXXX.','..XXXX.....XXXX..'] },
  Crown: { y: .06, w: .42, c: { X: '#ffc933', W: '#c81f3a', D: '#d99a12' }, g: ['X.....X.....X','XX...XXX...XX','XXX.XXXXX.XXX','XXXXXXXXXXXXX','XXWXXXWXXXWXX','XXXXXXXXXXXXX','DDDDDDDDDDDDD'] },
  Hearts: { y: .06, w: .9, c: { X: '#c81f3a', W: '#fff' }, g: ['.XX.XX..............','XWXXXXX.............','XXXXXXX.......XX.XX.','.XXXXX.......XWXXXXX','..XXX........XXXXXXX','...X..........XXXXX.','...............XXX..','................X...'] },
};
const PHOTOS = ['gala-group', 'teeyan', 'holiday-party', 'booth-reactions'].map(n => { const i = new Image(); i.src = `images/${n}.jpg`; return i; });
const LED = { Colour: '#5b6cff', Mono: '#ffffff', Pixel: '#ff4d6d' };
const view = $('view'), vx = view.getContext('2d'), strip = $('strip'), sx = strip.getContext('2d'), tmp = document.createElement('canvas');
let prop = 'None', look = 'Colour', stream = null, busy = false, shots = [], slide = 0, slideAt = performance.now();
const video = document.createElement('video'); video.muted = true; video.playsInline = true;

const cover = (c, src, S, flip) => {
  const w = src.videoWidth || src.naturalWidth || src.width, h = src.videoHeight || src.naturalHeight || src.height;
  if (!w || !h) return;
  const s = Math.min(w, h), top = src.videoWidth ? .5 : .55;
  c.save(); if (flip) { c.translate(S, 0); c.scale(-1, 1); }
  c.drawImage(src, (w - s) / 2, (h - s) * top, s, s, 0, 0, S, S); c.restore();
};
const pixelate = (c, S, n) => {
  tmp.width = tmp.height = n; tmp.getContext('2d').drawImage(c.canvas, 0, 0, S, S, 0, 0, n, n);
  c.imageSmoothingEnabled = false; c.drawImage(tmp, 0, 0, n, n, 0, 0, S, S); c.imageSmoothingEnabled = true;
};
const finish = (c, S) => {
  if (look === 'Mono') { const d = c.getImageData(0, 0, S, S), p = d.data; for (let i = 0; i < p.length; i += 4) p[i] = p[i + 1] = p[i + 2] = Math.min(255, (p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11 - 128) * 1.15 + 134); c.putImageData(d, 0, 0); }
  if (look === 'Pixel') pixelate(c, S, 56);
};
const drawProp = (c, S) => {
  const p = PROPS[prop]; if (!p) return;
  const u = S * p.w / p.g[0].length, x0 = S * (1 - p.w) / 2;
  p.g.forEach((l, y) => [...l].forEach((k, x) => { if (p.c[k]) { c.fillStyle = p.c[k]; c.fillRect(x0 + x * u, S * p.y + y * u, u + .6, u + .6); } }));
};
// A pixel guest who models the props until the camera is on
const FACE = ['.....HHHHHH.....','...HHHHHHHHHH...','..HHHHHHHHHHHH..','..HHSSSSSSSSHH..','.HHSSSSSSSSSSHH.','.HHSSSSSSSSSSHH.','.HHSSESSSSESSHH.','.HHSSESSSSESSHH.','.HHSSSSSSSSSSHH.','.HHSRSSSSSSRSHH.','.HHSSMSSSSMSSHH.','.HHSSSMMMMSSSHH.','..HHSSSSSSSSHH..','..HH.SSSSSS.HH..','......SSSS......','...TTTSSSSTTT...','..TTTTTTTTTTTT..','.TTTTTTTTTTTTTT.'];
const TINT = { H: '#4a2a22', S: '#d99a72', E: '#17110f', R: '#e67a6c', M: '#8b0d22', T: '#c81f3a' };
const drawFace = (c, S) => { c.fillStyle = '#f8c9d0'; c.fillRect(0, 0, S, S); const u = S / 22; FACE.forEach((l, y) => [...l].forEach((k, x) => { if (TINT[k]) { c.fillStyle = TINT[k]; c.fillRect((x + 3) * u, (y + 4) * u, u + .6, u + .6); } })); };
const frame = t => {
  requestAnimationFrame(frame);
  if (view.getBoundingClientRect().bottom < 0 && !stream) return;
  const S = view.width;
  if (stream) { cover(vx, video, S, true); finish(vx, S); drawProp(vx, S); return; }
  if (prop !== 'None') { drawFace(vx, S); finish(vx, S); drawProp(vx, S); slideAt = t; return; }
  let dt = t - slideAt;
  if (dt > 3600 && !busy) { slide = (slide + 1) % PHOTOS.length; slideAt = t; dt = 0; }
  cover(vx, PHOTOS[slide], S); finish(vx, S);
  if (dt < 900 && !calm) pixelate(vx, S, [8, 14, 24, 44, 90][Math.min(4, Math.max(0, Math.floor(dt / 180)))]);
};
requestAnimationFrame(frame);

const drawStrip = () => {
  const W = 600, H = 1800, m = 34, f = W - 2 * m;
  sx.fillStyle = '#fff'; sx.fillRect(0, 0, W, H);
  shots.slice(0, 3).forEach((s, i) => { if (s.width) sx.drawImage(...square(s), m, m + i * (f + 20), f, f); });
  const y = m + 3 * (f + 20);
  sx.fillStyle = '#c81f3a'; sx.textAlign = 'center'; sx.font = '600 62px "Pixelify Sans", monospace'; sx.fillText('Get Pixif\u200Cied!', W / 2, y + 58, f);
  sx.fillStyle = '#17110f'; sx.font = '600 24px Figtree, sans-serif'; sx.fillText('pixifyphotobooth.ca', W / 2, y + 100);
};
const square = s => { const w = s.naturalWidth || s.width, h = s.naturalHeight || s.height, k = Math.min(w, h); return [s, (w - k) / 2, (h - k) * .55, k, k]; };
const print = () => { drawStrip(); strip.classList.remove('out'); void strip.offsetWidth; strip.classList.add('out'); };
const snap = src => { const c = document.createElement('canvas'); c.width = c.height = 540; const x = c.getContext('2d'); src ? (cover(x, src, 540), finish(x, 540)) : x.drawImage(view, 0, 0, 540, 540); return c; };
const say = t => $('status').textContent = t;
const lock = on => { busy = on; ['shoot', 'sample', 'upload'].forEach(i => $(i).disabled = on); };
const stop = () => { stream?.getTracks().forEach(t => t.stop()); stream = null; video.srcObject = null; slideAt = performance.now(); };

const camera = async () => {
  if (!navigator.mediaDevices?.getUserMedia) return say("This browser can't open a camera. Try the sample photos.");
  lock(true); say('Allow the camera to start');
  try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 } }, audio: false }); video.srcObject = stream; await video.play(); }
  catch { stop(); lock(false); return say('No camera? Try the sample photos or upload your own.'); }
  const got = [];
  try {
    for (let i = 1; i <= 3; i++) {
      say(prop === 'None' ? `Photo ${i} of 3` : `Photo ${i} of 3. Line up with your prop.`);
      for (const n of [3, 2, 1]) { $('count').textContent = n; await wait(850); }
      $('count').textContent = '';
      got.push(snap());
      if (!calm) { $('flash').classList.remove('on'); void $('flash').offsetWidth; $('flash').classList.add('on'); }
      await wait(700);
    }
    shots = got; print(); say('Looking good. Your strip is ready.'); $('shoot').textContent = 'Go again';
    if (innerWidth <= 560) strip.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'center' });
  } finally { $('count').textContent = ''; stop(); lock(false); }
};
$('shoot').onclick = camera;
$('sample').onclick = () => { shots = PHOTOS.slice(0, 3).map(snap); print(); say('Printed with sample photos.'); };
$('upload').onclick = () => $('file').click();
$('file').onchange = async e => {
  const fs = [...e.target.files].slice(0, 3); e.target.value = ''; if (!fs.length) return;
  try {
    const im = await Promise.all(fs.map(async f => { const i = new Image(); i.src = URL.createObjectURL(f); await i.decode(); return i; }));
    shots = [0, 1, 2].map(i => snap(im[i % im.length])); im.forEach(i => URL.revokeObjectURL(i.src)); print(); say('Your strip is ready.');
  } catch { say("That file didn't open. Try a JPG or PNG."); }
};
$('save').onclick = () => strip.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'pixify-strip.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); });
choices($('props'), Object.keys(PROPS), v => prop = v, prop);
choices($('looks'), Object.keys(LED), v => { look = v; $('booth').style.setProperty('--led', LED[v]); }, look);
Promise.all([...PHOTOS.map(p => p.decode().catch(() => {})), document.fonts?.load('600 62px "Pixelify Sans"').catch(() => {})]).then(() => { if (!shots.length) { shots = PHOTOS.slice(0, 3).map(snap); drawStrip(); } });

/* ---------- Print designer ---------- */
const KINDS = {
  Wedding: ['Amrit & Jordan', '#f2a2ae', 'Ring', 'gala-group'],
  Birthday: ['Happy 30th, Sam!', '#c81f3a', 'Cake', 'gala-group'],
  'Company party': ['Holiday Party', '#1d6b43', 'Snow', 'holiday-party'],
  'School or gala': ['End of Year Gala', '#17110f', 'Star', 'booth-reactions'],
  'Cultural event': ['Teeyan Da Mela', '#e2701b', 'Flower', 'teeyan'],
  'Baby shower': ['Hello, Little One', '#8fc3e8', 'Heart', 'gala-group'],
  'Something else': ['Best Night Ever', '#4b3fbf', 'Heart', 'gala-group'],
};
const COLS = [...new Set(Object.values(KINDS).map(k => k[1]))], LIGHT = ['#f2a2ae', '#8fc3e8', '#e2701b'];
const NAMES = { '#f2a2ae': 'Rose', '#c81f3a': 'Red', '#1d6b43': 'Green', '#17110f': 'Black', '#e2701b': 'Orange', '#8fc3e8': 'Sky blue', '#4b3fbf': 'Violet' };
let kind = 'Wedding', col = '#f2a2ae', icon = 'Ring', design = '';
const paintCard = () => {
  $('card').style.setProperty('--c', col); $('card').style.setProperty('--on', LIGHT.includes(col) ? '#17110f' : '#fff');
  $('pout').textContent = $('ptext').value || ' '; setMask($('picon'), ART[icon]);
};
const setCol = choices($('colours'), COLS, v => { col = v; paintCard(); }, col, (b, v) => { b.style.setProperty('--c', v); b.setAttribute('aria-label', NAMES[v]); b.title = NAMES[v]; });
const setIcon = choices($('icons'), Object.keys(ART), v => { icon = v; paintCard(); }, icon, (b, v) => { const i = document.createElement('i'); setMask(i, ART[v]); b.append(i); b.setAttribute('aria-label', v); b.title = v; });
choices($('kinds'), Object.keys(KINDS), v => { kind = v; const [t, c, i, p] = KINDS[v]; $('ptext').value = t; $('pimg').src = `images/${p}.jpg`; setCol(c); setIcon(i); }, kind);
$('ptext').value = KINDS[kind][0]; $('ptext').oninput = paintCard; paintCard();
$('use').onclick = () => { design = `"${$('ptext').value.trim() || 'No text'}" in ${NAMES[col].toLowerCase()} with a pixel ${icon.toLowerCase()}`; $('qtype').value = kind; ticket(); $('quote').scrollIntoView(); };

/* ---------- Quote form ---------- */
const form = $('form');
Object.keys(KINDS).forEach(k => $('qtype').add(new Option(k)));
const now = new Date(); $('qdate').min = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');
$('year').textContent = now.getFullYear();
const niceDate = v => v ? new Date(v + 'T12:00').toLocaleDateString('en-CA', { weekday: 'short', month: 'long', day: 'numeric', year: 'numeric' }) : '';
const details = () => { const d = Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, v.trim()])); d.Date = niceDate(d.Date); if (design) d['Print design'] = design; return d; };
function ticket() {
  const d = details(); $('ttitle').textContent = d.Name ? `${d.Name}'s ${d.Event === 'Something else' ? 'event' : d.Event.toLowerCase()}` : d.Event;
  setMask($('ticon'), ART[KINDS[d.Event][2]]);
  $('tlist').replaceChildren(...['Date', 'Guests', 'Booth time', 'Venue'].map(k => { const r = document.createElement('div'), a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = k; b.textContent = d[k] || 'To decide'; r.append(a, b); return r; }));
  $('tdesign').textContent = design ? `Print: ${design}` : '';
}
form.oninput = e => { e.target.removeAttribute('aria-invalid'); ticket(); }; ticket();
const text = () => 'Hi Pixify,\n\nI would like a quote for my event.\n\n' + Object.entries(details()).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join('\n') + '\n';
if (FORM_ENDPOINT) $('how').textContent = 'Your request goes straight to our inbox.';
form.onsubmit = async e => {
  e.preventDefault(); $('err').textContent = '';
  const bad = [...form.elements].filter(i => i.willValidate && (!i.validity.valid || (i.required && !i.value.trim())));
  if (bad.length) { bad.forEach(i => i.setAttribute('aria-invalid', 'true')); bad[0].focus(); $('err').textContent = bad[0].id === 'qdate' && bad[0].value ? 'Please choose a date that is still to come.' : 'Please add your date, name, and an email or phone number.'; return; }
  const subject = `Quote request: ${details().Event}, ${details().Date}`;
  if (!FORM_ENDPOINT) { location.href = `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text())}`; $('how').textContent = `Email didn't open? Copy the details and send them to ${EMAIL}.`; return; }
  try { const r = await fetch(FORM_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ subject, ...details() }) }); if (!r.ok) throw 0; $('how').textContent = "Thanks! Your request is in. We'll be in touch soon."; form.reset(); design = ''; ticket(); }
  catch { $('err').textContent = `That didn't send. Please email ${EMAIL}.`; }
};
$('copy').onclick = async () => { try { await navigator.clipboard.writeText(text()); $('how').textContent = `Copied. Paste it into an email to ${EMAIL} or an Instagram message.`; } catch { $('how').textContent = `Couldn't copy. Please email ${EMAIL}.`; } };

/* ---------- Photo viewer ---------- */
const box = $('box');
document.querySelectorAll('.zoom').forEach(b => { const i = b.querySelector('img'); b.setAttribute('aria-label', `View larger: ${i.alt}`); b.onclick = () => { box.firstElementChild.src = i.src; box.firstElementChild.alt = i.alt; box.showModal(); }; });
box.onclick = e => { if (e.target === box) box.close(); };
}
