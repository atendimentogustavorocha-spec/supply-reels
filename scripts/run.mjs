// Supply TCG - gera o Reel do dia (roteiro -> voz -> video) e deixa pronto para publicar.
import fs from 'node:fs';
import path from 'node:path';
import {execSync} from 'node:child_process';
import {bundle} from '@remotion/bundler';
import {renderMedia, selectComposition} from '@remotion/renderer';
import {buildSpec} from './v2spec.mjs';

const ROOT = process.cwd();
const PUB = path.join(ROOT, 'public');
const OUT = path.join(ROOT, 'out');
fs.mkdirSync(OUT, {recursive: true});

const XI = process.env.ELEVENLABS_API_KEY;
const VOICE = process.env.VOICE_ID || '4za2kOXGgUd57HRSQ1fn';
const SHEET = process.env.SHEET_CSV_URL || '';
const FORCE = process.env.FORCE_ROW || '';
const STYLE = process.env.STYLE || 'v2';
const SPEED = parseFloat(process.env.VOICE_SPEED || '1.1');
const CTA = STYLE === 'v2'
  ? 'E aí, quer carta boa por preço justo? Toda semana tem leilão no grupo da Supply! Manda GRUPO no direct que eu te mando o link!'
  : 'Quer carta boa por preço justo? Entra no grupo de leilão da Supply, o link tá na bio!';
const FOOTER = '\n\n🔥 Leilão toda semana no nosso grupo do WhatsApp. Manda GRUPO no direct que a gente te passa o link!\n#pokemontcg #pokemon #tcg #colecionador #supplytcg';

if (!XI) throw new Error('Falta o segredo ELEVENLABS_API_KEY');

// ---------- CSV ----------
function parseCSV(text) {
  const rows = []; let row = []; let cur = ''; let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cur += '"'; i++; }
      else if (c === '"') q = false;
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cur); cur = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cur); rows.push(row); row = []; cur = '';
    } else cur += c;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  const [h, ...rest] = rows.filter((r) => r.some((x) => x.trim()));
  const idx = (name) => h.findIndex((x) => x.trim().toLowerCase().startsWith(name));
  const col = {n: idx('n'), status: idx('status'), gancho: idx('gancho'), carta: idx('carta'), id: idx('id'), roteiro: idx('roteiro'), legenda: idx('legenda'),
    imagem: idx('imagem'), zx: idx('zoom x'), zy: idx('zoom y'), zw: idx('zoom w'), zh: idx('zoom h'), zs: idx('zoom escala'), zt: idx('zoom texto'), zp: idx('zoom palavra')};
  return rest.map((r) => Object.fromEntries(Object.entries(col).map(([k, i]) => [k, (r[i] || '').trim()])));
}

async function loadRows() {
  if (SHEET) {
    const r = await fetch(SHEET);
    if (r.ok) return parseCSV(await r.text());
    console.warn('Planilha online indisponivel, usando roteiros.csv do repositorio');
  }
  return parseCSV(fs.readFileSync(path.join(ROOT, 'roteiros.csv'), 'utf8'));
}

// ---------- escolher roteiro ----------
const posted = JSON.parse(fs.readFileSync(path.join(ROOT, 'state/posted.json'), 'utf8'));
const rows = await loadRows();
const valid = (r) => (r.imagem || /^[a-z0-9.]+-[a-z0-9]+$/i.test(r.id)) && r.roteiro;
const row = FORCE
  ? rows.find((r) => r.n === FORCE)
  : rows.find((r) => r.status.toUpperCase() === 'OK' && valid(r) && !posted.includes(r.n));
if (!row) { console.log('Nenhum roteiro OK pendente.'); fs.writeFileSync(path.join(OUT, 'meta.json'), JSON.stringify({skip: true})); process.exit(0); }
console.log(`Roteiro ${row.n}: ${row.gancho} / ${row.carta}`);

// ---------- carta ----------
let cartaSrc = 'carta.png';
if (row.imagem && !/^https?:/.test(row.imagem)) {
  if (!fs.existsSync(path.join(PUB, row.imagem))) throw new Error('Imagem nao encontrada: ' + row.imagem);
  cartaSrc = row.imagem;
} else {
  let card;
  if (row.imagem) card = await fetch(row.imagem, {headers: {'User-Agent': 'Mozilla/5.0'}});
  else {
    const [set, num] = row.id.split('-');
    card = await fetch(`https://images.pokemontcg.io/${set}/${num}_hires.png`);
    if (!card.ok) card = await fetch(`https://images.pokemontcg.io/${set}/${num}.png`);
  }
  if (!card.ok) throw new Error('Imagem da carta nao encontrada para o roteiro ' + row.n);
  fs.writeFileSync(path.join(PUB, 'carta.png'), Buffer.from(await card.arrayBuffer()));
}

