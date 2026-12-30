// Arquivos de quem joga: guardar uma cópia do save e escolher um arquivo para importar.
// No programa de computador, a cópia vai para a pasta "copias"; no celular, abre o "Compartilhar" do aparelho (quando
// ele aceita o arquivo); no resto, é um download.
import { desktop } from './desktop';

/** Guarda uma cópia. Devolve o nome do arquivo, quando ficou na pasta do jogo; '' = saiu daqui; null = desistiu. */
export async function exportText(filename: string, text: string): Promise<string | null> {
  const desk = desktop();
  if (desk) return desk.writeCopy(filename, text);
  const file = new File([text], filename, { type: 'application/json' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return '';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return null;
      // o aparelho não deixou compartilhar: baixa
    }
  }
  downloadText(filename, text);
  return '';
}

/** Baixa um texto como arquivo. */
function downloadText(filename: string, text: string): void {
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Abre o seletor de arquivos e devolve o texto do .json escolhido (ou null se cancelar). */
export function pickTextFile(accept = '.json,application/json'): Promise<string | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.style.display = 'none';
    input.addEventListener('change', async () => {
      const file = input.files?.[0];
      input.remove();
      resolve(file ? await file.text() : null);
    });
    // Sem "change" (cancelou): o foco volta para a janela.
    window.addEventListener('focus', () => window.setTimeout(() => !input.files?.length && resolve(null), 500), { once: true });
    document.body.appendChild(input);
    input.click();
  });
}
