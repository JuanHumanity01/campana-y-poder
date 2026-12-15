// =====================================================================================
//  MOTOR DEL JUEGO: estado mutable + flujo asíncrono (los modales son promesas)
// =====================================================================================
interface Card {
  uid: number;
  key: string;
}

interface Player {
  id: number;
  name: string;
  party: PartyId;
  isBot: boolean;
  money: number;
  votes: number;
  scandal: number;
  years: number;
  pos: number;
  hand: Card[];
  inTribunal: boolean;
  jailedTurn: number;
  shield: boolean; // Auditoría Independiente armada
  fueroLeft: number; // turnos restantes de Fuero a Denunciantes
  immuneRound: number; // ronda con inmunidad a perder votos (Soborno a Medios)
  skipStrategy: boolean; // Sabotaje de Campaña
  sigiloRound: number;
  crisisRound: number;
  tempVotes: number; // Compra de Votos (solo conteo de la ronda)
  // Agenda de partido: contadores y metas cumplidas (una meta cumplida no se pierde)
  electionsWon: number;
  cleanYears: number; // años gobernados cerrando con Escándalo ≤ 1
  debatesWon: number;
  redPlayed: number;
  goalsDone: Record<string, boolean>;
}

interface LogEntry {
  id: number;
  text: string;
  tone: string;
  round: number;
}

interface ElectionState {
  stage: "wear" | "lastminute" | "count" | "result";
  msg: string;
  counts: Record<number, number>;
  shown: Record<number, number>;
  winner: number | null;
}

interface Game {
  mode: "solo" | "local" | "sim";
  players: Player[];
  round: number;
  total: number;
  baseTotal: number; // duración configurada (la campaña se prorroga si nadie cumple su Agenda)
  governor: number | null;
  current: number;
  turnId: number;
  owners: (number | null)[];
  decks: Record<CardColor, Card[]>;
  discards: Record<CardColor, Card[]>;
  debateDeck: DebateDef[];
  crisisDeck: CrisisDef[];
  log: LogEntry[];
  dice: { a: number; b: number; rolling: boolean; single?: boolean };
  banner: { title: string; body: string; tone: string } | null;
  /** Última casilla en la que se detuvo una ficha (la UI muestra su ficha con historia). */
  landed: { i: number; id: number; who: number } | null;
  election: ElectionState | null;
  over: boolean;
  uid: number;
  logId: number;
  extra: Record<string, number>;
}

interface Opt {
  id: string;
  label: string;
  sub?: string;
  color?: string;
  disabled?: boolean;
  ghost?: boolean;
}

interface Prompt {
  id: number;
  kind: "choice" | "notice" | "roll" | "strategy" | "hotseat" | "debateVote" | "trade";
  who: number; // jugador que decide (-1 = mesa)
  title?: string;
  body?: string;
  options?: Opt[];
  data?: any;
  auto: boolean; // lo resuelve la IA
  show: boolean; // se dibuja el modal
  resolve: (v: any) => void;
}
type AskSpec = Partial<Omit<Prompt, "resolve" | "id" | "auto" | "show">> & { kind: Prompt["kind"]; who: number; auto?: boolean; show?: boolean; delay?: number };

interface Config {
  mode: "solo" | "local" | "sim";
  seats: { party: PartyId; name: string }[];
  years: number;
  bots?: number; // solo: cuántos partidos controla la IA (por defecto 3)
}

// ---------------------------------------------------------------- almacén --------------
let G: Game = null as any;
let PROMPT: Prompt | null = null;
let VER = 0;
let TOKEN = 0;
let SPEED = 1;
let BOT_MS = 650;
let PID = 0;
const subs = new Set<() => void>();
function emit() {
  VER++;
  if ((globalThis as any).__onEmit) (globalThis as any).__onEmit();
  subs.forEach((f) => f());
}
function subscribe(f: () => void) {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
}
function useVersion() {
  return useSyncExternalStore(subscribe, () => VER);
}
class Aborted extends Error {}

function sleep(ms: number) {
  const t = TOKEN;
  if (SPEED === 0) return t === TOKEN ? Promise.resolve() : Promise.reject(new Aborted()); // simulación sin pausas
  return new Promise<void>((res, rej) =>
    setTimeout(() => {
      if (t === TOKEN) res();
      else rej(new Aborted());
    }, ms * SPEED),
  );
}

function ask<T = any>(spec: AskSpec, bot?: () => T): Promise<T> {
  const t = TOKEN;
  return new Promise<T>((resolve, reject) => {
    const auto = spec.auto ?? (spec.who >= 0 && G.players[spec.who].isBot);
    const pr = { ...spec, id: ++PID, auto, show: spec.show ?? !auto, resolve: (v: any) => resolve(v) } as Prompt;
    PROMPT = pr;
    emit();
    if (auto) {
      const delayMs = spec.delay ?? BOT_MS;
      sleep(delayMs)
        .then(() => {
          if (t !== TOKEN) return;
          const v = bot ? bot() : (undefined as any);
          if (PROMPT === pr) PROMPT = null;
          emit();
          resolve(v);
        })
        .catch(reject);
    }
  });
}

/** Respuesta de la interfaz a la consulta pendiente. */
function answer(v: any) {
  const pr = PROMPT;
  if (!pr || pr.auto) return;
  PROMPT = null;
  emit();
  pr.resolve(v);
}

// ---------------------------------------------------------------- utilidades -----------
const rnd = (n: number) => Math.floor(Math.random() * n);
function shuffle<T>(a: T[]): T[] {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) {
    const j = rnd(i + 1);
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}
const P = (id: number) => G.players[id];
const nm = (p: Player) => PARTIES[p.party].short;
const limitOf = (p: Player) => (p.party === "orden" ? BASE_SCANDAL_LIMIT + 1 : BASE_SCANDAL_LIMIT);
const isGov = (p: Player) => G.governor === p.id;
const humans = () => G.players.filter((x) => !x.isBot);
const colorWord = (c: CardColor) => (c === "blue" ? "Azul" : "Roja");
const ownedSectors = (pid: number) => G.owners.map((o, i) => (o === pid ? i : -1)).filter((i) => i >= 0);
const ownsGroup = (pid: number, g: string) => groupIdx(g).every((i) => G.owners[i] === pid);
const countMonopolies = (pid: number) => Object.keys(GROUPS).filter((g) => ownsGroup(pid, g)).length;

function log(text: string, tone = "info") {
  G.log.push({ id: ++G.logId, text, tone, round: G.round });
  if (G.log.length > 400) G.log.shift();
  emit();
}

async function announce(title: string, body: string, tone = "info", ms = 1500) {
  G.banner = { title, body, tone };
  emit();
  await sleep(ms);
  G.banner = null;
  emit();
}

async function notice(p: Player, title: string, body: string) {
  if (p.isBot) return;
  await ask({ kind: "notice", who: p.id, title, body, options: [{ id: "ok", label: "Continuar" }] }, () => "ok");
}

/** Pausa que solo bloquea al primer humano (para que lea resultados importantes). */
async function ackHuman(title: string, body: string) {
  const h = humans()[0];
  if (!h) return;
  await ask({ kind: "notice", who: h.id, title, body, data: { inElection: true }, options: [{ id: "ok", label: "Continuar" }] }, () => "ok");
}

// ---------------------------------------------------------------- efectos básicos ------
function changeVotes(p: Player, n: number, o: { src?: Player; red?: boolean } = {}): number {
  if (n >= 0) {
    p.votes += n;
    return n;
  }
  if (p.immuneRound === G.round) {
    log(`${nm(p)} es inmune a perder votos esta ronda.`);
    return 0;
  }
  if (o.red && o.src && o.src.id !== p.id && p.fueroLeft > 0) {
    log(`Fuero a Denunciantes: el daño de votos rebota contra ${nm(o.src)}.`, "good");
    changeVotes(o.src, n, {});
    return 0;
  }
  const a = Math.min(p.votes, -n);
  p.votes -= a;
  return -a;
}

