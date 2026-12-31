// npm run check: valida todo o conteúdo em data/ (mapas, itens, história, falas, economia, reforma).
import { readFileSync } from 'node:fs';
import { controlMention, validateContent } from '../src/core/content';
import { validateControls, type ControlsConfig } from '../src/core/controls';
import { validateGlossary, type Glossary } from '../src/core/glossary';
import { readRawContent } from './content-node';

const raw = readRawContent();
const { maps } = raw;
const controls = JSON.parse(readFileSync('data/controls.json', 'utf8')) as ControlsConfig;
const glossary = JSON.parse(readFileSync('data/glossary.json', 'utf8')) as Glossary;

// Os controles (teclas, botões e toque) ficam fora do conteúdo do jogo: só a entrada e os textos dela.
const errors = [...validateContent(raw), ...validateControls(controls), ...validateGlossary(glossary, controlMention)];
if (errors.length > 0) {
  console.error(`✗ conteúdo com problemas:\n  ${errors.join('\n  ')}`);
  process.exit(1);
}
console.log(
  `✓ mapas (${maps.map((m) => m.id).join(', ')}), itens (${raw.items.items.length}), história (${raw.story.beats.length} marcos), falas, reforma`,
);
