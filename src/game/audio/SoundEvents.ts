// Liga o jogo ao áudio: eventos do núcleo -> efeitos e jingles (tabela em data/audio.json: events),
// efeitos em repetição enquanto algo acontece (preparo, pia, gato no colo) e a música/ambiente do lugar
// (dia ou noite; burburinho com clientes no café). Só toca: não decide regra nenhuma.
import { dayInSeason } from '../../core/calendar';
import { heardGain } from '../../core/hearing';
import type { Cell } from '../../core/map';
import type { GameSession } from '../../core/session';
import { AudioManager, audioData } from './AudioManager';

/** Equipamentos que "chiam" (o resto borbulha como a cafeteira). */
const SIZZLE = new Set(['stove', 'oven']);
/** O mesmo efeito de novo em menos disto: não repete. */
const SAME_SFX_MS = 200;

export class SoundEvents {
  private hands = 0;
  /** Quando cada efeito tocou (ms): dois avisos juntos com o mesmo som (o trabalho pago que completa a meta) tocam um. */
  private readonly lastAt: Record<string, number> = {};
  /** Quando o gato na caixa de transporte mia de novo (0: não está na caixa). */
  private nextMeow = 0;

  constructor(
    private session: GameSession,
    private audio: AudioManager,
    /** Onde ela está (para os sons que ficam baixos com a distância). */
    private playerCell: () => Cell,
  ) {
    this.hands = session.state.hands.length;
    session.bus.onAny((name) => {
      for (const rule of audioData.events) {
        if (rule.event !== name) continue;
        const now = performance.now();
        const same = rule.sfx !== undefined && now - (this.lastAt[rule.sfx] ?? -Infinity) < SAME_SFX_MS;
        if (rule.sfx && !same) this.lastAt[rule.sfx] = now;
        if (rule.sfx && !same) audio.sfx(rule.sfx, rule.heard ? { gain: heardGain(rule.heard, session.location(), this.playerCell()) } : {});
        if (rule.jingle) audio.jingle(rule.jingle);
      }
    });
    // Pegar e soltar: pelo número de coisas nas mãos.
    session.bus.on('hands.changed', ({ count }) => {
      if (count > this.hands) audio.sfx('pick_up');
      else if (count < this.hands) audio.sfx('put_down');
      this.hands = count;
    });
  }

  /** Miados de susto na caixa de transporte: o primeiro logo que ele entra nela, depois um a cada tanto. */
  private carrierMeow(catId: string | undefined): void {
    if (!catId) {
      this.nextMeow = 0;
      return;
    }
    const now = performance.now();
    if (now < this.nextMeow || this.audio.isPaused()) return;
    const { sfx, kitten, everySeconds, rate } = audioData.carrierMeow;
    this.nextMeow = now + everySeconds * 1000;
    const id = this.session.catIsKitten(catId) ? kitten : sfx[Math.floor(Math.random() * sfx.length)]!;
    this.audio.sfx(id, { rate });
  }

  /** A cada quadro: música do lugar (dia/noite, movimento) e efeitos em repetição. */
  update(): void {
    const { session, audio } = this;
    const st = session.state;
    const home = session.atHome();
    audio.playScene(session.location(), {
      night: AudioManager.isNight(st.time),
      busy: home && st.service.customers.length > 0,
      season: session.season(),
      dayInSeason: dayInSeason(session.content.seasons, st.day),
    });
    const equipment = home ? st.service.preps.map((p) => session.service.equipmentOf(p.stationUid) ?? '') : [];
    audio.setLoop('coffee_brewing', equipment.some((e) => e && !SIZZLE.has(e)));
    audio.setLoop('stove_sizzle', equipment.some((e) => SIZZLE.has(e)));
    // Lavar na pia (a água abre e vem a louça) só com ela ali (fora, a lavagem pausa); a lava-louças lava sozinha.
    audio.setLoop('dish_washing', home && st.sink.washing !== null && !session.service.sinkPaused());
    audio.setLoop('sink_water', home && Object.values(st.washers).some((w) => w.washing !== null));
    // No colo dentro do café, ronrona; na caixa de transporte (na rua, na clínica, ou esperando o cercadinho), mia de susto.
    const cat = session.service.carriedCat();
    const boxed = cat !== undefined && (!home || session.catBoxed(cat));
    audio.setLoop('purr', cat !== undefined && !boxed);
    this.carrierMeow(boxed ? cat : undefined);
  }
}