/** Aplica un cambio de votos / dinero / escándalo y lo registra en una sola línea. */
function fx(p: Player, d: { v?: number; m?: number; s?: number }, o: { src?: Player; red?: boolean; quiet?: boolean; label?: string } = {}) {
  const parts: string[] = [];
  if (d.v) {
    const a = changeVotes(p, d.v, o);
    if (a !== 0) parts.push(`${a > 0 ? "+" : "-"}${Math.abs(a)} Votos`);
  }
  if (d.m) {
    const before = p.money;
    p.money = Math.max(0, p.money + d.m);
    const a = p.money - before;
    if (a !== 0) parts.push(`${a > 0 ? "+" : "-"}$${Math.abs(a)}M`);
  }
  if (d.s) {
    const before = p.scandal;
    p.scandal = Math.max(0, p.scandal + d.s);
    const a = p.scandal - before;
    if (a !== 0) parts.push(`${a > 0 ? "+" : "-"}${Math.abs(a)} Escándalo`);
  }
  if (parts.length && !o.quiet) log(`${o.label ?? nm(p)}: ${parts.join(", ")}.`, (d.v ?? 0) < 0 || (d.s ?? 0) > 0 || (d.m ?? 0) < 0 ? "bad" : "good");
  else emit();
}

function drawFrom(color: CardColor): Card | null {
  if (G.decks[color].length === 0) {
    G.decks[color] = shuffle(G.discards[color]);
    G.discards[color] = [];
  }
  return G.decks[color].pop() ?? null;
}
function giveCard(p: Player, color: CardColor, quiet = false): Card | null {
  const c = drawFrom(color);
  if (!c) return null;
  if (p.hand.length >= MAX_HAND) {
    G.discards[color].push(c);
    log(`${nm(p)} tiene la mano llena: descarta la carta robada.`);
    return null;
  }
  p.hand.push(c);
  if (!quiet) log(`${nm(p)} roba una carta ${colorWord(color)}.`);
  emit();
  return c;
}
function discardCard(c: Card) {
  G.discards[CARD[c.key].color].push(c);
}
function drawDebate(): DebateDef {
  if (G.debateDeck.length === 0) G.debateDeck = shuffle(DEBATES);
  return G.debateDeck.pop()!;
}
function drawCrisis(): CrisisDef {
  if (G.crisisDeck.length === 0) G.crisisDeck = shuffle(CRISES);
  return G.crisisDeck.pop()!;
}

const canAlly = (a: Player, b: Player) => {
  if (a.party === "orden" && b.scandal >= 3) return false;
  if (b.party === "orden" && a.scandal >= 3) return false;
  return true;
};

// ---------------------------------------------------------------- creación ------------
function createGame(cfg: Config): Game {
  const seats: { party: PartyId; name: string; bot: boolean }[] = cfg.seats.map((s) => ({ ...s, bot: cfg.mode === "sim" }));
  if (cfg.mode === "solo") {
    const used = new Set(cfg.seats.map((s) => s.party));
    shuffle(PARTY_IDS.filter((x) => !used.has(x)))
      .slice(0, cfg.bots ?? 3)
      .forEach((pt, i) => seats.push({ party: pt, name: `IA ${i + 1}`, bot: true }));
  }
  const g: Game = {
    mode: cfg.mode,
    players: [],
    round: 1,
    total: cfg.years,
    baseTotal: cfg.years,
    governor: null,
    current: 0,
    turnId: 0,
    owners: Array(BOARD).fill(null),
    decks: { blue: [], red: [] },
    discards: { blue: [], red: [] },
    debateDeck: shuffle(DEBATES),
    crisisDeck: shuffle(CRISES),
    log: [],
    dice: { a: 1, b: 1, rolling: false },
    banner: null,
    landed: null,
    election: null,
    over: false,
    uid: 0,
    logId: 0,
    extra: {},
  };
  for (const c of CARD_LIST) for (let k = 0; k < 2; k++) g.decks[c.color].push({ uid: ++g.uid, key: c.key });
  g.decks.blue = shuffle(g.decks.blue);
  g.decks.red = shuffle(g.decks.red);
  seats.forEach((s, i) => {
    const hand: Card[] = [g.decks.blue.pop()!, g.decks.blue.pop()!, g.decks.red.pop()!, g.decks.red.pop()!];
    g.players.push({
      id: i,
      name: s.name,
      party: s.party,
      isBot: s.bot,
      money: PARTIES[s.party].startMoney,
      votes: 5,
      scandal: 0,
      years: 0,
      pos: 0,
      hand,
      inTribunal: false,
      jailedTurn: -1,
      shield: false,
      fueroLeft: 0,
      immuneRound: -1,
      skipStrategy: false,
      sigiloRound: -1,
      crisisRound: -1,
      tempVotes: 0,
      electionsWon: 0,
      cleanYears: 0,
      debatesWon: 0,
      redPlayed: 0,
      goalsDone: {},
    });
  });
  return g;
}

function startGame(cfg: Config) {
  TOKEN++;
  PROMPT = null;
  G = createGame(cfg);
  emit();
  runGame().catch((e) => {
    if (!(e instanceof Aborted)) console.error(e);
  });
}
function resetGame() {
  TOKEN++;
  PROMPT = null;
  G = null as any;
  emit();
}

// ---------------------------------------------------------------- bucle principal ------
/** Años de cada período de gobierno: hay elecciones generales cada TERM_YEARS años. */
const TERM_YEARS = 4;
/** Límite de seguridad: si pasados estos años nadie cumple su Agenda, se cierra la campaña. */
const MAX_YEARS = 48;
/** Año (de cierre) de las próximas elecciones generales. */
function nextElectionYear(): number {
  return Math.ceil(G.round / TERM_YEARS) * TERM_YEARS;
}

// ---------------------------------------------------------------- agenda de partido -----
interface GoalDef {
  id: string;
  title: string;
  text: string;
  /** [progreso actual, objetivo] */
  progress: (p: Player) => [number, number];
}
const ownedIn = (p: Player, groups: string[]) => TILES.filter((t, i) => t.group && groups.includes(t.group) && G.owners[i] === p.id).length;
const GOAL_MANDATO: GoalDef = { id: "mandato", title: "Ser elegido", text: "Gana una elección general.", progress: (p) => [p.electionsWon, 1] };
const GOAL_LIMPIO: GoalDef = { id: "limpio", title: "Gobierno limpio", text: "Gobierna 2 años cerrando cada uno con Escándalo 2 o menos.", progress: (p) => [p.cleanYears, 2] };
/** Cada partido tiene 3 metas: 2 comunes + 1 propia de su ideología. Hay que cumplirlas TODAS para poder ganar. */
const GOALS: Record<PartyId, GoalDef[]> = {
  alianza: [GOAL_MANDATO, GOAL_LIMPIO, { id: "bienestar", title: "Bienestar para todos", text: "Sé dueño de 2 sectores de Bienestar o Educación (Vivienda Social, Parques, Escuelas, Universidades).", progress: (p) => [ownedIn(p, ["celeste", "magenta"]), 2] }],
  frente: [GOAL_MANDATO, GOAL_LIMPIO, { id: "debates", title: "Voz del pueblo", text: "Gana 2 Debates Nacionales.", progress: (p) => [p.debatesWon, 2] }],
  orden: [GOAL_MANDATO, GOAL_LIMPIO, { id: "orden", title: "Orden y servicios", text: "Sé dueño de 2 sectores de Seguridad o Servicios (Policía, Fuerzas Armadas, Red de Agua, Transporte Público).", progress: (p) => [ownedIn(p, ["verde", "marron"]), 2] }],
  verde: [GOAL_MANDATO, GOAL_LIMPIO, { id: "energia", title: "Transición verde", text: "Sé dueño de 2 sectores de Energía o Medio Ambiente (Red Eléctrica, Energías Renovables, Vivienda Social, Parques).", progress: (p) => [ownedIn(p, ["amarillo", "celeste"]), 2] }],
  libre: [GOAL_MANDATO, GOAL_LIMPIO, { id: "mercado", title: "Dueño del mercado", text: "Sé dueño de 2 sectores de Finanzas o Medios (Banca Central, Comercio Exterior, Prensa y TV, Redes y Telecom).", progress: (p) => [ownedIn(p, ["azul", "rojo"]), 2] }],
  maquinaria: [GOAL_MANDATO, GOAL_LIMPIO, { id: "sombras", title: "Operación en las sombras", text: "Juega 3 cartas Rojas.", progress: (p) => [p.redPlayed, 3] }],
};
const agendaDone = (p: Player) => GOALS[p.party].filter((g) => p.goalsDone[g.id]).length;
const agendaComplete = (p: Player) => agendaDone(p) === GOALS[p.party].length;

