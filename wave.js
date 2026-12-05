// ============================================================
// the homepage sea: a golden spiral that is also a breaking wave,
// layered water, a small mountain, and fibonacci waves you click into being.
// ============================================================
(() => {
  const PHI = (1 + Math.sqrt(5)) / 2;
  const TAU = Math.PI * 2;
  const STILL = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const C = {
    ink: '#16223d', prussian: '#1f4e79', wave: '#3a6f98', mist: '#8fb0c6',
    foam: '#fbf6ea', gold: '#b8892f', paper: '#efe5cf', fuji: '#c9b48c',
  };

  const canvas = document.getElementById('sea');
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0, DPR = 1, box = null, squares = [], spiralPts = [], t0 = performance.now();
  const R = (a, b) => a + Math.random() * (b - a);
  const hash = (n) => { n = Math.sin(n * 127.1) * 43758.5453; return n - Math.floor(n); }; // stable "random"

  /* ---------- the golden rectangle, cut into squares ---------- */
  function buildSpiral() {
    // biggest golden rectangle that fits, resting on the water line
    // (kept to the right on wide screens so the name has open sky)
    let w = Math.min(W * 0.62, H * 0.72 * PHI), h = w / PHI;
    let x = W - w - W * 0.06, y = H * 0.84 - h;
    if (W < 700) { w = W * 0.96; h = w / PHI; x = W * 0.02; y = H * 0.8 - h; }
    box = { x, y, w, h };
    squares = []; spiralPts = [];
    for (let i = 0; i < 11; i++) {
      const dir = i % 4; let s, sq, cx, cy, a0;
      if (dir === 0) { s = h; sq = [x, y, s]; cx = x + s; cy = y + s; a0 = Math.PI;       x += s; w -= s; }
      if (dir === 1) { s = w; sq = [x, y, s]; cx = x;     cy = y + s; a0 = Math.PI * 1.5; y += s; h -= s; }
      if (dir === 2) { s = h; sq = [x + w - s, y, s]; cx = x + w - s; cy = y; a0 = 0;             w -= s; }
      if (dir === 3) { s = w; sq = [x, y + h - s, s]; cx = x + s; cy = y + h - s; a0 = Math.PI / 2; h -= s; }
      squares.push(sq);
      // sample the quarter arc; each point remembers how big its square was
      const n = Math.max(6, Math.round(s / 4));
      for (let k = 0; k <= n; k++) {
        const a = a0 + (Math.PI / 2) * (k / n);
        spiralPts.push({ x: cx + s * Math.cos(a), y: cy + s * Math.sin(a), s, nx: Math.cos(a), ny: Math.sin(a), i });
      }
    }
  }

  function resize() {
    DPR = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    canvas.width = W * DPR; canvas.height = H * DPR;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    buildSpiral();
  }

  /* ---------- pieces of the scene ---------- */
  function drawGuides(p) {
    // thin gold squares and arcs, drawn in over the first few seconds
    ctx.save(); ctx.strokeStyle = C.gold; ctx.lineWidth = 1; ctx.globalAlpha = 0.45;
    const shown = Math.floor(squares.length * p);
    squares.slice(0, shown).forEach(([x, y, s]) => ctx.strokeRect(x + .5, y + .5, s, s));
    ctx.restore();
  }

  function drawFuji(time) {
    const bx = box.x + box.w * 0.3, // in the trough under the big curl
       by = H * 0.86, hgt = Math.min(H * 0.13, 110), half = hgt * 1.5;
    ctx.save();
    ctx.fillStyle = C.prussian; ctx.globalAlpha = 0.85;
    ctx.beginPath(); ctx.moveTo(bx - half, by); ctx.quadraticCurveTo(bx - half * .35, by - hgt * .7, bx - hgt * .14, by - hgt);
    ctx.lineTo(bx + hgt * .14, by - hgt); ctx.quadraticCurveTo(bx + half * .35, by - hgt * .7, bx + half, by); ctx.fill();
    // snow cap with a ragged hem
    ctx.fillStyle = C.foam; ctx.globalAlpha = 1; ctx.beginPath();
    ctx.moveTo(bx - hgt * .14, by - hgt); ctx.lineTo(bx + hgt * .14, by - hgt);
    const capY = by - hgt * .62, capW = hgt * .48;
    ctx.lineTo(bx + capW, capY);
    for (let k = 6; k >= 0; k--) ctx.lineTo(bx - capW + (2 * capW) * k / 6, capY + (k % 2 ? hgt * .1 : 0));
    ctx.fill(); ctx.restore();
  }

  function drawWaveSpiral(p, time) {
    // the spiral as a wave: thick where the squares are big, thinning into the eye
    const upto = Math.floor(spiralPts.length * p);
    ctx.save(); ctx.lineCap = 'round';
    for (let k = 1; k < upto; k++) {
      const a = spiralPts[k - 1], b = spiralPts[k];
      ctx.strokeStyle = b.i < 2 ? C.prussian : b.i < 5 ? C.wave : C.ink;
      ctx.lineWidth = Math.max(1.2, b.s * 0.065);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    // foam riding the outside of the curl, and little claws reaching out of it
    for (let k = 0; k < upto; k += 3) {
      const q = spiralPts[k]; if (q.i > 6) continue;
      const off = q.s * 0.06 + 3, wob = STILL ? 0 : Math.sin(time / 600 + k) * 1.5;
      const r = Math.max(1, q.s * 0.012 * (0.6 + hash(k)));
      ctx.fillStyle = C.foam; ctx.beginPath();
      ctx.arc(q.x + q.nx * (off + wob), q.y + q.ny * (off + wob), r + 1.5, 0, TAU); ctx.fill();
      if (q.i < 3 && k % 27 === 0 && q.s > 120) claw(q.x + q.nx * off * 1.4, q.y + q.ny * off * 1.4, q.s * 0.05, Math.atan2(q.ny, q.nx), time);
    }
    ctx.restore();
  }

  // a tiny curling finger of foam: a small golden spiral, white with an ink edge
  function claw(x, y, size, ang, time) {
    const pts = [];
    for (let th = 0; th <= 3 * Math.PI; th += 0.2) {
      const r = size * Math.pow(PHI, (th - 3 * Math.PI) / (Math.PI / 2)) * 2.2;
      pts.push([x + r * Math.cos(th + ang), y + r * Math.sin(th + ang)]);
    }
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    [[C.ink, 4], [C.foam, 2]].forEach(([col, lw]) => {
      ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath();
      pts.forEach(([px, py], j) => (j ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.stroke();
    });
    ctx.restore();
  }

  function drawWater(time) {
    const layers = [
      { base: 0.80, amp: 10, len: 260, speed: 0.00025, col: C.mist },
      { base: 0.85, amp: 14, len: 190, speed: -0.00035, col: C.wave },
      { base: 0.91, amp: 12, len: 150, speed: 0.0005, col: C.prussian },
    ];
    layers.forEach((L, li) => {
      const y = (x) => H * L.base + Math.sin(x / L.len * TAU + time * L.speed * TAU) * L.amp
        + Math.sin(x / (L.len * PHI) * TAU - time * L.speed * 4) * L.amp * 0.5;
      ctx.beginPath(); ctx.moveTo(0, H);
      for (let x = 0; x <= W + 8; x += 8) ctx.lineTo(x, y(x));
      ctx.lineTo(W, H); ctx.closePath(); ctx.fillStyle = L.col; ctx.fill();
      // foam lace along the crests
      ctx.fillStyle = C.foam;
      for (let x = 0; x <= W; x += 11) {
        const yy = y(x), crest = yy - y(x - 6) < -1.2 && yy - y(x + 6) < 0.6;
        if (crest || hash(x + li * 999) > 0.93) { ctx.beginPath(); ctx.arc(x, yy - 1, 1.2 + hash(x) * 1.8, 0, TAU); ctx.fill(); }
      }
    });
  }

  /* ---------- waves you make ---------- */
  const born = [];
  function spawn(x, y, size, opts = {}) {
    born.push({ x, y, size, t: performance.now(), rot: R(0, TAU), flip: Math.random() < 0.5 ? -1 : 1,
      draw: STILL ? 1 : (opts.draw || 900), hold: opts.hold || 700, fade: opts.fade || 900, spray: opts.spray ?? true });
  }
  function drawBorn(now) {
    for (let j = born.length - 1; j >= 0; j--) {
      const b = born[j], age = now - b.t, life = b.draw + b.hold + b.fade;
      if (age > life) { born.splice(j, 1); continue; }
      const p = Math.min(1, age / b.draw), alpha = age < b.draw + b.hold ? 1 : 1 - (age - b.draw - b.hold) / b.fade;
      const turns = 3.5 * Math.PI, pts = [];
      for (let th = 0; th <= turns * p; th += 0.08) {
        // unfurl from the eye outward: r grows by φ every quarter turn
        const r = b.size * Math.pow(PHI, (th - turns) / (Math.PI / 2));
        const a = b.rot + th * b.flip;
        pts.push([b.x + r * Math.cos(a), b.y + r * Math.sin(a), r]);
      }
      ctx.save(); ctx.globalAlpha = Math.max(0, alpha); ctx.lineCap = 'round';
      for (let k = 1; k < pts.length; k++) {
        ctx.strokeStyle = k / pts.length > 0.7 ? C.prussian : C.ink;
        ctx.lineWidth = Math.max(1, pts[k][2] * 0.16);
        ctx.beginPath(); ctx.moveTo(pts[k - 1][0], pts[k - 1][1]); ctx.lineTo(pts[k][0], pts[k][1]); ctx.stroke();
      }
      if (b.spray && p === 1 && pts.length) { // spray flung off the lip
        const [ex, ey, er] = pts[pts.length - 1];
        ctx.fillStyle = C.foam; ctx.strokeStyle = C.ink; ctx.lineWidth = 1;
        for (let k = 0; k < 9; k++) {
          const d = er * (0.15 + hash(b.t + k) * 0.5) * (1 + (age - b.draw) / 1500);
          const a = b.rot + turns * b.flip + (hash(b.t * 3 + k) - 0.5) * 2;
          ctx.beginPath(); ctx.arc(ex + d * Math.cos(a), ey + d * Math.sin(a), 1.5 + hash(k + b.t) * 3, 0, TAU); ctx.fill(); ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  /* ---------- frame loop ---------- */
  function frame(now) {
    const time = now - t0, p = STILL ? 1 : Math.min(1, time / 3200);
    const ease = 1 - Math.pow(1 - p, 3);
    ctx.clearRect(0, 0, W, H);
    drawGuides(ease);
    drawFuji(time);
    drawWaveSpiral(ease, time);
    drawWater(time);
    drawBorn(now);
    if (!STILL || born.length) requestAnimationFrame(frame);
  }
  addEventListener('resize', resize);
  resize(); requestAnimationFrame(frame);

  /* ---------- fibonacci counter + input ---------- */
  const term = document.getElementById('term'), ratio = document.getElementById('ratio'), hint = document.getElementById('hint');
  let n = 0, a = 0, b = 1; // F(0)=0, F(1)=1
  const sub = (k) => String(k).split('').map((d) => '₀₁₂₃₄₅₆₇₈₉'[d]).join('');
  function nextWave(x, y) {
    n++; [a, b] = [b, a + b];        // a is now F(n)
    const size = 14 + 9 * Math.sqrt([1, 1, 2, 3, 5, 8, 13, 21][(n - 1) % 8]); // sizes cycle so they stay on screen
    spawn(x, y, size);
    term.textContent = `F${sub(n)} = ${a.toLocaleString()}`;
    ratio.textContent = n > 1 ? `F${sub(n)} / F${sub(n - 1)} = ${(a / (b - a)).toFixed(10)}` : 'keep clicking…';
    ratio.classList.toggle('close', n > 1 && Math.abs(a / (b - a) - PHI) < 1e-6);
    hint.classList.add('gone');
    if (STILL) requestAnimationFrame(frame);
  }

  const HOVER = matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (HOVER && !STILL) { // a little sea spray follows the cursor
    let last = null;
    addEventListener('pointermove', (e) => {
      if (e.target.closest?.('a')) { last = null; return; }
      const p = [e.clientX, e.clientY];
      if (!last) { last = p; return; }
      if (Math.hypot(p[0] - last[0], p[1] - last[1]) > 55) { spawn(p[0], p[1], R(8, 16), { draw: 500, hold: 200, fade: 600, spray: false }); last = p; }
    });
  }
  addEventListener('pointerdown', (e) => {
    if (e.button > 0 || e.target.closest?.('a')) return;
    nextWave(e.clientX, e.clientY);
  });
  addEventListener('keydown', (e) => {
    if ((e.key !== 'Enter' && e.key !== ' ') || e.target.closest?.('a')) return;
    e.preventDefault(); nextWave(R(.2, .8) * W, R(.25, .7) * H);
  });
})();
