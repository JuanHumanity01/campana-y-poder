// =====================================================================================
//  INTERFAZ (React): inicio, tablero, panel central, mano, modales, elecciones y manual
// =====================================================================================
const px = "font-px";
const tileIcon = (t: Tile) => (t.group ? GROUPS[t.group].icon : "t_" + t.type);
const partyColorOf = (p: Player) => PARTIES[p.party].color;
const partyAccentOf = (p: Player) => PARTIES[p.party].accent;

// Modo móvil (teléfono en vertical): App lo recalcula en cada render y los componentes lo leen.
let MOBILE = false;
const MOBILE_MQ = "(max-width: 639px)";
function useIsMobile() {
  const [m, setM] = useState<boolean>(() => window.matchMedia(MOBILE_MQ).matches);
  useEffect(() => {
    const q = window.matchMedia(MOBILE_MQ);
    const f = () => setM(q.matches);
    q.addEventListener("change", f);
    f();
    return () => q.removeEventListener("change", f);
  }, []);
  return m;
}

function Emblem(props: { party: PartyId; size?: number; box?: boolean }) {
  const d = PARTIES[props.party];
  const s = props.size ?? 24;
  if (!props.box) return <Sprite name={"e_" + props.party} size={s} title={d.name} />;
  return (
    <span className="inline-grid place-items-center shrink-0 border-2 border-slate-950" style={{ width: s + 8, height: s + 8, background: d.color, boxShadow: "2px 2px 0 #020617" }}>
      <Sprite name={"e_" + props.party} size={s} />
    </span>
  );
}

function PartyTag(props: { p: Player; small?: boolean }) {
  const d = PARTIES[props.p.party];
  return (
    <span className="inline-flex items-center gap-1.5">
      <Emblem party={props.p.party} size={props.small ? 14 : 18} box />
      <span style={{ color: d.accent }}>{d.name}</span>
    </span>
  );
}

// ---------------------------------------------------------------- dados ----------------
const PIPS: Record<number, number[]> = { 0: [], 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
function Die(props: { v: number; rolling?: boolean }) {
  return (
    <div className={"w-12 h-12 bg-slate-100 border-[3px] border-slate-950 grid grid-cols-3 grid-rows-3 p-1 gap-0.5 " + (props.rolling ? "die-roll" : "")} style={{ boxShadow: "3px 3px 0 #020617" }}>
      {Array.from({ length: 9 }, (_, i) => (
        <span key={i} className={"m-auto block w-2.5 h-2.5 " + (PIPS[props.v]?.includes(i) ? "bg-slate-900" : "")} />
      ))}
    </div>
  );
}

/** Suma de los dados y aviso de DOBLE (da tirada extra). */
function DiceSum(props: { cls: string }) {
  const dbl = G.dice.a === G.dice.b;
  return (
    <>
      <span className={px + " " + props.cls}>{G.dice.a + G.dice.b}</span>
      {dbl && <span className={px + " keep text-[9px] bg-amber-400 text-slate-950 px-1.5 py-1 border-2 border-slate-950 ml-1 whitespace-nowrap"}>¡DOBLE!</span>}
    </>
  );
}

// ---------------------------------------------------------------- tablero ---------------
function TileView(props: { i: number; onClick: (i: number) => void }) {
  const { i } = props;
  const t = TILES[i];
  const { col, row } = tileCell(i);
  const owner = G.owners[i];
  const here = G.players.filter((p) => p.pos === i);
  const corner = i % SIDE === 0;
  const g = t.group ? GROUPS[t.group] : null;
  const band = g ? g.color : t.type === "tribunal" ? "#64748b" : t.type === "crisis" ? "#7c3aed" : t.type === "cumbre" ? "#0ea5e9" : t.type === "go" ? "#eab308" : t.type === "debate" ? "#eab308" : "#334155";
  const current = G.current >= 0 && G.players[G.current]?.pos === i;
  const price = t.type === "sector" ? `$${t.cost}M` : "";
  const mob = MOBILE;
  const pawn = mob ? (here.length > 2 ? 16 : 20) : 20;
  return (
    <button
      onClick={() => props.onClick(i)}
      className={"tile relative flex flex-col min-w-0 min-h-0 overflow-hidden border-2 text-left transition-colors hover:brightness-125 " + (corner ? "bg-slate-700" : "bg-slate-800")}
      style={{ gridColumn: col + 1, gridRow: row + 1, borderColor: current ? "#eab308" : "#020617", boxShadow: current ? "inset 0 0 0 2px #eab308" : "inset 0 0 0 1px #334155" }}
      title={t.name}
      aria-label={`Casilla ${t.n}: ${t.name}`}
    >
      <div className="h-[7px] sm:h-[10px] w-full flex items-center px-[2px]" style={{ background: band, height: mob ? 11 : undefined }}>
        <span className={px + " keep text-[6px] sm:text-[7px] text-slate-950"} style={mob ? { fontSize: 8 } : undefined}>{t.n}</span>
      </div>
      <div className="flex-1 flex flex-col items-center justify-start gap-0 px-[1px] pt-[1px] min-h-0">
        <Sprite name={tileIcon(t)} size={mob ? 28 : 22} className={"tile-icon " + (mob && here.length > 0 ? "opacity-50" : "")} />
        <div className="hidden sm:block text-center text-[13px] leading-[0.9] text-slate-200 line-clamp-2 mt-[1px]">{t.name}</div>
        {price && <div className="hidden sm:block text-[13px] leading-none text-amber-300">{price}</div>}
      </div>
      {owner !== null && <div className="absolute left-0 right-0 bottom-0 h-[5px]" style={{ background: partyAccentOf(G.players[owner]), height: mob ? 7 : undefined }} />}
      {here.length > 0 && (
        <div className="absolute inset-x-0 flex flex-wrap-reverse justify-center gap-[1px]" style={{ bottom: mob ? 7 : 5 }}>
          {here.map((p) => (
            <span key={p.id} className={"inline-grid place-items-center border-2 border-white " + (G.current === p.id ? "pawn-active" : "")} style={{ width: pawn, height: pawn, background: partyColorOf(p), boxShadow: "1px 1px 0 #020617" }} title={nm(p)}>
              <Sprite name={"e_" + p.party} size={pawn === 16 ? 10 : 13} />
            </span>
          ))}
        </div>
      )}
    </button>
  );
}

function Board(props: { onTile: (i: number) => void; children: any }) {
  return (
    <div className="board-wrap relative mx-auto w-full max-w-[800px] aspect-square">
      <div className="absolute inset-0 grid gap-0 px-box !p-0 bg-slate-950" style={{ gridTemplateColumns: "repeat(11,minmax(0,1fr))", gridTemplateRows: "repeat(11,minmax(0,1fr))" }}>
        {TILES.map((_, i) => (
          <TileView key={i} i={i} onClick={props.onTile} />
        ))}
        <div className="min-w-0 min-h-0 p-1" style={{ gridColumn: "2 / 11", gridRow: "2 / 11" }}>
          {props.children}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- tablero en viaje (3D) --
// Cámara que sigue a la ficha activa: el tablero se inclina (perspectiva), gira para que la
// ficha siempre avance "hacia arriba" y los sectores/fichas se levantan como figuras en pie.
const PW = 990; // lado del plano del tablero en px (independiente de la pantalla)
const CELLPX = PW / GRID;
const SEG_ANGLE = [90, 0, -90, 180]; // dirección de avance por lado del tablero → giro de cámara
const TILT = 50;

function tileXY(i: number) {
  const { col, row } = tileCell(i);
  return { col, row, x: (col + 0.5) * CELLPX, y: (row + 0.5) * CELLPX };
}
function outward(i: number) {
  const { col, row } = tileCell(i);
  return { dx: col === 0 ? -1 : col === GRID - 1 ? 1 : 0, dy: row === 0 ? -1 : row === GRID - 1 ? 1 : 0 };
}
const bandOf = (t: Tile) => {
  const g = t.group ? GROUPS[t.group] : null;
  return g ? g.color : t.type === "tribunal" ? "#64748b" : t.type === "crisis" ? "#7c3aed" : t.type === "cumbre" ? "#0ea5e9" : t.type === "go" || t.type === "debate" ? "#eab308" : "#475569";
};

/** Figura que "se pone de pie" frente a la cámara, en el punto (x,y) del plano. */
function Billboard(props: { x: number; y: number; ang: number; slide?: boolean; z?: number; children: any }) {
  return (
    <div
      className="absolute"
      style={{
        left: props.x, top: props.y, width: 0, height: 0, pointerEvents: "none", zIndex: props.z,
        transformStyle: "preserve-3d", transformOrigin: "0 0",
        transform: `rotateZ(${-props.ang}deg) rotateX(${-TILT}deg)`,
        transition: (props.slide ? "left .3s linear, top .3s linear, " : "") + "transform .5s ease-in-out",
      }}
    >
      <div className="absolute" style={{ left: 0, bottom: 0, transform: "translateX(-50%)" }}>{props.children}</div>
    </div>
  );
}

function GroundTile(props: { i: number; onClick: (i: number) => void }) {
  const t = TILES[props.i];
  const { col, row } = tileCell(props.i);
  const owner = G.owners[props.i];
  const band = bandOf(t);
  const current = G.current >= 0 && G.players[G.current]?.pos === props.i;
  return (
    <button
      onClick={() => props.onClick(props.i)}
      aria-label={`Casilla ${t.n}: ${t.name}`}
      className={"tile absolute " + (current ? "tile-pulse" : "")}
      style={{
        left: col * CELLPX, top: row * CELLPX, width: CELLPX, height: CELLPX,
        background: `linear-gradient(135deg, ${band}88, #1e293b 75%)`,
        border: "2px solid #020617",
        boxShadow: owner !== null ? `inset 0 0 0 7px ${partyAccentOf(G.players[owner])}` : "inset 0 0 0 2px #475569",
        outline: current ? "5px solid #eab308" : "none", outlineOffset: -5,
      }}
    />
  );
}

function TileProp(props: { i: number; ang: number; onClick: (i: number) => void }) {
  const t = TILES[props.i];
  const { x, y } = tileXY(props.i);
  const o = outward(props.i);
  const owner = G.owners[props.i];
  const band = bandOf(t);
  return (
    <Billboard x={x + o.dx * 96} y={y + o.dy * 96} ang={props.ang}>
      <button
        onClick={() => props.onClick(props.i)}
        tabIndex={-1}
        className="keep relative flex items-stretch bg-slate-900/95 text-left"
        style={{ width: 142, pointerEvents: "auto", minHeight: 0, borderTop: `6px solid ${band}`, borderBottom: owner !== null ? `6px solid ${partyAccentOf(G.players[owner])}` : "2px solid #020617", borderLeft: "2px solid #020617", borderRight: "2px solid #020617", boxShadow: "3px 3px 0 rgba(2,6,23,.7)" }}
      >
        <span className="keep grid place-items-center shrink-0" style={{ width: 46, background: "#0f172a" }}>
          <Sprite name={tileIcon(t)} size={36} />
        </span>
        <span className="keep block px-1.5 py-0.5 min-w-0">
          <span className="keep block text-slate-100" style={{ fontSize: 19, lineHeight: 0.95 }}>{t.name}</span>
          {t.type === "sector" && <span className="keep block text-amber-300" style={{ fontSize: 18, lineHeight: 1 }}>${t.cost}M · +{t.votes}★</span>}
        </span>
        {owner !== null && <span className="keep absolute -top-[24px] -right-1"><Emblem party={G.players[owner].party} size={14} box /></span>}
      </button>
    </Billboard>
  );
}

function Standee(props: { p: Player; k: number; n: number; ang: number }) {
  const p = props.p;
  const { x, y } = tileXY(p.pos);
  const o = outward(p.pos);
  const tang = o.dx !== 0 && o.dy === 0 ? { tx: 0, ty: 1 } : { tx: 1, ty: 0 };
  const off = (props.k - (props.n - 1) / 2) * (props.n > 4 ? 15 : props.n > 3 ? 20 : 26);
  const px0 = x - o.dx * 12 + tang.tx * off;
  const py0 = y - o.dy * 12 + tang.ty * off;
  const active = G.current === p.id;
  const col = partyColorOf(p) === "#1e293b" ? "#94a3b8" : partyColorOf(p);
  return (
    <>
      <div className="absolute" style={{ left: px0 - 24, top: py0 - 9, width: 48, height: 18, background: "radial-gradient(ellipse at center, rgba(0,0,0,.55) 0 55%, transparent 60%)", transition: "left .3s linear, top .3s linear", pointerEvents: "none" }} />
      <Billboard x={px0} y={py0} ang={props.ang} slide z={active ? 5 : 2}>
        <div className={"flex flex-col items-center " + (active ? "pawn-walk" : "")}>
          {active && <div className="stand-pointer" />}
          <div className="grid place-items-center" style={{ width: 46, height: 52, background: col, border: "4px solid #f8fafc", boxShadow: "3px 3px 0 #020617" }}>
            <Sprite name={"e_" + p.party} size={30} />
          </div>
          <div style={{ width: 54, height: 9, background: "#020617", marginTop: -2 }} />
        </div>
      </Billboard>
    </>
  );
}

function TravelBoard(props: { onTile: (i: number) => void; height: string; hud: any }) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 360, h: 440 });
  const angRef = useRef(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setSize({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);
  const cur = G.current >= 0 ? G.players[G.current] : null;
  const follow = !!cur;
  let ang = 0;
  let tilt = 46;
  let scale = size.w / (PW * 1.12);
  let fx = PW / 2, fy = PW / 2, oy = 0.5;
  if (follow) {
    const target = SEG_ANGLE[Math.floor(cur!.pos / SIDE) % 4];
    const d = ((((target - angRef.current) % 360) + 540) % 360) - 180;
    angRef.current += d;
    ang = angRef.current;
    tilt = TILT;
    scale = Math.max(0.5, Math.min(1.25, size.w / 470));
    const c = tileXY(cur!.pos);
    fx = c.x; fy = c.y; oy = 0.74;
  } else {
    ang = angRef.current;
  }
  const byTile = new Map<number, Player[]>();
  G.players.forEach((p) => byTile.set(p.pos, [...(byTile.get(p.pos) ?? []), p]));
  return (
    <div ref={ref} className="travel-vp relative w-full overflow-hidden border-[3px] border-slate-950" style={{ height: props.height, perspective: 720, perspectiveOrigin: "50% 38%", background: "linear-gradient(#0a1020 0%, #17243f 45%, #0f172a 100%)", boxShadow: "4px 4px 0 #020617" }}>
      <div className="absolute" style={{ left: "50%", top: `${oy * 100}%`, width: 0, height: 0, transformStyle: "preserve-3d", transform: `rotateX(${tilt}deg) rotateZ(${ang}deg) scale(${scale})`, transition: "transform .5s ease-in-out" }}>
        <div className="absolute" style={{ left: 0, top: 0, width: PW, height: PW, transformStyle: "preserve-3d", transform: `translate(${-fx}px, ${-fy}px)`, transition: "transform .3s linear" }}>
          {/* suelo */}
          <div className="absolute" style={{ left: -16, top: -16, width: PW + 32, height: PW + 32, background: "#0b1220", boxShadow: "0 0 0 6px #020617, 0 0 0 10px #334155" }} />
          <div className="absolute plaza" style={{ left: CELLPX, top: CELLPX, width: PW - 2 * CELLPX, height: PW - 2 * CELLPX }}>
            <div className="absolute inset-0 grid place-items-center">
              <div className="text-center opacity-80">
                <Sprite name="crown" size={110} />
                <div className={px + " text-[26px] text-amber-400 mt-3 leading-snug"}>CAMPAÑA</div>
                <div className={px + " text-[26px] text-amber-400 leading-snug"}>Y PODER</div>
              </div>
            </div>
          </div>
          {TILES.map((_, i) => <GroundTile key={i} i={i} onClick={props.onTile} />)}
          {/* figuras en pie (sectores y fichas) */}
          {TILES.map((_, i) => <TileProp key={"p" + i} i={i} ang={ang} onClick={props.onTile} />)}
          {G.players.map((p) => {
            const here = byTile.get(p.pos)!;
            return <Standee key={p.id} p={p} k={here.indexOf(p)} n={here.length} ang={ang} />;
          })}
        </div>
      </div>
      {props.hud}
    </div>
  );
}

// ---------------------------------------------------------------- panel central --------
function LogView() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = ref.current.scrollHeight;
  }, [G.log.length]);
  const toneCls: Record<string, string> = { info: "text-slate-300", good: "text-emerald-300", bad: "text-rose-300", gold: "text-amber-300", turn: "text-sky-300 border-t border-slate-700 pt-1 mt-1", blue: "text-blue-300", red: "text-red-300" };
  return (
    <div ref={ref} className="flex-1 min-h-0 overflow-y-auto bg-slate-950/70 border-2 border-slate-950 px-2 py-1 text-[16px] leading-[1.1] log-scroll">
      {G.log.slice(-80).map((l) => (
        <div key={l.id} className={toneCls[l.tone] ?? "text-slate-300"}>
          {l.text}
        </div>
      ))}
    </div>
  );
}