/** Marca (de forma permanente) las metas recién cumplidas. */
async function refreshAgendas() {
  for (const p of G.players) {
    for (const g of GOALS[p.party]) {
      if (p.goalsDone[g.id]) continue;
      const [cur, need] = g.progress(p);
      if (cur < need) continue;
      p.goalsDone[g.id] = true;
      log(`META CUMPLIDA: ${nm(p)} cumple «${g.title}» (${agendaDone(p)}/${GOALS[p.party].length}).`, "gold");
      await announce("META DE AGENDA CUMPLIDA", `${PARTIES[p.party].name}: ${g.title} (${agendaDone(p)}/${GOALS[p.party].length})`, "gold", 1300);
    }
  }
}

async function runGame() {
  log("Comienza la campaña. ¡Que gane el mejor gobernante!", "gold");
  await chooseFirstGovernor();
  for (;;) {
    await startOfYear();
    for (let i = 0; i < G.players.length; i++) await playTurn(G.players[i]);
    await endOfYear();
    if (G.round % TERM_YEARS === 0) await holdElections(); // elecciones generales cada 4 años
    await refreshAgendas();
    if (G.round >= G.total) {
      // Fin del plazo: gana quien tenga la Agenda completa (y más Años Gobernados). Si nadie, se prorroga.
      if (G.players.some(agendaComplete) || G.round >= MAX_YEARS) break;
      G.total += TERM_YEARS;
      log(`PRÓRROGA: nadie cumplió su Agenda. La campaña se extiende hasta el Año ${G.total}.`, "gold");
      await announce("PRÓRROGA", `Nadie cumplió su Agenda de partido: la campaña continúa hasta el Año ${G.total}`, "gold", 1800);
    }
    G.round++;
  }
  G.over = true;
  G.current = -1;
  emit();
}

async function chooseFirstGovernor() {
  const n = G.players.length;
  G.dice = { a: 1, b: 0, rolling: true, single: true };
  for (let i = 0; i < 10; i++) {
    G.dice.a = 1 + rnd(n);
    emit();
    await sleep(80);
  }
  const idx = rnd(n);
  G.dice = { a: idx + 1, b: 0, rolling: false, single: true };
  G.governor = idx;
  emit();
  log(`El dado reparte la Banda Presidencial: ${nm(P(idx))} es el Gobernante del Año 1.`, "gold");
  await announce("BANDA PRESIDENCIAL", `El dado cae en ${idx + 1}: ${PARTIES[P(idx).party].name} gobierna el Año 1`, "gold", 1800);
  G.dice = { a: 1, b: 1, rolling: false };
  emit();
}

async function startOfYear() {
  log(`——— AÑO ${G.round} de ${G.total} ———`, "gold");
  for (const p of G.players) {
    const m = countMonopolies(p.id);
    if (m > 0) fx(p, { v: m }, { label: `${nm(p)} (Monopolio de sectores)` });
  }
  const ne = nextElectionYear();
  const sub = ne === G.round ? "elecciones al cierre de este año" : `elecciones al cierre del Año ${ne}`;
  await announce(`AÑO ${G.round} / ${G.total}`, `${G.governor !== null ? `Gobierna ${PARTIES[P(G.governor).party].name}` : "La Banda Presidencial está vacante"} · ${sub}`, "gold", 1300);
}

/** Cierre de cada año: el Gobernante suma 1 Año Gobernado y sufre el desgaste del poder. */
async function endOfYear() {
  G.current = -1;
  const g = G.governor !== null ? P(G.governor) : null;
  let body: string;
  if (g) {
    const wear = g.party === "frente" ? 3 : 2;
    g.years += 1;
    if (g.scandal <= 2) g.cleanYears++;
    const before = g.votes;
    fx(g, { v: -wear }, { label: `${nm(g)} (desgaste del poder)` });
    const lost = before - g.votes;
    body = `${PARTIES[g.party].name} suma +1 Año Gobernado (${g.years})${lost > 0 ? ` y pierde ${lost} Votos por desgaste` : ""}.`;
    log(`FIN DEL AÑO ${G.round}: ${nm(g)} gobernó el año (+1 Año Gobernado, total ${g.years}).`, "gold");
  } else {
    body = "La Banda Presidencial sigue vacante: nadie suma Años Gobernados.";
    log(`FIN DEL AÑO ${G.round}: la Banda Presidencial está vacante, nadie suma Años Gobernados.`, "gold");
  }
  emit();
  await announce(`FIN DEL AÑO ${G.round}`, body, "gold", 1600);
}

// ---------------------------------------------------------------- turnos ---------------
async function playTurn(p: Player) {
  if ((globalThis as any).__onTurn) (globalThis as any).__onTurn();
  G.current = p.id;
  G.turnId++;
  for (const x of G.players) if (x.fueroLeft > 0) x.fueroLeft--;
  emit();
  if (!p.isBot && humans().length > 1) {
    await ask({ kind: "hotseat", who: p.id, title: `Turno de ${PARTIES[p.party].name}`, body: `Pasa el dispositivo a ${p.name}. Nadie más debe ver su mano.`, options: [{ id: "ok", label: "Estoy listo" }] }, () => "ok");
  }
  log(`Turno de ${nm(p)}${isGov(p) ? " (Gobernante)" : ""}.`, "turn");
  let skipMove = false;
  if (p.inTribunal) {
    if (p.money >= 3) {
      p.money -= 3;
      p.scandal = Math.min(p.scandal, 2);
      p.inTribunal = false;
      log(`${nm(p)} paga $3M de fianza y sale del Tribunal (Escándalo baja a ${p.scandal}).`, "info");
    } else {
      p.money += 2;
      skipMove = true;
      log(`${nm(p)} no puede pagar la fianza: pierde el movimiento y cobra $2M.`, "bad");
      await announce("TRIBUNAL", `${nm(p)} no tiene para la fianza. Pierde el movimiento`, "bad", 1000);
    }
    emit();
  }
  if (!skipMove) {
    // Dobles: hasta 2 tiradas extra; el tercer doble seguido no mueve, suma 1 Escándalo y termina el turno.
    let doubles = 0;
    for (;;) {
      await ask({ kind: "roll", who: p.id }, () => "roll");
      const steps = await rollDice();
      const dbl = G.dice.a === G.dice.b;
      log(`${nm(p)} lanza los dados: ${G.dice.a} + ${G.dice.b} = ${steps}${dbl ? " (¡DOBLE!)" : ""}.`);
      if (dbl) doubles++;
      if (dbl && doubles >= MAX_DOUBLES + 1) {
        log(`${nm(p)} saca ${doubles} dobles seguidos: no se mueve, suma 1 Escándalo y pierde el resto del turno.`, "bad");
        await announce("TRES DOBLES SEGUIDOS", `${PARTIES[p.party].name} no se mueve y suma +1 Escándalo. Pasa el turno`, "bad", 1500);
        fx(p, { s: 1 }, { label: `${nm(p)} (tres dobles seguidos)` });
        await checkTribunals();
        emit();
        return;
      }
      await movePlayer(p, steps);
      await landOn(p);
      if (!dbl || p.inTribunal) break;
      await announce("¡DOBLES!", `${PARTIES[p.party].name} lanza otra vez (${doubles}/${MAX_DOUBLES})`, "gold", 1000);
    }
  }
  await checkTribunals();
  await strategyPhase(p);
  emit();
}

