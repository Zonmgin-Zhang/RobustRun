{
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* active nav */
const page = (location.pathname.split('/').pop() || 'index.html').replace(/\.html$/, '') || 'index';
$$('.links a[data-p]').forEach(a => { if (a.dataset.p === page) a.setAttribute('aria-current', 'page'); });

/* reveal + count-up */
const countUp = el => {
  const to = parseFloat(el.dataset.to), dec = +(el.dataset.dec || 0), suf = el.dataset.suf || '', pre = el.dataset.pre || '';
  if (reduce) { el.textContent = pre + to.toFixed(dec) + suf; return; }
  const t0 = performance.now(), D = 1400;
  const step = now => { const k = Math.min(1, (now - t0) / D), e = 1 - (1 - k) ** 3; el.textContent = pre + (to * e).toFixed(dec) + suf; if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
};
const io = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  const el = e.target; el.classList.add('on'); io.unobserve(el);
  if (el.matches('[data-to]')) countUp(el); else $$('[data-to]', el).forEach(countUp);
  el.dispatchEvent(new CustomEvent('reveal'));
}), { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });
$$('.rv').forEach(el => io.observe(el));
$$('[data-to]').filter(el => !el.closest('.rv')).forEach(el => io.observe(el));

/* hero fuzzing canvas */
const cv = $('#fuzz');
if (cv) {
  const ctx = cv.getContext('2d'), logEl = $('#flog'), cntEl = $('#fcnt');
  let w, h, dpr;
  const fit = () => { dpr = Math.min(2, devicePixelRatio || 1); w = cv.clientWidth; h = cv.clientHeight; cv.width = w * dpr; cv.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
  const ro = new ResizeObserver(fit); ro.observe(cv); fit();
  // floor plan in unit coords (0..1)
  const walls = [[0.04, 0.06, 0.96, 0.06], [0.04, 0.94, 0.96, 0.94], [0.04, 0.06, 0.04, 0.94], [0.96, 0.06, 0.96, 0.94], [0.42, 0.06, 0.42, 0.42], [0.42, 0.58, 0.42, 0.94], [0.42, 0.5, 0.7, 0.5], [0.82, 0.5, 0.96, 0.5]];
  const furn = [[0.08, 0.1, 0.16, 0.1, '沙发'], [0.08, 0.76, 0.12, 0.14, '桌'], [0.5, 0.1, 0.4, 0.08, '橱柜'], [0.72, 0.62, 0.18, 0.12, '餐桌'], [0.26, 0.44, 0.08, 0.08, '花瓶']];
  const tags = ['狭窄角落', '盲区', '易碎物堆', '临界点', '危险设备', '动态障碍'];
  const path = [[0.15, 0.3], [0.33, 0.25], [0.36, 0.5], [0.55, 0.62], [0.62, 0.3], [0.85, 0.25], [0.88, 0.75], [0.6, 0.82], [0.3, 0.68], [0.15, 0.55]];
  let probes = [], fails = [], found = 0, id = 700;
  const lerp = (a, b, k) => a + (b - a) * k;
  const posAt = s => { const n = path.length, i = ((Math.floor(s) % n) + n) % n, k = s - Math.floor(s), a = path[i], b = path[(i + 1) % n]; return [lerp(a[0], b[0], k), lerp(a[1], b[1], k)]; };
  const addLog = (tag, ok) => {
    if (!logEl) return;
    const li = document.createElement('li');
    li.className = ok ? 'ok' : 'bad';
    li.textContent = `#${++id} ${tag}${ok ? ' · 已恢复' : ' · 失败'}`;
    logEl.prepend(li); while (logEl.children.length > 4) logEl.lastChild.remove();
  };
  let last = performance.now(), s = 0, spawn = 0;
  const draw = now => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; s += dt * 0.32; spawn += dt;
    ctx.clearRect(0, 0, w, h);
    const X = x => x * w, Y = y => y * h;
    // grid
    ctx.strokeStyle = 'rgba(31,90,240,.05)'; ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 28) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 0; y < h; y += 28) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    // furniture
    ctx.font = '12px "Noto Sans SC",sans-serif';
    furn.forEach(([x, y, fw, fh, n]) => { ctx.fillStyle = 'rgba(31,90,240,.05)'; ctx.strokeStyle = 'rgba(31,90,240,.25)'; ctx.beginPath(); ctx.roundRect(X(x), Y(y), fw * w, fh * h, 6); ctx.fill(); ctx.stroke(); ctx.fillStyle = 'rgba(60,75,110,.7)'; ctx.fillText(n, X(x) + 8, Y(y) + 17); });
    // walls
    ctx.strokeStyle = '#0d1526'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    walls.forEach(([a, b, c, d]) => { ctx.beginPath(); ctx.moveTo(X(a), Y(b)); ctx.lineTo(X(c), Y(d)); ctx.stroke(); });
    // planned path
    ctx.setLineDash([5, 7]); ctx.strokeStyle = 'rgba(31,90,240,.35)'; ctx.lineWidth = 1.5; ctx.beginPath();
    path.forEach((p, i) => i ? ctx.lineTo(X(p[0]), Y(p[1])) : ctx.moveTo(X(p[0]), Y(p[1]))); ctx.closePath(); ctx.stroke(); ctx.setLineDash([]);
    // spawn probes
    if (spawn > 0.55) { spawn = 0; const p = posAt(s + 0.6 + Math.random() * 2.5); probes.push({ x: p[0] + (Math.random() - .5) * .1, y: p[1] + (Math.random() - .5) * .12, t: 0, bad: Math.random() < 0.38, tag: tags[Math.floor(Math.random() * tags.length)] }); }
    probes = probes.filter(p => {
      p.t += dt;
      const k = Math.min(1, p.t / 1.2);
      ctx.strokeStyle = `rgba(31,90,240,${0.8 * (1 - k)})`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(X(p.x), Y(p.y), 4 + 26 * k, 0, 7); ctx.stroke();
      ctx.fillStyle = 'rgba(31,90,240,.9)'; ctx.beginPath(); ctx.arc(X(p.x), Y(p.y), 2.5, 0, 7); ctx.fill();
      if (p.t > 1.2) { if (p.bad) { fails.push({ ...p, t: 0 }); found++; if (cntEl) cntEl.textContent = found; addLog(p.tag, false); } return false; }
      return true;
    });
    fails = fails.filter(f => {
      f.t += dt; const pulse = 0.5 + 0.5 * Math.sin(f.t * 6), fade = Math.min(1, (7 - f.t) / 1.5);
      if (fade <= 0) return false;
      ctx.strokeStyle = `rgba(255,69,58,${(0.4 + 0.6 * pulse) * fade})`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(X(f.x), Y(f.y), 10 + 4 * pulse, 0, 7); ctx.stroke();
      ctx.fillStyle = `rgba(255,69,58,${fade})`; ctx.beginPath(); ctx.arc(X(f.x), Y(f.y), 4, 0, 7); ctx.fill();
      ctx.font = '600 12px "Noto Sans SC",sans-serif'; ctx.fillStyle = `rgba(200,40,35,${fade})`; ctx.fillText(f.tag, X(f.x) + 14, Y(f.y) - 10);
      if (f.t > 3.2 && !f.rec) { f.rec = 1; addLog(f.tag, true); }
      if (f.rec) { ctx.strokeStyle = `rgba(38,201,120,${0.8 * fade})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X(f.x), Y(f.y), 18, -1.2, Math.min(5.1, -1.2 + (f.t - 3.2) * 4)); ctx.stroke(); }
      return true;
    });
    // robot + trail
    for (let i = 12; i > 0; i--) { const p = posAt(s - i * 0.02); ctx.fillStyle = `rgba(31,90,240,${0.06 * (12 - i) / 12 + 0.02})`; ctx.beginPath(); ctx.arc(X(p[0]), Y(p[1]), 9, 0, 7); ctx.fill(); }
    const r = posAt(s), r2 = posAt(s + 0.02), ang = Math.atan2(Y(r2[1]) - Y(r[1]), X(r2[0]) - X(r[0]));
    ctx.fillStyle = 'rgba(31,90,240,.14)'; ctx.beginPath(); ctx.moveTo(X(r[0]), Y(r[1])); ctx.arc(X(r[0]), Y(r[1]), 70, ang - .5, ang + .5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#0d1526'; ctx.beginPath(); ctx.arc(X(r[0]), Y(r[1]), 9, 0, 7); ctx.fill();
    ctx.fillStyle = '#4f86ff'; ctx.beginPath(); ctx.arc(X(r[0]) + Math.cos(ang) * 4, Y(r[1]) + Math.sin(ang) * 4, 3.5, 0, 7); ctx.fill();
    if (!reduce && !document.hidden) requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !reduce) { last = performance.now(); requestAnimationFrame(draw); } });
}

/* demo stepper */
const stepsEl = $('#steps');
if (stepsEl) {
  const steps = [
    ['初始场景', '在仿真初始场景中，机器人执行取球任务。', ''],
    ['环境扰动', '改变球的位置与灶台状态，构造长尾风险。', ''],
    ['执行任务', '记录机器人在扰动场景中的行为。', ''],
    ['识别失败', '识别碰撞、卡住或碰落物品等失败。', 'f'],
    ['定位原因', '定位风险条件：狭窄角落、开启灶台。', 'f'],
    ['接管恢复', '人工接管绕行，记录安全恢复轨迹。', 'r']];
  stepsEl.innerHTML = steps.map(([t, d, c], i) => `<button type="button" class="${c}" data-i="${i}"><span class="n">${i + 1}</span><span><b>${t}</b><span>${d}</span></span></button>`).join('');
  const btns = $$('button', stepsEl), img = $('#stImg'), badge = $('#stBadge'), cap = $('#stCap'), bar = $('#stBar');
  steps.forEach((_, i) => { const im = new Image(); im.src = `img/step${i + 1}.jpg`; });
  let cur = 0, timer = null;
  const show = i => {
    cur = (i + 6) % 6; const [t, d, c] = steps[cur];
    img.classList.remove('swap'); void img.offsetWidth; img.classList.add('swap');
    img.src = `img/step${cur + 1}.jpg`; img.alt = `仿真取球第 ${cur + 1} 步：${t}`;
    badge.textContent = `${cur + 1} / 6 · ${t}`; badge.className = 'badge ' + (c === 'f' ? 'fail' : c === 'r' ? 'ok' : '');
    $('#stage').className = 'stage ' + (c === 'f' ? 'fail' : c === 'r' ? 'ok' : '');
    cap.textContent = d;
    btns.forEach((b, j) => b.setAttribute('aria-current', j === cur ? 'true' : 'false'));
    if (bar) bar.style.width = ((cur + 1) / 6 * 100) + '%';
  };
  const stop = () => { if (timer) { clearInterval(timer); timer = null; $('#play').textContent = '自动播放'; } };
  btns.forEach(b => b.addEventListener('click', () => { stop(); show(+b.dataset.i); }));
  $('#prev').addEventListener('click', () => { stop(); show(cur - 1); });
  $('#next').addEventListener('click', () => { stop(); show(cur + 1); });
  $('#play').addEventListener('click', () => { if (timer) return stop(); $('#play').textContent = '暂停'; show(cur + 1); timer = setInterval(() => show(cur + 1), 2400); });
  document.addEventListener('keydown', e => {
    const r = stepsEl.getBoundingClientRect(); if (r.top > innerHeight || r.bottom < 0) return;
    if (e.key === 'ArrowRight') { stop(); show(cur + 1); } else if (e.key === 'ArrowLeft') { stop(); show(cur - 1); }
  });
  show(0);
}

/* line chart */
const svg = $('#line');
if (svg) {
  const ser = [['随机测试', [4, 6, 8, 9, 10], '#a7b1c8'], ['随机扰动', [6, 9, 11, 12, 13], '#8fabef'], ['自适应随机', [7, 11, 13, 15, 16], '#1f5af0'], ['主动搜索', [10, 15, 19, 22, 24], '#e5322d']];
  const xs = [200, 400, 600, 800, 1000];
  $('#leg').innerHTML = ser.map(([n, , c]) => `<span><i style="background:${c}"></i>${n}</span>`).join('');
  let shown = false;
  const draw = () => {
    const W = svg.clientWidth || 320, H = 260, L = 34, R = 18, T = 16, B = 34;
    const x = i => L + i * (W - L - R) / 4, y = v => T + (1 - v / 26) * (H - T - B);
    let g = '';
    [0, 10, 20].forEach(v => { g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="#e3e9f6"/><text x="${L - 8}" y="${y(v) + 4}" font-size="12" text-anchor="end" fill="#5a6684">${v}</text>`; });
    xs.forEach((v, i) => { g += `<text x="${x(i)}" y="${H - 10}" font-size="12" text-anchor="middle" fill="#5a6684">${v}</text>`; });
    ser.forEach(([n, d, c]) => { g += `<polyline class="ln" pathLength="1" fill="none" stroke="${c}" stroke-width="${n === '主动搜索' ? 3.5 : 2}" stroke-linecap="round" stroke-linejoin="round" points="${d.map((v, i) => x(i) + ',' + y(v)).join(' ')}"/><circle cx="${x(4)}" cy="${y(d[4])}" r="4" fill="${c}"/>`; });
    g += `<text x="${x(4) - 8}" y="${y(24) - 10}" font-size="14" font-weight="700" text-anchor="end" fill="#e5322d">24 种</text><text x="${x(4) - 8}" y="${y(10) + 20}" font-size="14" font-weight="700" text-anchor="end" fill="#5a6684">10 种</text>`;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.innerHTML = g;
    if (shown) svg.classList.add('drawn');
  };
  const ro2 = new ResizeObserver(draw); ro2.observe(svg);
  svg.closest('.rv')?.addEventListener('reveal', () => { shown = true; requestAnimationFrame(() => svg.classList.add('drawn')); });
  if (!document.documentElement.classList.contains('js') || reduce) { shown = true; }
}

/* bars that grow on reveal */
$$('[data-w]').forEach(el => { el.style.width = '0%'; });
$$('.rv').forEach(r => r.addEventListener('reveal', () => $$('[data-w]', r).forEach(el => { el.style.width = el.dataset.w + '%'; })));
if (reduce) $$('[data-w]').forEach(el => { el.style.width = el.dataset.w + '%'; });

/* copy email */
const cp = $('#copy');
if (cp) cp.addEventListener('click', async () => { try { await navigator.clipboard.writeText('jiahengwei@hkust-gz.edu.cn'); cp.textContent = '已复制'; } catch (e) { cp.textContent = '请手动复制邮箱'; } setTimeout(() => cp.textContent = '复制邮箱', 2000); });
}
