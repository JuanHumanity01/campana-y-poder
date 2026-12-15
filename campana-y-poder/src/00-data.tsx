// =====================================================================================
//  CAMPAÑA Y PODER · datos del juego (partidos, tablero, cartas, debates, crisis)
// =====================================================================================
declare const ReactDOM: typeof import("react-dom/client");
const { useState, useEffect, useRef, useMemo, useSyncExternalStore } = React;

type PartyId = "alianza" | "frente" | "orden" | "verde" | "libre" | "maquinaria";
type CardColor = "blue" | "red";

interface PartyDef {
  id: PartyId;
  name: string;
  short: string;
  color: string; // color oficial del partido
  accent: string; // versión legible sobre fondo oscuro
  ideology: number; // 0 izquierda … 10 derecha (para el voto de los bots)
  startMoney: number;
  passive: string[];
  weak: string[];
  slogan: string;
}

const PARTIES: Record<PartyId, PartyDef> = {
  alianza: {
    id: "alianza",
    name: "Alianza del Progreso",
    short: "Alianza",
    color: "#2563eb",
    accent: "#60a5fa",
    ideology: 4,
    startMoney: 10,
    passive: ["Cartas Azules cuestan -$1M (mínimo $1M).", "Cobra +$1M extra al pasar por Salida siendo Gobernante."],
    weak: ["Recibe -1 voto automático en el conteo de Debates de corte social/sindical."],
    slogan: "Avanzar con todos.",
  },
  frente: {
    id: "frente",
    name: "Frente Popular Unido",
    short: "Frente Popular",
    color: "#dc2626",
    accent: "#f87171",
    ideology: 1,
    startMoney: 10,
    passive: ["+1 Voto extra al ganar Debates o al jugar cartas que otorgan votos a todos."],
    weak: ["Pierde -3 Votos por desgaste anual cuando es Gobernante (en lugar de -2)."],
    slogan: "El pueblo manda.",
  },
  orden: {
    id: "orden",
    name: "Orden y Tradición",
    short: "Orden y Tradición",
    color: "#1e293b",
    accent: "#94a3b8",
    ideology: 9,
    startMoney: 10,
    passive: ["Su límite de Escándalo para ir al Tribunal sube a 6.", "Puede ignorar el efecto de 1 Crisis Nacional por ronda."],
    weak: ["No puede negociar ni aceptar alianzas con jugadores que tengan 3 o más fichas de Escándalo."],
    slogan: "Firmeza y orden.",
  },
  verde: {
    id: "verde",
    name: "Movimiento Futuro Verde",
    short: "Futuro Verde",
    color: "#16a34a",
    accent: "#4ade80",
    ideology: 3,
    startMoney: 8,
    passive: ["Gana +2 Votos al pasar por Salida si tiene 0 Escándalo.", "+1 Voto extra al comprar sectores de Salud, Educación o Energía."],
    weak: ["Empieza con $8M (en vez de $10M).", "Recibe +1 Escándalo adicional cada vez que juega una carta Roja."],
    slogan: "Un país que respira.",
  },
  libre: {
    id: "libre",
    name: "Coalición Libre Mercado",
    short: "Libre Mercado",
    color: "#d97706",
    accent: "#fbbf24",
    ideology: 10,
    startMoney: 13,
    passive: ["Empieza con $13M.", "Paga la mitad de la tarifa (redondeado hacia abajo) al caer en sectores rivales."],
    weak: ["Sus cartas Azules cuestan +$1M adicional si tiene 2 o más fichas de Escándalo."],
    slogan: "Menos Estado, más futuro.",
  },
  maquinaria: {
    id: "maquinaria",
    name: "Maquinaria Pragmática",
    short: "Maquinaria",
    color: "#7c3aed",
    accent: "#c4b5fd",
    ideology: 6,
    startMoney: 10,
    passive: ["Una vez por ronda, al jugar una carta Roja, puede activar el modo Sigilo: oculta su identidad en el log y recibe -1 Escándalo (mínimo 1)."],
    weak: ["Pierde -1 Voto en cada elección general si no gana la presidencia."],
    slogan: "Lo que funciona, funciona.",
  },
};
const PARTY_IDS: PartyId[] = ["alianza", "frente", "orden", "verde", "libre", "maquinaria"];

