// Renderiza um Reel V2 a partir de v2/specs/<nome>.json
import {bundle} from '@remotion/bundler';
import {renderMedia, renderStill, selectComposition} from '@remotion/renderer';
import fs from 'node:fs';
import path from 'node:path';
const [name, mode = 'video', ...frames] = process.argv.slice(2);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const spec = JSON.parse(fs.readFileSync(path.join(ROOT, 'v2/specs', name + '.json'), 'utf8'));
const browserExecutable = process.env.CHROME || undefined;
const serveUrl = await bundle({entryPoint: path.join(ROOT, 'src/index-v2.ts'), publicDir: path.join(ROOT, 'public')});
const comp = await selectComposition({serveUrl, id: 'ReelV2', inputProps: spec, browserExecutable});
fs.mkdirSync(path.join(ROOT, 'out'), {recursive: true});
if (mode === 'stills') {
  for (const s of frames) {
    const fr = Math.round(parseFloat(s) * 30);
    await renderStill({composition: comp, serveUrl, inputProps: spec, frame: fr, output: path.join(ROOT, `out/${name}-${s}.jpg`), imageFormat: 'jpeg', jpegQuality: 80, scale: 0.4, browserExecutable});
    console.log('still', s);
  }
} else {
  await renderMedia({composition: comp, serveUrl, codec: 'h264', inputProps: spec, outputLocation: path.join(ROOT, `out/${name}.mp4`), crf: 20, x264Preset: 'veryfast', concurrency: parseInt(process.env.CONC || '1'), browserExecutable, chromiumOptions: {gl: process.env.GL || 'swangle'}, frameRange: process.env.FR ? process.env.FR.split('-').map(Number) : undefined,
    onProgress: ({progress}) => { if (Math.round(progress * 100) % 10 === 0) process.stdout.write(`\r${Math.round(progress * 100)}%`); }});
  console.log('\nok');
}