/** Tiradas extra por dobles permitidas en un turno (la tercera doble castiga). */
const MAX_DOUBLES = 2;
/** Probabilidad (%) de que una tirada de dos dados salga doble. Natural: 16,7%; aquí media-alta. */
const DOUBLE_CHANCE = 25;

async function rollDice(): Promise<number> {
  G.dice = { a: 1, b: 1, rolling: true };
  for (let i = 0; i < 9; i++) {
    G.dice.a = 1 + rnd(6);
    G.dice.b = 1 + rnd(6);
    emit();
    await sleep(70);
  }
  const a = 1 + rnd(6);
  let b: number;
  if (rnd(100) < DOUBLE_CHANCE) b = a;
  else {
    b = 1 + rnd(5); // uniforme entre los 5 valores distintos de a
    if (b >= a) b++;
  }
  G.dice = { a, b, rolling: false };
  emit();
  await sleep(350);
  return a + b;
}

async function movePlayer(p: Player, steps: number) {
  for (let i = 0; i < steps; i++) {
    p.pos = (p.pos + 1) % BOARD;
    emit();
    await sleep(300);
    if (p.pos === 0) passGo(p);
  }
}

let LAND_SEQ = 0;

function passGo(p: Player) {
  let pay = isGov(p) ? 4 : 3;
  if (isGov(p) && p.party === "alianza") pay += 1;
  p.money += pay;
  log(`${nm(p)} pasa por el Palacio de Gobierno y cobra $${pay}M.`, "good");
  if (p.party === "verde" && p.scandal === 0) fx(p, { v: 2 }, { label: `${nm(p)} (Escándalo 0)` });
  emit();
}

async function landOn(p: Player) {
  const t = TILES[p.pos];
  G.landed = { i: p.pos, id: ++LAND_SEQ, who: p.id };
  emit();
  await sleep(p.isBot ? 1500 : 1100); // tiempo para leer la ficha de la casilla antes de resolverla
  switch (t.type) {
    case "go":
      log(`${nm(p)} cae en el Palacio de Gobierno.`);
      break;
    case "sector":
      await resolveSector(p, p.pos);
      break;
    case "action":
      await resolveAction(p);
      break;
    case "debate":
      await runDebate(p);
      break;
    case "tribunal":
      log(`${nm(p)} visita el Tribunal y Auditoría (sin efecto).`);
      break;
    case "cumbre":
      await runCumbre(p);
      break;
    case "crisis":
      await runCrisisTile(p);
      break;
  }
  await checkTribunals();
  await refreshAgendas();
}

// ---------------------------------------------------------------- tribunal -------------
async function checkTribunals() {
  for (const p of G.players) {
    if (!p.inTribunal && p.scandal >= limitOf(p)) await sendToTribunal(p);
  }
}

async function sendToTribunal(p: Player) {
  p.inTribunal = true;
  p.jailedTurn = G.turnId;
  p.pos = TRIBUNAL_IDX;
  const half = Math.floor(p.votes / 2);
  const lost = -changeVotes(p, -half);
  let extra = "";
  if (G.governor === p.id) {
    G.governor = null;
    extra = " Pierde la Banda Presidencial.";
  }
  emit();
  log(`TRIBUNAL: ${nm(p)} alcanza ${p.scandal} de Escándalo y va directo al Tribunal. Pierde ${lost} Votos.${extra}`, "bad");
  await announce("TRIBUNAL Y AUDITORÍA", `${PARTIES[p.party].name} va a juicio: pierde ${lost} Votos.${extra}`, "bad", 1700);
}

// ---------------------------------------------------------------- sectores -------------
function feeFor(idx: number, payer: Player): number {
  const t = TILES[idx];
  const owner = G.owners[idx];
  let fee = t.fee ?? 0;
  if (owner !== null && ownsGroup(owner, t.group!)) fee *= 2;
  if (payer.party === "libre") fee = Math.floor(fee / 2);
  return fee;
}

function buyVotes(p: Player, idx: number): number {
  const t = TILES[idx];
  let v = t.votes ?? 0;
  if (p.party === "verde" && ["naranja", "magenta", "amarillo"].includes(t.group!)) v += 1;
  return v;
}

function takeSector(p: Player, idx: number, how: string) {
  G.owners[idx] = p.id;
  const t = TILES[idx];
  const v = buyVotes(p, idx);
  fx(p, { v }, { label: `${nm(p)} (${t.name})`, quiet: false });
  log(`${nm(p)} ${how} ${t.name}.`, "gold");
  if (ownsGroup(p.id, t.group!)) log(`¡${nm(p)} logra el Monopolio de ${GROUPS[t.group!].sector}! Tarifa x2 y +1 Voto cada año.`, "gold");
  emit();
}

async function resolveSector(p: Player, idx: number) {
  const t = TILES[idx];
  const owner = G.owners[idx];
  if (owner === null) {
    if (p.money < t.cost!) {
      log(`${nm(p)} no puede pagar ${t.name} ($${t.cost}M).`);
      return;
    }
    const r = await ask(
      {
        kind: "choice",
        who: p.id,
        title: t.name,
        body: `Sector libre (${GROUPS[t.group!].sector}). Cuesta $${t.cost}M, cobra tarifa $${t.fee}M y da +${buyVotes(p, idx)} Votos.`,
        options: [
          { id: "buy", label: `Comprar por $${t.cost}M`, sub: `Quedarías con $${p.money - t.cost!}M`, color: GROUPS[t.group!].color },
          { id: "skip", label: "No comprar", ghost: true },
        ],
      },
      () => (botWantsBuy(p, idx) ? "buy" : "skip"),
    );
    if (r === "buy") {
      p.money -= t.cost!;
      takeSector(p, idx, "compra");
    }
    return;
  }
  if (owner === p.id) {
    log(`${nm(p)} visita su propio sector (${t.name}).`);
    return;
  }
  const own = P(owner);
  const fee = feeFor(idx, p);
  const paid = Math.min(p.money, fee);
  p.money -= paid;
  own.money += paid;
  log(`${nm(p)} paga $${paid}M de tarifa a ${nm(own)} por ${t.name}.`, "bad");
  const short = fee - paid;
  if (short > 0) {
    fx(p, { v: -Math.min(3, short) }, { label: `${nm(p)} (deuda impaga)` });
  }
  emit();
  const mono = ownsGroup(owner, t.group!);
  if (!mono && p.money >= t.cost!) {
    const total = fee + t.cost!;
    const r = await ask(
      {
        kind: "choice",
        who: p.id,
        title: "Compra Hostil",
        body: `${t.name} pertenece a ${PARTIES[own.party].name}. Ya pagaste la tarifa; para quedártelo pagas ${"$"}${t.cost}M más al dueño (total tarifa + costo original = $${total}M).`,
        options: [
          { id: "hostile", label: `Compra hostil: $${t.cost}M`, sub: `Recibes +${buyVotes(p, idx)} Votos`, color: "#dc2626" },
          { id: "no", label: "Solo pagar tarifa", ghost: true },
        ],
      },
      () => (botWantsHostile(p, idx) ? "hostile" : "no"),
    );
    if (r === "hostile") {
      p.money -= t.cost!;
      own.money += t.cost!;
      takeSector(p, idx, `le arrebata a ${nm(own)} (compra hostil)`);
    }
  }
}

// ---------------------------------------------------------------- acción ---------------
async function resolveAction(p: Player) {
  const r = await ask<CardColor>(
    {
      kind: "choice",
      who: p.id,
      title: "Casilla de Acción",
      body: "Roba 1 carta del mazo que prefieras.",
      options: [
        { id: "blue", label: "Carta Azul", sub: "Gestión Transparente", color: "#2563eb" },
        { id: "red", label: "Carta Roja", sub: "Corrupción: poderosa pero suma Escándalo", color: "#dc2626" },
      ],
    },
    () => botActionColor(p),
  );
  const c = giveCard(p, r);
  if (c && !p.isBot) {
    const d = CARD[c.key];
    await notice(p, `Robaste: ${d.name}`, `${d.text}  (Costo $${d.cost}M)`);
  }
}