// ---------------------------------------------------------------- tablero --------------
type TileType = "go" | "sector" | "action" | "debate" | "tribunal" | "cumbre" | "crisis";

interface GroupDef {
  id: string;
  name: string;
  sector: string;
  color: string;
  icon: string;
}
const GROUPS: Record<string, GroupDef> = {
  marron: { id: "marron", name: "Marrón", sector: "Servicios", color: "#a16207", icon: "g_servicios" },
  celeste: { id: "celeste", name: "Celeste", sector: "Bienestar", color: "#38bdf8", icon: "g_bienestar" },
  magenta: { id: "magenta", name: "Magenta", sector: "Educación", color: "#d946ef", icon: "g_educacion" },
  naranja: { id: "naranja", name: "Naranja", sector: "Salud", color: "#f97316", icon: "g_salud" },
  rojo: { id: "rojo", name: "Rojo", sector: "Medios", color: "#ef4444", icon: "g_medios" },
  amarillo: { id: "amarillo", name: "Amarillo", sector: "Energía", color: "#facc15", icon: "g_energia" },
  verde: { id: "verde", name: "Verde", sector: "Seguridad", color: "#22c55e", icon: "g_seguridad" },
  azul: { id: "azul", name: "Azul Marino", sector: "Finanzas", color: "#3b5bdb", icon: "g_finanzas" },
};

interface Tile {
  n: number; // número de casilla (1-40)
  type: TileType;
  name: string;
  group?: string;
  cost?: number;
  fee?: number;
  votes?: number;
  note?: string;
}