// ---------- efeitos sonoros ----------
if (!fs.existsSync(path.join(PUB, 'whoosh.mp3'))) {
  execSync(`ffmpeg -v error -y -f lavfi -i "anoisesrc=d=0.5:c=pink:a=0.5" -af "highpass=f=400,lowpass=f=6000,afade=t=in:d=0.15,afade=t=out:st=0.2:d=0.3,volume=0.5" ${PUB}/whoosh.mp3`);
  execSync(`ffmpeg -v error -y -f lavfi -i "sine=f=80:d=0.35" -af "afade=t=out:st=0.05:d=0.3,volume=2" ${PUB}/hit.mp3`);
}

// ---------- voz (ElevenLabs) ----------
const text = `${row.roteiro} ${CTA}`;
const models = (process.env.XI_MODELS || 'eleven_multilingual_v2,eleven_v3').split(',');
let tts;
for (const model of models) {
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICE}/with-timestamps?output_format=mp3_44100_128`, {
    method: 'POST',
    headers: {'xi-api-key': XI, 'Content-Type': 'application/json'},
    body: JSON.stringify({text, model_id: model, voice_settings: {stability: 0.35, similarity_boost: 0.8, style: 0.55, use_speaker_boost: true}}),
  });
  if (r.ok) { tts = await r.json(); console.log('Voz gerada com', model); break; }
  console.warn(`Modelo ${model} falhou: ${r.status} ${(await r.text()).slice(0, 200)}`);
}
if (!tts) throw new Error('Nao foi possivel gerar a voz');
fs.writeFileSync(path.join(PUB, 'narracao.mp3'), Buffer.from(tts.audio_base64, 'base64'));


if (STYLE === 'v2') {
  // acelera a voz (mesmo tom) e ajusta os tempos
  if (SPEED !== 1) {
    execSync(`ffmpeg -v error -y -i ${PUB}/narracao.mp3 -af atempo=${SPEED} -b:a 160k ${PUB}/narracao_r.mp3 && mv ${PUB}/narracao_r.mp3 ${PUB}/narracao.mp3`);
  }
  const a = tts.alignment;
  const ch = a.characters, s0 = a.character_start_times_seconds, e0 = a.character_end_times_seconds;
  const ctaCh = text.length - CTA.length;
  const W = []; let ctaIdx = -1; let j = 0;
  while (j < ch.length) {
    while (j < ch.length && /\s/.test(ch[j])) j++;
    if (j >= ch.length) break;
    if (ctaIdx < 0 && j >= ctaCh) ctaIdx = W.length;
    const s = s0[j]; let w = ''; let e = e0[j];
    while (j < ch.length && !/\s/.test(ch[j])) { w += ch[j]; e = e0[j]; j++; }
    W.push({text: w, start: Math.max(0, s / SPEED), end: e / SPEED});
  }
  if (ctaIdx < 0) ctaIdx = W.length;
  const dur = W[W.length - 1].end + 0.9;
  const sStarts = [];
  for (let k = 1; k < ctaIdx; k++) if (/[.!?…]$/.test(W[k - 1].text)) sStarts.push(W[k].start);
  const ctaT = W[ctaIdx]?.start ?? dur - 4;
  let zs = sStarts[0] ?? ctaT * 0.35;
  if (row.zp) {
    const alvo = row.zp.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const wz = W.slice(0, ctaIdx).find((w) => w.text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '').startsWith(alvo));
    if (wz) zs = Math.max(1.6, wz.start - 0.15);
  }
  zs = Math.max(1.8, zs);
  let ze = Math.min(zs + 2.8, ctaT - 1.2); if (ze < zs + 1.5) ze = zs + 1.5;
  const nz = (v, d) => (v !== undefined && v !== '' && !isNaN(parseFloat(String(v).replace(',', '.'))) ? parseFloat(String(v).replace(',', '.')) : d);
  const zw = nz(row.zw, 0.2), zh = nz(row.zh, 0.16);
  const spec = buildSpec({row, words: W, ctaIdx, duration: dur, cartaSrc,
    zoom: {x: nz(row.zx, 0.5), y: nz(row.zy, 0.33), s: nz(row.zs, 2.0), r: Math.max(zw, zh) * 0.6, text: row.zt || '', start: zs, end: ze}});
  fs.writeFileSync(path.join(OUT, 'props.json'), JSON.stringify(spec, null, 1));
  const serveUrl = await bundle({entryPoint: path.join(ROOT, 'src/index-v2.ts'), publicDir: PUB});
  const composition = await selectComposition({serveUrl, id: 'ReelV2', inputProps: spec});
  const file = `reel-${new Date().toISOString().slice(0, 10)}-${row.n}.mp4`;
  await renderMedia({composition, serveUrl, codec: 'h264', crf: 20, x264Preset: 'medium', concurrency: 1, inputProps: spec, outputLocation: path.join(OUT, file)});
  const caption = `${row.legenda}${FOOTER}`;
  fs.writeFileSync(path.join(OUT, 'meta.json'), JSON.stringify({skip: false, n: row.n, file, caption}));
  console.log('Pronto (V2):', file);
  process.exit(0);
}

const al = tts.alignment;
const chars = al.characters, st = al.character_start_times_seconds, en = al.character_end_times_seconds;
const ctaIdx = text.length - CTA.length;
const ganchoWords = row.gancho.toLowerCase().split(/\s+/);
const words = [];
let i = 0;
while (i < chars.length && i < ctaIdx) {
  while (i < chars.length && /\s/.test(chars[i])) i++;
  if (i >= ctaIdx) break;
  const s = st[i]; let w = '';
  while (i < chars.length && !/\s/.test(chars[i])) { w += chars[i]; i++; }
  const clean = w.replace(/[^\p{L}\p{N}]/gu, '');
  const hot = (clean.length >= 3 && clean === clean.toUpperCase() && /\p{L}/u.test(clean)) || ganchoWords.includes(clean.toLowerCase());
  words.push({w, s: Math.max(0, s), hot});
}
const ctaStart = Math.max(4, (st[Math.min(ctaIdx, st.length - 1)] ?? 10) - 0.1);
const duration = (en[en.length - 1] ?? ctaStart + 4) + 0.8;

// frases para posicionar o zoom
const sentenceStarts = [0];
for (let k = 1; k < words.length; k++) if (/[.!?…]$/.test(words[k - 1].w)) sentenceStarts.push(words[k].s);
let zoomStart = sentenceStarts[1] ?? Math.min(2.6, ctaStart * 0.2);
// se o roteiro indica a palavra do detalhe (ex.: "bochechas"), o zoom entra exatamente nela
if (row.zp) {
  const alvo = row.zp.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const wz = words.find((w) => w.w.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '').startsWith(alvo));
  if (wz) zoomStart = Math.max(1.2, wz.s - 0.2);
}
let zoomEnd = zoomStart + 3.0;
zoomEnd = Math.min(zoomEnd, ctaStart - 1.5);
if (zoomEnd < zoomStart + 1.6) zoomEnd = zoomStart + 1.6;
const num = (v, d) => (v !== undefined && v !== '' && !isNaN(parseFloat(String(v).replace(',', '.'))) ? parseFloat(String(v).replace(',', '.')) : d);

const props = {
  gancho: row.gancho, cartaNome: row.carta, cartaSrc, infoLabel: row.carta.toUpperCase(),
  chips: [], audio: 'narracao.mp3', words, ctaStart, zoomLabel: row.zt || '', zoomStart, zoomEnd, duration,
  zoomX: num(row.zx, 0.5) , zoomY: num(row.zy, 0.33), zoomW: num(row.zw, 0.2), zoomH: num(row.zh, 0.16), zoomScale: num(row.zs, 2.0),
};
fs.writeFileSync(path.join(OUT, 'props.json'), JSON.stringify(props, null, 1));

// ---------- render ----------
const serveUrl = await bundle({entryPoint: path.join(ROOT, 'src/index.ts'), publicDir: PUB});
const composition = await selectComposition({serveUrl, id: 'Reel', inputProps: props});
const file = `reel-${new Date().toISOString().slice(0, 10)}-${row.n}.mp4`;
await renderMedia({composition, serveUrl, codec: 'h264', crf: 20, x264Preset: 'medium', concurrency: 1, inputProps: props, outputLocation: path.join(OUT, file)});

const caption = `${row.legenda}${FOOTER}`;
fs.writeFileSync(path.join(OUT, 'meta.json'), JSON.stringify({skip: false, n: row.n, file, caption}));
console.log('Pronto:', file);
