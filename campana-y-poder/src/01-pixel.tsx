// =====================================================================================
//  Sprites de píxeles al estilo MESA QUEST: filas de texto + paleta -> SVG (sin suavizado)
// =====================================================================================
const PX_PAL: Record<string, string> = {
  k: "#020617", w: "#f8fafc", y: "#eab308", Y: "#fde68a", o: "#f97316", r: "#dc2626", R: "#fca5a5",
  b: "#2563eb", B: "#93c5fd", g: "#16a34a", G: "#86efac", p: "#7c3aed", P: "#c4b5fd", n: "#92400e",
  s: "#64748b", S: "#cbd5e1", c: "#06b6d4", C: "#a5f3fc", m: "#d946ef", d: "#1e293b", t: "#d6b98a",
};

const SPRITE_SRC: Record<string, string> = {
  crown: `
........
y..yy..y
yy.yy.yy
yyyyyyyy
yryyyyry
yyyyyyyy
yoooooyy
........`,
  coin: `
..oooo..
.oyyyyo.
oyyYYyyo
oyYyyyyo
oyYyyyyo
oyyyyyyo
.oyyyyo.
..oooo..`,
  vote: `
...ww...
...ww...
.wwwwww.
bbbbbbbb
bBBBBBBb
bBkkkkBb
bBBBBBBb
bbbbbbbb`,
  flame: `
...r....
..rr....
..rrr.r.
.rrorrr.
.rooorr.
rrooyorr
.rooyor.
..rrrr..`,
  star: `
...yy...
...yy...
yyyyyyyy
.yyyyyy.
..yyyy..
..yyyy..
.yy..yy.
yy....yy`,
  shield: `
.bbbbbb.
bBBbbbbb
bBBbbbbb
bBbbbbbb
bbbbbbbb
.bbbbbb.
..bbbb..
...bb...`,
  card: `
bbbbb...
bBwBb...
bBBBbrrr
bbbbRwRr
..rRRRRr
..rRwRRr
..rRRRRr
..rrrrrr`,
  dot: `
........
..wwww..
.wwwwww.
.wwwwww.
.wwwwww.
.wwwwww.
..wwww..
........`,
  // --- emblemas de partidos
  e_alianza: `
...bb...
...bb...
bbbbbbbb
.bbBBbb.
..bBBb..
..bbbb..
.bb..bb.
bb....bb`,
  e_frente: `
......rr
....rrRr
..rrrrRr
rrrrrrRr
rrrrrrRr
..rrrrRr
..rr..rr
..r.....`,
  e_orden: `
ssssssss
sSSssSSs
sSSssSSs
ssssssss
.sSSSSs.
.sSSSSs.
..sSSs..
...ss...`,
  e_verde: `
......gg
....gggg
..gggGgg
.gggGggg
.ggGgggg
gggGgggg
gg.g....
g.......`,
  e_libre: `
..nnnn..
...nn...
..oyyo..
.oyykyo.
.oyyyyo.
.oykyyo.
.oyyyyo.
..oooo..`,
  e_maquinaria: `
...pp...
.p.pp.p.
.pppppp.
pp....pp
pp....pp
.pppppp.
.p.pp.p.
...pp...`,
  // --- tipos de casilla
  t_go: `
...yy...
..yyyy..
.yyyyyy.
yyyyyyyy
.y.yy.y.
.y.yy.y.
.y.yy.y.
yyyyyyyy`,
  t_tribunal: `
..ssss..
.sSSSSs.
.sSSSSs.
..ssss.n
.....nn.
...nn...
..nn....
.nn.....`,
  t_cumbre: `
.bb..rr.
bbbbrrrr
bbbbrrrr
.bb..rr.
.bb..rr.
.bb..rr.
bbbbrrrr
bbbbrrrr`,
  t_crisis: `
...yy...
..yyyy..
..ykky..
.yykkyy.
.yykkyy.
yyyyyyyy
yyykkyyy
yyyyyyyy`,
  t_action: `
bbbbb...
bBwBb...
bBBBbrrr
bbbbRwRr
..rRRRRr
..rRwRRr
..rRRRRr
..rrrrrr`,
  t_debate: `
.wwwwww.
wwwwwwww
wkwkwkww
wwwwwwww
.wwwwww.
..ww....
.w......
........`,
  // --- sectores (uno por pareja de color)
  g_servicios: `
...cc...
...cc...
..cccc..
..cCcc..
.cCcccc.
.ccccBc.
..cccc..
...cc...`,
  g_bienestar: `
...rr...
..rrrr..
.rrrrrr.
rrrrrrrr
.wwwwww.
.wwkkww.
.wwkkww.
.wwwwww.`,
  g_educacion: `
.mmmmmm.
mwwwwwwm
mwkkkkwm
mwwwwwwm
mwkkkkwm
mwwwwwwm
mwwwwwwm
.mmmmmm.`,
  g_salud: `
oooooooo
ooowwooo
ooowwooo
owwwwwwo
owwwwwwo
ooowwooo
ooowwooo
oooooooo`,
  g_medios: `
.s....s.
..s..s..
rrrrrrrr
rwwwwwwr
rwBBBBwr
rwBBBBwr
rwwwwwwr
rrrrrrrr`,
  g_energia: `
....yy..
...yy...
..yyy...
.yyyyyy.
...yyy..
...yy...
..yy....
..y.....`,
  g_seguridad: `
.gggggg.
gggwwggg
gggwwggg
gwwwwwwg
gggwwggg
gggwwggg
.gggggg.
..gggg..`,
  g_finanzas: `
...bb...
..bbbb..
.bbbbbb.
bbbbbbbb
.w.w.w.w
.w.w.w.w
.w.w.w.w
bbbbbbbb`,
};