const TILES: Tile[] = [
  { n: 1, type: "go", name: "Palacio de Gobierno", note: "Salida. Al pasar o caer cobras $3M ($4M si eres Gobernante)." },
  { n: 2, type: "sector", name: "Red de Agua", group: "marron", cost: 2, fee: 1, votes: 1 },
  { n: 3, type: "action", name: "Casilla de Acción", note: "Roba 1 carta Azul o 1 carta Roja." },
  { n: 4, type: "sector", name: "Transporte Público", group: "marron", cost: 2, fee: 1, votes: 1 },
  { n: 5, type: "debate", name: "Debate Nacional", note: "Debate con otro jugador; los demás votan." },
  { n: 6, type: "sector", name: "Carreteras y Puentes", group: "marron", cost: 2, fee: 1, votes: 1 },
  { n: 7, type: "sector", name: "Vivienda Social", group: "celeste", cost: 3, fee: 1, votes: 1 },
  { n: 8, type: "sector", name: "Parques y Urbanismo", group: "celeste", cost: 3, fee: 1, votes: 1 },
  { n: 9, type: "action", name: "Casilla de Acción", note: "Roba 1 carta Azul o 1 carta Roja." },
  { n: 10, type: "sector", name: "Escuelas Públicas", group: "magenta", cost: 3, fee: 2, votes: 1 },
  { n: 11, type: "tribunal", name: "Tribunal y Auditoría", note: "De visita no pasa nada. Con Escándalo máximo vas directo aquí." },
  { n: 12, type: "sector", name: "Universidades", group: "magenta", cost: 4, fee: 2, votes: 2 },
  { n: 13, type: "debate", name: "Debate Nacional", note: "Debate con otro jugador; los demás votan." },
  { n: 14, type: "sector", name: "Hospitales Generales", group: "naranja", cost: 4, fee: 2, votes: 2 },
  { n: 15, type: "action", name: "Casilla de Acción", note: "Roba 1 carta Azul o 1 carta Roja." },
  { n: 16, type: "sector", name: "Clínicas Rurales", group: "naranja", cost: 3, fee: 2, votes: 1 },
  { n: 17, type: "sector", name: "Industria Farmacéutica", group: "naranja", cost: 4, fee: 2, votes: 2 },
  { n: 18, type: "action", name: "Casilla de Acción", note: "Roba 1 carta Azul o 1 carta Roja." },
  { n: 19, type: "debate", name: "Debate Nacional", note: "Debate con otro jugador; los demás votan." },
  { n: 20, type: "sector", name: "Radio y Periódicos", group: "rojo", cost: 4, fee: 2, votes: 1 },
  { n: 21, type: "cumbre", name: "Cumbre de Coaliciones", note: "Limpia 1 Escándalo y negocia dinero o cartas con otro jugador." },
  { n: 22, type: "sector", name: "Prensa y TV", group: "rojo", cost: 5, fee: 2, votes: 2, note: "Su dueño obtiene +1 voto en los Debates que dispute." },
  { n: 23, type: "sector", name: "Redes y Telecom", group: "rojo", cost: 5, fee: 2, votes: 2 },
  { n: 24, type: "debate", name: "Debate Nacional", note: "Debate con otro jugador; los demás votan." },
  { n: 25, type: "sector", name: "Red Eléctrica", group: "amarillo", cost: 5, fee: 3, votes: 2 },
  { n: 26, type: "action", name: "Casilla de Acción", note: "Roba 1 carta Azul o 1 carta Roja." },
  { n: 27, type: "sector", name: "Energías Renovables", group: "amarillo", cost: 5, fee: 3, votes: 2 },
  { n: 28, type: "sector", name: "Gas y Combustibles", group: "amarillo", cost: 5, fee: 3, votes: 2 },
  { n: 29, type: "action", name: "Casilla de Acción", note: "Roba 1 carta Azul o 1 carta Roja." },
  { n: 30, type: "sector", name: "Bomberos y Emergencias", group: "verde", cost: 6, fee: 3, votes: 2 },
  { n: 31, type: "crisis", name: "Crisis Nacional", note: "El Gobernante actual resuelve una Crisis Nacional." },
  { n: 32, type: "sector", name: "Policía y Orden", group: "verde", cost: 6, fee: 3, votes: 2 },
  { n: 33, type: "sector", name: "Fuerzas Armadas", group: "verde", cost: 6, fee: 3, votes: 2 },
  { n: 34, type: "debate", name: "Debate Nacional", note: "Debate con otro jugador; los demás votan." },
  { n: 35, type: "action", name: "Casilla de Acción", note: "Roba 1 carta Azul o 1 carta Roja." },
  { n: 36, type: "sector", name: "Bolsa de Valores", group: "azul", cost: 8, fee: 4, votes: 3 },
  { n: 37, type: "sector", name: "Banca Central", group: "azul", cost: 7, fee: 4, votes: 3 },
  { n: 38, type: "cumbre", name: "Cumbre de Coaliciones", note: "Limpia 1 Escándalo y negocia dinero o cartas con otro jugador." },
  { n: 39, type: "sector", name: "Comercio Exterior", group: "azul", cost: 8, fee: 4, votes: 3 },
  { n: 40, type: "action", name: "Casilla de Acción", note: "Roba 1 carta Azul o 1 carta Roja." },
];
/** Una historia breve por casilla (índice 0-39), mostrada al caer en ella. */
const LORE: string[] = [
  "Sede histórica del poder. Cada campaña empieza, y cada Gobernante rinde cuentas, bajo sus balcones.",
  "El acueducto que llevó agua potable a los barrios del sur. Quien lo controla, controla la gratitud de miles de hogares.",
  "Un sobre sellado llega a tu despacho: puede ser un favor político o un escándalo esperando estallar.",
  "Las guaguas y el metro mueven a la ciudad cada mañana. Un retraso se vuelve titular, y el titular, votos perdidos.",
  "Luces, cámaras y un atril. El país entero escucha: una buena frase vale más que mil promesas.",
  "Cada puente inaugurado conecta un pueblo con el país… y a su gobernante con la próxima foto de campaña.",
  "Los edificios del programa «Techo Digno» cambiaron el horizonte de la periferia. Cada llave entregada es un voto agradecido.",
  "El antiguo basurero ahora es parque. Las familias del domingo recuerdan quién cortó la cinta.",
  "Un mensajero espera en la puerta con una carpeta sin sello. Las mejores jugadas empiezan en secreto.",
  "Pupitres, tiza y maestros con vocación. Una inversión que rinde frutos en la próxima generación de votantes.",
  "Los jueces no olvidan. Muchos gobernantes cruzaron estas puertas como poderosos y salieron como expedientes.",
  "Aulas donde se forjan los líderes de mañana y los críticos de hoy. Aquí nacen casi todas las ideas del país.",
  "El estudio ya está lleno. Tu rival afina su discurso y tú tus datos: que gane el mejor argumento.",
  "Pasillos llenos y médicos incansables. La salud pública es la promesa más repetida y la más vigilada.",
  "Una llamada a medianoche, un maletín, una oportunidad. En política, nada llega gratis.",
  "Una sola clínica en la montaña cambió el voto de toda una comarca. Los médicos rurales no salen en televisión, pero votan.",
  "Laboratorios que fabrican las medicinas del país. Poderosos aliados… o poderosos adversarios.",
  "Los pasillos del Congreso guardan favores y facturas. Hoy te toca cobrar uno… o pagarlo.",
  "Segundo canal, otra audiencia. El micrófono no perdona los titubeos: cada silencio cuenta como un voto menos.",
  "Voces de la radio de la mañana y editoriales que llegan a cada colmado. La opinión pública se cocina aquí a fuego lento.",
  "Café, mapas y pactos a media voz. Aquí se negocian coaliciones y se lavan —un poco— las reputaciones.",
  "El noticiero de las ocho decide quién es héroe y quién villano. Su dueño nunca duerme sin mirar las encuestas.",
  "Torres, fibra óptica y tendencias. Un rumor viaja más rápido que un desmentido.",
  "Segunda ronda de micrófonos abiertos. El público ya eligió bando; falta ver si el moderador también.",
  "Cuando la luz se va, la paciencia también. Los apagones han derribado más gobiernos que los discursos.",
  "Un mensajero deja un sobre sin remitente. Abrirlo puede cambiarlo todo.",
  "Parques solares y eólicos prometen un futuro limpio… y una cinta de inauguración muy fotogénica.",
  "Un camión cisterna detenido paraliza una ciudad. Quien controla el combustible controla los nervios del país.",
  "Una llamada anónima, un archivo filtrado, una oportunidad. Aquí la fortuna no avisa.",
  "Sirenas a medianoche y héroes sin partido. Cuando el país arde, nadie pregunta por quién votó el bombero.",
  "Suenan las alarmas del Palacio. Quien lleva la Banda Presidencial debe dar la cara, caiga quien caiga.",
  "Patrullas, cuarteles y la promesa de calles seguras. La mano firme gana votos… hasta que se pasa de firme.",
  "Desfiles, uniformes y mucho respeto. Un aliado leal al que nadie se atreve a dejar de saludar.",
  "La noche antes del cierre de campaña, los candidatos se juegan el todo por el todo ante las cámaras.",
  "En el pasillo del Congreso alguien susurra tu nombre. ¿Aliado o trampa?",
  "Pantallas verdes y rojas que valen más que mil discursos. Un rumor puede hundir o salvar una coalición en una sola sesión.",
  "Aquí se decide el precio del dinero. Sus decisiones se sienten en cada bolsillo del país.",
  "Segunda ronda de pactos en el salón de espejos. Todos sonríen; nadie dice lo que piensa.",
  "Puertos, aranceles y contenedores. Quien domina la aduana domina las ganancias de la nación.",
  "Último giro antes de volver al Palacio. Quien llega con las cartas correctas llega con ventaja.",
];
const SIDE = 10; // casillas por lado: el tablero es un anillo de 4 lados (esquinas en 0, 10, 20 y 30)
const BOARD = SIDE * 4;
const GRID = SIDE + 1; // cuadrícula de 11x11
const TRIBUNAL_IDX = 10; // casilla 11 (esquina)
const PRENSA_IDX = 21; // casilla 22

