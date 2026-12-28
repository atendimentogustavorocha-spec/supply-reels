// Monta automaticamente o "spec" do formato V2 a partir do roteiro + tempos da narração.
// Cada vídeo ganha um tema de cor diferente e a ordem de cortes muda conforme o roteiro.

const THEMES = [
  {name: 'noite', bg1: '#0c0820', bg2: '#2b1760', accent: '#FFD23F', accent2: '#3FD7FF'},
  {name: 'fogo', bg1: '#1a0505', bg2: '#7a1508', accent: '#FFD23F', accent2: '#FF8A3D'},
  {name: 'oceano', bg1: '#021421', bg2: '#06506e', accent: '#FFE14D', accent2: '#4DF0C9'},
  {name: 'neon', bg1: '#0d0216', bg2: '#5a0a63', accent: '#39FF88', accent2: '#FF4FD8'},
  {name: 'floresta', bg1: '#041407', bg2: '#145a2a', accent: '#FFD23F', accent2: '#B6FF3D'},
  {name: 'ouro', bg1: '#140f02', bg2: '#5b4105', accent: '#FFE680', accent2: '#FFFFFF'},
  {name: 'gelo', bg1: '#06121f', bg2: '#21507f', accent: '#FFFFFF', accent2: '#7FD3FF'},
  {name: 'sangue', bg1: '#12020a', bg2: '#5e0b2b', accent: '#FFD23F', accent2: '#FF5C7A'},
];
const RED = '#FF3B3B';
const strip = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
const r3 = (x) => Math.round(x * 1000) / 1000;

// pseudo-aleatório estável por roteiro
function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

const BIDDERS = ['@colecionador_pr', '@pikafan', '@tcg_curitiba', '@slab.hunter', '@cardsdosul', '@mestre_poke', '@binder.cheio'];
const BID_LINES = [['Dou lance! 🔥', 'Cubro!', '+50', 'Cubro de novo!', '+100 😤', 'Não vou perder essa!'], ['Lance!', '+20', 'Cubro 💪', '+50!!', 'Essa é minha', 'Cubro!'], ['Bora! 🔥', '+30', 'Cubro', '+50 😤', 'Ninguém tira de mim', '+100!']];

