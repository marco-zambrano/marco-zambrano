// Genera los SVG del README con la estética del portafolio.
// Uso: bun scripts/build.mjs <ruta a Syne[wght].ttf> <ruta a JetBrainsMono.ttf>
import { create } from '/home/marcodev/Projects/portfolio/node_modules/fontkitten/dist/index.js';
import { logoFor } from '/home/marcodev/Projects/portfolio/src/data/logos.ts';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const [syneFile, monoFile] = process.argv.slice(2);
const syneVar = create(readFileSync(syneFile));
const syne = (w) => syneVar.getVariation({ wght: w });
const mono = create(readFileSync(monoFile));

const T = { paper: '#f6f1e8', sand: '#e8e0d0', ink: '#1b1612', bone: '#efe7da', mute: '#5a4f45', molten: '#ff5a1f', ember: '#ffb070', acc: '#b63c0c' };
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
  const W = 1280, H = 420;
  const n1 = noise2(7), n2 = noise2(19);
  const field = (x, y) => {
    const base = n1(x / 210, y / 210) * 0.7 + n2(x / 90, y / 90) * 0.3;
    return base;
  };
  const levels = Array.from({ length: 16 }, (_, i) => -0.55 + i * 0.085);
  const topo = contours(W, H, field, levels, 5);

  const S6 = syne(600), S8 = syne(800);
  // Todo centrado: el punto y la línea de estado, luego la frase
  const kick0 = text(S6, 'Ecuador · remoto · FullStack, DevOps y agentes de IA', 0, 0, 22);
  const kx = W / 2 - (kick0.w + 26) / 2, ky = 112;
  const kick = text(S6, 'Ecuador · remoto · FullStack, DevOps y agentes de IA', kx + 26, ky, 22);
  const phrase = ['Desde el píxel que ves', 'hasta los agentes que', 'mantienen todo vivo.'];
  const S7 = syne(700);
  const fit = Math.min(68, 900 / Math.max(...phrase.map((l) => text(S7, l, 0, 0, 100, { tracking: -0.03 }).w / 100)));
  const lines = phrase.map((l, i) => {
    const w = text(S7, l, 0, 0, fit, { tracking: -0.03 }).w;
    return text(S7, l, W / 2 - w / 2, 204 + i * fit * 1.08, fit, { tracking: -0.03 });
  });
  const gauge = text(mono, '0 m  Superficie', 0, 0, 15);
  const mz = text(S8, 'MZ', 1150, 58, 22, { tracking: -0.02 });


  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Desde el píxel que ves hasta los agentes que mantienen todo vivo. FullStack, DevOps y agentes de IA.">