// ---------------------------------------------------------------- estrategia -----------
function cardCost(p: Player, def: CardDef): number {
  let c = def.cost;
  if (def.color === "blue") {
    if (p.party === "alianza") c = Math.max(1, c - 1);
    if (p.party === "libre" && p.scandal >= 2) c += 1;
  }
  return c;
}

function validTargets(p: Player, def: CardDef): Player[] {
  const others = G.players.filter((x) => x.id !== p.id);
  if (def.key === "pacto") return others.filter((x) => canAlly(p, x));
  if (def.target === "rivalScandal") return others.filter((x) => x.scandal >= 2);
  if (def.target === "rival") return others;
  return [];
}

function nextFreeSector(p: Player): number | null {
  for (let k = 1; k < BOARD; k++) {
    const i = (p.pos + k) % BOARD;
    if (TILES[i].type === "sector" && (G.owners[i] === null || G.owners[i] === p.id)) return i;
  }
  return null;
}

function cardIssue(p: Player, def: CardDef, lastMinute = false): string | null {
  const cost = cardCost(p, def);
  if (p.money < cost) return `Cuesta $${cost}M`;
  if (def.key === "desvio" && !(isGov(p) || ownedSectors(p.id).length >= 2)) return "Requiere ser Gobernante o tener 2 sectores";
  if (def.key === "guerra" && (G.governor === null || G.governor === p.id)) return "No hay otro Gobernante al que atacar";
  if (def.key === "subsidio" && lastMinute) return "No se puede en Última Hora";
  if (def.key === "subsidio" && nextFreeSector(p) === null) return "No hay sector libre o propio";
  if (def.key === "auditoria" && p.shield) return "Ya tienes un escudo activo";
  if ((def.target === "rival" || def.target === "rivalScandal") && validTargets(p, def).length === 0) {
    return def.key === "pacto" ? "Ningún rival acepta alianza contigo" : "Sin objetivo válido";
  }
  return null;
}

async function strategyPhase(p: Player) {
  if (p.skipStrategy) {
    p.skipStrategy = false;
    log(`${nm(p)} sufre un Sabotaje de Campaña: no juega cartas este turno.`, "bad");
    return;
  }
  let played = 0;
  while (played < 2) {
    if (p.jailedTurn === G.turnId) break;
    const a = await ask<{ t: "end" } | { t: "card"; uid: number }>({ kind: "strategy", who: p.id, data: { played } }, () => botStrategy(p));
    if (!a || a.t === "end") break;
    const ok = await playCard(p, a.uid);
    if (ok) played++;
    else if (p.isBot) break;
  }
}

async function playCard(p: Player, uid: number, lastMinute = false): Promise<boolean> {
  const card = p.hand.find((c) => c.uid === uid);
  if (!card) return false;
  const def = CARD[card.key];
  const issue = cardIssue(p, def, lastMinute);
  if (issue) {
    await notice(p, "No puedes jugarla", `${def.name}: ${issue}.`);
    return false;
  }
  const cost = cardCost(p, def);
  const tone = def.color === "blue" ? "#2563eb" : "#dc2626";
  let target: Player | undefined;
  if (def.target === "rival" || def.target === "rivalScandal") {
    const targets = validTargets(p, def);
    const opts: Opt[] = targets.map((t) => ({ id: String(t.id), label: PARTIES[t.party].name, sub: `${t.votes} Votos · $${t.money}M · Escándalo ${t.scandal}`, color: PARTIES[t.party].accent }));
    opts.push({ id: "cancel", label: "Cancelar", ghost: true });
    const r = await ask<string>({ kind: "choice", who: p.id, title: `${def.name} ($${cost}M)`, body: `${def.text}\nElige objetivo:`, options: opts }, () => String(botTarget(p, def, targets).id));
    if (r === "cancel") return false;
    target = P(Number(r));
  } else if (def.target === "governor") {
    target = P(G.governor!);
    if (!p.isBot) {
      const r = await ask<string>({ kind: "choice", who: p.id, title: `${def.name} ($${cost}M)`, body: `${def.text}\nObjetivo: ${PARTIES[target.party].name}`, options: [{ id: "ok", label: "Jugar carta", color: tone }, { id: "cancel", label: "Cancelar", ghost: true }] }, () => "ok");
      if (r === "cancel") return false;
    }
  } else if (!p.isBot) {
    const r = await ask<string>({ kind: "choice", who: p.id, title: `${def.name} ($${cost}M)`, body: def.text, options: [{ id: "ok", label: `Jugar carta · $${cost}M`, color: tone }, { id: "cancel", label: "Cancelar", ghost: true }] }, () => "ok");
    if (r === "cancel") return false;
  }

  // Escándalo de la carta (rojas), sigilo y debilidades
  let scan = def.scandal;
  let hidden = false;
  if (def.color === "red") {
    if (p.party === "maquinaria" && p.sigiloRound !== G.round) {
      const use = await ask<string>(
        {
          kind: "choice",
          who: p.id,
          title: "Modo Sigilo",
          body: `Una vez por ronda puedes ocultar tu identidad en el log y recibir -1 Escándalo (mínimo 1). ¿Activarlo para ${def.name}?`,
          options: [{ id: "y", label: "Activar Sigilo", color: "#7c3aed" }, { id: "n", label: "No", ghost: true }],
        },
        () => (scan >= 2 || p.scandal >= limitOf(p) - 3 ? "y" : "n"),
      );
      if (use === "y") {
        hidden = true;
        p.sigiloRound = G.round;
        scan = Math.max(1, scan - 1);
      }
    }
    if (p.party === "verde") scan += 1;
  }

  p.money -= cost;
  if (def.color === "red") p.redPlayed++;
  p.hand = p.hand.filter((c) => c.uid !== uid);
  discardCard(card);
  const who = hidden ? "Una fuerza oculta" : nm(p);
  log(`${who} juega ${def.name}${target ? ` contra ${nm(target)}` : ""}.`, def.color === "blue" ? "blue" : "red");
  emit();
  await announce(def.color === "blue" ? "CARTA AZUL" : "CARTA ROJA", `${def.name}`, def.color === "blue" ? "info" : "bad", 900);

  // Auditoría Independiente anula cartas rojas dirigidas
  if (def.color === "red" && target && target.shield) {
    target.shield = false;
    log(`Auditoría Independiente de ${nm(target)} anula la carta. El atacante suma +1 Escándalo extra.`, "good");
    fx(p, { s: scan + 1 }, { quiet: hidden });
    await checkTribunals();
    return true;
  }

  const ctx: CardCtx = { p, target, hidden, label: who };
  await applyCard(def.key, ctx);
  if (scan > 0) fx(p, { s: scan }, { quiet: hidden });
  emit();
  await checkTribunals();
  return true;
}

interface CardCtx {
  p: Player;
  target?: Player;
  hidden: boolean;
  label: string;
}

