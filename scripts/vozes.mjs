// Amostras de vozes "personagem" (biblioteca da ElevenLabs, sotaque brasileiro) com o texto do roteiro.
import fs from 'node:fs';
const XI = process.env.ELEVENLABS_API_KEY;
const H = {'xi-api-key': XI, 'Content-Type': 'application/json'};
const text = 'Repara nas bochechas desse Pikachu: estão vermelhas! É o famoso Pikachu Red Cheeks, das primeiras tiragens do Base Set. Depois mudaram pra amarelo. Se você tem um guardado, cuida bem dele! Quer carta boa por preço justo? Entra no grupo de leilão da Supply, o link tá na bio!';
fs.mkdirSync('site', {recursive: true});
const seen = new Set(); let list = [];
for (const q of [
  'language=pt&accent=brazilian&gender=male&use_cases=social_media&sort=trending',
  'language=pt&accent=brazilian&gender=male&use_cases=narrative_story&sort=trending',
  'language=pt&accent=brazilian&gender=male&sort=usage_character_count_7d',
  'language=pt&accent=brazilian&gender=female&use_cases=social_media&sort=trending',
]) {
  const r = await fetch(`https://api.elevenlabs.io/v1/shared-voices?page_size=30&${q}`, {headers: H});
  if (!r.ok) { console.log('lista falhou', q, r.status, (await r.text()).slice(0, 200)); continue; }
  for (const v of (await r.json()).voices || []) if (!seen.has(v.voice_id)) { seen.add(v.voice_id); list.push(v); }
}
console.log('vozes encontradas', list.length);
const male = list.filter((v) => v.gender === 'male').slice(0, 7);
const female = list.filter((v) => v.gender === 'female').slice(0, 2);
let html = '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Vozes Supply</title><body style="font-family:sans-serif;background:#111;color:#fff;padding:16px"><h2>Vozes de personagem (sotaque BR)</h2><p>Mesmo texto do Pikachu em cada voz. Escolha pelo numero.</p>';
let i = 0;
for (const v of [...male, ...female]) {
  i++;
  let ok = false;
  for (const model of ['eleven_multilingual_v2']) {
    const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${v.voice_id}?output_format=mp3_44100_128`, {
      method: 'POST', headers: H,
      body: JSON.stringify({text, model_id: model, voice_settings: {stability: 0.35, similarity_boost: 0.8, style: 0.55, use_speaker_boost: true}}),
    });
    if (r.ok) { fs.writeFileSync(`site/voz-${i}.mp3`, Buffer.from(await r.arrayBuffer())); ok = true; }
    else console.log(v.name, 'tts falhou', r.status, (await r.text()).slice(0, 200));
  }
  const src = ok ? `voz-${i}.mp3` : v.preview_url;
  html += `<h3>${i} - ${v.name}${ok ? '' : ' (amostra original, outro texto)'}</h3><p style="color:#aaa;font-size:13px">${(v.description || '').slice(0, 160)} | id ${v.voice_id}</p><audio controls preload="none" src="${src}" style="width:100%"></audio>`;
  fs.writeFileSync('site/vozes.json', JSON.stringify([...male, ...female].map((x, k) => ({n: k + 1, name: x.name, voice_id: x.voice_id, public_owner_id: x.public_owner_id})), null, 1));
}
fs.writeFileSync('site/vozes.html', html);