<style>
.dot{animation:pulse 2.4s ease-in-out infinite;transform-origin:${kx + 7}px ${ky - 7}px}
.halo{animation:halo 2.4s ease-out infinite;transform-origin:${kx + 7}px ${ky - 7}px}
.bit{animation:drill 6s cubic-bezier(.6,0,.4,1) infinite}
@keyframes pulse{50%{transform:scale(.8)}}
@keyframes halo{from{transform:scale(1);opacity:.5}to{transform:scale(2.8);opacity:0}}
@keyframes drill{0%,10%{transform:translateY(0)}55%,65%{transform:translateY(220px)}100%{transform:translateY(0)}}
${CSS_MOTION}
</style>
<defs>
<clipPath id="c"><rect width="${W}" height="${H}" rx="18"/></clipPath>
<radialGradient id="fade" cx=".5" cy=".55" r=".5"><stop offset="0" stop-color="${T.sand}" stop-opacity=".85"/><stop offset=".6" stop-color="${T.sand}" stop-opacity=".45"/><stop offset="1" stop-color="${T.sand}" stop-opacity="0"/></radialGradient>
</defs>
<g clip-path="url(#c)">
<rect width="${W}" height="${H}" fill="${T.sand}"/>
<path d="${topo}" fill="none" stroke="${T.ink}" stroke-opacity=".26" stroke-width="1.1" stroke-linejoin="round"/>
<rect width="${W}" height="${H}" fill="url(#fade)"/>
${path(mz, T.ink)}
<circle class="halo" cx="${kx + 7}" cy="${ky - 7}" r="7" fill="${T.molten}" opacity=".4"/>
<circle class="dot" cx="${kx + 7}" cy="${ky - 7}" r="7" fill="${T.molten}"/>
${path(kick, T.ink)}
${lines.map((l, i) => path(l, i === 2 ? T.acc : T.ink)).join('\n')}
<g transform="translate(1218 104)">
<line x1="0" y1="0" x2="0" y2="220" stroke="${T.ink}" stroke-opacity=".3"/>
${[0, 55, 110, 165, 220].map((y) => `<line x1="-3" x2="4" y1="${y}" y2="${y}" stroke="${T.ink}" stroke-opacity=".5"/>`).join('')}
<circle class="bit" cx="0" cy="0" r="4.5" fill="${T.ink}"/>
<g transform="translate(-14 ${110 + gauge.w / 2}) rotate(-90)">${path(gauge, T.ink, ' opacity=".75"')}</g>
</g>
</g>
</svg>`;
}

/* ---------------------------------------------------------------- stack */
/** Logo a color de la marca (los mismos del portafolio); si no hay, un glifo de dos letras. */
function logo(name, x, y, s = 22) {
  const l = logoFor(name);
  if (l.kind === 'mono') {
    const t = text(mono, l.text, 0, 0, 9.5);
    return `<rect x="${x + 1}" y="${y + 1}" width="${s - 2}" height="${s - 2}" rx="5" fill="none" stroke="${T.acc}" stroke-width="1.5"/>`
      + path(t, T.acc, ` transform="translate(${r(x + s / 2 - t.w / 2)} ${y + s / 2 + 3.5})"`);
  }
  const body = l.kind === 'path' ? `<path d="${l.d}"/>` : l.body;
  return `<svg x="${x}" y="${y}" width="${s}" height="${s}" viewBox="0 0 24 24" fill="${l.hex}">${body}</svg>`;
}

// Escandinavo: papel claro, mucho aire, líneas finas y un solo acento naranja.
function stack() {
  const W = 1280, H = 600, X = 64, COL = (W - 2 * X) / 5;
  const groups = [
    ['Frontend', ['React', 'Next.js', 'TypeScript', 'Angular', 'Astro', 'Three.js', 'Expo']],
    ['Backend', ['Node.js', 'NestJS', 'Express', 'FastAPI', 'Go', 'Rust', 'GraphQL']],
    ['Datos', ['PostgreSQL', 'Supabase', 'Redis', 'pandas', 'scikit-learn', 'TensorFlow']],
    ['DevOps', ['Docker', 'GitHub Actions', 'Nginx', 'Vercel', 'Linux (arch btw)']],
    ['Agentes de IA', ['Claude API', 'OpenAI API', 'LangGraph', 'MCP', 'RAG', 'Multiagente']],
  ];
  const S7 = syne(700), S5 = syne(500);
  const head = text(mono, 'STACK', X + 18, 71, 16, { tracking: 0.12 });
  const meta = text(mono, 'de la superficie al núcleo', 0, 71, 16);
  let out = '';
  groups.forEach(([title, items], i) => {
    const x = X + i * COL, core = i === 4;
    out += `<line x1="${x}" x2="${x + COL - 28}" y1="118" y2="118" stroke="${T.ink}" stroke-opacity=".14"/>`;
    out += `<line x1="${x}" x2="${x + 28}" y1="118" y2="118" stroke="${core ? T.molten : T.ink}" stroke-width="2"/>`;
    out += path(text(mono, String(i + 1).padStart(2, '0'), x, 160, 15), core ? T.molten : T.mute);
    out += path(text(S7, title, x, 204, 28, { tracking: -0.02 }), T.ink);
    items.forEach((it, j) => {
      const y = 262 + j * 40;
      out += logo(it, x, y - 18);
      out += path(text(S5, it === 'Linux (arch btw)' ? 'Linux' : it, x + 34, y, 21), T.ink, ' fill-opacity=".78"');
    });
  });
  // franja de profundidad: de arena a fundido, como bajar por el pozo
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Stack. Frontend: ${groups[0][1].join(', ')}. Backend: ${groups[1][1].join(', ')}. Datos: ${groups[2][1].join(', ')}. DevOps: ${groups[3][1].join(', ')}. Agentes de IA: ${groups[4][1].join(', ')}.">
<style>
.dot{animation:pulse 2.4s ease-in-out infinite;transform-origin:${X + 4}px 65px}
@keyframes pulse{50%{opacity:.35}}
${CSS_MOTION}
</style>
<defs>
<clipPath id="c"><rect width="${W}" height="${H}" rx="18"/></clipPath>
<linearGradient id="depth" x1="0" x2="1"><stop offset="0" stop-color="${T.sand}"/><stop offset=".7" stop-color="#cdbfa8"/><stop offset="1" stop-color="${T.molten}"/></linearGradient>
</defs>
<g clip-path="url(#c)">
<rect width="${W}" height="${H}" fill="${T.paper}"/>
<circle class="dot" cx="${X + 4}" cy="65" r="4.5" fill="${T.molten}"/>
${path(head, T.ink)}
${path(meta, T.mute, ` transform="translate(${W - X - meta.w} 0)"`)}
${out}
<rect x="${X}" y="${H - 56}" width="${W - 2 * X}" height="3" rx="1.5" fill="url(#depth)"/>
</g>
</svg>`;
}

mkdirSync(new URL('../assets/', import.meta.url), { recursive: true });
writeFileSync(new URL('../assets/banner-v2.svg', import.meta.url), banner());
writeFileSync(new URL('../assets/stack-v2.svg', import.meta.url), stack());
console.log('listo');
