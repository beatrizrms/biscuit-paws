// Áudio em dois canais de volume: música (músicas e jingles) e ambiente (sons de fundo e efeitos). Cada um
// liga/desliga e tem volume (configurações à parte do save). Troca de faixa e liga/desliga com fade. Navegadores
// só deixam tocar depois do primeiro gesto do jogador: até lá, o pedido fica guardado e toca quando liberar.
// Faixa sem arquivo (data/audio.json: file null) funciona igual, só não toca nada.
import Phaser from 'phaser';
import audioJson from '../../../data/audio.json';
import type { Heard } from '../../core/hearing';
import { effectiveVolume, type Settings } from '../../core/settings';

type Channel = 'music' | 'ambient';
type Group = 'music' | 'ambient' | 'jingles' | 'sfx';
interface TrackDef {
  /** [ogg, mp3] (o navegador escolhe), um caminho só, ou null. */
  file: string | string[] | null;
  loop: boolean;
  /** Mixagem da faixa (multiplica o volume do canal). */
  gain?: number;
  /** Efeito em repetição: o que toca uma vez antes (a água abrindo, antes da louça). */
  intro?: string;
}
interface SceneTracks {
  music: string | null;
  ambient: string | null;
}
/** Exceção de um lugar: numa estação (e num dia dela), de noite ou de dia, outra música ou outro ambiente. */
interface SceneOverride {
  seasons?: string[];
  day?: number;
  night?: boolean;
  music?: string | null;
  ambient?: string | null;
}

interface AudioData {
  fadeMs: number;
  /** Volume da música com o jogo pausado (multiplica o normal). */
  pausedMusic: number;
  nightFrom: string;
  nightUntil: string;
  music: Record<string, TrackDef>;
  jingles: Record<string, TrackDef>;
  ambient: Record<string, TrackDef>;
  sfx: Record<string, TrackDef>;
  scenes: Record<string, { day: SceneTracks; night?: SceneTracks; busyAmbient?: string; overrides?: SceneOverride[] }>;
  /** heard: de onde o efeito se ouve e com que volume (sem ele, igual em qualquer lugar). */
  events: { event: string; sfx?: string; jingle?: string; heard?: Record<string, Heard> }[];
  loops: Record<string, string>;
  /** O gato na caixa de transporte: um miado de susto (sorteado; filhote, o dele) a cada everySeconds. rate: mais agudo. */
  carrierMeow: { sfx: string[]; kitten: string; everySeconds: number; rate: number };
}
export const audioData = audioJson as unknown as AudioData;

/** Canal de volume de cada grupo de faixas. */
const CHANNEL: Record<Group, Channel> = { music: 'music', jingles: 'music', ambient: 'ambient', sfx: 'ambient' };

/** Chave da faixa no carregador do Phaser. */
export const trackKey = (group: Group, id: string) => `${group}:${id}`;

/** Carrega as faixas que já têm arquivo (o BootScene chama no preload). */
export function preloadAudio(load: Phaser.Loader.LoaderPlugin): void {
  for (const group of ['music', 'jingles', 'ambient', 'sfx'] as const) {
    for (const [id, t] of Object.entries(audioData[group])) if (t.file) load.audio(trackKey(group, id), t.file);
  }
}

/** Alguma faixa tem arquivo? (as Opções avisam quando ainda não há som nenhum.) */
export const hasAudioFiles = () => (['music', 'ambient', 'sfx'] as const).some((g) => Object.values(audioData[g]).some((t) => t.file));

interface Playing {
  id: string;
  sound: Phaser.Sound.BaseSound | null;
}