/** Posición en la cuadrícula 11x11 (col, fila) de la casilla i (0-39). Salida abajo a la derecha, sentido horario. */
function tileCell(i: number): { col: number; row: number } {
  const L = GRID - 1;
  if (i <= SIDE) return { col: L - i, row: L };
  if (i <= 2 * SIDE) return { col: 0, row: L - (i - SIDE) };
  if (i <= 3 * SIDE) return { col: i - 2 * SIDE, row: 0 };
  return { col: L, row: i - 3 * SIDE };
}
const groupIdx = (g: string): number[] => TILES.map((t, i) => (t.group === g ? i : -1)).filter((i) => i >= 0);

// ---------------------------------------------------------------- cartas ---------------
interface CardDef {
  key: string;
  color: CardColor;
  name: string;
  cost: number;
  scandal: number; // Escándalo base que suma al jugarla (rojas)
  target: "none" | "rival" | "rivalScandal" | "governor";
  text: string;
  tag?: string;
}

const CARD_LIST: CardDef[] = [
  // ---- Azules · Gestión Transparente
  { key: "hospital", color: "blue", name: "Inauguración de Hospital", cost: 4, scandal: 0, target: "none", text: "+3 Votos (+1 extra si eres Gobernante)." },
  { key: "transparencia", color: "blue", name: "Ley de Transparencia", cost: 2, scandal: 0, target: "none", text: "-2 Escándalo y +1 Voto." },
  { key: "subsidio", color: "blue", name: "Subsidio al Transporte", cost: 3, scandal: 0, target: "none", text: "+2 Votos y avanzas gratis al siguiente sector libre o propio." },
  { key: "becas", color: "blue", name: "Plan Nacional de Becas", cost: 3, scandal: 0, target: "none", text: "Todos ganan +1 Voto; tú ganas +4 Votos." },
  { key: "auditoria", color: "blue", name: "Auditoría Independiente", cost: 2, scandal: 0, target: "none", tag: "Escudo", text: "Anula la próxima carta Roja jugada contra ti y suma +1 Escándalo al atacante." },
  { key: "pacto", color: "blue", name: "Pacto de Gobernabilidad", cost: 2, scandal: 0, target: "rival", text: "Tú y un rival elegido ganan +2 Votos y +$1M." },
  { key: "plebiscito", color: "blue", name: "Plebiscito Ciudadano", cost: 3, scandal: 0, target: "none", text: "Vota toda la mesa. Si gana «Sí»: tú +4 Votos y los del Sí +1. Si gana «No»: tú -1 Voto." },
  { key: "comision", color: "blue", name: "Comisión de la Verdad", cost: 2, scandal: 0, target: "rivalScandal", text: "Un rival con 2+ Escándalo descarta 1 carta Roja al azar; tú ganas +2 Votos." },
  { key: "presupuesto", color: "blue", name: "Presupuesto Participativo", cost: 4, scandal: 0, target: "rival", text: "Ganas +3 Votos y das +2 Votos y +$1M a un rival." },
  { key: "fuero", color: "blue", name: "Fuero a Denunciantes", cost: 1, scandal: 0, target: "none", tag: "Escudo", text: "1 ronda: reflejas el daño de votos de cartas Rojas hacia su atacante. Robas 1 Azul." },
  // ---- Rojas · Corrupción
  { key: "desvio", color: "red", name: "Desvío de Fondos", cost: 0, scandal: 2, target: "none", text: "+$5M y +2 Escándalo. Requiere ser Gobernante o tener 2 sectores." },
  { key: "granja", color: "red", name: "Granja de Bots y Fake News", cost: 1, scandal: 1, target: "rival", text: "-3 Votos a un rival; +1 Escándalo." },
  { key: "compra", color: "red", name: "Compra de Votos", cost: 3, scandal: 2, target: "none", text: "+5 Votos temporales solo para el conteo de las próximas elecciones; +2 Escándalo." },
  { key: "soborno", color: "red", name: "Soborno a Medios", cost: 2, scandal: 1, target: "none", text: "Inmunidad a perder votos durante esta ronda; +1 Escándalo." },
  { key: "espionaje", color: "red", name: "Espionaje Político", cost: 1, scandal: 1, target: "rival", text: "Roba 1 carta al azar de la mano de un rival; +1 Escándalo." },
  { key: "chivo", color: "red", name: "Chivo Expiatorio", cost: 2, scandal: 1, target: "rival", text: "Transfiere hasta 2 de tus fichas de Escándalo a un rival y luego suma +1 Escándalo." },
  { key: "sabotaje", color: "red", name: "Sabotaje de Campaña", cost: 2, scandal: 1, target: "rival", text: "El rival pierde su próxima fase de estrategia (no juega cartas); +1 Escándalo." },
  { key: "extorsion", color: "red", name: "Extorsión Parlamentaria", cost: 0, scandal: 2, target: "rival", text: "El rival elige: pagarte $3M o perder -3 Votos; +2 Escándalo." },
  { key: "caballo", color: "red", name: "Caballo de Troya", cost: 2, scandal: 1, target: "rival", text: "Robas 2 Votos directamente a un rival; +1 Escándalo." },
  { key: "guerra", color: "red", name: "Guerra Sucia en Coalición", cost: 1, scandal: 1, target: "governor", text: "El Gobernante actual pierde -3 Votos; +1 Escándalo." },
];
const CARD: Record<string, CardDef> = Object.fromEntries(CARD_LIST.map((c) => [c.key, c]));