async function applyCard(key: string, c: CardCtx) {
  const { p, target: t } = c;
  const others = G.players.filter((x) => x.id !== p.id);
  switch (key) {
    case "hospital":
      fx(p, { v: 3 + (isGov(p) ? 1 : 0) });
      break;
    case "transparencia":
      fx(p, { s: -2, v: 1 });
      break;
    case "subsidio": {
      fx(p, { v: 2 });
      const idx = nextFreeSector(p);
      if (idx !== null) {
        log(`${nm(p)} avanza gratis hasta ${TILES[idx].name}.`);
        while (p.pos !== idx) {
          p.pos = (p.pos + 1) % BOARD;
          emit();
          await sleep(260);
          if (p.pos === 0) passGo(p);
        }
        await landOn(p);
      }
      break;
    }
    case "becas":
      for (const o of others) fx(o, { v: 1 }, { quiet: true });
      fx(p, { v: 4 + (p.party === "frente" ? 1 : 0) });
      log("Plan Nacional de Becas: todos los demás ganan +1 Voto.", "good");
      break;
    case "auditoria":
      p.shield = true;
      log(`${nm(p)} arma una Auditoría Independiente (anula la próxima carta Roja contra él).`, "good");
      break;
    case "pacto":
      fx(p, { v: 2, m: 1 });
      fx(t!, { v: 2, m: 1 });
      break;
    case "plebiscito":
      await runPlebiscito(p);
      break;
    case "comision": {
      const reds = t!.hand.filter((x) => CARD[x.key].color === "red");
      if (reds.length) {
        const d = reds[rnd(reds.length)];
        t!.hand = t!.hand.filter((x) => x.uid !== d.uid);
        discardCard(d);
        log(`${nm(t!)} descarta ${CARD[d.key].name} por la Comisión de la Verdad.`, "good");
      } else log(`${nm(t!)} no tenía cartas Rojas que descartar.`);
      fx(p, { v: 2 });
      break;
    }
    case "presupuesto":
      fx(p, { v: 3 });
      fx(t!, { v: 2, m: 1 });
      break;
    case "fuero":
      p.fueroLeft = G.players.length;
      log(`${nm(p)} activa Fuero a Denunciantes por 1 ronda.`, "good");
      giveCard(p, "blue");
      break;
    case "desvio":
      fx(p, { m: 5 }, { quiet: c.hidden });
      break;
    case "granja":
      fx(t!, { v: -3 }, { src: p, red: true });
      break;
    case "compra":
      p.tempVotes += 5;
      if (!c.hidden) log(`${nm(p)} acumula +5 Votos temporales para el conteo de las próximas elecciones.`, "bad");
      break;
    case "soborno":
      p.immuneRound = G.round;
      if (!c.hidden) log(`${nm(p)} es inmune a perder votos durante esta ronda.`, "bad");
      break;
    case "espionaje": {
      if (t!.hand.length === 0) {
        log(`${nm(t!)} no tiene cartas que robar.`);
      } else if (p.hand.length >= MAX_HAND) {
        log(`${c.label} no tiene espacio en la mano.`);
      } else {
        const s = t!.hand[rnd(t!.hand.length)];
        t!.hand = t!.hand.filter((x) => x.uid !== s.uid);
        p.hand.push(s);
        log(`${c.label} roba una carta de la mano de ${nm(t!)}.`, "bad");
      }
      break;
    }
    case "chivo": {
      const n = Math.min(2, p.scandal);
      p.scandal -= n;
      t!.scandal += n;
      log(`${c.label} transfiere ${n} ficha(s) de Escándalo a ${nm(t!)}.`, "bad");
      break;
    }
    case "sabotaje":
      t!.skipStrategy = true;
      log(`${nm(t!)} perderá su próxima fase de estrategia.`, "bad");
      break;
    case "extorsion": {
      const canPay = t!.money >= 3;
      const r = await ask<string>(
        {
          kind: "choice",
          who: t!.id,
          title: "Extorsión Parlamentaria",
          body: `${c.label} te extorsiona: pagas $3M o pierdes 3 Votos.`,
          options: [{ id: "pay", label: "Pagar $3M", disabled: !canPay, color: "#d97706" }, { id: "votes", label: "Perder 3 Votos", color: "#dc2626" }],
        },
        () => (canPay && (t!.votes < 6 || t!.money >= 7) ? "pay" : "votes"),
      );
      if (r === "pay" && canPay) {
        fx(t!, { m: -3 });
        fx(p, { m: 3 }, { quiet: c.hidden });
      } else fx(t!, { v: -3 }, { src: p, red: true });
      break;
    }
    case "caballo": {
      if (t!.immuneRound === G.round) {
        log(`${nm(t!)} es inmune a perder votos esta ronda.`);
      } else if (t!.fueroLeft > 0) {
        log(`Fuero a Denunciantes: el robo rebota contra ${nm(p)}.`, "good");
        changeVotes(p, -2);
      } else {
        const a = Math.min(2, t!.votes);
        t!.votes -= a;
        p.votes += a;
        log(`${c.label} roba ${a} Votos a ${nm(t!)}.`, "bad");
      }
      break;
    }
    case "guerra":
      fx(t!, { v: -3 }, { src: p, red: true });
      break;
  }
}

async function runPlebiscito(p: Player) {
  const yes: Player[] = [p];
  let no = 0;
  for (const v of G.players) {
    if (v.id === p.id) continue;
    const r = await ask<string>(
      {
        kind: "choice",
        who: v.id,
        title: "Plebiscito Ciudadano",
        body: `${PARTIES[p.party].name} convoca un plebiscito: ¿apoyas su propuesta?`,
        options: [{ id: "y", label: "SÍ", color: "#16a34a" }, { id: "n", label: "NO", color: "#dc2626" }],
      },
      () => botPlebiscito(v, p),
    );
    if (r === "y") yes.push(v);
    else no++;
    log(`${nm(v)} vota ${r === "y" ? "SÍ" : "NO"} en el plebiscito.`);
  }
  if (yes.length > no) {
    log(`Plebiscito: gana el SÍ (${yes.length} a ${no}).`, "good");
    fx(p, { v: 4 });
    for (const v of yes) if (v.id !== p.id) fx(v, { v: 1 }, { quiet: true });
    log(`Los votantes del SÍ ganan +1 Voto.`, "good");
  } else {
    log(`Plebiscito: gana el NO (${no} a ${yes.length}).`, "bad");
    fx(p, { v: -1 });
  }
}

// ---------------------------------------------------------------- debates --------------
type DebateFx = (c: { w: Player; l: Player }) => Promise<void> | void;

async function drawAny(p: Player) {
  const r = await ask<CardColor>(
    {
      kind: "choice",
      who: p.id,
      title: "Roba una carta",
      body: "¿De qué mazo?",
      options: [{ id: "blue", label: "Carta Azul", color: "#2563eb" }, { id: "red", label: "Carta Roja", color: "#dc2626" }],
    },
    () => botActionColor(p),
  );
  giveCard(p, r);
}

const DEBATE_FX: Record<string, [DebateFx, DebateFx]> = {
  reforma: [
    ({ w }) => {
      fx(w, { v: 3 });
      if (G.governor !== null) fx(P(G.governor), { m: 2 }, { label: `${nm(P(G.governor))} (Gobernante)` });
    },
    ({ w }) => fx(w, { v: 3, m: 3 }),
  ],
  energia: [({ w }) => fx(w, { v: 3 }), ({ w }) => fx(w, { v: 2, s: -1 })],
  seguridad: [
    async ({ w }) => {
      fx(w, { v: 2 });
      await drawAny(w);
    },
    ({ w }) => fx(w, { v: 4 }),
  ],
  huelga: [
    ({ w }) => fx(w, { v: 3, m: -2 }),
    ({ w }) => {
      fx(w, { v: 3 });
      if (G.governor !== null) fx(P(G.governor), { v: -2 }, { label: `${nm(P(G.governor))} (Gobernante)` });
    },
  ],
  rescate: [
    ({ w }) => fx(w, { m: 4, s: 1 }),
    ({ w }) => {
      fx(w, { v: 4 });
      for (const x of G.players) fx(x, { m: -1 }, { quiet: true });
      log("Rescate Bancario: todos pierden $1M.", "bad");
    },
  ],
  ia: [
    ({ w }) => fx(w, { v: 3 }),
    ({ w }) => {
      fx(w, { v: 2 });
      giveCard(w, "blue");
      giveCard(w, "blue");
    },
  ],
  sustancias: [({ w }) => fx(w, { m: 4, s: 1 }), ({ w }) => fx(w, { v: 3, s: -1 })],
  migratoria: [({ w }) => fx(w, { v: 2, m: 2 }), ({ w }) => fx(w, { v: 3 })],
  semana4: [({ w }) => fx(w, { v: 4, m: -1 }), ({ w }) => fx(w, { v: 2, m: 3 })],
  soberania: [
    ({ w, l }) => {
      fx(w, { v: 2 });
      const reds = l.hand.filter((x) => CARD[x.key].color === "red");
      if (reds.length) {
        const d = reds[rnd(reds.length)];
        l.hand = l.hand.filter((x) => x.uid !== d.uid);
        discardCard(d);
        log(`${nm(l)} descarta ${CARD[d.key].name}.`, "bad");
      }
    },
    ({ w }) => {
      fx(w, { v: 3 });
      giveCard(w, "red");
    },
  ],
};

