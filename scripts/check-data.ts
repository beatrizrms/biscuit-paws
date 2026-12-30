// npm run check: valida todo o conteúdo em data/ (mapas, itens, história, falas, economia, reforma).
import { readFileSync } from 'node:fs';
import { validateContent } from '../src/core/content';
import { validateControls, type ControlsConfig } from '../src/core/controls';
import { readRawContent } from './content-node';

const raw = readRawContent();
const { maps } = raw;
const controls = JSON.parse(readFileSync('data/controls.json', 'utf8')) as ControlsConfig;

// Os controles (teclas, botões e toque) ficam fora do conteúdo do jogo: só a entrada e os textos dela.
const errors = [...validateContent(raw), ...validateControls(controls)];
if (errors.length > 0) {
  console.error(`✗ conteúdo com problemas:\n  ${errors.join('\n  ')}`);
  process.exit(1);
}
console.log(
  `✓ mapas (${maps.map((m) => m.id).join(', ')}), itens (${raw.items.items.length}), história (${raw.story.beats.length} marcos), falas, reforma`,
);