// ---------------------------------------------------------------- debates --------------
interface Posture {
  text: string; // efecto de juego
  val: number; // valor estimado para la IA
}
interface DebatePosture extends Posture {
  name: string; // título corto de la postura
  stance: string; // resumen de lo que defiende
}
interface DebateDef {
  key: string;
  title: string;
  social?: boolean; // de corte social/sindical (castiga a Alianza)
  a: DebatePosture;
  b: DebatePosture;
}
const DEBATES: DebateDef[] = [
  { key: "reforma", title: "Reforma Fiscal", a: { name: "Impuestos a las grandes fortunas", stance: "Subir los impuestos a las grandes fortunas para financiar al Estado.", text: "+3 Votos y +$2M al Gobernante.", val: 3.5 }, b: { name: "Menos impuestos, más inversión", stance: "Bajar los impuestos para atraer inversión y generar empleo.", text: "+3 Votos y +$3M propios.", val: 4.5 } },
  { key: "energia", title: "Crisis Energética", a: { name: "Energía barata para todos", stance: "Subsidiar la energía para mantener bajas las facturas de las familias.", text: "+3 Votos.", val: 3 }, b: { name: "Apuesta por renovables", stance: "Invertir en energías limpias y reformar la red, aunque cueste a corto plazo.", text: "+2 Votos y -1 Escándalo.", val: 3.2 } },
  { key: "seguridad", title: "Seguridad vs Privacidad", a: { name: "Defender la privacidad", stance: "Poner límites legales a la vigilancia y proteger los datos de los ciudadanos.", text: "+2 Votos y robas 1 carta.", val: 3.4 }, b: { name: "Más vigilancia, más seguridad", stance: "Ampliar cámaras y controles para reducir el crimen.", text: "+4 Votos.", val: 4 } },
  { key: "huelga", title: "Huelga en Salud", social: true, a: { name: "Exigir volver al trabajo", stance: "Rechazar la huelga y priorizar que el servicio de salud no se detenga.", text: "+3 Votos y -$2M.", val: 2 }, b: { name: "Negociar con el sindicato", stance: "Apoyar a los huelguistas y escuchar sus reclamos salariales.", text: "+3 Votos y -2 Votos al Gobernante.", val: 4 } },
  { key: "rescate", title: "Rescate Bancario", a: { name: "Rescatar a los bancos", stance: "Usar fondos públicos para evitar la caída de la banca.", text: "+$4M y +1 Escándalo.", val: 1.6 }, b: { name: "Que cada banco asuma sus pérdidas", stance: "No rescatar; proteger solo a los pequeños ahorristas.", text: "+4 Votos y -$1M a todos.", val: 3.2 } },
  { key: "ia", title: "Impuesto a la IA", a: { name: "Gravar a las empresas de IA", stance: "Cobrar un impuesto fuerte a la IA para financiar la reconversión laboral.", text: "+3 Votos.", val: 3 }, b: { name: "Impuesto suave con incentivos", stance: "Gravar poco y premiar a quien invierta en empleo local y tecnología.", text: "+2 Votos y robas 2 cartas Azules.", val: 4.2 } },
  { key: "sustancias", title: "Sustancias Recreativas", social: false, a: { name: "Legalizar y regular", stance: "Abrir un mercado legal y gravado, con control del Estado.", text: "+$4M y +1 Escándalo.", val: 1.4 }, b: { name: "Tratarlo como salud pública", stance: "Despenalizar el consumo y destinar recursos a prevención y tratamiento.", text: "+3 Votos y -1 Escándalo.", val: 3.8 } },
  { key: "migratoria", title: "Crisis Migratoria", social: true, a: { name: "Reforzar las fronteras", stance: "Controles más estrictos y deportaciones ágiles.", text: "+2 Votos y +$2M.", val: 3 }, b: { name: "Regularizar e integrar", stance: "Dar estatus legal a los migrantes e integrarlos al mercado laboral.", text: "+3 Votos.", val: 3 } },
  { key: "semana4", title: "Semana de 4 Días", social: true, a: { name: "Semana de 4 días ya", stance: "Reducir la jornada ahora, sin recortar salarios.", text: "+4 Votos y -$1M.", val: 3.5 }, b: { name: "Prueba gradual", stance: "Empezar con un plan piloto e incentivos para las empresas.", text: "+2 Votos y +$3M.", val: 3.5 } },
  { key: "soberania", title: "Soberanía Digital", a: { name: "Datos nacionales", stance: "Exigir servidores locales y control estatal de los datos.", text: "+2 Votos y el rival descarta 1 Roja.", val: 3.2 }, b: { name: "Apertura digital", stance: "Aliarse con las grandes tecnológicas para modernizar más rápido.", text: "+3 Votos y robas 1 Roja.", val: 3.4 } },
];