async function runDebate(p: Player) {
  const d = drawDebate();
  await announce("DEBATE NACIONAL", d.title, "info", 1100);
  const others = G.players.filter((x) => x.id !== p.id);
  const rivalId = await ask<string>(
    {
      kind: "choice",
      who: p.id,
      title: `Debate: ${d.title}`,
      body: "Elige a tu rival de debate.",
      options: others.map((o) => ({ id: String(o.id), label: PARTIES[o.party].name, sub: `${o.votes} Votos · Escándalo ${o.scandal}`, color: PARTIES[o.party].accent })),
    },
    () => String(botDebateRival(p).id),
  );
  const rival = P(Number(rivalId));
  const post = await ask<"A" | "B">(
    {
      kind: "choice",
      who: p.id,
      title: `Debate: ${d.title}`,
      body: `Elige tu postura. ${PARTIES[rival.party].short} defenderá la contraria.`,
      options: [{ id: "A", label: `Postura A · ${d.a.name}`, sub: `${d.a.stance}\nBeneficio: ${d.a.text}` }, { id: "B", label: `Postura B · ${d.b.name}`, sub: `${d.b.stance}\nBeneficio: ${d.b.text}` }],
    },
    () => (d.a.val >= d.b.val ? "A" : "B"),
  );
  const sides = [
    { pid: p.id, post },
    { pid: rival.id, post: post === "A" ? "B" : "A" },
  ] as { pid: number; post: "A" | "B" }[];
  log(`Debate «${d.title}»: ${nm(p)} defiende «${(post === "A" ? d.a : d.b).name}» vs ${nm(rival)} que defiende «${(post === "A" ? d.b : d.a).name}».`, "gold");
  const voters = G.players.filter((x) => x.id !== p.id && x.id !== rival.id);
  const humanVoter = voters.some((v) => !v.isBot);
  const picked = (await ask<Record<number, number>>({ kind: "debateVote", who: -1, auto: !humanVoter, show: true, delay: 1700, data: { d, sides, voters: voters.map((v) => v.id), seconds: 30 } }, () => ({}))) ?? {};
  const tally = [0, 0];
  for (const v of voters) {
    const vote = picked[v.id] ?? botDebateVote(v, sides);
    tally[vote]++;
    log(`${nm(v)} vota por ${nm(P(sides[vote].pid))}.`);
  }
  if (voters.length === 0) {
    for (let i = 0; i < 3; i++) {
      const w0 = P(sides[0].pid).votes + 1;
      const w1 = P(sides[1].pid).votes + 1;
      tally[Math.random() < w0 / (w0 + w1) ? 0 : 1]++;
    }
    log("Con solo dos partidos, la Opinión Pública (3 votos) decide el debate.");
  }
  if (G.owners[PRENSA_IDX] !== null) {
    const si = sides.findIndex((s) => s.pid === G.owners[PRENSA_IDX]);
    if (si >= 0) {
      tally[si]++;
      log(`Prensa y TV aporta +1 voto a ${nm(P(sides[si].pid))}.`);
    }
  }
  if (d.social) {
    sides.forEach((s, i) => {
      if (P(s.pid).party === "alianza") {
        tally[i]--;
        log("Alianza del Progreso sufre -1 voto en un debate de corte social/sindical.");
      }
    });
  }
  let wi = 0;
  if (tally[1] > tally[0]) wi = 1;
  else if (tally[1] === tally[0]) wi = P(sides[1].pid).votes > P(sides[0].pid).votes ? 1 : 0;
  const w = P(sides[wi].pid);
  const l = P(sides[1 - wi].pid);
  w.debatesWon++;
  log(`Resultado del debate: ${tally[0]} a ${tally[1]}. Gana ${nm(w)}.`, "gold");
  await announce("DEBATE: RESULTADO", `Gana ${PARTIES[w.party].name} (${Math.max(...tally)}-${Math.min(...tally)})`, "gold", 1400);
  fx(w, { v: 3 + (w.party === "frente" ? 1 : 0) }, { label: `${nm(w)} (ganador)` });
  fx(l, { v: -1 }, { label: `${nm(l)} (perdedor)` });
  const idx = sides[wi].post === "A" ? 0 : 1;
  log(`Efecto de la postura «${(idx === 0 ? d.a : d.b).name}»: ${idx === 0 ? d.a.text : d.b.text}`, "gold");
  await DEBATE_FX[d.key][idx]({ w, l });
  emit();
}

// ---------------------------------------------------------------- crisis ---------------
type CrisisFx = (c: { g: Player }) => Promise<void> | void;
const byVotes = () => [...G.players].sort((a, b) => b.votes - a.votes);
const CRISIS_FX: Record<string, [CrisisFx, CrisisFx]> = {
  gabinete: [({ g }) => fx(g, { v: -3, s: -1 }), ({ g }) => fx(g, { m: 2, s: 2 })],
  apagon: [
    ({ g }) => fx(g, { m: -4 }),
    ({ g }) => {
      fx(g, { v: -2 });
      const second = byVotes()[1];
      if (second) fx(second, { v: -1 });
    },
  ],
  paro: [
    ({ g }) => fx(g, { m: -3 }),
    ({ g }) => {
      fx(g, { v: -3 });
      for (const x of G.players) if (x.id !== g.id) fx(x, { v: 1 }, { quiet: true });
      log("La oposición gana +1 Voto cada uno.", "info");
    },
  ],
  fuga: [
    ({ g }) => {
      for (const x of G.players) fx(x, { m: -2 }, { quiet: true });
      log("Fuga de Capitales: todos pierden $2M.", "bad");
      fx(g, { v: -2 });
    },
    ({ g }) => fx(g, { v: -4 }),
  ],
  brote: [
    ({ g }) => fx(g, { m: -3, v: 2 }),
    ({ g }) => {
      fx(g, { m: 2 });
      if (Math.random() < 0.5) {
        log("El brote se complica (50%)…", "bad");
        fx(g, { v: -4 });
      } else log("El brote se controla (50%): sin pérdida de votos.", "good");
    },
  ],
  espionajeint: [
    ({ g }) => {
      fx(g, { m: 2 });
      const min = Math.min(...G.players.map((x) => x.votes));
      const lasts = G.players.filter((x) => x.votes === min);
      fx(lasts[rnd(lasts.length)], { v: 2 }, { label: `${nm(lasts[0])} (último lugar)` });
    },
    ({ g }) => fx(g, { s: 2 }),
  ],
};

async function runCrisisTile(p: Player) {
  if (G.governor === null) {
    log(`${nm(p)} cae en Crisis Nacional, pero no hay Gobernante: la crisis se disipa.`);
    return;
  }
  const gov = P(G.governor);
  const c = drawCrisis();
  log(`CRISIS NACIONAL: ${c.title}. Debe resolverla ${nm(gov)}.`, "bad");
  await announce("CRISIS NACIONAL", `${c.title} · golpea a ${PARTIES[gov.party].name}`, "bad", 1500);
  const opts: Opt[] = [
    { id: "A", label: "Opción A", sub: c.a.text, color: "#7c3aed" },
    { id: "B", label: "Opción B", sub: c.b.text, color: "#7c3aed" },
  ];
  if (gov.party === "orden" && gov.crisisRound !== G.round) opts.push({ id: "ignore", label: "Ignorar la crisis", sub: "Pasiva de Orden y Tradición (1 por ronda)", color: "#94a3b8" });
  const r = await ask<string>({ kind: "choice", who: gov.id, title: `Crisis: ${c.title}`, body: "Como Gobernante debes resolverla. Elige una opción.", options: opts }, () => botCrisis(gov, c, opts.length > 2));
  if (r === "ignore") {
    gov.crisisRound = G.round;
    log(`${nm(gov)} ignora la crisis gracias a su pasiva.`, "good");
    return;
  }
  log(`${nm(gov)} elige la opción ${r}: ${r === "A" ? c.a.text : c.b.text}`, "bad");
  await CRISIS_FX[c.key][r === "A" ? 0 : 1]({ g: gov });
}

