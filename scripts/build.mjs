// Genera los SVG del README con la estética del portafolio.
// Uso: bun scripts/build.mjs <ruta a Syne[wght].ttf> <ruta a JetBrainsMono.ttf>
import { create } from '/home/marcodev/Projects/portfolio/node_modules/fontkitten/dist/index.js';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const [syneFile, monoFile] = process.argv.slice(2);
const syneVar = create(readFileSync(syneFile));
const syne = (w) => syneVar.getVariation({ wght: w });
const mono = create(readFileSync(monoFile));

const T = { sand: '#e8e0d0', ink: '#1b1612', bone: '#efe7da', mute: '#5a4f45', molten: '#ff5a1f', ember: '#ffb070', acc: '#b63c0c' };
const r = (n) => Math.round(n * 10) / 10;

/** Texto convertido en trazo: devuelve el path y el ancho. */
function text(font, str, x, y, size, { tracking = 0 } = {}) {
  const s = size / font.unitsPerEm;
  let pen = 0;
  const parts = [];
  for (const ch of str) {
    const g = font.glyphForCodePoint(ch.codePointAt(0));
    const d = g.path.scale(s, -s).translate(x + pen, y).toSVG();
    if (d) parts.push(d);
    pen += g.advanceWidth * s + tracking * size;
  }
  return { d: parts.join(''), w: pen - tracking * size };
}
const path = (t, fill, extra = '') => `<path d="${t.d.replace(/(\d+\.\d{2})\d+/g, '$1')}" fill="${fill}"${extra}/>`;

/* ---------------------------------------------------------------- relieve */
// Ruido de valor con semilla fija: el mismo dibujo en cada build.
function rng(seed) { return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32); }
function noise2(seed) {
  const R = rng(seed), P = Array.from({ length: 256 }, R);
  const h = (i, j) => P[(i * 57 + j * 131 + ((i * j) & 255)) & 255];
  const sm = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), fx = sm(x - i), fy = sm(y - j);
    const a = h(i, j), b = h(i + 1, j), c = h(i, j + 1), d = h(i + 1, j + 1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
}

/** Curvas de nivel por marching squares, unidas en polilíneas. */
function contours(W, H, field, levels, step = 6) {
  const nx = Math.ceil(W / step) + 1, ny = Math.ceil(H / step) + 1;
  const v = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) v.push(field(i * step, j * step));
  const at = (i, j) => v[j * nx + i];
  let out = '';
  for (const L of levels) {
    const segs = [];
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const c = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
      const p = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
      const cross = [];
      for (let e = 0; e < 4; e++) {
        const a = c[e], b = c[(e + 1) % 4];
        if ((a < L) !== (b < L)) {
          const t = (L - a) / (b - a), A = p[e], B = p[(e + 1) % 4];
          cross.push([(A[0] + (B[0] - A[0]) * t) * step, (A[1] + (B[1] - A[1]) * t) * step]);
        }
      }
      if (cross.length === 2) segs.push(cross);
      if (cross.length === 4) segs.push([cross[0], cross[1]], [cross[2], cross[3]]);
    }
    // une segmentos que comparten extremo
    const key = (q) => `${q[0].toFixed(2)},${q[1].toFixed(2)}`;
    const ends = new Map();
    segs.forEach((s, k) => s.forEach((q) => { const kk = key(q); (ends.get(kk) || ends.set(kk, []).get(kk)).push(k); }));
    const used = new Set();
    for (let k = 0; k < segs.length; k++) {
      if (used.has(k)) continue;
      used.add(k);
      const line = [...segs[k]];
      for (const dir of [1, -1]) {
        for (;;) {
          const tip = dir === 1 ? line[line.length - 1] : line[0];
          const next = (ends.get(key(tip)) || []).find((n) => !used.has(n));
          if (next === undefined) break;
          used.add(next);
          const s = segs[next];
          const other = key(s[0]) === key(tip) ? s[1] : s[0];
          dir === 1 ? line.push(other) : line.unshift(other);
        }
      }
      if (line.length < 4) continue;
      out += 'M' + line.filter((_, i) => i % 2 === 0 || i === line.length - 1).map((q) => `${r(q[0])} ${r(q[1])}`).join('L');
    }
  }
  return out;
}

const CSS_MOTION = `@media (prefers-reduced-motion:reduce){*{animation:none!important}}`;