export class AudioManager {
  private current: Record<Channel, Playing | null> = { music: null, ambient: null };
  private loops = new Map<string, Phaser.Sound.BaseSound>();
  private fades = new Set<number>();
  /**
   * O volume que o gerenciador pôs em cada som (o navegador demora a refletir setVolume: logo depois de criar com
   * volume 0, ler o volume ainda dá 1, e o fade começava cheio; com a música desligada, cada faixa nova estourava).
   */
  private vols = new WeakMap<Phaser.Sound.BaseSound, number>();
  /** O fade em andamento de cada som (um novo cancela o anterior: dois fades no mesmo som brigavam). */
  private fadeOf = new WeakMap<Phaser.Sound.BaseSound, number>();
  /** Jogo pausado: a música segue mais baixa; ambiente, repetições e efeitos ficam parados (`held`: os que voltam ao retomar). */
  private paused = false;
  private held: Phaser.Sound.BaseSound[] = [];
  /**
   * O aparelho não deixou o som começar ("Failed to start the audio device": no iPhone, com a chave do silencioso).
   * Cada som novo tentava de novo e travava a página por segundos (a varinha parava); com isto, o jogo fica mudo até
   * recarregar, sem travar.
   */
  private broken = false;

  constructor(
    private game: Phaser.Game,
    private settings: Settings,
  ) {
    const failed = (reason: unknown) => /audio device/i.test(String((reason as Error | undefined)?.message ?? reason)) && this.giveUp();
    window.addEventListener('unhandledrejection', (e) => failed(e.reason));
    window.addEventListener('error', (e) => failed(e.error ?? e.message));
    // Liberou o áudio (primeiro clique/toque): começa o que estava pedido.
    game.sound.once(Phaser.Sound.Events.UNLOCKED, () => {
      for (const ch of ['music', 'ambient'] as const) {
        const p = this.current[ch];
        if (p) {
          this.current[ch] = null;
          this.play(ch, p.id);
        }
      }
    });
  }

  /** Já pode tocar (houve gesto)? */
  isUnlocked(): boolean {
    return !this.game.sound.locked;
  }

  getSettings(): Settings {
    return this.settings;
  }

  private volume(group: Group, id: string): number {
    const duck = group === 'music' && this.paused ? audioData.pausedMusic : 1;
    return effectiveVolume(this.settings[CHANNEL[group]]) * (audioData[group][id]?.gain ?? 1) * duck;
  }

  /** O som falhou no aparelho: para o que estava tocando e não tenta mais (ver broken). */
  private giveUp(): void {
    if (this.broken) return;
    this.broken = true;
    for (const id of this.fades) window.clearInterval(id);
    this.fades.clear();
    this.loops.clear();
    this.current = { music: null, ambient: null };
    try {
      this.game.sound.stopAll();
    } catch {
      // o próprio áudio quebrado pode reclamar: o jogo segue mudo
    }
  }

  private canPlay(group: Group, id: string): boolean {
    return !this.broken && this.isUnlocked() && !!audioData[group][id]?.file && this.game.cache.audio.exists(trackKey(group, id));
  }

  /** Aplica configurações novas (o volume muda com fade; desligar some devagar). */
  setSettings(s: Settings): void {
    this.settings = s;
    for (const ch of ['music', 'ambient'] as const) {
      const p = this.current[ch];
      if (p?.sound) this.fadeTo(p.sound, this.volume(ch, p.id));
    }
    for (const [id, sound] of this.loops) this.fadeTo(sound, this.volume('sfx', id));
  }

  /**
   * Música e ambiente de um lugar (data/audio.json: scenes), de dia ou de noite. `busy`: há clientes
   * (o café troca o ambiente pelo burburinho). Pode chamar sempre: a mesma faixa não recomeça.
   */
  playScene(sceneId: string, opts: { night?: boolean; busy?: boolean; season?: string; dayInSeason?: number } = {}): void {
    const s = audioData.scenes[sceneId];
    if (!s) return;
    const tracks = { ...((opts.night && s.night) || s.day) };
    // Exceções da estação e do dia (ex.: cigarras nas noites de verão, a música de Natal no dia 25).
    for (const o of s.overrides ?? []) {
      if (o.seasons && !o.seasons.includes(opts.season ?? '')) continue;
      if (o.day !== undefined && o.day !== opts.dayInSeason) continue;
      if (o.night !== undefined && o.night !== !!opts.night) continue;
      if (o.music !== undefined) tracks.music = o.music;
      if (o.ambient !== undefined) tracks.ambient = o.ambient;
    }
    this.play('music', tracks.music);
    this.play('ambient', opts.busy && s.busyAmbient ? s.busyAmbient : tracks.ambient);
  }