// ---------------------------------------------------------------- cumbre ---------------
interface TradeOffer {
  partner: number;
  giveMoney: number;
  giveCards: number[];
  askMoney: number;
  askCards: number;
}

async function runCumbre(p: Player) {
  if (p.scandal > 0) fx(p, { s: -1 }, { label: `${nm(p)} (Cumbre de Coaliciones)` });
  else log(`${nm(p)} asiste a la Cumbre de Coaliciones (sin Escándalo que limpiar).`);
  if (p.isBot) return;
  const partners = G.players.filter((x) => x.id !== p.id && canAlly(p, x));
  if (partners.length === 0) {
    await notice(p, "Cumbre de Coaliciones", "Ningún partido acepta negociar contigo por las alianzas bloqueadas (Orden y Tradición).");
    return;
  }
  const offer = await ask<TradeOffer | null>({ kind: "trade", who: p.id, data: { partners: partners.map((x) => x.id) } }, () => null);
  if (!offer) return;
  const q = P(offer.partner);
  const giveCards = p.hand.filter((c) => offer.giveCards.includes(c.uid));
  const summary = `${PARTIES[p.party].name} te propone:\nTe da: $${offer.giveMoney}M${giveCards.length ? " + " + giveCards.map((c) => CARD[c.key].name).join(", ") : ""}\nA cambio de: $${offer.askMoney}M${offer.askCards ? ` + ${offer.askCards} carta(s) al azar de tu mano` : ""}.`;
  let ok: boolean;
  if (q.isBot) ok = botAcceptsTrade(q, p, offer, giveCards);
  else ok = (await ask<string>({ kind: "choice", who: q.id, title: "Propuesta de Negociación", body: summary, options: [{ id: "y", label: "Aceptar", color: "#16a34a" }, { id: "n", label: "Rechazar", color: "#dc2626" }] }, () => "n")) === "y";
  if (!ok) {
    log(`${nm(q)} rechaza la propuesta de ${nm(p)}.`);
    await notice(p, "Propuesta rechazada", `${PARTIES[q.party].name} rechazó la negociación.`);
    return;
  }
  const take: Card[] = shuffle(q.hand).slice(0, offer.askCards);
  const valid = p.money >= offer.giveMoney && q.money >= offer.askMoney && p.hand.length - giveCards.length + take.length <= MAX_HAND && q.hand.length - take.length + giveCards.length <= MAX_HAND;
  if (!valid) {
    log("La negociación no pudo concretarse (dinero o mano insuficiente).", "bad");
    await notice(p, "Negociación fallida", "No hay dinero suficiente o la mano quedaría por encima del máximo de 6.");
    return;
  }
  p.money += offer.askMoney - offer.giveMoney;
  q.money += offer.giveMoney - offer.askMoney;
  p.hand = p.hand.filter((c) => !giveCards.includes(c)).concat(take);
  q.hand = q.hand.filter((c) => !take.includes(c)).concat(giveCards);
  log(`Alianza cerrada: ${nm(p)} y ${nm(q)} intercambian dinero/cartas.`, "gold");
  emit();
}

// ---------------------------------------------------------------- elecciones -----------
function rotateFrom(start: number): Player[] {
  const n = G.players.length;
  return Array.from({ length: n }, (_, i) => G.players[(start + i) % n]);
}

async function holdElections() {
  G.current = -1;
  const el: ElectionState = { stage: "wear", msg: "", counts: {}, shown: {}, winner: null };
  G.election = el;
  emit();
  await sleep(400);
  // 1. Fin del período
  el.msg = `Fin del período de gobierno (Años ${G.round - TERM_YEARS + 1} a ${G.round}): el país va a las urnas.`;
  log(`——— ELECCIONES GENERALES (Año ${G.round}) ———`, "gold");
  emit();
  await sleep(1100);
  // 2. Última Hora
  el.stage = "lastminute";
  el.msg = "Última Hora: cada partido puede jugar 1 carta de su mano antes del conteo.";
  emit();
  for (const p of rotateFrom(G.governor ?? 0)) {
    const playable = p.hand.filter((c) => !cardIssue(p, CARD[c.key], true));
    if (playable.length === 0) continue;
    const opts: Opt[] = playable.map((c) => {
      const d = CARD[c.key];
      return { id: String(c.uid), label: d.name, sub: `$${cardCost(p, d)}M · ${d.text}`, color: d.color === "blue" ? "#2563eb" : "#dc2626" };
    });
    opts.push({ id: "pass", label: "Pasar", ghost: true });
    const r = await ask<string>({ kind: "choice", who: p.id, title: "Última Hora", body: `${PARTIES[p.party].name}: ¿juegas una carta antes del conteo? (Votos ${p.votes}${p.tempVotes ? ` + ${p.tempVotes} temporales` : ""})`, options: opts }, () => botLastMinute(p));
    if (r !== "pass") {
      let ok = await playCard(p, Number(r), true);
      if (!ok && !p.isBot) {
        // vuelve a ofrecer una vez
        const r2 = await ask<string>({ kind: "choice", who: p.id, title: "Última Hora", body: "No se jugó la carta. ¿Quieres intentar otra?", options: opts }, () => "pass");
        if (r2 !== "pass") ok = await playCard(p, Number(r2), true);
      }
    }
  }
  // 3. Conteo animado
  el.stage = "count";
  el.msg = "Escrutinio de las urnas…";
  for (const p of G.players) {
    el.counts[p.id] = p.votes + p.tempVotes;
    el.shown[p.id] = 0;
  }
  emit();
  await sleep(500);
  const max = Math.max(...Object.values(el.counts));
  const step = Math.max(1, Math.ceil(max / 24));
  for (let s = 0; s < max; s += step) {
    for (const p of G.players) el.shown[p.id] = Math.min(el.counts[p.id], (el.shown[p.id] ?? 0) + step);
    emit();
    await sleep(140);
  }
  for (const p of G.players) el.shown[p.id] = el.counts[p.id];
  emit();
  await sleep(500);
  // 4. Proclamación
  const ranking = [...G.players].sort((a, b) => el.counts[b.id] - el.counts[a.id] || a.scandal - b.scandal || b.votes - a.votes || b.money - a.money || a.id - b.id);
  const win = ranking[0];
  G.governor = win.id;
  win.electionsWon++;
  el.winner = win.id;
  el.stage = "result";
  el.msg = `${PARTIES[win.party].name} gana las elecciones con ${el.counts[win.id]} votos y recibe la Banda Presidencial: gobernará los Años ${G.round + 1} a ${G.round + TERM_YEARS}.`;
  log(`ELECCIONES: ${nm(win)} gana con ${el.counts[win.id]} votos y gobernará el próximo período.`, "gold");
  for (const p of G.players) {
    p.tempVotes = 0;
    if (p.party === "maquinaria" && p.id !== win.id) fx(p, { v: -1 }, { label: `${nm(p)} (no gana la presidencia)` });
  }
  emit();
  await sleep(600);
  await ackHuman(`Año ${G.round}: ¡${PARTIES[win.party].name}!`, el.msg);
  G.election = null;
  emit();
}

// ---------------------------------------------------------------- resultados -----------
function standings(): Player[] {
  return [...G.players].sort((a, b) => Number(agendaComplete(b)) - Number(agendaComplete(a)) || b.years - a.years || a.scandal - b.scandal || b.votes - a.votes || b.money - a.money || a.id - b.id);
}
