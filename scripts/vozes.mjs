// Gera amostras de voz com niveis diferentes de animacao, para escolher uma.
import fs from 'node:fs';
const XI = process.env.ELEVENLABS_API_KEY;
const VOICE = process.env.VOICE_ID || 'U6QXUBqqpinrUJXLsaIo';
const base = 'Repara nas bochechas desse Pikachu: estão vermelhas! É o famoso Pikachu Red Cheeks, das primeiras tiragens do Base Set. Depois mudaram pra amarelo. Se você tem um guardado, cuida bem dele. Quer carta boa por preço justo? Entra no grupo de leilão da Supply, o link tá na bio!';
const v3 = '[excited] Repara nas bochechas desse Pikachu: estão vermelhas! [enthusiastic] É o famoso Pikachu Red Cheeks, das primeiras tiragens do Base Set. Depois mudaram pra amarelo. Se você tem um guardado, cuida bem dele! [excited] Quer carta boa por preço justo? Entra no grupo de leilão da Supply, o link tá na bio!';
const variants = [
  {id: 'A', nome: 'A - animada', model: 'eleven_multilingual_v2', text: base, vs: {stability: 0.35, similarity_boost: 0.85, style: 0.45, use_speaker_boost: true}},
  {id: 'B', nome: 'B - bem animada', model: 'eleven_multilingual_v2', text: base, vs: {stability: 0.2, similarity_boost: 0.85, style: 0.8, use_speaker_boost: true}},
  {id: 'C', nome: 'C - modelo v3 (mais expressivo)', model: 'eleven_v3', text: v3, vs: {stability: 0.5, similarity_boost: 0.85, use_speaker_boost: true}},
];
fs.mkdirSync('site', {recursive: true});
let html = '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Vozes Supply</title><body style="font-family:sans-serif;background:#111;color:#fff;padding:20px"><h2>Escolha a voz</h2>';
for (const v of variants) {
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICE}?output_format=mp3_44100_128`, {
    method: 'POST', headers: {'xi-api-key': XI, 'Content-Type': 'application/json'},
    body: JSON.stringify({text: v.text, model_id: v.model, voice_settings: v.vs}),
  });
  if (!r.ok) { console.log(v.id, 'falhou', r.status, (await r.text()).slice(0, 300)); html += `<p>${v.nome}: falhou</p>`; continue; }
  fs.writeFileSync(`site/voz-${v.id}.mp3`, Buffer.from(await r.arrayBuffer()));
  console.log(v.id, 'ok');
  html += `<h3>${v.nome}</h3><audio controls preload="none" src="voz-${v.id}.mp3" style="width:100%"></audio>`;
}
fs.writeFileSync('site/vozes.html', html);