function DeckStack(props: { label: string; n: number; color: string }) {
  return (
    <div className="flex items-center gap-1">
      <span className="inline-block w-4 h-5 border-2 border-slate-950" style={{ background: props.color, boxShadow: "2px 2px 0 #020617" }} />
      <span className="text-[14px] leading-none text-slate-300">
        {props.label} <b className="text-white">{props.n}</b>
      </span>
    </div>
  );
}

function CenterPanel() {
  const pr = PROMPT;
  const cur = G.current >= 0 ? G.players[G.current] : null;
  const myRoll = pr && pr.kind === "roll" && !pr.auto;
  const myStrat = pr && pr.kind === "strategy" && !pr.auto;
  const gov = G.governor !== null ? G.players[G.governor] : null;
  return (
    <div className="relative h-full flex flex-col gap-1.5 bg-slate-900 border-[3px] border-slate-950 p-2" style={{ boxShadow: "inset 0 0 0 2px #1e293b" }}>
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className={px + " text-[9px] sm:text-[10px] text-amber-300"}>
          AÑO {G.round}/{G.total}
        </div>
        <div className="flex items-center gap-1 text-[15px] leading-none text-slate-300">
          <Sprite name="crown" size={16} />
          {gov ? <span style={{ color: partyAccentOf(gov) }}>{nm(gov)}</span> : <span className="text-slate-500">Vacante</span>}
        </div>
      </div>
      <div className="flex gap-3 flex-wrap">
        <DeckStack label="Azul" n={G.decks.blue.length} color="#2563eb" />
        <DeckStack label="Roja" n={G.decks.red.length} color="#dc2626" />
        <DeckStack label="Debates" n={G.debateDeck.length} color="#eab308" />
        <DeckStack label="Crisis" n={G.crisisDeck.length} color="#7c3aed" />
      </div>
      <LogView />
      <div className="flex items-center gap-2 justify-between flex-wrap">
        <div className="flex gap-1.5 items-center">
          <Die v={G.dice.a} rolling={G.dice.rolling} />
          {!G.dice.single && <Die v={G.dice.b} rolling={G.dice.rolling} />}
          {!G.dice.rolling && !G.dice.single && <DiceSum cls="text-[10px] text-amber-300 ml-1" />}
        </div>
        <div className="flex-1 min-w-[150px] text-right">
          {myRoll ? (
            <button className="px-btn w-full" onClick={() => answer("roll")}>
              Lanzar dados
            </button>
          ) : myStrat ? (
            <div className="flex flex-col gap-1 items-end">
              <div className="text-[15px] leading-none text-slate-300">Estrategia: juega hasta 2 cartas ({(pr!.data?.played ?? 0)}/2)</div>
              <button className="px-btn" onClick={() => answer({ t: "end" })}>
                Terminar turno
              </button>
            </div>
          ) : (
            <div className="text-[16px] text-slate-400 leading-tight">
              {cur ? (
                <>
                  Turno de <b style={{ color: partyAccentOf(cur) }}>{nm(cur)}</b>
                  {cur.isBot ? " (IA)…" : "…"}
                </>
              ) : (
                "Elecciones en curso…"
              )}
            </div>
          )}
        </div>
      </div>
      {G.banner && (
        <div className="absolute inset-0 z-20 grid place-items-center bg-slate-950/60 pointer-events-none">
          <div className="banner-in px-box px-4 py-3 text-center max-w-[92%]" style={{ borderColor: "#020617", background: G.banner.tone === "bad" ? "#7f1d1d" : G.banner.tone === "gold" ? "#713f12" : "#1e3a8a" }}>
            <div className={px + " text-[10px] sm:text-[12px] text-amber-300 mb-1"}>{G.banner.title}</div>
            <div className="text-[19px] leading-tight text-white">{G.banner.body}</div>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- agenda ---------------
/** Metas de Agenda de un partido: hay que cumplirlas todas para poder ganar. */
function AgendaList(props: { p: Player; detail?: boolean }) {
  const p = props.p;
  return (
    <div className="flex flex-col gap-1.5">
      {GOALS[p.party].map((g) => {
        const done = !!p.goalsDone[g.id];
        const [cur, need] = g.progress(p);
        return (
          <div key={g.id} className="flex items-start gap-1.5">
            <span className={"keep shrink-0 grid place-items-center border-2 border-slate-950 mt-[1px] " + (done ? "bg-emerald-500 text-slate-950" : "bg-slate-900 text-slate-600")} style={{ width: 18, height: 18, fontSize: 14, lineHeight: 1 }}>{done ? "✔" : ""}</span>
            <div className="min-w-0 flex-1">
              <div className={"text-[18px] leading-none " + (done ? "text-emerald-300" : "text-slate-100")}>
                {g.title} <span className="text-slate-400">{done ? "· cumplida" : `· ${Math.min(cur, need)}/${need}`}</span>
              </div>
              {props.detail && <div className="text-[16px] leading-[1.05] text-slate-400 mt-0.5">{g.text}</div>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------- lateral --------------
function Stat(props: { icon: string; value: string | number; title: string; tone?: string }) {
  return (
    <div className="flex items-center gap-1 bg-slate-950/60 border-2 border-slate-950 px-1.5 py-0.5" title={props.title}>
      <Sprite name={props.icon} size={16} />
      <span className={"text-[20px] leading-none " + (props.tone ?? "text-white")}>{props.value}</span>
    </div>
  );
}

function PlayerCard(props: { p: Player }) {
  const p = props.p;
  const d = PARTIES[p.party];
  const gov = G.governor === p.id;
  const lim = limitOf(p);
  const active = G.current === p.id;
  const sectors = ownedSectors(p.id);
  return (
    <div className={"px-box p-2 relative " + (active ? "ring-gold" : "")} style={{ borderLeft: `10px solid ${d.color === "#1e293b" ? "#94a3b8" : d.color}` }}>
      <div className="flex items-center gap-2">
        <Emblem party={p.party} size={22} box />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className={px + " text-[9px] leading-tight truncate"} style={{ color: d.accent }}>
              {d.short}
            </span>
            {gov && <Sprite name="crown" size={18} title="Gobernante con la Banda Presidencial" />}
            {p.inTribunal && <Sprite name="t_tribunal" size={18} title="En el Tribunal" />}
          </div>
          <div className="text-[15px] leading-none text-slate-400">
            {p.isBot ? "IA" : p.name}
            {active ? " · en turno" : ""}
          </div>
        </div>
        <div className="text-right" title="Años Gobernados">
          <div className="flex items-center gap-1 justify-end">
            <Sprite name="star" size={16} />
            <span className={px + " text-[12px] text-amber-300"}>{p.years}</span>
          </div>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-1 mt-1.5">
        <Stat icon="coin" value={`$${p.money}M`} title="Presupuesto" />
        <Stat icon="vote" value={p.votes + (p.tempVotes ? `+${p.tempVotes}` : "")} title="Votos (Popularidad)" />
        <Stat icon="card" value={p.hand.length} title="Cartas en mano" />
      </div>
      <div className="mt-1.5 flex items-center gap-1.5">
        <Sprite name="flame" size={16} title="Escándalo" />
        <div className="flex gap-[3px] flex-1">
          {Array.from({ length: lim }, (_, i) => (
            <span key={i} className="h-3.5 flex-1 border-2 border-slate-950" style={{ background: i < p.scandal ? (i >= lim - 2 ? "#ef4444" : "#f97316") : "#0f172a" }} />
          ))}
        </div>
        <span className="text-[16px] leading-none text-slate-300">
          {p.scandal}/{lim}
        </span>
      </div>
      <div className="mt-2 pt-2 border-t-2 border-slate-950">
        <div className={px + " text-[8px] text-amber-300 mb-1.5"}>AGENDA {agendaDone(p)}/{GOALS[p.party].length}</div>
        <AgendaList p={p} detail />
      </div>
      {(sectors.length > 0 || p.shield || p.fueroLeft > 0 || p.immuneRound === G.round || p.skipStrategy) && (
        <div className="mt-1.5 flex flex-wrap items-center gap-1">
          {sectors.map((i) => (
            <span key={i} className="w-3.5 h-3.5 border-2 border-slate-950" style={{ background: GROUPS[TILES[i].group!].color }} title={TILES[i].name} />
          ))}
          {p.shield && <Sprite name="shield" size={16} title="Auditoría Independiente armada" />}
          {p.fueroLeft > 0 && <span className="text-[13px] bg-emerald-900 px-1 border border-slate-950">Fuero</span>}
          {p.immuneRound === G.round && <span className="text-[13px] bg-amber-900 px-1 border border-slate-950">Inmune</span>}
          {p.skipStrategy && <span className="text-[13px] bg-rose-900 px-1 border border-slate-950">Sabotaje</span>}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- mano -----------------
function CardView(props: { def: CardDef; cost: number; issue: string | null; clickable: boolean; onClick?: () => void; mini?: boolean; wide?: boolean }) {
  const { def } = props;
  const blue = def.color === "blue";
  const head = blue ? "#2563eb" : "#dc2626";
  const dim = !!props.issue;
  if (props.wide)
    return (
      <button
        onClick={props.onClick}
        disabled={!props.clickable}
        className={"game-card w-full text-left border-[3px] border-slate-950 flex " + (dim ? "opacity-70" : "")}
        style={{ background: "#f1f5f9", color: "#0f172a", boxShadow: "3px 3px 0 #020617" }}
      >
        <div className="w-3 shrink-0" style={{ background: head }} />
        <div className="flex-1 min-w-0 p-2">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className={px + " text-[9px] leading-snug"} style={{ color: head }}>{blue ? "AZUL" : "ROJA"}{def.tag ? ` · ${def.tag.toUpperCase()}` : ""}</div>
              <div className={px + " text-[11px] leading-snug mt-1"}>{def.name}</div>
            </div>
            <span className="inline-flex items-center gap-1 bg-slate-950 px-1.5 py-0.5 shrink-0">
              <Sprite name="coin" size={14} />
              <span className="text-[22px] leading-none text-amber-300">{props.cost}</span>
            </span>
          </div>
          <div className="text-[19px] leading-[1.1] mt-1.5">{def.text}</div>
          {def.color === "red" && (
            <div className="flex items-center gap-1 text-[18px] text-red-700 mt-1">
              <Sprite name="flame" size={14} />+{def.scandal} Escándalo
            </div>
          )}
          {props.issue && <div className="bg-slate-800 text-rose-200 text-[17px] px-1.5 py-0.5 mt-1.5 leading-tight">{props.issue}</div>}
        </div>
      </button>
    );
  return (
    <button
      onClick={props.onClick}
      disabled={!props.clickable}
      title={props.issue ?? "Jugar carta"}
      className={"game-card text-left shrink-0 border-[3px] border-slate-950 flex flex-col " + (props.clickable && !dim ? "hover:-translate-y-2 cursor-pointer " : "") + (dim ? "opacity-60 " : "")}
      style={{ width: props.mini ? 140 : 152, minHeight: props.mini ? 150 : 178, background: "#f1f5f9", boxShadow: "3px 3px 0 #020617", color: "#0f172a" }}
    >
      <div className="flex items-center justify-between px-1.5 py-1" style={{ background: head, color: "white" }}>
        <span className={px + " text-[7px] leading-tight"}>{blue ? "AZUL" : "ROJA"}{def.tag ? ` · ${def.tag.toUpperCase()}` : ""}</span>
        <span className="inline-flex items-center gap-0.5 bg-slate-950 px-1">
          <Sprite name="coin" size={12} />
          <span className="text-[16px] leading-none text-amber-300">{props.cost}</span>
        </span>
      </div>
      <div className={px + " text-[8px] leading-[1.35] px-1.5 pt-1.5"}>{def.name}</div>
      <div className="px-1.5 pb-1 pt-1 text-[15px] leading-[1.05] flex-1">{def.text}</div>
      {def.color === "red" && (
        <div className="px-1.5 pb-1 flex items-center gap-1 text-[14px] text-red-700">
          <Sprite name="flame" size={12} />+{def.scandal} Escándalo
        </div>
      )}
      {props.issue && <div className="bg-slate-800 text-rose-200 text-[13px] px-1 leading-tight">{props.issue}</div>}
    </button>
  );
}

function HandPanel(props: { viewer: Player | null; hidden: boolean }) {
  const pr = PROMPT;
  const v = props.viewer;
  if (!v) return null;
  const canPlay = !!pr && pr.kind === "strategy" && !pr.auto && pr.who === v.id;
  return (
    <div className="px-box p-2 mt-3">
      <div className="flex items-center justify-between mb-1.5">
        <div className={px + " text-[9px] text-amber-300"}>MANO · {PARTIES[v.party].short.toUpperCase()}</div>
        <div className="text-[15px] text-slate-400">{props.hidden ? "Mano oculta" : `${v.hand.length}/${MAX_HAND} cartas · Presupuesto $${v.money}M`}</div>
      </div>
      {props.hidden ? (
        <div className="text-slate-500 text-[17px] py-6 text-center">Las cartas se muestran en el turno de cada jugador.</div>
      ) : v.hand.length === 0 ? (
        <div className="text-slate-500 text-[17px] py-6 text-center">No tienes cartas. Cae en una Casilla de Acción para robar.</div>
      ) : (
        <div className="flex gap-2 overflow-x-auto pb-2 pt-2 px-1">
          {v.hand.map((c) => {
            const def = CARD[c.key];
            const issue = cardIssue(v, def);
            return <CardView key={c.uid} def={def} cost={cardCost(v, def)} issue={issue} clickable={canPlay} onClick={() => answer({ t: "card", uid: c.uid })} />;
          })}
        </div>
      )}
    </div>
  );
}

/** Indicador de cuándo son las próximas elecciones generales. */
function ElectionTag() {
  const ne = nextElectionYear();
  return (
    <span className="keep inline-flex items-center gap-1 text-slate-300 whitespace-nowrap" style={{ fontSize: 16, lineHeight: 1 }} title="Elecciones generales cada 4 años">
      <Sprite name="vote" size={14} />
      {ne === G.round ? "Elec. este año" : `Elec. Año ${ne}`}
    </span>
  );
}

// ---------------------------------------------------------------- ficha de casilla ------
/** Ventana flotante al detenerse una ficha: nombre, sector e historia breve de la casilla. */
function LandingCard() {
  const L = G.landed;
  const [hidden, setHidden] = useState(0);
  const id = L ? L.id : 0;
  useEffect(() => {
    if (!id) return;
    const t = setTimeout(() => setHidden(id), 7000);
    return () => clearTimeout(t);
  }, [id]);
  if (!L || hidden === L.id || G.election || G.over) return null;
  const t = TILES[L.i];
  const g = t.group ? GROUPS[t.group] : null;
  const who = G.players[L.who];
  const owner = G.owners[L.i];
  const band = bandOf(t);
  const kind = g ? `${g.sector} (${g.name})` : t.type === "go" ? "Salida" : t.type === "action" ? "Casilla de Acción" : t.type === "debate" ? "Debate" : t.type === "tribunal" ? "Justicia" : t.type === "cumbre" ? "Negociación" : "Emergencia";
  return (
    <div key={L.id} className="landing-in absolute left-1/2 top-2 z-30 w-[min(380px,94%)]" style={{ transform: "translateX(-50%)" }} onClick={() => setHidden(L.id)}>
      <div className="px-box bg-slate-900" style={{ borderTop: `10px solid ${band}` }}>
        <div className="flex items-center gap-2 px-2 pt-1.5">
          <Sprite name={tileIcon(t)} size={34} />
          <div className="min-w-0 flex-1">
            <div className={px + " text-[11px] text-amber-300 leading-snug"}>{t.name}</div>
            <div className="keep text-slate-400 mt-0.5" style={{ fontSize: 16, lineHeight: 1 }}>Casilla {t.n} · {kind}</div>
          </div>
          <div className="keep shrink-0 self-start" style={{ fontSize: 16, lineHeight: 1 }}>{who && <span style={{ color: partyAccentOf(who) }}>{PARTIES[who.party].short}</span>}</div>
        </div>
        <p className="keep px-2 pt-1 pb-1.5 text-slate-200" style={{ fontSize: 18, lineHeight: 1.05 }}>{LORE[L.i]}</p>
        {t.type === "sector" && (
          <div className="keep flex flex-wrap items-center gap-x-3 gap-y-0.5 px-2 pb-1.5" style={{ fontSize: 17, lineHeight: 1 }}>
            <span className="text-amber-300">Costo ${t.cost}M</span>
            <span className="text-rose-300">Tarifa ${t.fee}M</span>
            <span className="text-emerald-300">+{t.votes} Votos</span>
            <span className="text-slate-400">{owner === null ? "Libre" : `Dueño: ${PARTIES[G.players[owner].party].short}`}</span>
          </div>
        )}
      </div>
    </div>
  );
}

function TravelHud(props: { withAction: boolean }) {
  const pr = PROMPT;
  const myRoll = !!pr && pr.kind === "roll" && !pr.auto;
  const myStrat = !!pr && pr.kind === "strategy" && !pr.auto;
  const cur = G.current >= 0 ? G.players[G.current] : null;
  return (
    <>
      <div className="absolute left-2 bottom-2 z-20 flex items-center gap-1.5 pointer-events-none">
        <Die v={G.dice.a} rolling={G.dice.rolling} />
        {!G.dice.single && <Die v={G.dice.b} rolling={G.dice.rolling} />}
        {!G.dice.rolling && !G.dice.single && <DiceSum cls="text-[14px] text-amber-300 ml-1 title-glow" />}
      </div>
      {cur && (
        <div className="absolute right-2 top-2 z-10 flex items-center gap-1.5 bg-slate-900/85 border-2 border-slate-950 px-1.5 py-1 pointer-events-none">
          <Emblem party={cur.party} size={14} box />
          <span className="text-[18px] leading-none" style={{ color: partyAccentOf(cur) }}>{nm(cur)}</span>
        </div>
      )}
      {props.withAction && (
        <div className="absolute right-2 bottom-2 z-20 flex flex-col items-end gap-1">
          {myRoll && <button className="px-btn pulse-gold" onClick={() => answer("roll")}>Lanzar dados</button>}
          {myStrat && <button className="px-btn" onClick={() => answer({ t: "end" })}>Terminar turno ({pr!.data?.played ?? 0}/2)</button>}
          {!myRoll && !myStrat && cur && (
            <div className="bg-slate-900/85 border-2 border-slate-950 px-2 py-1 text-[19px] text-slate-300">
              Turno de <b style={{ color: partyAccentOf(cur) }}>{nm(cur)}</b>{cur.isBot ? " (IA)…" : "…"}
            </div>
          )}
        </div>
      )}
      {G.banner && (
        <div className="absolute inset-0 z-20 grid place-items-center bg-slate-950/50 pointer-events-none">
          <div className="banner-in px-box px-3 py-2 text-center max-w-[92%]" style={{ borderColor: "#020617", background: G.banner.tone === "bad" ? "#7f1d1d" : G.banner.tone === "gold" ? "#713f12" : "#1e3a8a" }}>
            <div className={px + " text-[11px] text-amber-300 mb-1"}>{G.banner.title}</div>
            <div className="text-[21px] leading-tight text-white">{G.banner.body}</div>
          </div>
        </div>
      )}
    </>
  );
}

// ---------------------------------------------------------------- móvil ----------------
function Sheet(props: { title: string; onClose: () => void; z?: number; children: any; footer?: any }) {
  return (
    <div className="fixed inset-0 flex items-end bg-slate-950/70" style={{ zIndex: props.z ?? 40 }} onClick={props.onClose}>
      <div className="sheet-in px-box w-full max-h-[86dvh] flex flex-col bg-slate-800" style={{ borderBottomWidth: 0, paddingBottom: "env(safe-area-inset-bottom)" }} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-2 px-3 py-2 border-b-[3px] border-slate-950">
          <div className={px + " text-[11px] text-amber-300 leading-snug"}>{props.title}</div>
          <button className="px-btn !text-[10px] !py-2 shrink-0" onClick={props.onClose}>Cerrar</button>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3">{props.children}</div>
        {props.footer && <div className="p-3 border-t-[3px] border-slate-950 bg-slate-900">{props.footer}</div>}
      </div>
    </div>
  );
}

function PlayerChip(props: { p: Player; onClick: () => void }) {
  const p = props.p;
  const d = PARTIES[p.party];
  const lim = limitOf(p);
  const hot = p.scandal >= lim - 1;
  return (
    <button onClick={props.onClick} className={"px-box !shadow-none text-left p-1.5 min-w-0 " + (G.current === p.id ? "ring-gold" : "")} style={{ borderTop: `6px solid ${d.color === "#1e293b" ? "#94a3b8" : d.color}` }}>
      <div className="flex items-center gap-1 min-w-0">
        <Emblem party={p.party} size={14} box />
        {G.governor === p.id && <Sprite name="crown" size={16} title="Gobernante" />}
        {p.inTribunal && <Sprite name="t_tribunal" size={16} title="En el Tribunal" />}
        <span className="text-[17px] leading-none truncate" style={{ color: d.accent }}>{p.isBot ? d.short : p.name}</span>
        <span className="keep ml-auto shrink-0 text-amber-300" style={{ fontSize: 15, lineHeight: 1 }} title="Metas de Agenda cumplidas">Meta {agendaDone(p)}/{GOALS[p.party].length}</span>
      </div>
      <div className="flex items-center justify-between gap-1 mt-1 text-[19px] leading-none">
        <span className="inline-flex items-center gap-0.5"><Sprite name="coin" size={13} />{p.money}</span>
        <span className="inline-flex items-center gap-0.5"><Sprite name="vote" size={13} />{p.votes}{p.tempVotes ? `+${p.tempVotes}` : ""}</span>
        <span className="inline-flex items-center gap-0.5"><Sprite name="card" size={13} />{p.hand.length}</span>
        <span className={"inline-flex items-center gap-0.5 " + (hot ? "text-rose-300" : "")}><Sprite name="flame" size={13} />{p.scandal}</span>
      </div>
    </button>
  );
}

function MobileCenter() {
  const cur = G.current >= 0 ? G.players[G.current] : null;
  const t = cur ? TILES[cur.pos] : null;
  const owner = cur ? G.owners[cur.pos] : null;
  const sub = !t ? "" : t.type === "sector" ? (owner === null ? `Libre · $${t.cost}M` : `Dueño: ${PARTIES[G.players[owner].party].short} · tarifa $${t.fee}M`) : t.note ? t.note.slice(0, 44) : "";
  return (
    <div className="relative h-full flex flex-col justify-between gap-1 bg-slate-900 border-[3px] border-slate-950 p-2" style={{ boxShadow: "inset 0 0 0 2px #1e293b" }}>
      <div className="min-w-0">
        {cur ? (
          <div className="flex items-center gap-1.5 text-[18px] leading-none">
            <Emblem party={cur.party} size={14} box />
            <span style={{ color: partyAccentOf(cur) }}>{nm(cur)}</span>
            <span className="text-slate-500">· casilla {cur.pos + 1}</span>
          </div>
        ) : (
          <div className="text-[18px] text-slate-400">Elecciones en curso…</div>
        )}
        {t && (
          <div className="mt-2 flex items-center gap-2">
            <Sprite name={tileIcon(t)} size={36} />
            <div className="min-w-0">
              <div className="text-[22px] leading-none">{t.name}</div>
              {sub && <div className="text-[17px] leading-tight text-slate-400 mt-1">{sub}</div>}
            </div>
          </div>
        )}
      </div>
      <div className="flex items-center gap-2">
        <Die v={G.dice.a} rolling={G.dice.rolling} />
        {!G.dice.single && <Die v={G.dice.b} rolling={G.dice.rolling} />}
        {!G.dice.rolling && !G.dice.single && <DiceSum cls="text-[14px] text-amber-300 ml-1" />}
      </div>
      {G.banner && (
        <div className="absolute inset-0 z-20 grid place-items-center bg-slate-950/60 pointer-events-none">
          <div className="banner-in px-box px-3 py-2 text-center max-w-[94%]" style={{ borderColor: "#020617", background: G.banner.tone === "bad" ? "#7f1d1d" : G.banner.tone === "gold" ? "#713f12" : "#1e3a8a" }}>
            <div className={px + " text-[11px] text-amber-300 mb-1"}>{G.banner.title}</div>
            <div className="text-[21px] leading-tight text-white">{G.banner.body}</div>
          </div>
        </div>
      )}
    </div>
  );
}

const LOG_TONE: Record<string, string> = { info: "text-slate-300", good: "text-emerald-300", bad: "text-rose-300", gold: "text-amber-300", turn: "text-sky-300", blue: "text-blue-300", red: "text-red-300" };
function LogPanel(props: { onOpen: () => void }) {
  const last = G.log.slice(-5);
  return (
    <div className="px-box mt-2 p-2">
      <div className="flex items-center justify-between mb-1">
        <div className={px + " text-[10px] text-amber-300"}>REGISTRO</div>
        <button className="px-btn !text-[9px] !py-1 !bg-slate-600 !text-white" onClick={props.onOpen}>Ver todo</button>
      </div>
      <div className="flex flex-col gap-0.5">
        {last.map((l) => (
          <div key={l.id} className={"text-[19px] leading-[1.1] " + (LOG_TONE[l.tone] ?? "text-slate-300")}>{l.text}</div>
        ))}
      </div>
      <div className="flex flex-wrap gap-x-3 gap-y-1 mt-2 pt-2 border-t-2 border-slate-950">
        <DeckStack label="Azul" n={G.decks.blue.length} color="#2563eb" />
        <DeckStack label="Roja" n={G.decks.red.length} color="#dc2626" />
        <DeckStack label="Debates" n={G.debateDeck.length} color="#eab308" />
        <DeckStack label="Crisis" n={G.crisisDeck.length} color="#7c3aed" />
      </div>
    </div>
  );
}

function ActionBar(props: { viewer: Player | null; hidden: boolean; onHand: () => void }) {
  const pr = PROMPT;
  const v = props.viewer;
  const myRoll = !!pr && pr.kind === "roll" && !pr.auto;
  const myStrat = !!pr && pr.kind === "strategy" && !pr.auto;
  const cur = G.current >= 0 ? G.players[G.current] : null;
  const canHand = !!v && !props.hidden;
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 bg-slate-900 border-t-[3px] border-slate-950 px-2 pt-2 flex gap-2" style={{ paddingBottom: "max(8px, env(safe-area-inset-bottom))" }}>
      <button className={"px-btn shrink-0 min-w-[96px] " + (myStrat ? "pulse-gold" : "!bg-slate-600 !text-white")} disabled={!canHand} onClick={props.onHand}>
        Mano{canHand ? ` ${v!.hand.length}` : ""}
      </button>
      {myRoll ? (
        <button className="px-btn flex-1 !text-[13px] pulse-gold" onClick={() => answer("roll")}>Lanzar dados</button>
      ) : myStrat ? (
        <button className="px-btn flex-1" onClick={() => answer({ t: "end" })}>Terminar turno ({pr!.data?.played ?? 0}/2)</button>
      ) : (
        <div className="flex-1 flex items-center text-[20px] leading-tight text-slate-400 px-1">
          {cur ? (
            <span>
              Turno de <b style={{ color: partyAccentOf(cur) }}>{nm(cur)}</b>
              {cur.isBot ? " (IA)…" : "…"}
            </span>
          ) : (
            "Elecciones en curso…"
          )}
        </div>
      )}
    </div>
  );
}

function HandSheet(props: { viewer: Player; onClose: () => void }) {
  const v = props.viewer;
  const pr = PROMPT;
  const canPlay = !!pr && pr.kind === "strategy" && !pr.auto && pr.who === v.id;
  return (
    <Sheet
      title={`MANO · ${PARTIES[v.party].short.toUpperCase()} · ${v.hand.length}/${MAX_HAND} · $${v.money}M`}
      onClose={props.onClose}
      footer={
        canPlay ? (
          <div className="flex items-center gap-3">
            <div className="flex-1 text-[19px] leading-tight text-slate-300">Toca una carta para jugarla ({pr!.data?.played ?? 0}/2).</div>
            <button className="px-btn" onClick={() => answer({ t: "end" })}>Terminar turno</button>
          </div>
        ) : undefined
      }
    >
      <div className="px-box !shadow-none p-2 mb-3">
        <div className={px + " text-[9px] text-amber-300 mb-1.5"}>TU AGENDA {agendaDone(v)}/{GOALS[v.party].length}</div>
        <AgendaList p={v} />
      </div>
      {v.hand.length === 0 ? (
        <div className="text-slate-400 text-[20px] py-6 text-center">No tienes cartas. Cae en una Casilla de Acción para robar.</div>
      ) : (
        <div className="flex flex-col gap-3">
          {v.hand.map((c) => {
            const def = CARD[c.key];
            return <CardView key={c.uid} wide def={def} cost={cardCost(v, def)} issue={cardIssue(v, def)} clickable={canPlay} onClick={() => answer({ t: "card", uid: c.uid })} />;
          })}
        </div>
      )}
    </Sheet>
  );
}

// ---------------------------------------------------------------- modales --------------
function Overlay(props: { z?: number; children: any; wide?: boolean }) {
  return (
    <div className="fixed inset-0 flex items-end sm:items-center justify-center bg-slate-950/75 sm:p-3" style={{ zIndex: props.z ?? 50 }}>
      <div className={"modal-in px-box bg-slate-800 p-4 max-h-[92dvh] sm:max-h-[94vh] overflow-y-auto overscroll-contain w-full " + (props.wide ? "sm:w-[min(820px,96vw)]" : "sm:w-[min(560px,96vw)]")} style={{ paddingBottom: "max(16px, env(safe-area-inset-bottom))" }}>{props.children}</div>
    </div>
  );
}

function DeciderBadge(props: { who: number }) {
  if (props.who < 0) return null;
  const p = G.players[props.who];
  return (
    <div className="flex items-center gap-2 mb-2 text-[17px]">
      <Emblem party={p.party} size={18} box />
      <span style={{ color: partyAccentOf(p) }}>{PARTIES[p.party].name}</span>
      <span className="text-slate-500">decide{p.isBot ? "" : ` · ${p.name}`}</span>
    </div>
  );
}

function ChoiceModal(props: { pr: Prompt }) {
  const { pr } = props;
  return (
    <Overlay z={60}>
      <DeciderBadge who={pr.who} />
      <h2 className={px + " text-[12px] text-amber-300 mb-2 leading-relaxed"}>{pr.title}</h2>
      {pr.body && <p className="text-[19px] leading-tight text-slate-200 whitespace-pre-line mb-3">{pr.body}</p>}
      <div className="flex flex-col gap-2">
        {(pr.options ?? []).map((o) => (
          <button
            key={o.id}
            disabled={o.disabled}
            onClick={() => answer(o.id)}
            className={"opt text-left border-[3px] border-slate-950 px-3 py-2 " + (o.ghost ? "bg-slate-700" : "bg-slate-900")}
            style={{ boxShadow: "3px 3px 0 #020617", borderLeft: `10px solid ${o.ghost ? "#475569" : (o.color ?? "#eab308")}` }}
          >
            <div className={px + " text-[10px] leading-relaxed text-white"}>{o.label}</div>
            {o.sub && <div className="text-[17px] leading-tight text-slate-300 mt-0.5 whitespace-pre-line">{o.sub}</div>}
          </button>
        ))}
      </div>
    </Overlay>
  );
}

function DebateModal(props: { pr: Prompt }) {
  const { pr } = props;
  const d: DebateDef = pr.data.d;
  const sides: { pid: number; post: "A" | "B" }[] = pr.data.sides;
  const voters: number[] = pr.data.voters;
  const humanVoters = voters.filter((v) => !G.players[v].isBot);
  const [votes, setVotes] = useState<Record<number, number>>({});
  const [left, setLeft] = useState<number>(pr.data.seconds);
  const done = useRef(false);
  const finish = () => {
    if (done.current) return;
    done.current = true;
    answer(votes);
  };
  const votesRef = useRef(votes);
  votesRef.current = votes;
  useEffect(() => {
    if (pr.auto) return;
    const t = setInterval(() => setLeft((x) => x - 1), 1000);
    return () => clearInterval(t);
  }, [pr.id]);
  useEffect(() => {
    if (pr.auto) return;
    if (left <= 0 && !done.current) {
      done.current = true;
      answer(votesRef.current);
    }
  }, [left]);
  useEffect(() => {
    if (pr.auto || done.current) return;
    if (humanVoters.length > 0 && humanVoters.every((v) => votes[v] !== undefined)) {
      const t = setTimeout(() => finish(), 600);
      return () => clearTimeout(t);
    }
  }, [votes]);
  const tally = [0, 1].map((i) => Object.values(votes).filter((x) => x === i).length);
  return (
    <Overlay z={55} wide>
      <h2 className={px + " text-[12px] text-amber-300 leading-relaxed"}>DEBATE NACIONAL · {d.title.toUpperCase()}</h2>
      {d.social && <div className="text-[15px] text-rose-300 mb-1">Tema social/sindical: Alianza del Progreso recibe -1 voto.</div>}
      <div className="grid sm:grid-cols-2 gap-3 my-3">
        {sides.map((s, i) => {
          const p = G.players[s.pid];
          const post = s.post === "A" ? d.a : d.b;
          return (
            <div key={i} className="border-[3px] border-slate-950 bg-slate-900 p-2" style={{ borderTop: `8px solid ${partyColorOf(p) === "#1e293b" ? "#94a3b8" : partyColorOf(p)}` }}>
              <div className="flex items-center gap-2 mb-1">
                <Emblem party={p.party} size={20} box />
                <div>
                  <div className={px + " text-[9px]"} style={{ color: partyAccentOf(p) }}>{PARTIES[p.party].short}</div>
                  <div className="text-[15px] text-slate-400 leading-none">{i === 0 ? "Quien abre el debate" : "Rival"} · Postura {s.post}</div>
                </div>
                <div className={px + " text-[16px] ml-auto text-amber-300"}>{tally[i]}</div>
              </div>
              <div className="text-[19px] leading-none text-amber-200 mb-0.5">{post.name}</div>
              <div className="text-[17px] leading-tight text-slate-300 mb-1">{post.stance}</div>
              <div className="text-[18px] leading-tight text-slate-200">Beneficio: {post.text}</div>
              {G.owners[PRENSA_IDX] === s.pid && <div className="text-[14px] text-sky-300 mt-1">Dueño de Prensa y TV: +1 voto</div>}
            </div>
          );
        })}
      </div>
      {voters.length === 0 ? (
        <div className="text-[18px] text-slate-300">Solo hay dos partidos: la Opinión Pública (3 votos) decide…</div>
      ) : pr.auto ? (
        <div className="text-[18px] text-slate-300">Los votantes deliberan<span className="dots"></span></div>
      ) : (
        <div className="flex flex-col gap-2">
          {voters.map((vid) => {
            const v = G.players[vid];
            if (v.isBot) return (
              <div key={vid} className="flex items-center gap-2 text-[17px] text-slate-400">
                <Emblem party={v.party} size={14} box /> {PARTIES[v.party].short} (IA) votará al resolverse el tiempo
              </div>
            );
            return (
              <div key={vid} className="flex flex-wrap items-center gap-2 bg-slate-900 border-2 border-slate-950 p-1.5">
                <span className="inline-flex items-center gap-1.5 min-w-[150px] text-[17px]" style={{ color: partyAccentOf(v) }}>
                  <Emblem party={v.party} size={14} box /> {PARTIES[v.party].short}
                </span>
                {sides.map((s, i) => (
                  <button key={i} onClick={() => setVotes({ ...votes, [vid]: i })} className={"px-btn !text-[9px] !py-2 " + (votes[vid] === i ? "" : "!bg-slate-600 !text-white")}>
                    {votes[vid] === i ? "✔ " : ""}Votar {PARTIES[G.players[s.pid].party].short}
                  </button>
                ))}
              </div>
            );
          })}
          <div className="flex items-center justify-between mt-1">
            <div className="flex items-center gap-2 flex-1">
              <div className="flex-1 h-3 bg-slate-950 border-2 border-slate-950">
                <div className="h-full bg-amber-400" style={{ width: `${Math.max(0, (left / pr.data.seconds) * 100)}%`, transition: "width 1s linear" }} />
              </div>
              <span className={px + " text-[11px] text-amber-300 w-8"}>{Math.max(0, left)}</span>
            </div>
            <button className="px-btn ml-3 !text-[9px]" onClick={finish}>Resolver ahora</button>
          </div>
        </div>
      )}
    </Overlay>
  );
}

function TradeModal(props: { pr: Prompt }) {
  const { pr } = props;
  const me = G.players[pr.who];
  const partners: number[] = pr.data.partners;
  const [partner, setPartner] = useState<number>(partners[0]);
  const [giveMoney, setGiveMoney] = useState(0);
  const [askMoney, setAskMoney] = useState(0);
  const [askCards, setAskCards] = useState(0);
  const [giveCards, setGiveCards] = useState<number[]>([]);
  const q = G.players[partner];
  const err =
    giveMoney > me.money ? "No tienes tanto dinero."
    : askMoney > q.money ? "Ese partido no tiene tanto dinero."
    : askCards > q.hand.length ? "Ese partido no tiene tantas cartas."
    : me.hand.length - giveCards.length + askCards > MAX_HAND ? "Tu mano superaría 6 cartas."
    : q.hand.length - askCards + giveCards.length > MAX_HAND ? "Su mano superaría 6 cartas."
    : giveMoney + askMoney + askCards + giveCards.length === 0 ? "Propón algo."
    : null;
  const num = (setter: (n: number) => void, max: number) => (e: any) => setter(Math.max(0, Math.min(max, Number(e.target.value) || 0)));
  return (
    <Overlay z={60} wide>
      <DeciderBadge who={pr.who} />
      <h2 className={px + " text-[12px] text-amber-300 mb-1 leading-relaxed"}>CUMBRE DE COALICIONES</h2>
      <p className="text-[18px] text-slate-300 mb-2">Ya limpiaste 1 Escándalo. Puedes negociar dinero o cartas con otro partido (o salir sin acuerdo).</p>
      <div className="flex flex-wrap gap-2 mb-3">
        {partners.map((id) => (
          <button key={id} onClick={() => { setPartner(id); setAskCards(0); }} className={"px-btn !text-[9px] !py-2 " + (partner === id ? "" : "!bg-slate-600 !text-white")}>
            {PARTIES[G.players[id].party].short}
          </button>
        ))}
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        <div className="bg-slate-900 border-[3px] border-slate-950 p-2">
          <div className={px + " text-[9px] text-emerald-300 mb-1"}>TÚ DAS</div>
          <label className="flex items-center justify-between text-[18px] mb-1">Dinero ($M, máx {me.money})
            <input type="number" min={0} max={me.money} value={giveMoney} onChange={num(setGiveMoney, me.money)} className="w-16 bg-slate-950 border-2 border-slate-600 px-1 text-right" />
          </label>
          <div className="text-[16px] text-slate-400 mb-1">Cartas de tu mano:</div>
          <div className="flex flex-wrap gap-1">
            {me.hand.map((c) => {
              const d = CARD[c.key];
              const on = giveCards.includes(c.uid);
              return (
                <button key={c.uid} onClick={() => setGiveCards(on ? giveCards.filter((x) => x !== c.uid) : [...giveCards, c.uid])} className={"text-[15px] leading-tight px-1.5 py-1 border-2 border-slate-950 " + (on ? "bg-amber-400 text-slate-900" : "bg-slate-700")} style={{ borderLeft: `6px solid ${d.color === "blue" ? "#2563eb" : "#dc2626"}` }}>
                  {d.name}
                </button>
              );
            })}
            {me.hand.length === 0 && <span className="text-slate-500 text-[16px]">Sin cartas</span>}
          </div>
        </div>
        <div className="bg-slate-900 border-[3px] border-slate-950 p-2">
          <div className={px + " text-[9px] text-sky-300 mb-1"}>PIDES A {PARTIES[q.party].short.toUpperCase()}</div>
          <label className="flex items-center justify-between text-[18px] mb-1">Dinero ($M, máx {q.money})
            <input type="number" min={0} max={q.money} value={askMoney} onChange={num(setAskMoney, q.money)} className="w-16 bg-slate-950 border-2 border-slate-600 px-1 text-right" />
          </label>
          <label className="flex items-center justify-between text-[18px]">Cartas al azar (máx {q.hand.length})
            <input type="number" min={0} max={q.hand.length} value={askCards} onChange={num(setAskCards, q.hand.length)} className="w-16 bg-slate-950 border-2 border-slate-600 px-1 text-right" />
          </label>
        </div>
      </div>
      {err && <div className="text-rose-300 text-[17px] mt-2">{err}</div>}
      <div className="flex gap-2 mt-3 justify-end">
        <button className="px-btn !bg-slate-600 !text-white" onClick={() => answer(null)}>Sin acuerdo</button>
        <button className="px-btn" disabled={!!err} onClick={() => answer({ partner, giveMoney, giveCards, askMoney, askCards })}>Proponer</button>
      </div>
    </Overlay>
  );
}

function ElectionOverlay() {
  const el = G.election!;
  const max = Math.max(8, ...Object.values(el.counts).map((x) => x + 1));
  const rows = [...G.players];
  return (
    <div className="fixed inset-0 flex items-end sm:items-center justify-center bg-slate-950/80 sm:p-3" style={{ zIndex: 45 }}>
      <div className="modal-in px-box bg-slate-800 p-4 w-full sm:w-[min(760px,96vw)] max-h-[92dvh] overflow-y-auto" style={{ paddingBottom: "max(16px, env(safe-area-inset-bottom))" }}>
        <div className="flex items-center gap-2 mb-1">
          <Sprite name="vote" size={28} />
          <h2 className={px + " text-[13px] text-amber-300"}>ELECCIONES GENERALES · AÑO {G.round}</h2>
        </div>
        <p className="text-[19px] text-slate-200 leading-tight mb-3 min-h-[44px]">{el.msg}</p>
        <div className="flex flex-col gap-2">
          {rows.map((p) => {
            const shown = el.shown[p.id] ?? 0;
            const total = el.counts[p.id];
            const winner = el.winner === p.id;
            return (
              <div key={p.id} className="flex items-center gap-2">
                <div className="w-[104px] sm:w-[150px] shrink-0 flex items-center gap-1.5 text-[17px]" style={{ color: partyAccentOf(p) }}>
                  <Emblem party={p.party} size={16} box /> {PARTIES[p.party].short}
                  {winner && <Sprite name="crown" size={18} />}
                </div>
                <div className="flex-1 h-6 bg-slate-950 border-[3px] border-slate-950 relative">
                  <div className="h-full" style={{ width: `${(shown / max) * 100}%`, background: partyColorOf(p) === "#1e293b" ? "#64748b" : partyColorOf(p), transition: "width .12s steps(4)" }} />
                </div>
                <div className={px + " text-[12px] w-12 text-right " + (winner ? "text-amber-300" : "text-white")}>{el.stage === "count" || el.stage === "result" ? shown : p.votes}</div>
              </div>
            );
          })}
        </div>
        {el.stage === "lastminute" && <div className="mt-3 text-[16px] text-slate-400">Los partidos pueden jugar 1 carta de Última Hora…</div>}
        {PROMPT && !PROMPT.auto && PROMPT.data?.inElection && (
          <div className="mt-4 flex items-center justify-between gap-3">
            <span className="text-[17px] text-slate-400">Año {G.round}: {G.round >= G.total ? "se revisan las Agendas de partido" : "comienza un nuevo período de gobierno"}</span>
            <button className="px-btn" onClick={() => answer("ok")}>{G.round >= G.total ? "Continuar" : "Siguiente año"}</button>
          </div>
        )}
      </div>
    </div>
  );
}

function TileModal(props: { i: number; onClose: () => void }) {
  const t = TILES[props.i];
  const g = t.group ? GROUPS[t.group] : null;
  const owner = G.owners[props.i];
  const mono = owner !== null && g ? ownsGroup(owner, t.group!) : false;
  return (
    <Overlay z={40}>
      <div className="flex items-center gap-3 mb-2">
        <Sprite name={tileIcon(t)} size={40} />
        <div>
          <div className={px + " text-[11px] text-amber-300 leading-relaxed"}>{t.name}</div>
          <div className="text-[16px] text-slate-400">Casilla {t.n}{g ? ` · ${g.name} (${g.sector})` : ""}</div>
        </div>
      </div>
      {t.type === "sector" && (
        <div className="grid grid-cols-3 gap-2 mb-2">
          <Stat icon="coin" value={`$${t.cost}M`} title="Costo de compra" />
          <Stat icon="coin" value={`$${t.fee}M`} title="Tarifa" tone="text-rose-300" />
          <Stat icon="vote" value={`+${t.votes}`} title="Votos al comprar" tone="text-emerald-300" />
        </div>
      )}
      {t.type === "sector" && (
        <div className="text-[18px] leading-tight text-slate-200 mb-2">
          Costo ${t.cost}M · Tarifa ${t.fee}M (x2 con Monopolio: ${(t.fee ?? 0) * 2}M) · +{t.votes} Votos al comprar.
          <br />
          Pareja del mismo color: <b>{groupIdx(t.group!).map((i) => TILES[i].name).join(" + ")}</b>. Con ambos: tarifa x2 y +1 Voto al iniciar cada año.
          <br />
          {owner === null ? <span className="text-emerald-300">Sector libre.</span> : <span>Dueño: <b style={{ color: partyAccentOf(G.players[owner]) }}>{PARTIES[G.players[owner].party].name}</b>{mono ? " (Monopolio)" : ""}</span>}
        </div>
      )}
      <p className="text-[19px] leading-tight text-slate-400 italic mb-2">{LORE[props.i]}</p>
      {t.note && <div className="text-[18px] leading-tight text-slate-300 mb-2">{t.note}</div>}
      <button className="px-btn" onClick={props.onClose}>Cerrar</button>
    </Overlay>
  );
}

// ---------------------------------------------------------------- manual ---------------
function Manual(props: { onClose: () => void }) {
  const H = (p: { children: any }) => <h3 className={px + " text-[10px] text-amber-300 mt-4 mb-1 leading-relaxed"}>{p.children}</h3>;
  const Li = (p: { children: any }) => <li className="mb-0.5">{p.children}</li>;
  return (
    <Overlay z={70} wide>
      <div className="flex items-center justify-between mb-2">
        <h2 className={px + " text-[13px] text-amber-300"}>MANUAL Y REGLAS</h2>
        <button className="px-btn !text-[9px]" onClick={props.onClose}>Cerrar</button>
      </div>
      <div className="text-[19px] leading-tight text-slate-200 manual">
        <H>OBJETIVO</H>
        <p>Gobernar es la meta, pero no basta: cada partido tiene una <b>Agenda</b> de 3 metas y solo puede ganar quien la cumpla <b>completa</b> y tenga más <b>Años Gobernados</b> entre los partidos que la cumplieron. Cada ronda es un <b>año</b> y las <b>elecciones generales son cada 4 años</b> (la partida dura mínimo 12, 16 o 24 años: 3, 4 o 6 períodos de gobierno). Desempates: menor Escándalo actual y luego más Votos.</p>
        <H>AGENDA DE PARTIDO</H>
        <ul className="list-disc pl-5">
          <Li>Todos tienen 2 metas comunes: <b>Ser elegido</b> (ganar una elección general) y <b>Gobierno limpio</b> (gobernar 2 años cerrando cada uno con Escándalo 2 o menos).</Li>
          <Li>Y 1 meta propia según su ideología: {PARTY_IDS.map((id) => `${PARTIES[id].short}: ${GOALS[id][2].title}`).join(" · ")}. El detalle está en la ficha de cada partido.</Li>
          <Li>Una meta cumplida no se pierde. Las Agendas se revisan al cerrar el último año del plazo: si algún partido la tiene completa, la campaña termina y gana el que más Años Gobernados tenga entre ellos.</Li>
          <Li>Si nadie la cumplió, hay <b>prórroga</b>: la campaña continúa de 4 en 4 años (con sus elecciones) hasta que alguien lo logre. Por seguridad, la campaña se cierra en el Año {MAX_YEARS}.</Li>
        </ul>
        <H>RECURSOS</H>
        <ul className="list-disc pl-5">
          <Li><b>Presupuesto ($M)</b>: inicio $10M (según partido).</Li>
          <Li><b>Votos</b>: tu popularidad; empiezas con 5. Deciden las elecciones generales. Nunca bajan de 0.</Li>
          <Li><b>Escándalo</b>: límite 5 fichas (6 para Orden y Tradición). Al alcanzarlo vas al Tribunal.</Li>
          <Li><b>Mano</b>: 2 cartas Azules y 2 Rojas al inicio, máximo 6. Con la mano llena, la carta robada se descarta.</Li>
        </ul>
        <H>FLUJO DEL TURNO</H>
        <ol className="list-decimal pl-5">
          <Li>Pulsa <b>Lanzar dados</b>: tu ficha avanza casilla por casilla en sentido horario.</Li>
          <Li>Se resuelve la casilla (compra, debate, carta, crisis…).</Li>
          <Li><b>Dobles</b>: si los dos dados salen iguales, al resolver la casilla lanzas otra vez (hasta 2 tiradas extra por turno). Si sacas un <b>tercer doble seguido</b> no te mueves, sumas +1 Escándalo (si llega al límite, vas al Tribunal) y tu turno termina sin fase de Estrategia.</Li>
          <Li><b>Fase de Estrategia</b>: haz clic en hasta 2 cartas de tu mano para jugarlas (las que necesitan objetivo te piden elegir rival). Luego pulsa <b>Terminar turno</b>.</Li>
        </ol>
        <p className="mt-1">Cuando todos jugaron su turno termina el <b>Año</b>: el Gobernante suma +1 Año Gobernado y sufre el desgaste del poder. Cada 4 años (cierre de los Años 4, 8, 12…) se celebran las <b>Elecciones generales</b>.</p>
        <H>CIERRE DE AÑO Y ELECCIONES GENERALES (CADA 4 AÑOS)</H>
        <p><b>Cada año (al terminar la ronda):</b> el Gobernante suma <b>+1 Año Gobernado</b> y pierde 2 Votos por <b>desgaste del poder</b> (3 si es Frente Popular Unido). Si la Banda Presidencial está vacante, nadie suma años.</p>
        <p className="mt-1"><b>Cada 4 años (Años 4, 8, 12…)</b> hay elecciones generales:</p>
        <ol className="list-decimal pl-5">
          <Li><b>Última Hora</b>: cada partido puede jugar 1 carta de su mano antes del conteo (Compra de Votos aporta aquí sus +5 temporales).</Li>
          <Li><b>Conteo</b>: gana quien tenga más votos (más los temporales). Desempate: menor Escándalo, más Votos, más Presupuesto.</Li>
          <Li>El ganador recibe la <b>Banda Presidencial</b> y gobierna los 4 años siguientes. Maquinaria Pragmática pierde -1 Voto en cada elección que no gana.</Li>
        </ol>
        <p className="mt-1">Al iniciar el Año 1 un dado reparte la Banda Presidencial (gobierna el primer período). Al iniciar cada año, cada Monopolio da +1 Voto a su dueño. Si el Gobernante va al Tribunal, pierde la Banda y queda vacante hasta las próximas elecciones.</p>
        <H>CASILLAS DEL TABLERO</H>
        <ul className="list-disc pl-5">
          <Li><b>Palacio de Gobierno (Salida)</b>: al pasar o caer cobras $3M ($4M si eres Gobernante).</Li>
          <Li><b>Tribunal y Auditoría</b>: de visita, sin efecto. Con Escándalo máximo vas directo: pierdes la mitad de tus Votos y la Banda Presidencial. En tu siguiente turno pagas $3M de fianza para salir (tu Escándalo baja a 2). Sin dinero: pierdes el movimiento y cobras $2M.</Li>
          <Li><b>Cumbre de Coaliciones</b>: limpias 1 Escándalo y puedes negociar dinero o cartas con otro partido.</Li>
          <Li><b>Crisis Nacional</b>: obliga al Gobernante actual (caiga quien caiga) a resolver una Crisis eligiendo entre dos opciones.</Li>
          <Li><b>Casillas de Acción</b> (3, 13, 20, 26): robas 1 carta Azul o 1 Roja.</Li>
          <Li><b>Debate Nacional</b> (5, 11, 18, 25): eliges rival y postura; los demás votan en 30 segundos. Ganador +3 Votos y el efecto de su postura; perdedor -1 Voto.</Li>
        </ul>
        <H>SECTORES (16 CASILLAS, 8 PAREJAS DE COLOR)</H>
        <ul className="list-disc pl-5">
          <Li>Compra un sector libre al caer: pagas el costo y ganas Votos.</Li>
          <Li>Si caes en un sector rival pagas la tarifa a su dueño. Con <b>Monopolio</b> (ambos del mismo color) la tarifa se duplica.</Li>
          <Li><b>Compra Hostil</b>: en un sector rival que no sea parte de un Monopolio puedes pagar el costo original al dueño (además de la tarifa) y quedártelo.</Li>
          <Li>Prensa y TV da +1 voto en los Debates a su dueño.</Li>
          <Li>Si no puedes pagar una tarifa, pagas lo que tengas y pierdes 1 Voto por cada $1M faltante (máx. 3).</Li>
        </ul>
        <H>CARTAS</H>
        <p><b>Azules (Gestión Transparente)</b>: dan votos, limpian Escándalo o protegen. <b>Rojas (Corrupción)</b>: más potentes, pero suman Escándalo. <b>Escudos</b>: Auditoría Independiente anula la próxima carta Roja dirigida a ti (+1 Escándalo al atacante); Fuero a Denunciantes refleja durante 1 ronda el daño de votos de cartas Rojas.</p>
        <p className="mt-1">Mazo Amarillo: 10 Debates Nacionales. Mazo Morado: 6 Crisis Nacionales.</p>
        <H>PARTIDOS</H>
        {PARTY_IDS.map((id) => {
          const d = PARTIES[id];
          return (
            <div key={id} className="mb-2 border-l-8 pl-2" style={{ borderColor: d.color === "#1e293b" ? "#94a3b8" : d.color }}>
              <div className="flex items-center gap-2"><Emblem party={id} size={16} box /><b style={{ color: d.accent }}>{d.name}</b><span className="text-slate-500">· inicio ${d.startMoney}M</span></div>
              <div className="text-emerald-300">Pasiva: {d.passive.join(" ")}</div>
              <div className="text-rose-300">Debilidad: {d.weak.join(" ")}</div>
            </div>
          );
        })}
        <H>NOTAS DE INTERPRETACIÓN</H>
        <ul className="list-disc pl-5 text-slate-300">
          <Li>El efecto de la postura ganadora de un Debate se suma al +3/-1 base; «propios» se aplica al ganador y «rival» al perdedor.</Li>
          <Li>Modo Sigilo: reduce en 1 el Escándalo que suma esa carta (mínimo 1) y oculta quién la jugó en el log.</Li>
          <Li>Soborno a Medios protege de toda pérdida de votos hasta el final de la ronda (incluido el desgaste anual).</Li>
          <Li>Con 2 jugadores un debate no tiene votantes: la Opinión Pública (3 votos al azar ponderados por Votos) decide.</Li>
          <Li>Los Años Gobernados se suman cada año al Gobernante de turno; las elecciones solo deciden quién gobierna el período siguiente. También hay elecciones al cierre del último año del plazo, porque ganar una elección es parte de la Agenda.</Li>
          <Li>En el Plebiscito el «Sí» necesita mayoría estricta; el que lo convoca vota «Sí» automáticamente.</Li>
        </ul>
      </div>
    </Overlay>
  );
}

// ---------------------------------------------------------------- final ----------------
function EndScreen(props: { onMenu: () => void }) {
  const st = standings();
  const w = st[0];
  return (
    <Overlay z={80} wide>
      <div className="text-center">
        <Sprite name="crown" size={56} />
        <h2 className={px + " text-[16px] text-amber-300 mt-2 leading-relaxed"}>{agendaComplete(w) ? `¡${PARTIES[w.party].name.toUpperCase()} GANA LA CAMPAÑA!` : `FIN DE LA CAMPAÑA: ${PARTIES[w.party].name.toUpperCase()} LIDERA`}</h2>
        <p className="text-[20px] text-slate-300 mb-3">
          {w.years} Años Gobernados en {G.round} años · Agenda {agendaDone(w)}/{GOALS[w.party].length} · {w.isBot ? "IA" : w.name}
          {!agendaComplete(w) && <><br />Nadie cumplió su Agenda antes del límite de {MAX_YEARS} años.</>}
        </p>
      </div>
      <div className="flex flex-col gap-2 mb-4">
        {st.map((p, i) => (
          <div key={p.id} className="flex items-center gap-3 bg-slate-900 border-[3px] border-slate-950 px-2 py-1.5" style={{ borderLeft: `10px solid ${partyColorOf(p) === "#1e293b" ? "#94a3b8" : partyColorOf(p)}` }}>
            <span className={px + " text-[12px] text-amber-300 w-6"}>{i + 1}</span>
            <Emblem party={p.party} size={18} box />
            <span className="flex-1 text-[19px]" style={{ color: partyAccentOf(p) }}>{PARTIES[p.party].name}</span>
            <span className="flex items-center gap-1 text-[19px]" title="Metas de Agenda"><span className={agendaComplete(p) ? "text-emerald-300" : "text-slate-400"}>M {agendaDone(p)}/{GOALS[p.party].length}</span></span>
            <span className="flex items-center gap-1 text-[19px]"><Sprite name="star" size={16} />{p.years}</span>
            <span className="flex items-center gap-1 text-[19px]"><Sprite name="flame" size={16} />{p.scandal}</span>
            <span className="flex items-center gap-1 text-[19px]"><Sprite name="vote" size={16} />{p.votes}</span>
          </div>
        ))}
      </div>
      <div className="flex gap-2 justify-center">
        <button className="px-btn" onClick={props.onMenu}>Nueva campaña</button>
      </div>
    </Overlay>
  );
}

// ---------------------------------------------------------------- inicio ---------------
function Setup() {
  const [mode, setMode] = useState<"solo" | "local">("solo");
  const [count, setCount] = useState(2);
  const [years, setYears] = useState(16);
  const [parties, setParties] = useState<PartyId[]>(["alianza", "frente", "orden", "verde", "libre", "maquinaria"]);
  const [names, setNames] = useState<string[]>(["Jugador 1", "Jugador 2", "Jugador 3", "Jugador 4", "Jugador 5", "Jugador 6"]);
  const [info, setInfo] = useState<PartyId>("alianza");
  const [manual, setManual] = useState(false);
  const seatCount = mode === "solo" ? 1 : count;
  const [bots, setBots] = useState(3);
  const seats = parties.slice(0, seatCount);
  const setParty = (seat: number, id: PartyId) => {
    const next = [...parties];
    const clash = next.findIndex((x, i) => x === id && i !== seat);
    if (clash >= 0) next[clash] = next[seat]; // intercambia para no repetir
    next[seat] = id;
    setParties(next);
    setInfo(id);
  };
  const start = () =>
    startGame({
      mode,
      seats: seats.map((party, i) => ({ party, name: (names[i] || `Jugador ${i + 1}`).trim() })),
      years,
      bots,
    });
  const inf = PARTIES[info];
  return (
    <div className="min-h-screen p-3 sm:p-6 flex flex-col items-center">
      <div className="w-full max-w-[1000px]">
        <div className="text-center mb-4">
          <div className="flex justify-center gap-3 mb-2">
            <Sprite name="crown" size={40} />
            <Sprite name="vote" size={40} />
            <Sprite name="star" size={40} />
          </div>
          <h1 className={px + " text-[22px] sm:text-[30px] text-amber-400 title-glow leading-relaxed"}>CAMPAÑA Y PODER</h1>
          <p className="text-[22px] text-slate-300">Estrategia política por turnos · tablero, debates, votos y corrupción</p>
        </div>
        <div className="grid md:grid-cols-[1fr_320px] gap-4">
          <div className="flex flex-col gap-4">
            <div className="px-box p-3">
              <div className={px + " text-[10px] text-amber-300 mb-2"}>MODO DE JUEGO</div>
              <div className="flex flex-wrap gap-2">
                <button className={"px-btn " + (mode === "solo" ? "" : "!bg-slate-600 !text-white")} onClick={() => setMode("solo")}>1 Jugador vs Bots</button>
                <button className={"px-btn " + (mode === "local" ? "" : "!bg-slate-600 !text-white")} onClick={() => setMode("local")}>Multijugador local</button>
              </div>
              {mode === "solo" && (
                <div className="mt-3 flex items-center gap-2 flex-wrap">
                  <span className="text-[19px]">Bots rivales:</span>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button key={n} className={"px-btn !px-3 " + (bots === n ? "" : "!bg-slate-600 !text-white")} onClick={() => setBots(n)}>{n}</button>
                  ))}
                </div>
              )}
              {mode === "local" && (
                <div className="mt-3 flex items-center gap-2">
                  <span className="text-[19px]">Jugadores:</span>
                  {[2, 3, 4, 5, 6].map((n) => (
                    <button key={n} className={"px-btn !px-3 " + (count === n ? "" : "!bg-slate-600 !text-white")} onClick={() => setCount(n)}>{n}</button>
                  ))}
                  <span className="text-[16px] text-slate-400">en el mismo dispositivo</span>
                </div>
              )}
            </div>
            <div className="px-box p-3">
              <div className={px + " text-[10px] text-amber-300 mb-2"}>PARTIDOS POLÍTICOS</div>
              <div className="flex flex-col gap-3">
                {seats.map((sel, seat) => (
                  <div key={seat}>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-[19px] text-slate-300">{mode === "solo" ? "Tu partido" : `Jugador ${seat + 1}`}</span>
                      {mode === "local" && <input value={names[seat]} onChange={(e) => { const n = [...names]; n[seat] = e.target.value; setNames(n); }} maxLength={14} className="bg-slate-950 border-2 border-slate-600 px-2 text-[19px] w-40" />}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                      {PARTY_IDS.map((id) => {
                        const d = PARTIES[id];
                        const takenBy = seats.findIndex((x, i) => x === id && i !== seat);
                        return (
                          <button key={id} onClick={() => setParty(seat, id)} onMouseEnter={() => setInfo(id)} disabled={takenBy >= 0} className={"flex items-center gap-1.5 text-left px-1.5 py-1 border-[3px] " + (sel === id ? "border-amber-400 bg-slate-700" : "border-slate-950 bg-slate-900") + (takenBy >= 0 ? " opacity-35" : " hover:bg-slate-700")} style={{ boxShadow: "2px 2px 0 #020617" }}>
                            <Emblem party={id} size={16} box />
                            <span className="text-[16px] leading-none" style={{ color: d.accent }}>{d.short}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
              {mode === "solo" && <div className="text-[16px] text-slate-400 mt-2">Los {bots} bots reciben partidos distintos al azar. Total: {bots + 1} partidos en el tablero.</div>}
            </div>
            <div className="px-box p-3">
              <div className={px + " text-[10px] text-amber-300 mb-2"}>DURACIÓN DE LA PARTIDA</div>
              <div className="flex gap-2 items-center">
                {[12, 16, 24].map((y) => (
                  <button key={y} className={"px-btn " + (years === y ? "" : "!bg-slate-600 !text-white")} onClick={() => setYears(y)}>{y} Años</button>
                ))}
                <span className="text-[16px] text-slate-400">elecciones cada 4 años · mínimo {years / 4} períodos: la campaña sigue hasta que un partido cumpla su Agenda</span>
              </div>
            </div>
          </div>
          <div className="flex flex-col gap-4">
            <div className="px-box p-3" style={{ borderTop: `8px solid ${inf.color === "#1e293b" ? "#94a3b8" : inf.color}` }}>
              <div className="flex items-center gap-2 mb-2">
                <Emblem party={info} size={28} box />
                <div>
                  <div className={px + " text-[10px] leading-relaxed"} style={{ color: inf.accent }}>{inf.name}</div>
                  <div className="text-[17px] text-slate-400 italic">«{inf.slogan}»</div>
                </div>
              </div>
              <div className="text-[18px] leading-tight">
                <div className="text-slate-300 mb-1">Presupuesto inicial: <b className="text-amber-300">${inf.startMoney}M</b></div>
                <div className="text-emerald-300 mb-1">+ {inf.passive.join(" + ")}</div>
                <div className="text-rose-300">- {inf.weak.join(" - ")}</div>
                <div className="mt-2 pt-2 border-t-2 border-slate-950">
                  <div className={px + " text-[8px] text-amber-300 mb-1"}>AGENDA (PARA PODER GANAR)</div>
                  {GOALS[info].map((g) => (
                    <div key={g.id} className="mb-1 leading-[1.05]"><b className="text-slate-100">{g.title}:</b> <span className="text-slate-400">{g.text}</span></div>
                  ))}
                </div>
              </div>
            </div>
            <button className="px-btn !text-[13px] !py-4" onClick={start}>¡Comenzar campaña!</button>
            <button className="px-btn !bg-slate-600 !text-white" onClick={() => setManual(true)}>Manual y reglas</button>
          </div>
        </div>
      </div>
      {manual && <Manual onClose={() => setManual(false)} />}
    </div>
  );
}

// ---------------------------------------------------------------- partida --------------
function viewerOf(): { viewer: Player | null; hidden: boolean } {
  const hs = humans();
  if (hs.length === 0) return { viewer: null, hidden: false };
  if (G.mode === "solo") return { viewer: hs[0], hidden: false };
  const pr = PROMPT;
  const cur = G.current >= 0 ? G.players[G.current] : null;
  if (pr && pr.kind === "hotseat") return { viewer: G.players[pr.who], hidden: true };
  if (cur && !cur.isBot) return { viewer: cur, hidden: false };
  if (pr && pr.who >= 0 && !G.players[pr.who].isBot) return { viewer: G.players[pr.who], hidden: false };
  return { viewer: hs[0], hidden: true };
}

function GameScreen() {
  const [tile, setTile] = useState<number | null>(null);
  const [manual, setManual] = useState(false);
  const [fast, setFast] = useState(false);
  const { viewer, hidden } = viewerOf();
  const pr = PROMPT;
  const gov = G.governor !== null ? G.players[G.governor] : null;
  const toggleFast = () => {
    const f = !fast;
    setFast(f);
    SPEED = f ? 0.4 : 1;
    BOT_MS = f ? 250 : 650;
  };
  // Móvil: hoja inferior abierta ("hand" | "log" | "menu" | id de jugador)
  const [sheet, setSheet] = useState<null | "hand" | "log" | "menu" | number>(null);
  const [cam, setCam] = useState<"travel" | "map">("travel");
  const stage = (
    <div className="relative">
      {cam === "travel" ? (
        <TravelBoard onTile={setTile} height={MOBILE ? "min(64dvh, 124vw)" : "min(76dvh, 64vw)"} hud={<TravelHud withAction={!MOBILE} />} />
      ) : (
        <Board onTile={setTile}>{MOBILE ? <MobileCenter /> : <CenterPanel />}</Board>
      )}
      <LandingCard />
    </div>
  );
  const camBtn = (
    <button className="px-btn !text-[10px] !py-2 !px-3 !bg-slate-600 !text-white shrink-0" onClick={() => setCam(cam === "travel" ? "map" : "travel")}>
      Vista: {cam === "travel" ? "Viaje" : "Mapa"}
    </button>
  );
  const logSheet = sheet === "log" && (
    <Sheet title="REGISTRO" onClose={() => setSheet(null)}>
      <div className="flex flex-col gap-1">
        {G.log.slice(-80).map((l) => (
          <div key={l.id} className={"text-[19px] leading-[1.1] " + (LOG_TONE[l.tone] ?? "text-slate-300") + (l.tone === "turn" ? " border-t border-slate-700 pt-1 mt-1" : "")}>{l.text}</div>
        ))}
      </div>
    </Sheet>
  );
  const stratMine = !!pr && pr.kind === "strategy" && !pr.auto;
  const played = stratMine ? (pr!.data?.played ?? 0) : -1;
  useEffect(() => {
    if (!MOBILE) return;
    if (stratMine && played < 2) setSheet("hand");
    else if (!stratMine) setSheet((s) => (s === "hand" ? null : s));
  }, [stratMine, played]);
  const modals = (
    <>
      {tile !== null && <TileModal i={tile} onClose={() => setTile(null)} />}
      {G.election && <ElectionOverlay />}
      {pr && pr.show && !pr.data?.inElection && (pr.kind === "choice" || pr.kind === "notice" || pr.kind === "hotseat") && <ChoiceModal key={pr.id} pr={pr} />}
      {pr && pr.show && pr.kind === "debateVote" && <DebateModal key={pr.id} pr={pr} />}
      {pr && pr.show && pr.kind === "trade" && <TradeModal key={pr.id} pr={pr} />}
      {manual && <Manual onClose={() => setManual(false)} />}
      {G.over && <EndScreen onMenu={resetGame} />}
    </>
  );
  if (MOBILE)
    return (
      <div className="min-h-screen px-1.5 pt-1.5 pb-[96px]">
        <header className="px-box !shadow-none px-2 py-1.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Sprite name="crown" size={20} />
            <div className="min-w-0">
              <div className={px + " text-[11px] text-amber-300 whitespace-nowrap"}>AÑO {G.round}/{G.total}</div>
              <div className="mt-1"><ElectionTag /></div>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {camBtn}
            <button className="px-btn !text-[10px] !py-2 !px-3 !bg-slate-600 !text-white shrink-0" onClick={() => setSheet("menu")}>Menú</button>
          </div>
        </header>
        <div className="grid grid-cols-2 gap-1.5 mt-1.5">
          {G.players.map((p) => (
            <PlayerChip key={p.id} p={p} onClick={() => setSheet(p.id)} />
          ))}
        </div>
        <div className="mt-1.5">{stage}</div>
        <LogPanel onOpen={() => setSheet("log")} />
        <ActionBar viewer={viewer} hidden={hidden} onHand={() => setSheet("hand")} />
        {sheet === "hand" && viewer && !hidden && <HandSheet viewer={viewer} onClose={() => setSheet(null)} />}
        {logSheet}
        {sheet === "menu" && (
          <Sheet title="MENÚ" onClose={() => setSheet(null)}>
            <div className="flex flex-col gap-3">
              {viewer && (
                <div className="px-box !shadow-none p-2">
                  <div className={px + " text-[9px] text-amber-300 mb-1.5"}>MI AGENDA · {PARTIES[viewer.party].short.toUpperCase()} {agendaDone(viewer)}/{GOALS[viewer.party].length}</div>
                  <AgendaList p={viewer} detail />
                  <p className="text-[16px] leading-tight text-slate-400 mt-2">Gana quien cumpla toda su Agenda y tenga más Años Gobernados. Si nadie la cumple al final del plazo, la campaña se prorroga 4 años.</p>
                </div>
              )}
              <button className="px-btn !bg-slate-600 !text-white" onClick={toggleFast}>Ritmo: {fast ? "Rápido" : "Normal"}</button>
              <button className="px-btn" onClick={() => { setSheet(null); setManual(true); }}>Manual y reglas</button>
              <button className="px-btn !bg-rose-700 !text-white" onClick={() => { if (window.confirm("¿Abandonar la partida actual?")) resetGame(); }}>Salir de la partida</button>
            </div>
          </Sheet>
        )}
        {typeof sheet === "number" && G.players[sheet] && (
          <Sheet title="PARTIDO" onClose={() => setSheet(null)}>
            <PlayerCard p={G.players[sheet]} />
          </Sheet>
        )}
        {modals}
      </div>
    );
  return (
    <div className="min-h-screen p-2 sm:p-4">
      <header className="max-w-[1280px] mx-auto flex flex-wrap items-center justify-between gap-2 px-box px-3 py-2">
        <div className="flex items-center gap-2">
          <Sprite name="crown" size={26} />
          <h1 className={px + " text-[12px] sm:text-[15px] text-amber-400 title-glow"}>CAMPAÑA Y PODER</h1>
        </div>
        <div className="flex items-center gap-3 text-[19px]">
          <span className={px + " text-[10px] text-amber-300"}>AÑO {G.round}/{G.total}</span>
          <ElectionTag />
          <span className="flex items-center gap-1 text-slate-300"><Sprite name="crown" size={16} />{gov ? <b style={{ color: partyAccentOf(gov) }}>{nm(gov)}</b> : "Vacante"}</span>
        </div>
        <div className="flex gap-2">
          {camBtn}
          <button className="px-btn !text-[9px] !py-2 !bg-slate-600 !text-white" onClick={toggleFast}>Ritmo: {fast ? "Rápido" : "Normal"}</button>
          <button className="px-btn !text-[9px] !py-2" onClick={() => setManual(true)}>Manual y reglas</button>
          <button className="px-btn !text-[9px] !py-2 !bg-rose-700 !text-white" onClick={() => { if (window.confirm("¿Abandonar la partida actual?")) resetGame(); }}>Salir</button>
        </div>
      </header>
      <div className="max-w-[1280px] mx-auto mt-3 flex flex-col xl:flex-row gap-4">
        <div className="flex-1 min-w-0">
          {stage}
          {cam === "travel" && <LogPanel onOpen={() => setSheet("log")} />}
          <HandPanel viewer={viewer} hidden={hidden} />
        </div>
        <aside className="xl:w-[330px] flex flex-col gap-3">
          {G.players.map((p) => (
            <PlayerCard key={p.id} p={p} />
          ))}
        </aside>
      </div>
      {logSheet}
      {modals}
    </div>
  );
}

function App() {
  useVersion();
  const mobile = useIsMobile();
  MOBILE = mobile;
  useEffect(() => {
    document.body.classList.toggle("mob", mobile);
  }, [mobile]);
  return G ? <GameScreen /> : <Setup />;
}

ReactDOM.createRoot(document.getElementById("root")!).render(<App />);
