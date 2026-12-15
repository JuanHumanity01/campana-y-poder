// =====================================================================================
//  IA DE LOS BOTS: evalúan su Escándalo antes de jugar cartas rojas y atacan al líder
// =====================================================================================
function leaderOf(excludeId?: number): Player | null {
  const list = G.players.filter((x) => x.id !== excludeId);
  if (!list.length) return null;
  return [...list].sort((a, b) => b.votes + b.tempVotes - (a.votes + a.tempVotes) || a.scandal - b.scandal)[0];
}

const lastRound = () => G.round >= G.total;

/** Grupos de sectores que su meta propia de Agenda necesita (si aún no la cumplió). */
function goalWants(p: Player, idx: number): boolean {
  const own = GOALS[p.party][2];
  if (p.goalsDone[own.id]) return false;
  const g = TILES[idx].group;
  if (!g) return false;
  const groups: Partial<Record<PartyId, string[]>> = { alianza: ["celeste", "magenta"], orden: ["verde", "marron"], verde: ["amarillo", "celeste"], libre: ["azul", "rojo"] };
  return !!groups[p.party]?.includes(g);
}

function botWantsBuy(p: Player, idx: number): boolean {
  const t = TILES[idx];
  if (p.money < t.cost!) return false;
  if (goalWants(p, idx)) return true;
  const left = p.money - t.cost!;
  const mates = groupIdx(t.group!).filter((i) => i !== idx);
  const completes = mates.every((i) => G.owners[i] === p.id);
  const blocks = mates.some((i) => G.owners[i] !== null && G.owners[i] !== p.id);
  if (completes) return true;
  if (blocks && left < 3) return false;
  return left >= 2 || ((t.votes ?? 0) >= 2 && left >= 1);
}

function botWantsHostile(p: Player, idx: number): boolean {
  const t = TILES[idx];
  const left = p.money - t.cost!;
  const mates = groupIdx(t.group!).filter((i) => i !== idx);
  const completes = mates.every((i) => G.owners[i] === p.id);
  if (goalWants(p, idx)) return left >= 0;
  return completes ? left >= 0 : left >= 4 && (t.votes ?? 0) >= 2;
}

function botActionColor(p: Player): CardColor {
  const reds = p.hand.filter((c) => CARD[c.key].color === "red").length;
  const blues = p.hand.length - reds;
  if (p.scandal >= limitOf(p) - 2) return "blue";
  if (blues <= 1) return "blue";
  if (reds === 0 && p.scandal <= 1) return "red";
  return Math.random() < 0.4 ? "red" : "blue";
}

function botTarget(p: Player, def: CardDef, targets: Player[]): Player {
  const sortedWeak = [...targets].sort((a, b) => a.votes - b.votes);
  const sortedStrong = [...targets].sort((a, b) => b.votes + b.tempVotes - (a.votes + a.tempVotes));
  if (def.key === "pacto" || def.key === "presupuesto") return sortedWeak[0];
  if (def.key === "comision") return [...targets].sort((a, b) => b.scandal - a.scandal)[0];
  if (def.key === "espionaje") return [...targets].sort((a, b) => b.hand.length - a.hand.length)[0];
  if (def.key === "extorsion") return [...targets].sort((a, b) => b.money + b.votes - (a.money + a.votes))[0];
  if (def.key === "chivo") return [...targets].sort((a, b) => a.scandal - b.scandal || b.votes - a.votes)[0];
  return sortedStrong[0];
}

function scoreCard(p: Player, def: CardDef): number {
  const lim = limitOf(p);
  const gain = def.color === "red" ? def.scandal + (p.party === "verde" ? 1 : 0) : 0;
  const margin = lastRound() ? 0 : 1;
  if (def.color === "red" && def.key !== "chivo" && p.scandal + gain > lim - margin) return -9;
  if (def.key === "chivo" && p.scandal < 2) return -9;
  const cost = cardCost(p, def);
  if (cost > 0 && p.money - cost < 1) return -9;
  const gov = G.governor !== null ? P(G.governor) : null;
  const leader = leaderOf(p.id);
  let s = 0;
  switch (def.key) {
    case "hospital": s = 3 + (isGov(p) ? 1 : 0); break;
    case "transparencia": s = p.scandal >= 2 ? 2 * Math.min(2, p.scandal) + 1 : p.scandal === 1 ? 2 : 0.5; break;
    case "subsidio": s = 2.4; break;
    case "becas": s = 4 - (G.players.length - 1) * 0.55; break;
    case "auditoria": s = 1.6; break;
    case "pacto": s = 2.2; break;
    case "plebiscito": s = 1.9; break;
    case "comision": s = 2.8; break;
    case "presupuesto": s = 2.1; break;
    case "fuero": s = 1.5; break;
    case "desvio": s = p.money <= 5 ? 3.4 : 1.1; break;
    case "granja": s = 3.4 + (leader && leader.votes >= p.votes ? 0.6 : 0); break;
    case "compra": s = -9; break; // se reserva para Última Hora
    case "soborno": s = isGov(p) ? 2.4 : 0.3; break;
    case "espionaje": s = 1.6; break;
    case "chivo": s = (2.5 * Math.min(2, p.scandal)) / 1.4; break;
    case "sabotaje": s = 1.4; break;
    case "extorsion": s = 4.2; break;
    case "caballo": s = 4.6; break;
    case "guerra": s = gov && leader && gov.id === leader.id ? 4 : 2.8; break;
  }
  // Atacan al líder en votos cuando les saca ventaja.
  if (leader && leader.votes + leader.tempVotes - p.votes >= 2 && ["granja", "caballo", "guerra", "extorsion", "sabotaje", "espionaje"].includes(def.key)) {
    const aimsAtLeader = def.key === "guerra" ? gov?.id === leader.id : true;
    if (aimsAtLeader) s += 1.6;
  }
  if (p.party === "maquinaria" && def.color === "red" && !p.goalsDone[GOALS.maquinaria[2].id]) s += 1.2; // meta: jugar 3 cartas Rojas
  return s - cost * 0.32 - gain * 0.55;
}

