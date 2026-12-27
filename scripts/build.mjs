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
  'src/traps/behaviors.js',
  'src/net/multiplayer.js',
  'src/physics/engine.js',
  'src/levels/builder.js',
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
  'src/render/kiln.js',
  'src/render/midway.js',
  'src/render/viewport2d.js',
  'src/render/renderer.js',
  'src/editor/editor.js',
  'src/ui/platform.js',
  'src/ui/app.js',
  'src/main.js'
];

export function assembleJS() {
  const chunks = ["(function() {", "'use strict';", ""];
  const bank = path.join(ROOT, 'src/audio/bank');
  const dialogue = JSON.parse(fs.readFileSync(path.join(ROOT,'src/audio/dialogue.json'),'utf8'));
  chunks.push('const DUB_PAIRS = '+JSON.stringify(dialogue)+';');
  const clips = fs.readdirSync(bank).filter(n=>n.endsWith('.mp3')).sort()
    .map(n=>[n.slice(0,-4),fs.readFileSync(path.join(bank,n),'base64')]);
  chunks.push('const AUDIO_BANK = '+JSON.stringify(Object.fromEntries(clips))+';');
  for (const rel of MODULE_ORDER) {
    const content = fs.readFileSync(path.join(ROOT, rel), 'utf8').trimEnd();
    chunks.push(`// === MODULE: ${rel} ===`);
    chunks.push(content);
    chunks.push("");
  }
  chunks.push("})();");
  return chunks.join('\n');
}

export function buildSingleFile() {
  const template = fs.readFileSync(path.join(ROOT, 'template.html'), 'utf8');
  const css = fs.readFileSync(path.join(ROOT, 'src/styles.css'), 'utf8').trimEnd();
  const js = assembleJS();

  // Guard against accidental closing script tag inside JS
  if (/<\/script>/i.test(js)) {
    throw new Error('Generated JS contains literal </script> tag which would break inline HTML!');
  }

  const outHtml = template
    .replace('/* __INLINE_CSS__ */', css)
    .replace('/* __INLINE_JS__ */', js);

  const outPath = path.join(ROOT, 'v2_trust_nothing.html');
  fs.writeFileSync(outPath, outHtml, 'utf8');
  const indexPath = path.join(ROOT, 'index.html');
  fs.writeFileSync(indexPath, outHtml, 'utf8');
  console.log(`Built ${path.basename(outPath)} & ${path.basename(indexPath)} (${outHtml.length.toLocaleString()} bytes, ${outHtml.split('\n').length} lines)`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  buildSingleFile();
}
