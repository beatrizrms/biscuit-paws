// Barramento de eventos tipado. Os nomes estão na tabela de docs/ARCHITECTURE.md.
// Puro: sem Phaser, DOM ou window.
import type { Cell } from './map';
import type { BusinessStage } from './business';
import type { Schedule } from './schedule';
import type { StreakId } from './stats';

/** Por que o dia acabou (ver 'day.ended'). */
export type DayEndReason = 'home' | 'passOut' | 'story' | 'sleep' | 'curfew' | 'tired';

export interface GameEvents {
  'game.started': { isNew: boolean };
  /** Pegou o ônibus no ponto da rua (destino de data/world.json: bus). */
  'bus.taken': { destination: string };
  /** Ao carregar: móveis em conflito no mapa (um em cima do outro, numa parede) voltaram para a mochila. */
  'save.repaired': { itemIds: string[] };
  'map.entered': { mapId: string };
  'cat.sheltered': { catId: string };
  /** Os gatos passaram da marca de lotação de um evento (a feira de adoção): hora de organizar. */
  'cats.crowded': { festivalId: string; cats: number; capacity: number };
  /** Saúde (data/health.json): adoeceu, consultou, tomou remédio, sarou; e o fiado sendo pago. */
  'cat.sick': { catId: string; disease: string };
  'cat.diagnosed': { catId: string; disease: string; days: number; total: number; onCredit: boolean; cans?: number };
  'cat.medicated': { catId: string; dosesGiven: number; days: number };
  'cat.cured': { catId: string };
  /** Louça comprada entrou no estoque (pacotes do Market). */
  'dishes.added': { itemId: string; count: number };
  /** Descuido: saúde, alegria ou higiene em zero por dias seguidos; ele perdeu corações. */
  'cat.neglected': { catId: string; hearts: number };
  /** O gato que chegou com frio se esquentou no cantinho quente (cold.ts). */
  'cat.warmed': { catId: string };
  // Clínica (clinicFlow.ts): consulta de entrada, castração e recuperação no cercadinho.
  'cat.examined': { catId: string; status: 'intact' | 'neutered'; earTipped: boolean };
  'cat.neutered': { catId: string; procedure: string };
  /** Gancho da CED: gato com a ponta da orelha cortada (castrado na rua). Hoje só sai se uma chegada declarar a marca. */
  'cat.ear_tipped': { catId: string };
  'procedure.booked': { catId: string; procedure: string; returnDay: number };
  'clinic.delivered': { catId: string; inPen: boolean; first: boolean; isolationDays: number; aftercareDays: number; cans?: number; inflamed?: boolean };
  'clinic.released': { catId: string };
  'clinic.complication': { catId: string; missedFeed: boolean };
  /** De manhã: gatos esperando a consulta de entrada há dias (decisão 290). */
  'clinic.intake_overdue': { cats: number };
  'clinic.complication_fixed': { catId: string };
  'clinic.friend_discount': Record<string, never>;
  /** Fiado na clínica: quanto entrou agora e quanto ela deve. */
  'clinic.credit': { amount: number; debt: number };
  /** Castração paga com o vale-castração (conquista Primeira CED). */
  'clinic.voucher_used': { catId: string };
  /** A dívida da clínica foi paga (junto da castração). */
  'clinic.debt_paid': { amount: number };
  /** A Fernanda aproveitou outra consulta para os testes e o checkup. */
  'clinic.checkup': { catId: string };
  // CED (ced.ts) e a vaquinha pelo CatPay (crowdfund.ts).
  'ced.started': { crowdfundId: string; target: number };
  'crowdfund.donated': { donor: string; donorName: string; amount: number; source: 'counter' | 'remote' | 'boost' | 'player'; raised: number; target: number; customerId?: string };
  'crowdfund.completed': { crowdfundId: string; raised: number; target: number };
  'crowdfund.spent': { crowdfundId: string; cats: number; balance: number };
  /** Gancho da campanha (etapa C): a vaquinha pagou os materiais e a Gabi já sabe. */
  'ced.ready': { cats: number };
  /** Contágio: pegou a doença de outro gato. */
  'cat.infected': { catId: string; fromCatId: string; disease: string };
  /** De manhã: gatos doentes demais, os clientes evitam o café. */
  'customers.away': { sickCats: number };
  'debt.paid': { amount: number; left: number };
  /** Um mini game acabou (as moedas já entraram). */
  'reputation.changed': { from: number; to: number; amount: number; reason: string };
  'reputation.threshold_reached': { thresholdId: string; value: number };
  /** Estatísticas (src/core/stats.ts): o dia fechou no registro; uma sequência de bom comportamento quebrou. */
  'stats.day_closed': { day: number; served: number; gaveUp: number; open: boolean; untreated: number };
  'stats.streak_broken': { streak: StreakId };
  /** Selo do café conquistado (data/milestones.json; os presentes já estão na mochila). */
  'milestone.reached': { milestoneId: string };
  /** Conquista colecionável (data/achievements.json). caught_up: as que já valiam ao abrir um save de antes delas. */
  'achievement.earned': { achievementId: string };
  'achievements.caught_up': { count: number };
  /** Ela começou o livro de receitas (recipeBook.ts). */
  'recipe_book.started': { day: number };
  /** Vitrine: guardou um doce (ou um bolo inteiro) e tirou um (ou uma fatia). */
  'display.stored': { uid: string; recipeId: string };
  /** Cardápio da estação (começo do dia): receitas que chegaram e as que saíram do quadro por sair de época. */
  'menu.season': { day: number; arrived: string[]; left: string[] };
  /** Caixa de enfeites de Natal: guardou os enfeites (fim do inverno); abriu e saiu um para posicionar. */
  /** Fim da estação da caixa: os enfeites foram para ela (box = o item da caixa: Natal ou Halloween). */
  /** Ela soltou uma caixa do correio no chão do café (fechada). */
  'delivery.dropped': { box: string; at: [number, number] };
  'xmas.packed': { count: number; box: string };
  'xmas.box_opened': { itemId: string; left: number; box: string };
  /** Amigo secreto: ela tirou um amigo; entregou o presente na ceia; perdeu a ceia. Manhã de Natal (avisos e meias). */
  'xmas.santa_drawn': { npc: string };
  /** Fim da ceia: os preparativos feitos (passos) valeram tantos pontos para cada convidado. */
  'xmas.prep_bonus': { steps: number; points: number };
  /** Na ceia, um convidado pegou o quitute na mesa (a fala e os corações). */
  'xmas.treat_taken': { npc: string; line: string; points: number };
  /** Item novo à venda (a tela de novidades). */
  'item.unlocked': { itemId: string };
  'xmas.santa_exchanged': { npc: string; result: 'loved' | 'liked' | 'none'; itemId: string | null };
  /** Na ceia, a hora de entregar o presente para quem ela tirou. */
  'xmas.santa_giving': { npc: string };
  'xmas.santa_missed': { npc: string; itemId: string | null };
  /** Um evento começou agora (o aviso; se ela não for, sem problema). */
  'event.starting': { id: 'xmas_party' | 'new_year' | 'halloween_party' };
  // Noite das Abóboras (halloween.ts).
  'halloween.invited': { npc: string };
  'halloween.day': { closeAt: string; partyAt: string; party: boolean };
  'halloween.ate': { npc: string; recipe: string | null; favorite: boolean };
  'halloween.giving': { npc: string };
  'halloween.exchanged': { npc: string; result: 'loved' | 'liked' | 'none'; itemId: string | null };
  'halloween.missed': { npc: string };
  /** A véspera de Ano Novo acabou sem ela ver os fogos (só um aviso). */
  'newyear.missed': Record<string, never>;
  'xmas.day': { closeAt: string; partyAt: string; party: boolean; stockingCats: number; treat: { name: string; mix: string | null; called: boolean } | null };
  /** Véspera de Ano Novo: a vizinhança chamou para a rua (os amigos que ela conhece vão juntos). */
  'newyear.started': { friends: string[] };
  /** Manhã do último dia do ano (o aviso dos fogos). */
  'newyear.eve': { gatherAt: string };
  'display.taken': { uid: string; recipeId: string };
  'arrival.queued': { arrivalId: string };
  'arrival.started': { arrivalId: string; catId: string; model: string };
  'arrival.step': { arrivalId: string; step: number };
  /** A chegada pergunta (sim/não); a resposta volta por session.answerArrival. */
  'arrival.choice': { arrivalId: string; key: string };
  /** Vizinhos dão dicas (etapa ask); a escolha volta por session.answerArrivalAsk. */
  /** Gato carteiro: comeu o que ela deixou (refeições até agora e quantas faltam no total). */
  /** Aceito: o gato precisa disto antes de entrar (ração, cobertor, vet). */
  /** Um mini game de cuidado subiu a felicidade/higiene do gato (os valores depois). */
  'cat.cared': { catId: string; gameId: string; happiness: number; hygiene: number };
  'arrival.fed': { arrivalId: string; fed: number; times: number };
  'arrival.ask': { arrivalId: string; options: { npc: string; tip: string }[] };
  'arrival.finished': { arrivalId: string; catId: string; outcome: 'accepted' | 'declined' | 'failed' | 'expired'; placement: 'sheltered' | 'provisional' | 'shelter_pool' | null };
  'arrival.provisional_settled': { catId: string };
  'arrival.provisional_expired': { catId: string };
  /** fromItem: começou pelos panfletos do Market (sem a fala da ideia). */
  'festival.started': { festivalId: string; fromItem?: boolean };
  'festival.progress': { festivalId: string; step: 'prep' | 'close' | 'decor' | 'ready' | 'activity'; pointId: string };
  'festival.scheduled': { festivalId: string; day: number };
  /** O evento não aconteceu: o dia passou sem acabar, ou (late) o prazo da placa passou sem ela na porta. */
  'festival.missed': { festivalId: string; day: number; late?: boolean; evening?: boolean };
  /** Chegou o dia marcado sem a preparação feita (os panfletos): ninguém veio; dá para planejar outro em retryIn dias. */
  /** O item do evento (os panfletos) está na mochila, mas ele não pode começar: outro evento em andamento ou as condições. */
  'festival.itemWaiting': { festivalId: string; busyWith?: string };
  'festival.noPrep': { festivalId: string; retryIn: number };
  /** No dia do evento, perto da hora-limite do dia (until) e ele ainda não acabou. */
  'festival.endSoon': { festivalId: string; until: string };
  /** No dia do evento, perto do prazo da placa (closePoint.by) e ela ainda não foi para a porta. */
  'festival.closeSoon': { festivalId: string; by: string };
  'festival.finished': { festivalId: string; results: { game: string; outcome: 'fail' | 'ok' | 'great'; coins: number; skipped: boolean; setup?: { visitors: number }; contest?: { rank: number }; photo?: { score: number } }[]; coins: number; reputation: number; adopted: number };
  'photo.best': { pose: string; score: number; catIds: string[] };
  'cat.adopted': { catId: string; verdict: 'good' | 'ok' | 'bad'; leftCafe: boolean };
  'minigame.finished': { gameId: string; outcome: 'fail' | 'ok' | 'great'; coins: number; skipped: boolean };
  'cat.named': { catId: string; name: string };
  'cat.affection_changed': { catId: string; from: number; to: number };
  /** late: comeu sozinho da tigela já cheia (entrou no café depois): não gasta a energia dela. */
  'cat.fed': { catId: string; itemId: string; bowlUid: string; late?: boolean };
  /** O gato que acabou de chegar ganhou confiança (mini game trust): está de boa no café. */
  'cat.settled': { catId: string };
  /** Abasteceu um automático (pote de ração, caixa de areia): o item e quantos dias ficou guardado. */
  'pet.loaded': { itemId: string; days: number };
  /** Um automático gastou e ficou com poucos dias (ou vazio). */
  'pet.low': { itemId: string; days: number };
  /** Areia limpa na caixa comum. */
  'litter.refilled': { uid: string };
  /** A tigela comum foi enchida hoje (a arte cheia). */
  'bowl.filled': { uid: string };
  /** Uma etapa do Market aos poucos abriu (itens novos à venda). */
  'market.stage_opened': { stageId: string };
  /** Fim de um dia sem areia limpa: a higiene dos gatos caiu mais. */
  'litter.missed': { day: number };
  'litter.pooped': { count: number };
  /**
   * reason: "home" (foi para casa), "passOut" (desmaiou às 2h), "story" (a história encerrou o dia), "sleep" (dormiu no porão),
   * "curfew" (deu a hora-limite e amanhã tem expediente), "tired" (a hora-limite da véspera de folga).
   */
  /** jobs: trabalhos feitos para a vila; served: pedidos atendidos no café. */
  'day.ended': { day: number; reason: DayEndReason; earned: number; jobs: number; served: number };
  /** Campanha da CED (cedCampaign.ts): véspera, o dia, remarcada, cancelada, a manhã da soltura. */
  'ced.campaign_eve': { day: number };
  'ced.campaign_day': Record<string, never>;
  'ced.campaign_rescheduled': Record<string, never>;
  'ced.campaign_cancelled': Record<string, never>;
  'ced.release_day': Record<string, never>;
  /** A captura no beco: caixa posta, o gato chegando que fugiu (e voltou), entrou, a caixa fechada, o fim. */
  'ced.capture_started': { total: number };
  'ced.trap_set': { catId: string };
  'ced.cat_scared': { catId: string };
  'ced.cat_back': { catId: string };
  'ced.cat_inside': { catId: string };
  'ced.cat_caught': { catId: string; caught: number; total: number };
  'ced.capture_ended': { caught: number; total: number; inAlley: boolean };
  /** A soltura: a pergunta da vaga, quem ela levou, os que voltam ao beco, cada soltura e o fim. */
  'ced.keep_ask': { max: number; cats: string[] };
  'ced.cat_kept': { catId: string; name: string; fromAlley: boolean };
  'ced.release_others': { count: number };
  'ced.cat_released': { catId: string; name: string; where: string };
  'ced.campaign_done': { cats: number; kept: number };
  /** Depois: alguém adotou um gato da colônia; E num gato do beco com vaga no café (levar?). */
  'ced.cat_adopted': { catId: string; name: string; sex: 'male' | 'female' };
  /** Adoção on-line (decisão 291): a ideia de anunciar, um interessado vindo e os gatos que foram com a família. */
  'adoption_online.idea': { cats: number };
  'adoption_online.visit': { cats: string[] };
  'adoption_online.adopted': { cats: string[] };
  'ced.take_ask': { catId: string; name: string };
  /** O fim do dia começou (antes de tudo o que ele faz: gato que adoece, ração que acaba...): a tela do dia vem depois. */
  'day.ending': { day: number };
  /** A primeira fornada saiu sem vitrine no café: a dica da vitrine (uma vez no jogo). */
  'hint.display': Record<string, never>;
  /** A energia mudou (gastou numa tarefa ou acordou). level: 'ok', 'low' (cansada) ou 'empty'. */
  'energy.changed': { energy: number; max: number; level: 'ok' | 'low' | 'empty' };
  /** Ela se recompôs (café ou brincadeira; o sofá avisa por rest.changed). */
  'energy.recovered': { source: 'coffee' | 'play'; amount: number };
  /** Sentou (uid do sofá ou cadeira) ou levantou (null). */
  'rest.changed': { uid: string | null };
  /** Sentada, a energia encheu (ela continua sentada até levantar). */
  'rest.full': Record<string, never>;
  /** Falta `minutes` para a hora-limite (uma vez por dia). */
  'curfew.soon': { minutes: number };
  'day.started': { day: number };
  'money.changed': { from: number; to: number; reason: string };
  'item.bought': { itemId: string; price: number };
  /** Carrinho do mercado mudou (count: unidades; total: moedas). */
  'cart.changed': { count: number; total: number };
  'schedule.changed': { schedule: Schedule };
  /** Cômodos: descoberto (com o gatilho e a porta a destacar), aberto, reformado; passagem trancada. */
  'room.discovered': { roomId: string; trigger: string; highlight: string | null };
  'room.opened': { roomId: string };
  'room.restored': { roomId: string };
  'door.blocked': { doorId: string };
  /** O negócio mudou de estágio (fechado -> parcial -> inaugurado). */
  'business.changed': { from: BusinessStage; to: BusinessStage };
  /** Pagou no caixa: tudo o que estava no carrinho. */
  'cart.checked_out': { lines: { itemId: string; qty: number }[]; total: number };
  'item.received': { itemId: string };
  /** Achou um item limpando (a chave enferrujada embaixo do lençol): a tela mostra no meio e depois a fala. */
  'item.found': { itemId: string; dialogueId?: string };
  'item.placed': { itemId: string; uid: string; at: Cell };
  /** Uma porta escondida apareceu e o que estava na frente dela foi para a mochila. */
  'door.cleared': { doorId: string; count: number };
  /** Um amigo passou no café com um pedido; o pedido ficou pronto. */
  /** O gato não tinha o que precisava e fugiu do café (descuido). */
  'cat.ran_away': { catId: string; reputation: number };
  'request.new': { requestId: string; npc: string };
  /** Uma fala avulsa de um NPC (com o retrato), montada na hora: o pedido de quem veio ao café. */
  'npc.line': { npc: string; text: string };
  'request.done': { requestId: string; npc: string };
  /** Encontro da estação: o amigo chamou; aconteceu (com ou sem o preparo); passou sem ela. */
  'gathering.invited': { gatheringId: string };
  'gathering.done': { gatheringId: string; prep: boolean };
  'gathering.missed': { gatheringId: string };
  'item.picked_up': { itemId: string; uid: string };
  /** Móvel mudou de lugar (sem passar pela mochila); carried: quantos iam em cima dele. */
  'item.moved': { itemId: string; uid: string; at: [number, number]; carried: number };
  /** Assistência técnica: a peça virou outra do mesmo grupo, no mesmo lugar (src/core/upgrades.ts). */
  'item.upgraded': { uid: string; from: string; to: string; cost: number };
  'item.refunded': { itemId: string; amount: number };
  'dirt.cleaned': { dirtId: string };
  'curtain.toggled': { objectId: string; open: boolean };
  'surface.painted': { surfaceId: string; finishId: string; price: number };
  /** Obras (src/core/construction.ts): ligação com o orçamento, resposta, fim da obra e a pergunta dele depois. */
  'construction.call': { kind: string; first: boolean };
  'construction.accepted': { kind: string; startDay: number; endDay: number };
  'construction.declined': { kind: string };
  'construction.done': { kind: string };
  'construction.asked': { more: boolean };
  /** O Tião chegou para o expediente (working) ou foi embora; map: onde fica a obra. */
  'construction.shift': { working: boolean; map: string };
  'story.beat_completed': { beatId: string };
  /** Um passo de uma meta acabou de ser riscado (o último toca como a meta inteira: goal.completed). */
  'goal.step_done': { beatId: string; step: number };
  /** Uma meta (marco com goal) foi cumprida inteira. */
  'goal.completed': { beatId: string };
  /** As próximas falas e cenas esperam este gato ir comer no pote. */
  'meal.wait': { catId: string };
  'dialogue.requested': { dialogueId: string };
  'cutscene.requested': { cutsceneId: string };
  'cutscene.finished': { cutsceneId: string };
  'script.requested': { scriptId: string };
  'script.finished': { scriptId: string };
  'job.accepted': { jobId: string };
  'menu.changed': { menu: string[] };
  'prep.started': { stationUid: string; recipeId: string };
  'prep.ready': { stationUid: string; recipeId: string; final: boolean };
  /** Passou pela porta do café (uma vez por cliente). */
  'customer.entered': { customerId: string };
  'customer.arrived': { customerId: string; recipeId: string | null };
  /** wanted: o que ele tinha pedido, quando recebeu outra coisa (pedido errado). */
  'customer.served': { customerId: string; recipeId: string; price: number; tip: number; quality: 'simple' | 'premium'; wanted?: string; catTip?: boolean };
  'sink.changed': { load: number };
  /** A lavagem na pia pausou (ela saiu da frente da pia) ou voltou a andar. */
  'sink.paused': { paused: boolean };
  /** Lava-louças: louça entrou (load: esperando), ligou ou terminou o ciclo (washing). */
  'washer.changed': { uid: string; load: number; washing: boolean };
  /** Um equipamento (de preparo ou a lava-louças) quebrou depois de muitos usos. */
  'equipment.broke': { uid: string; itemId: string };
  /** O Tião chegou para consertar (fica até repairUntil). */
  'equipment.repair_started': { uid: string; itemId: string };
  /** Conserto pronto: o equipamento volta a funcionar. */
  'equipment.repaired': { uid: string; itemId: string };
  'heavy.stored': { itemId: string };
  /** stars e reputation: a avaliação ao sair (sem eles: o café fechou com ele na fila). */
  /** Porta de estabelecimento fora do horário: o nome e quando abre de novo. */
  'door.closed': { doorId: string; name: string; opensDay: number | null; opensAt: string | null };
  /** Ela guardou na despensa os ingredientes da mochila (pacotes). */
  'pantry.stored': { count: number };
  /** Um baú (a caixa pet) mudou: guardou, pegou ou empilhou. count: quantos itens passaram (positivo = entrou no baú). */
  'storage.changed': { uid: string; count: number };
  'customer.left': { customerId: string; happy: boolean; stars?: number; reputation?: number };
  'hands.changed': { count: number };
  /** O cliente levantou e deixou a louça suja na mesa (ou no balcão). */
  'dish.left': { at: [number, number]; vessel: string };
  /** Robô garçom: saiu da base para buscar a louça suja em `at`; e pegou (levando para `to`, a pia ou a lava-louças). */
  'waiter.going': { at: [number, number] };
  'waiter.picked': { at: [number, number]; vessel: string; to: [number, number] };
  /** Robô garçom que serve: pegou o pedido pronto em `from` e leva para o cliente em `to`; e entregou (ok) ou desistiu. */
  'waiter.serving': { from: [number, number]; to: [number, number]; recipe: string };
  'waiter.served': { at: [number, number]; ok: boolean };
  'dish.washed': { count: number };
  'delivery.ordered': { deliveryId: string; itemId: string; arrivesAt: number };
  'delivery.arrived': { deliveryId: string; itemId: string };
  'delivery.picked_up': { count: number };
  'delivery.unpacked': { deliveryId: string; itemId: string };
  /** Abriu uma caixa dentro do café: tudo o que veio nela (já na mochila). */
  /** Conversou com um vizinho que passeava na rua (a primeira do dia dá corações). */
  'npc.chatted': { npc: string; points: number };
  /** Preparativos da inauguração: um cartaz colado; um amigo convidado; o bônus no dia. */
  'opening.poster': { n: number; total: number };
  'opening.invited': { npc: string; n: number };
  'opening.bonus': { steps: number; reputation: number };
  /** Deu um presente a um vizinho (friendship.ts): a reação, os pontos e os corações antes e depois. */
  'friend.gifted': { npc: string; gift: string; reaction: string; points: number; hearts: [number, number] };
  /** Recompensa por coração entregue (decisão 312): na conversa ou, sem conversa, pela SocialVilla. */
  'friend.rewarded': { npc: string; hearts: number; via: 'talk' | 'social' };
  /** Descobriu um gosto (pelo presente, por um post da SocialVilla ou pela dica de um evento). */
  'friend.discovered': { npc: string; gift: string; reaction: string; via: 'gift' | 'post' | 'event' };
  /** Posts novos (ou os não vistos, de novo com a data de hoje) na SocialVilla. */
  'social.posted': { posts: string[] };
  /** Abriu a SocialVilla: os posts do feed foram vistos. */
  'social.viewed': { posts: string[] };
  /** Guardou a bebida ou o doce da mão na mochila, "para viagem". */
  'togo.stored': { itemId: string };
  /** Removeu uma árvore do quintal (some de vez). */
  'item.removed': { itemId: string; uid: string };
  /** Uma planta do quintal cresceu (a muda virou árvore jovem...). */
  'plant.grew': { uid: string; from: string; to: string };
  'delivery.box_opened': { itemIds: string[] };
  'job.progress': { jobId: string; pointId: string };
  'job.completed': { jobId: string; reward: number };
  /** Fez os trabalhos do dia e ainda falta dinheiro para a meta: a vila ofereceu os que tinham sobrado. */
  'job.extra': Record<string, never>;
  'hotbar.changed': { active: number };
  /** Receita nova destrancada (pela evolução do café: clientes atendidos). */
  'recipe.unlocked': { recipeId: string };
  'cat.treated': { catId: string; itemId: string; /** Ganhou um coração inteiro com ele. */ heart: boolean };
}

export type EventName = keyof GameEvents;
type Handler<K extends EventName> = (payload: GameEvents[K]) => void;
type AnyHandler = (name: EventName, payload: GameEvents[EventName]) => void;

export class EventBus {
  private handlers = new Map<EventName, Set<Handler<EventName>>>();
  private anyHandlers = new Set<AnyHandler>();

  /** Escuta um evento. Devolve a função que cancela a escuta. */
  on<K extends EventName>(name: K, handler: Handler<K>): () => void {
    const set = this.handlers.get(name) ?? new Set();
    set.add(handler as Handler<EventName>);
    this.handlers.set(name, set);
    return () => set.delete(handler as Handler<EventName>);
  }

  /** Escuta todos os eventos (usado pelo motor da história e pelo save). */
  onAny(handler: AnyHandler): () => void {
    this.anyHandlers.add(handler);
    return () => this.anyHandlers.delete(handler);
  }

  emit<K extends EventName>(name: K, payload: GameEvents[K]): void {
    this.handlers.get(name)?.forEach((h) => h(payload));
    this.anyHandlers.forEach((h) => h(name, payload));
  }
}