const spriteCache = new Map<string, string>();

/** Convierte un sprite en una data-URI SVG con contorno de 1 px (legible sobre cualquier fondo). */
function spriteUri(name: string): string {
  const hit = spriteCache.get(name);
  if (hit) return hit;
  const src = SPRITE_SRC[name];
  if (!src) return "";
  const rows = src.split("\n").filter((r) => r.length > 0);
  const h = rows.length;
  const w = Math.max(...rows.map((r) => r.length));
  const grid = rows.map((r) => r.padEnd(w, "."));
  const at = (x: number, y: number) => (y >= 0 && y < h && x >= 0 && x < w ? grid[y][x] : ".");
  const rects: string[] = [];
  const W = w + 2;
  const H = h + 2;
  for (let y = -1; y <= h; y++) {
    let x = -1;
    while (x <= w) {
      const c = at(x, y);
      let color: string | null = null;
      if (c !== ".") color = PX_PAL[c] ?? "#fff";
      else if (at(x - 1, y) !== "." || at(x + 1, y) !== "." || at(x, y - 1) !== "." || at(x, y + 1) !== ".") color = PX_PAL.k;
      if (!color) {
        x++;
        continue;
      }
      let len = 1;
      const same = (xx: number) => {
        const cc = at(xx, y);
        let col: string | null = null;
        if (cc !== ".") col = PX_PAL[cc] ?? "#fff";
        else if (at(xx - 1, y) !== "." || at(xx + 1, y) !== "." || at(xx, y - 1) !== "." || at(xx, y + 1) !== ".") col = PX_PAL.k;
        return col;
      };
      while (x + len <= w && same(x + len) === color) len++;
      rects.push(`<rect x="${x + 1}" y="${y + 1}" width="${len}" height="1" fill="${color}"/>`);
      x += len;
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" shape-rendering="crispEdges">${rects.join("")}</svg>`;
  const uri = "data:image/svg+xml;utf8," + encodeURIComponent(svg);
  spriteCache.set(name, uri);
  return uri;
}

function Sprite(props: { name: string; size?: number; className?: string; title?: string }) {
  const size = props.size ?? 24;
  return (
    <img
      className={"pixel inline-block shrink-0 " + (props.className ?? "")}
      src={spriteUri(props.name)}
      width={size}
      height={size}
      alt={props.title ?? ""}
      title={props.title}
      draggable={false}
    />
  );
}