  /** É noite para a música (data/audio.json: nightFrom, nightUntil), em minutos do dia. */
  static isNight(minutes: number): boolean {
    const toMin = (hhmm: string) => {
      const [h, m] = hhmm.split(':').map(Number);
      return h! * 60 + m!;
    };
    const t = minutes % 1440;
    return t >= toMin(audioData.nightFrom) || t < toMin(audioData.nightUntil);
  }

  /**
   * Pausa ou retoma o som. A música que já toca segue, mais baixa (pausedMusic), e volta ao volume normal ao retomar; o
   * resto para na hora e volta de onde parou (o ambiente, com fade). Faixa pedida enquanto pausado fica guardada e começa ao retomar. Um efeito novo ainda toca: é a resposta ao que
   * ela faz no menu (comprar, guardar).
   */
  setPaused(paused: boolean): void {
    if (this.paused === paused) return;
    this.paused = paused;
    const music = this.current.music;
    if (paused) {
      this.held = this.game.sound.getAllPlaying().filter((s: Phaser.Sound.BaseSound) => s !== music?.sound);
      for (const s of this.held) s.pause();
      if (music?.sound) this.fadeTo(music.sound, this.volume('music', music.id));
      return;
    }
    // Um fade que terminou na pausa já destruiu o som dele: só volta o que ainda existe.
    const alive = new Set((this.game.sound as unknown as { sounds: Phaser.Sound.BaseSound[] }).sounds);
    const held = this.held.filter((s) => alive.has(s) && s.isPaused);
    this.held = [];
    const mine = new Set<Phaser.Sound.BaseSound>();
    for (const ch of ['music', 'ambient'] as const) {
      const p = this.current[ch];
      if (!p) continue;
      if (!p.sound) {
        this.current[ch] = null;
        this.play(ch, p.id);
        continue;
      }
      mine.add(p.sound);
      // A música seguiu tocando na pausa: só sobe de onde está.
      if (p.sound.isPaused) {
        this.setVol(p.sound, 0);
        p.sound.resume();
      }
      this.fadeTo(p.sound, this.volume(ch, p.id));
    }
    for (const s of held) if (!mine.has(s)) s.resume();
  }

  /** Troca a faixa do canal (com fade); null para. */
  play(channel: Channel, id: string | null): void {
    const cur = this.current[channel];
    if (cur?.id === id && (cur.sound || !this.isUnlocked())) return;
    if (cur?.sound) {
      const old = cur.sound;
      this.fadeTo(old, 0, () => old.destroy());
    }
    if (!id) {
      this.current[channel] = null;
      return;
    }
    // Sem arquivo, ainda bloqueado ou jogo pausado: guarda o pedido (toca quando tiver/liberar/retomar).
    if (!this.canPlay(channel, id) || this.paused) {
      this.current[channel] = { id, sound: null };
      return;
    }
    const sound = this.game.sound.add(trackKey(channel, id), { loop: audioData[channel][id]!.loop, volume: 0 });
    this.setVol(sound, 0);
    sound.play();
    this.current[channel] = { id, sound };
    this.fadeTo(sound, this.volume(channel, id));
  }

  /** O jogo está parado (menu, aba escondida)? */
  isPaused(): boolean {
    return this.paused;
  }

  /** Efeito curto (moeda, sino, miado...). */
  sfx(id: string, opts: { rate?: number; gain?: number } = {}): void {
    if (opts.gain === 0) return;
    // rate: mais rápido = mais agudo (a dica "quente" da caça ao filhote).
    if (this.canPlay('sfx', id)) this.game.sound.play(trackKey('sfx', id), { volume: this.volume('sfx', id) * (opts.gain ?? 1), rate: opts.rate ?? 1 });
  }

  /** Jingle (uma vez, por cima da música). */
  jingle(id: string): void {
    if (this.canPlay('jingles', id)) this.game.sound.play(trackKey('jingles', id), { volume: this.volume('jingles', id) });
  }