// ---------------------------------------------------------------- crisis ---------------
interface CrisisDef {
  key: string;
  title: string;
  a: Posture;
  b: Posture;
}
const CRISES: CrisisDef[] = [
  { key: "gabinete", title: "Corrupción en Gabinete", a: { text: "-3 Votos y -1 Escándalo.", val: -2.2 }, b: { text: "+$2M y +2 Escándalo.", val: -1.2 } },
  { key: "apagon", title: "Apagón Energético", a: { text: "-$4M.", val: -2.4 }, b: { text: "-2 Votos propios y -1 Voto al segundo lugar.", val: -1.4 } },
  { key: "paro", title: "Paro de Transportistas", a: { text: "-$3M.", val: -1.8 }, b: { text: "-3 Votos y +1 Voto a la oposición.", val: -3.6 } },
  { key: "fuga", title: "Fuga de Capitales", a: { text: "-$2M a todos y -2 Votos propios.", val: -2.6 }, b: { text: "-4 Votos propios.", val: -4 } },
  { key: "brote", title: "Brote Viral", a: { text: "-$3M y +2 Votos.", val: -0.8 }, b: { text: "+$2M y 50% de probabilidad de -4 Votos.", val: -0.2 } },
  { key: "espionajeint", title: "Espionaje Internacional", a: { text: "+$2M y +2 Votos al último lugar.", val: -0.5 }, b: { text: "+2 Escándalo.", val: -1.8 } },
];

// ---------------------------------------------------------------- constantes -----------
const MAX_HAND = 6;
const BASE_SCANDAL_LIMIT = 5;