function botStrategy(p: Player): { t: "end" } | { t: "card"; uid: number } {
  let best: { uid: number; score: number } | null = null;
  for (const c of p.hand) {
    const def = CARD[c.key];
    if (cardIssue(p, def)) continue;
    const sc = scoreCard(p, def);
    if (sc > 1.3 && (!best || sc > best.score)) best = { uid: c.uid, score: sc };
  }
  return best ? { t: "card", uid: best.uid } : { t: "end" };
}

function botLastMinute(p: Player): string {
  const counts = (x: Player) => x.votes + x.tempVotes;
  const topOther = Math.max(...G.players.filter((x) => x.id !== p.id).map(counts));
  const mine = counts(p);
  // Compra de Votos solo si cambia el resultado y el Escándalo lo permite.
  const compra = p.hand.find((c) => c.key === "compra");
  if (compra && !cardIssue(p, CARD.compra, true) && p.scandal + 2 + (p.party === "verde" ? 1 : 0) <= limitOf(p) - 1 && mine <= topOther && mine + 5 > topOther) return String(compra.uid);
  // Carta azul de votos si ayuda a ganar o a asegurar
  let best: { uid: number; score: number } | null = null;
  for (const c of p.hand) {
    const def = CARD[c.key];
    if (def.key === "compra" || cardIssue(p, def, true)) continue;
    if (def.color === "red" && def.key !== "granja" && def.key !== "caballo" && def.key !== "guerra") continue;
    const sc = scoreCard(p, def);
    if (sc > 2.2 && (!best || sc > best.score)) best = { uid: c.uid, score: sc };
  }
  return best ? String(best.uid) : "pass";
}

function botDebateRival(p: Player): Player {
  const others = G.players.filter((x) => x.id !== p.id);
  return leaderOf(p.id) ?? others[0];
}

function botDebateVote(v: Player, sides: { pid: number; post: "A" | "B" }[]): number {
  const iv = PARTIES[v.party].ideology;
  const leader = leaderOf();
  const score = sides.map((s) => {
    const x = P(s.pid);
    let sc = -Math.abs(PARTIES[x.party].ideology - iv) + Math.random() * 2.2;
    if (leader && x.id === leader.id) sc -= 1.6; // castigan al líder
    sc -= x.scandal * 0.35;
    return sc;
  });
  return score[1] > score[0] ? 1 : 0;
}

function botPlebiscito(v: Player, caster: Player): string {
  const leader = leaderOf();
  let p = 0.55 - Math.abs(PARTIES[v.party].ideology - PARTIES[caster.party].ideology) * 0.04;
  if (leader && caster.id === leader.id) p -= 0.25;
  return Math.random() < p ? "y" : "n";
}

function botCrisis(gov: Player, c: CrisisDef, canIgnore: boolean): string {
  if (canIgnore) return "ignore";
  let a = c.a.val;
  let b = c.b.val;
  if (gov.money < 4 && /-\$/.test(c.a.text)) a -= 2;
  if (gov.money < 4 && /-\$/.test(c.b.text)) b -= 2;
  if (gov.votes <= 4 && /-\d+ Votos/.test(c.a.text)) a -= 1.5;
  if (gov.votes <= 4 && /-\d+ Votos/.test(c.b.text)) b -= 1.5;
  if (gov.scandal >= limitOf(gov) - 2 && /\+\d Escándalo/.test(c.a.text)) a -= 5;
  if (gov.scandal >= limitOf(gov) - 2 && /\+\d Escándalo/.test(c.b.text)) b -= 5;
  return a >= b ? "A" : "B";
}

function cardValueForTrade(c: Card): number {
  return CARD[c.key].color === "blue" ? 1.6 : 1.3;
}

function botAcceptsTrade(q: Player, p: Player, o: TradeOffer, given: Card[]): boolean {
  if (!canAlly(q, p)) return false;
  const gets = o.giveMoney + given.reduce((s, c) => s + cardValueForTrade(c), 0);
  const gives = o.askMoney + o.askCards * 1.5;
  if (q.money - o.askMoney < 1) return false;
  if (q.hand.length - o.askCards + given.length > MAX_HAND) return false;
  if (o.askCards > q.hand.length) return false;
  const leader = leaderOf();
  if (leader && leader.id === p.id && gets - gives < 2) return false;
  return gets >= gives + 0.5 || (gets >= gives && Math.random() < 0.5);
}