  /** Efeito em repetição enquanto `on` (cafeteira, pia, ronronar). Pode chamar sempre. */
  setLoop(id: string, on: boolean): void {
    const playing = this.loops.get(id);
    if (on && !playing && !this.paused && this.canPlay('sfx', id)) {
      const intro = audioData.sfx[id]?.intro;
      if (intro && this.canPlay('sfx', intro)) {
        const first = this.game.sound.add(trackKey('sfx', intro), { volume: 0 });
        this.loops.set(id, first);
        // Acabou sem ela parar: a repetição emenda no mesmo volume.
        first.once(Phaser.Sound.Events.COMPLETE, () => {
          if (this.loops.get(id) !== first) return;
          first.destroy();
          const next = this.game.sound.add(trackKey('sfx', id), { loop: true, volume: 0 });
          this.setVol(next, this.volume('sfx', id));
          next.play();
          this.loops.set(id, next);
        });
        this.setVol(first, this.volume('sfx', intro));
        first.play();
        return;
      }
      const sound = this.game.sound.add(trackKey('sfx', id), { loop: true, volume: 0 });
      this.setVol(sound, 0);
      sound.play();
      this.loops.set(id, sound);
      this.fadeTo(sound, this.volume('sfx', id));
    } else if (!on && playing) {
      this.loops.delete(id);
      this.fadeTo(playing, 0, () => playing.destroy());
    }
  }

  /** Faixa pedida em cada canal (para a interface e os testes). */
  playing(): Record<Channel, string | null> {
    return { music: this.current.music?.id ?? null, ambient: this.current.ambient?.id ?? null };
  }

  /** Abaixa tudo devagar (ao sair de uma cena). */
  /**
   * Silêncio na hora: para música, ambiente, loops e qualquer som do jogo, e esquece o que estava pedido (a tela
   * "Toque ou clique para começar" é como uma pausa: nada toca até o clique).
   */
  silence(): void {
    for (const id of this.fades) window.clearInterval(id);
    this.fades.clear();
    for (const ch of ['music', 'ambient'] as const) {
      this.current[ch]?.sound?.destroy();
      this.current[ch] = null;
    }
    for (const sound of this.loops.values()) sound.destroy();
    this.loops.clear();
    this.paused = false;
    this.held = [];
    this.game.sound.stopAll();
  }

  fadeOutAll(): void {
    for (const ch of ['music', 'ambient'] as const) {
      const sound = this.current[ch]?.sound;
      if (sound) this.fadeTo(sound, 0, () => sound.destroy());
      this.current[ch] = null;
    }
    for (const id of [...this.loops.keys()]) this.setLoop(id, false);
  }

  /** Põe o volume no som e lembra dele (o fade parte daqui, não do que o navegador devolve). */
  private setVol(sound: Phaser.Sound.BaseSound, v: number): void {
    const s = sound as Phaser.Sound.WebAudioSound;
    if (typeof s.setVolume === 'function') s.setVolume(v);
    // Na hora: setVolume agenda a mudança para o próximo ciclo de áudio, e o som novo tocava um instante no volume cheio.
    const gain = (s as unknown as { volumeNode?: GainNode }).volumeNode?.gain;
    if (gain) gain.value = v;
    this.vols.set(sound, v);
  }

  private fadeTo(sound: Phaser.Sound.BaseSound, target: number, done?: () => void): void {
    const running = this.fadeOf.get(sound);
    if (running !== undefined) {
      window.clearInterval(running);
      this.fades.delete(running);
    }
    // Som novo (criado com volume 0) ou que o gerenciador nunca mexeu: parte de 0.
    const from = this.vols.get(sound) ?? 0;
    const ms = audioData.fadeMs;
    const start = performance.now();
    const id = window.setInterval(() => {
      const k = Math.min(1, (performance.now() - start) / ms);
      this.setVol(sound, from + (target - from) * k);
      if (k >= 1) {
        window.clearInterval(id);
        this.fades.delete(id);
        this.fadeOf.delete(sound);
        done?.();
      }
    }, 40);
    this.fades.add(id);
    this.fadeOf.set(sound, id);
  }
}
