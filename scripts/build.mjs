import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const MODULE_ORDER = [
  'src/trials.js',
  'src/bosses.js',
  'src/i18n/translations.js',
  'src/save/saveManager.js',
  'src/input/inputManager.js',
  'src/audio/soundEngine.js',
  'src/narrator/narrator.js',
  'src/traps/registry.js',
  'src/traps/domino.js',
  'src/traps/behaviors.js',
  'multiplayer/src/tracks.js',
  'src/net/multiplayer.js',
  'src/physics/fronts.js',
  'src/physics/pincer.js',
  'src/levels/gambits.js',
  'src/levels/archive-gambits.js',
  'src/levels/passage-gambits.js',
  'src/levels/snapline.js',
  'src/levels/teeth.js',
  'src/levels/highroads.js',
  'src/levels/gallery.js',
  'src/physics/engine.js',
  'src/levels/builder.js',
  'src/levels/circuit.js',
  'src/levels/ch1.js',
  'src/levels/ch2.js',
  'src/levels/ch3.js',
  'src/levels/ch4.js',
  'src/levels/ch5.js',
  'src/levels/ch6.js',
  'src/levels/index.js',
  'src/levels/archives.js',
  'src/levels/endless.js',
  'src/levels/kiln.js',
  'src/levels/midway.js',
  'src/levels/skyway.js',
  'src/render/skyway.js',
  'src/render/kiln.js',
  'src/render/midway.js',
  'src/render/fronts.js',
  'src/render/viewport2d.js',
  'src/render/arcade.js',
  'src/render/renderer.js',
  'src/editor/editor.js',
  'src/ui/platform.js',
  'src/ui/app.js',
  'src/main.js'
];

const VOICE_CLIP_RE = /^(v|en)\d+\.mp3$/;

export function assembleJS({ inlineVoices = false } = {}) {
  const chunks = ["(function() {", "'use strict';", ""];
  const bank = path.join(ROOT, 'src/audio/bank');
  const dialogue = JSON.parse(fs.readFileSync(path.join(ROOT,'src/audio/dialogue.json'),'utf8'));
  const mp3Files = fs.readdirSync(bank).filter(n=>n.endsWith('.mp3')).sort();
  const zhVoiceIds = mp3Files.filter(n=>/^v\d+\.mp3$/.test(n)).map(n=>n.slice(0,-4));
  const enVoiceIds = mp3Files.filter(n=>/^en\d+\.mp3$/.test(n)).map(n=>n.slice(0,-4));
  chunks.push('const DUB_PAIRS = '+JSON.stringify(dialogue)+';');
  chunks.push("const AUDIO_BASE = './src/audio/bank/';");
  chunks.push('const AUDIO_VOICE_IDS = '+JSON.stringify({ zh: zhVoiceIds, en: enVoiceIds })+';');
  const clips = mp3Files
    .filter(n=>inlineVoices || !VOICE_CLIP_RE.test(n) || /^(v|en)(0|150|157)\.mp3$/.test(n))
    .map(n=>[n.slice(0,-4),fs.readFileSync(path.join(bank,n),'base64')]);
  chunks.push('const AUDIO_BANK = '+JSON.stringify(Object.fromEntries(clips))+';');
  for (const rel of MODULE_ORDER) {
    const source = fs.readFileSync(path.join(ROOT, rel), 'utf8').trimEnd();
    const content = rel==='multiplayer/src/tracks.js' ? source.replace(/^export /gm,'') : source;
    chunks.push(`// === MODULE: ${rel} ===`);
    chunks.push(content);
    chunks.push("");
  }
  chunks.push("})();");
  return chunks.join('\n');
}

export function buildSingleFile({ inlineVoices = false, outFile = null } = {}) {
  const template = fs.readFileSync(path.join(ROOT, 'template.html'), 'utf8');
  const css = ['src/styles.css','src/arcade.css','src/mobile.css'].map(file=>fs.readFileSync(path.join(ROOT,file),'utf8').trimEnd()).join('\n');
  const js = assembleJS({ inlineVoices });

  // Guard against accidental closing script tag inside JS
  if (/<\/script>/i.test(js)) {
    throw new Error('Generated JS contains literal </script> tag which would break inline HTML!');
  }

  const outHtml = template
    .replace('/* __INLINE_CSS__ */', css)
    .replace('/* __INLINE_JS__ */', js);

  if (outFile) {
    const absOut = path.resolve(ROOT, outFile);
    fs.mkdirSync(path.dirname(absOut), { recursive: true });
    fs.writeFileSync(absOut, outHtml, 'utf8');
    console.log(`Built ${path.relative(ROOT, absOut)} (${outHtml.length.toLocaleString()} bytes, ${outHtml.split('\n').length} lines)`);
    return;
  }

  const outPath = path.join(ROOT, 'v2_trust_nothing.html');
  fs.writeFileSync(outPath, outHtml, 'utf8');
  const indexPath = path.join(ROOT, 'index.html');
  fs.writeFileSync(indexPath, outHtml, 'utf8');
  console.log(`Built ${path.basename(outPath)} & ${path.basename(indexPath)} (${outHtml.length.toLocaleString()} bytes, ${outHtml.split('\n').length} lines)`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--standalone')) {
    buildSingleFile({ inlineVoices: true, outFile: 'dist/trust-nothing-standalone.html' });
  } else {
    buildSingleFile();
  }
}