export function buildSpec({row, words, ctaIdx, duration, cartaSrc, zoom}) {
  const n = parseInt(row.n, 10) || 1;
  const rnd = rng(n * 7919);
  const theme = THEMES[n % THEMES.length];
  const Y = theme.accent, C = theme.accent2;
  const body = words.slice(0, ctaIdx);
  const cta = words.slice(ctaIdx);
  const ctaFrom = cta.length ? cta[0].start - 0.05 : duration - 4;
  const find = (arr, re, from = 0) => arr.find((w) => w.start >= from && re.test(strip(w.text)));

  // ---- frases do corpo ----
  const sent = [];
  let cur = [];
  body.forEach((w) => { cur.push(w); if (/[.!?…:]$/.test(w.text)) { sent.push(cur); cur = []; } });
  if (cur.length) sent.push(cur);

  // ---- câmera ----
  const reveal = Math.min(1.5, Math.max(1.0, (sent[0]?.[sent[0].length - 1]?.end ?? 1.2) + 0.05));
  const zx = zoom.x, zy = zoom.y, zs = Math.min(3.2, Math.max(1.8, zoom.s * 1.25));
  const zStart = zoom.start, zEnd = zoom.end;
  const SHOTS = [
    {x: .5, y: .5, s: .9, s2: .96},
    {x: .52, y: .3, s: 1.45, s2: 1.6},
    {x: .5, y: .5, s: .86, s2: .92},
    {x: .45, y: .36, s: 1.8, s2: 1.95},
    {x: .5, y: .62, s: 1.25, s2: 1.35},
  ];
  const cam = [{t: 0, x: .5, y: .5, s: .85}];
  // cortes: começo de cada frase + a cada ~2s dentro de frases longas
  const cuts = [reveal];
  sent.forEach((s) => { const t = s[0].start - 0.08; if (t > reveal + 0.9) cuts.push(t); });
  const cuts2 = [];
  cuts.forEach((t, i) => {
    cuts2.push(t);
    const next = i + 1 < cuts.length ? cuts[i + 1] : ctaFrom;
    for (let k = t + 2.3; k < next - 1.2; k += 2.3) cuts2.push(k);
  });
  let si = Math.floor(rnd() * SHOTS.length);
  const allCuts = cuts2.filter((t) => t < ctaFrom - 0.5 && !(t > zStart - 0.6 && t < zEnd + 0.2)).concat([zStart, zEnd]).sort((a, b) => a - b);
  allCuts.forEach((t, i) => {
    const next = i + 1 < allCuts.length ? allCuts[i + 1] : ctaFrom;
    if (t >= ctaFrom) return;
    if (Math.abs(t - zStart) < 0.01) {
      cam.push({t: r3(t), x: zx, y: zy, s: zs, cut: true});
      cam.push({t: r3(Math.max(t + 0.2, next - 0.06)), x: zx, y: zy, s: zs + 0.2});
      return;
    }
    const sh = i === 0 ? SHOTS[0] : SHOTS[(si = (si + 1 + Math.floor(rnd() * 2)) % SHOTS.length)];
    cam.push({t: r3(t), x: sh.x, y: sh.y, s: sh.s, cut: true});
    cam.push({t: r3(Math.max(t + 0.2, next - 0.06)), x: sh.x, y: sh.y, s: sh.s2});
  });
  cam.push({t: r3(ctaFrom), x: .5, y: .5, s: .9, cut: true});
  cam.push({t: r3(duration), x: .5, y: .5, s: .95});
  cam.sort((a, b) => a.t - b.t);

  // ---- stickers ----
  const stickers = [];
  const gancho = (row.gancho || '').toUpperCase();
  stickers.push({t: 0.1, d: Math.max(0.9, reveal - 0.15), text: gancho + (gancho.endsWith('!') ? '' : '!'), bg: RED, fg: '#fff', rot: -6, y: .47, size: gancho.length > 12 ? 104 : 140, shake: true});
  if (zoom.text) stickers.push({t: r3(zStart + 0.25), d: r3(Math.max(1.2, zEnd - zStart - 0.4)), text: zoom.text.toUpperCase(), bg: '#fff', rot: 5, y: .72, size: zoom.text.length > 14 ? 78 : 96});
  // palavras em CAIXA ALTA no roteiro viram sticker (ex.: "MUITO")
  body.forEach((w) => {
    const c = w.text.replace(/[^\p{L}\p{N}]/gu, '');
    if (c.length >= 3 && c === c.toUpperCase() && /\p{L}/u.test(c) && w.start > reveal && Math.abs(w.start - zStart) > 1.0 && strip(c) !== strip(gancho) && stickers.length < 5)
      stickers.push({t: r3(w.start - 0.03), d: 1.1, text: c + '!', bg: stickers.length % 2 ? C : Y, rot: rnd() > .5 ? 4 : -4, y: .66, size: 110, shake: true});
  });

  // ---- chips com o nome da carta ----
  const chips = [];
  const chipsUntil = Math.min(zStart - 0.1, reveal + 5.5);
  const nome = row.carta || '';
  const m = nome.match(/^(.*?)\s*\((.*)\)\s*$/);
  const parts = m ? [m[1], ...m[2].split(',').map((s) => s.trim())] : [nome];
  parts.slice(0, 3).forEach((tx, i) => chips.push({t: r3(reveal + 0.3 + i * 0.6), text: tx.toUpperCase(), color: [ '#fff', Y, C ][i]}));

  // ---- leilão e CTA ----
  const manda = find(cta, /^(manda|comenta)$/) || cta[Math.floor(cta.length * 0.55)];
  const auctionTo = manda ? manda.start - 0.08 : ctaFrom + 3;
  const aDur = Math.max(1.5, auctionTo - ctaFrom);
  const lines = BID_LINES[n % BID_LINES.length];
  const bids = lines.map((text, i) => ({t: r3(ctaFrom + 0.5 + (i * (aDur - 0.8)) / lines.length), who: BIDDERS[(n + i * 3) % BIDDERS.length], text}));
  bids.push({t: r3(auctionTo - 0.35), who: '', text: 'Dou-lhe uma... 🔨', me: true});
  const leilao = find(cta, /^leilao/) || cta[0];
  stickers.push({t: r3(Math.min(auctionTo - 1.2, Math.max(ctaFrom + 0.6, (leilao?.start ?? ctaFrom) ))), d: 1.2, text: 'TODA SEMANA TEM LEILÃO! 🔨', bg: RED, fg: '#fff', rot: -5, y: .5, size: 84, shake: true});
  const panelFrom = auctionTo;
  stickers.push({t: r3(panelFrom + 1.7), d: 1.9, text: 'MANDA “GRUPO”\nNO DIRECT 📩', bg: C, rot: 3, y: .57, size: 66});

  const fx = [
    {t: 0.12, d: 0.18, kind: 'flash'},
    {t: r3(reveal), d: 0.22, kind: 'flash'},
    {t: r3(zStart), d: 0.15, kind: 'flash'},
    {t: r3(zStart + 0.1), d: r3(Math.max(1.2, zEnd - zStart - 0.15)), kind: 'circle', x: zx, y: zy, r: r3(Math.min(0.2, Math.max(0.08, zoom.r)))},
  ];

  const sfx = [{t: 0.1, src: 'sfx/impact.wav', v: 0.9}, {t: r3(reveal - 0.15), src: 'sfx/whoosh.wav', v: 0.6}];
  cam.filter((c) => c.cut && c.t > reveal + 0.1).forEach((c) => sfx.push({t: r3(c.t - 0.05), src: 'sfx/whoosh.wav', v: 0.4}));
  stickers.slice(1).forEach((s) => sfx.push({t: s.t, src: s.shake ? 'sfx/impact.wav' : 'sfx/pop.wav', v: s.shake ? 0.7 : 0.5}));
  chips.forEach((c) => sfx.push({t: c.t, src: 'sfx/pop.wav', v: 0.45}));
  sfx.push({t: r3(zStart + 0.1), src: 'sfx/ding.wav', v: 0.4});
  bids.forEach((b) => sfx.push({t: b.t, src: 'sfx/pop.wav', v: 0.4}));
  sfx.push({t: r3(panelFrom - 0.05), src: 'sfx/whoosh.wav', v: 0.6});

  const kw = new Set(['leilao', 'grupo', 'direct', 'link', 'supply', ...gancho.split(/\s+/).map(strip), ...(row.zp ? [strip(row.zp)] : [])]);
  body.forEach((w) => { const c = w.text.replace(/[^\p{L}\p{N}]/gu, ''); if (c.length >= 3 && c === c.toUpperCase()) kw.add(strip(c)); });

  return {
    duration: r3(duration),
    theme,
    banner: `${gancho} ★ LEILÃO TODA SEMANA`,
    card: {src: cartaSrc, source: nome},
    audio: 'narracao.mp3',
    words,
    keywords: [...kw],
    cam, stickers, chips, chipsUntil: r3(chipsUntil), fx,
    auction: {from: r3(ctaFrom), to: r3(auctionTo), title: 'LEILÃO SUPPLY TCG', bids},
    cta: {from: r3(panelFrom), keyword: 'GRUPO', line1: 'QUER', line2: 'PARTICIPAR?'},
    sfx,
  };
}
