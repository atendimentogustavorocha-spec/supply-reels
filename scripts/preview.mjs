// Gera uma pagina de conferencia: para cada roteiro, a carta inteira e o quadro do zoom.
import fs from 'node:fs';
import path from 'node:path';
import {bundle} from '@remotion/bundler';
import {renderStill, selectComposition} from '@remotion/renderer';
const ROOT = process.cwd();
const PUB = path.join(ROOT, 'public');
const SITE = path.join(ROOT, 'site');
fs.mkdirSync(SITE, {recursive: true});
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


const rows = parseCSV(fs.readFileSync(path.join(ROOT, 'roteiros.csv'), 'utf8'));
const num = (v, d) => (v !== undefined && v !== '' && !isNaN(parseFloat(String(v).replace(',', '.'))) ? parseFloat(String(v).replace(',', '.')) : d);
let html = '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Conferencia</title><body style="font-family:sans-serif;background:#111;color:#fff">';
// 1) baixa todas as imagens ANTES do bundle (o bundle copia a pasta public)
const srcs = {};
for (const row of rows) {
  if (!row.roteiro) continue;
  try {
    if (row.imagem && !/^https?:/.test(row.imagem)) srcs[row.n] = row.imagem;
    else if (row.imagem || /^[a-z0-9.]+-[a-z0-9]+$/i.test(row.id)) {
      let card;
      if (row.imagem) card = await fetch(row.imagem, {headers: {'User-Agent': 'Mozilla/5.0'}});
      else { const [set, n] = row.id.split('-'); card = await fetch(`https://images.pokemontcg.io/${set}/${n}_hires.png`); }
      if (!card.ok) throw new Error('imagem ' + card.status);
      srcs[row.n] = `prev-${row.n}.png`; fs.writeFileSync(path.join(PUB, srcs[row.n]), Buffer.from(await card.arrayBuffer()));
    }
  } catch (e) { srcs[row.n] = 'ERRO ' + e.message; }
}
const serveUrl = await bundle({entryPoint: path.join(ROOT, 'src/index.ts'), publicDir: PUB});
for (const row of rows) {
  if (!row.roteiro) continue;
  const src = srcs[row.n] || '';
  try {
    if (!src) { html += `<h3>${row.n} - ${row.gancho}: sem imagem (${row.status})</h3>`; continue; }
    if (src.startsWith('ERRO')) throw new Error(src);
    const props = {gancho: row.gancho, cartaNome: row.carta, cartaSrc: src, infoLabel: row.carta.toUpperCase(), chips: [], audio: '', words: [{w: row.gancho, s: 0}],
      ctaStart: 12, zoomLabel: row.zt || '', zoomStart: 2, zoomEnd: 5, duration: 17,
      zoomX: num(row.zx, 0.5), zoomY: num(row.zy, 0.33), zoomW: num(row.zw, 0.2), zoomH: num(row.zh, 0.16), zoomScale: num(row.zs, 2.0)};
    const comp = await selectComposition({serveUrl, id: 'Reel', inputProps: props});
    for (const [tag, fr] of [['a', 50], ['b', 90]]) {
      await renderStill({composition: comp, serveUrl, frame: fr, inputProps: props, output: path.join(SITE, `p${row.n}${tag}.jpg`), imageFormat: 'jpeg', jpegQuality: 70, scale: 0.5});
    }
    html += `<h3>${row.n} - ${row.gancho} [${row.status}] - zoom: ${row.zt || '(sem)'}</h3><img src="p${row.n}a.jpg" width="380"> <img src="p${row.n}b.jpg" width="380">`;
    console.log('ok', row.n);
  } catch (e) { html += `<h3>${row.n} - ERRO: ${e.message}</h3>`; console.log('erro', row.n, e.message); }
}
fs.writeFileSync(path.join(SITE, 'conferencia.html'), html);