/* ---------------------------------------------------------------- banner */
function banner() {
  const W = 1280, H = 480;
  const n1 = noise2(7), n2 = noise2(19);
  const PX = 990, PY = 404; // el pozo
  const field = (x, y) => {
    const base = n1(x / 210, y / 210) * 0.7 + n2(x / 90, y / 90) * 0.3;
    const d = Math.hypot((x - PX) / 1.15, (y - PY) * 1.25);
    return base - 1.1 * Math.exp(-(d * d) / (2 * 95 * 95));
  };
  const levels = Array.from({ length: 16 }, (_, i) => -0.55 + i * 0.085);
  const topo = contours(W, H, field, levels, 5);

  const S6 = syne(600), S8 = syne(800);
  const kick = text(S6, 'Ecuador · remoto · frontend, DevOps y agentes de IA', 92, 105, 22);
  const size = 132;
  const l1 = text(S8, 'Marco', 84, 104 + 24 + size * 0.78, size, { tracking: -0.05 });
  const l2 = text(S8, 'Zambrano', 84, 104 + 24 + size * 0.78 + size * 0.86, size, { tracking: -0.05 });
  const lede1 = text(mono, 'Construyo productos completos: desde el píxel que ves', 86, 404, 19);
  const lede2 = text(mono, 'hasta la infraestructura y los agentes que los mantienen vivos.', 86, 432, 19);
  const gauge = text(mono, '0 m  Superficie', 0, 0, 15);
  const mz = text(S8, 'MZ', 1150, 58, 22, { tracking: -0.02 });

  // anillos del pozo sobre el relieve
  const rings = Array.from({ length: 6 }, (_, i) => {
    const rx = 110 - i * 16, ry = 44 - i * 6.5;
    return `<ellipse cx="${PX}" cy="${PY + i * 7}" rx="${rx}" ry="${ry}"/>`;
  }).join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Marco Zambrano: desarrollador frontend, DevOps y agentes de IA">
<style>
.dot{animation:pulse 2.4s ease-in-out infinite;transform-origin:83px 98px}
.halo{animation:halo 2.4s ease-out infinite;transform-origin:83px 98px}
.arc{animation:breathe 5s ease-in-out infinite}
.bit{animation:drill 6s cubic-bezier(.6,0,.4,1) infinite}
@keyframes pulse{50%{transform:scale(.8)}}
@keyframes halo{from{transform:scale(1);opacity:.5}to{transform:scale(2.8);opacity:0}}
@keyframes breathe{50%{opacity:.45}}
@keyframes drill{0%,10%{transform:translateY(0)}55%,65%{transform:translateY(240px)}100%{transform:translateY(0)}}
${CSS_MOTION}
</style>
<defs>
<clipPath id="c"><rect width="${W}" height="${H}" rx="18"/></clipPath>
<filter id="glow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="5"/></filter>
<linearGradient id="arcg" x1="0" x2="1"><stop offset="0" stop-color="${T.molten}" stop-opacity=".2"/><stop offset=".5" stop-color="${T.molten}"/><stop offset="1" stop-color="${T.ember}" stop-opacity=".5"/></linearGradient>
<linearGradient id="fade" x1="0" x2="1"><stop offset="0" stop-color="${T.sand}" stop-opacity=".6"/><stop offset=".55" stop-color="${T.sand}" stop-opacity=".2"/><stop offset="1" stop-color="${T.sand}" stop-opacity="0"/></linearGradient>
</defs>
<g clip-path="url(#c)">
<rect width="${W}" height="${H}" fill="${T.sand}"/>
<path d="${topo}" fill="none" stroke="${T.ink}" stroke-opacity=".26" stroke-width="1.1" stroke-linejoin="round"/>
<g fill="none" stroke="${T.ink}" stroke-opacity=".35" stroke-width="1">${rings}</g>
<path class="arc" d="M${PX - 104} ${PY + 8}A104 52 0 0 0 ${PX + 104} ${PY + 8}" fill="none" stroke="url(#arcg)" stroke-width="10" stroke-linecap="round" filter="url(#glow)"/>
<path d="M${PX - 104} ${PY + 8}A104 52 0 0 0 ${PX + 104} ${PY + 8}" fill="none" stroke="${T.molten}" stroke-opacity=".7" stroke-width="2"/>
<line x1="${PX}" y1="${PY - 46}" x2="${PX}" y2="${PY + 40}" stroke="${T.ember}" stroke-width="3" stroke-opacity=".8"/>
<rect width="760" height="${H}" fill="url(#fade)"/>
${path(mz, T.ink)}
<circle class="halo" cx="83" cy="98" r="7" fill="${T.molten}" opacity=".4"/>
<circle class="dot" cx="83" cy="98" r="7" fill="${T.molten}"/>
${path(kick, T.ink, ' transform="translate(12 0)"')}
${path(l1, T.ink)}
${path(l2, T.ink)}
${path(lede1, T.mute)}
${path(lede2, T.mute)}
<g transform="translate(1218 120)">
<line x1="0" y1="0" x2="0" y2="300" stroke="${T.ink}" stroke-opacity=".3"/>
${[0, 60, 120, 180, 240, 300].map((y) => `<line x1="-3" x2="4" y1="${y}" y2="${y}" stroke="${T.ink}" stroke-opacity=".5"/>`).join('')}
<circle class="bit" cx="0" cy="0" r="4.5" fill="${T.ink}"/>
<g transform="translate(-14 ${150 + gauge.w / 2}) rotate(-90)">${path(gauge, T.ink, ' opacity=".75"')}</g>
</g>
</g>
</svg>`;
}

/* ---------------------------------------------------------------- estratos */
function strata() {
  const W = 1280;
  const layers = [
    { k: 'Superficie', m: '0 m', t: 'Frontend', items: 'React · Next.js · TypeScript · Angular · Astro · Three.js · GSAP' },
    { k: 'Capa 1', m: '-120 m', t: 'Backend y APIs', items: 'Node.js · NestJS · FastAPI · Go · GraphQL · WebSockets · Prisma' },
    { k: 'Capa 2', m: '-240 m', t: 'Datos', items: 'PostgreSQL · Supabase · Redis · pandas · scikit-learn · TensorFlow' },
    { k: 'Capa 3', m: '-360 m', t: 'DevOps y nube', items: 'Docker · GitHub Actions · Nginx · Vercel · Linux (arch btw)' },
    { k: 'Núcleo', m: '-480 m', t: 'Agentes de IA', items: 'Claude API · OpenAI API · LangGraph · MCP · RAG · Multiagente' },
  ];
  const fills = ['#efe7da', '#dcd1bd', '#b9a98f', '#4a3f35', T.ink];
  const fg = [T.ink, T.ink, T.ink, T.bone, T.bone];
  const mu = [T.mute, T.mute, '#3b322a', '#cfc3b0', '#cfc3b0'];
  const top = 100, band = 104, H = top + band * layers.length;
  const S8 = syne(800), S7 = syne(700);
  const title = text(S8, 'Perforando el stack', 56, 66, 42, { tracking: -0.03 });
  const n = noise2(3);
  const edge = (y, i) => {
    const pts = [];
    for (let x = 0; x <= W; x += 16) pts.push(`${x} ${r(y + (n(x / 140, i * 3.1) - 0.5) * 18)}`);
    return pts;
  };
  let body = '';
  layers.forEach((L, i) => {
    const y0 = top + i * band;
    const upper = i === 0 ? [`${W} ${y0}`, `0 ${y0}`] : edge(y0, i).reverse();
    body += `<path d="M${upper.join('L')}L0 ${H}L${W} ${H}Z" fill="${fills[i]}"/>`;
    // pequeñas vetas en cada capa
    const vein = edge(y0 + band * 0.62, i + 10).join('L');
    body += `<path d="M${vein}" fill="none" stroke="${fg[i]}" stroke-opacity=".08" stroke-width="1"/>`;
    const yy = y0 + band / 2 + 4;
    const k = text(mono, `${L.m}  ${L.k.toUpperCase()}`, 56, yy - 18, 15);
    const t = text(S7, L.t, 56, yy + 18, 30, { tracking: -0.02 });
    const it = text(mono, L.items, 390, yy + 12, 19);
    body += path(k, [T.acc, T.acc, '#7a2a08', T.ember, T.molten][i]);
    body += path(t, fg[i]) + path(it, mu[i]);
  });
  const coreY = top + band * 4;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Stack por capas: frontend, backend, datos, DevOps y agentes de IA en el núcleo">
<style>
.core{animation:core 4s ease-in-out infinite}
.bit{animation:bit 7s cubic-bezier(.6,0,.4,1) infinite}
@keyframes core{50%{opacity:.35}}
@keyframes bit{0%,8%{transform:translateY(0)}60%,72%{transform:translateY(${band * 4}px)}100%{transform:translateY(0)}}
${CSS_MOTION}
</style>
<defs>
<clipPath id="c"><rect width="${W}" height="${H}" rx="18"/></clipPath>
<radialGradient id="mg" cx=".85" cy="1" r=".9"><stop offset="0" stop-color="${T.molten}" stop-opacity=".75"/><stop offset=".45" stop-color="${T.molten}" stop-opacity=".18"/><stop offset="1" stop-color="${T.molten}" stop-opacity="0"/></radialGradient>
</defs>
<g clip-path="url(#c)">
<rect width="${W}" height="${H}" fill="${T.sand}"/>
${path(title, T.ink)}
${body}
<rect class="core" x="0" y="${coreY}" width="${W}" height="${band}" fill="url(#mg)"/>
<g transform="translate(1230 ${top - 30})">
<line x1="0" y1="0" x2="0" y2="${band * 4 + 30 + band / 2}" stroke="${T.molten}" stroke-opacity=".55" stroke-width="2" stroke-dasharray="3 5"/>
<circle class="bit" cx="0" cy="30" r="5" fill="${T.molten}"/>
</g>
</g>
</svg>`;
}

mkdirSync(new URL('../assets/', import.meta.url), { recursive: true });
writeFileSync(new URL('../assets/banner.svg', import.meta.url), banner());
writeFileSync(new URL('../assets/stack.svg', import.meta.url), strata());
console.log('listo');
