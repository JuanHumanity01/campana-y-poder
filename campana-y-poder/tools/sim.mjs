// Simulación sin interfaz: partidas de solo bots para detectar errores de reglas/flujo.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { transformSync } from "esbuild";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const files = ["00-data.tsx", "02-engine.tsx", "03-ai.tsx"];
let code = files.map((f) => readFileSync(path.join(root, "src", f), "utf8")).join("\n");
code = `globalThis.React={useState(){},useEffect(){},useRef(){},useMemo(){},useSyncExternalStore(){}};\n` + code + `
SPEED=0; BOT_MS=0; globalThis.__onEmit=()=>{ if(G) check(); };
const out={games:0,errors:[],stats:{}};
let govSeq=[];
function check(){
  if(G.governor!==null&&govSeq[govSeq.length-1]!==G.governor)govSeq.push(G.governor);
  for(const p of G.players){
    if(p.votes<0||p.money<0||p.scandal<0||p.hand.length>MAX_HAND||!Number.isFinite(p.votes)||!Number.isFinite(p.money)) throw new Error("invariante: "+JSON.stringify({id:p.id,v:p.votes,m:p.money,s:p.scandal,h:p.hand.length}));
  }
}
globalThis.__onTurn=()=>{ for(const p of G.players){ if(p.scandal>=limitOf(p) && !p.inTribunal) throw new Error("escándalo sin tribunal "+nm(p)+" "+p.scandal); } };
async function one(n,years){
  const parties=shuffle(PARTY_IDS).slice(0,n);
  govSeq=[];
  startGame({mode:"sim",seats:parties.map((x,i)=>({party:x,name:"J"+i})),years});
  const t0=Date.now();
  while(!G.over){
    await new Promise(r=>setTimeout(r,1));
    check();
    if(Date.now()-t0>30000) throw new Error("timeout partida: ronda "+G.round+" turno "+G.current+" prompt "+(PROMPT&&PROMPT.kind));
  }
  const st=standings();
  out.stats[st[0].party]=(out.stats[st[0].party]||0)+1;
  out.games++;
  return {rounds:G.round,log:G.log.length,winner:st[0].party,years:st.map(p=>p.years),changes:govSeq.length-1,rolls:G.log.filter(l=>l.text.includes("lanza los dados")).length,dobles:G.log.filter(l=>l.text.includes("¡DOBLE!")).length,tres:G.log.filter(l=>l.text.includes("dobles seguidos")).length,elections:Math.floor((years-1)/4),base:years,gl:G.players.map(p=>({pt:p.party,d:{...p.goalsDone}})),end:G.round,completos:G.players.filter(agendaComplete).length,tribunals:G.log.filter(l=>l.text.startsWith("TRIBUNAL")).length};
}
globalThis.__run=async function(N){
  const res=[];
  for(let i=0;i<N;i++){
    try{ const t0=Date.now(); res.push(await one(2+(i%5),[12,16,24][i%3])); console.error("juego",i,"ok",Date.now()-t0,"ms"); }
    catch(e){ out.errors.push(String(e&&e.stack||e)); }
  }
  console.log(JSON.stringify(out));
  console.log("cuota media del campeón:",(res.reduce((s,r)=>s+Math.max(...r.years)/r.years.reduce((a,b)=>a+b,0),0)/res.length).toFixed(2));
  console.log("ejemplo",JSON.stringify(res.slice(0,5)));
  console.log("cambios de gobierno / elecciones:",(res.reduce((a,r)=>a+r.changes,0)/res.reduce((a,r)=>a+r.elections,0)).toFixed(2),"(1 = siempre cambia; 0 = nunca)");
  { const r=res.reduce((a,x)=>a+x.rolls,0), d=res.reduce((a,x)=>a+x.dobles,0), t=res.reduce((a,x)=>a+x.tres,0); console.log("dobles:",(100*d/r).toFixed(1)+"% de las tiradas; triples:",t,"en",res.length,"partidas"); }
  { const ext=res.filter(r=>r.end>r.base); const mx=Math.max(...res.map(r=>r.end-r.base)); console.log("prórroga en",ext.length,"de",res.length,"partidas; años extra medios (solo prorrogadas):",(ext.reduce((a,r)=>a+r.end-r.base,0)/Math.max(1,ext.length)).toFixed(1),"; máx extra:",mx,"; sin Agenda completa:",res.filter(r=>r.completos===0).length); }
  { const agg={}; for(const r of res) for(const x of r.gl) for(const g of GOALS[x.pt]){ const k=x.pt+":"+g.id; agg[k]=agg[k]||[0,0]; agg[k][1]++; if(x.d[g.id])agg[k][0]++; } console.log("metas cumplidas al final:",Object.entries(agg).map(([k,v])=>k+" "+Math.round(100*v[0]/v[1])+"%").join(" | ")); }
  console.log("tribunales por partida (prom):",(res.reduce((s,r)=>s+r.tribunals,0)/res.length).toFixed(2));
  process.exit(out.errors.length?1:0);
};
`;
const js = transformSync(code, { loader: "tsx", target: "node20" }).code;
mkdirSync(path.join(root, ".tmp"), { recursive: true });
const f = path.join(root, ".tmp", "sim.bundle.mjs");
writeFileSync(f, js + "\n__run(Number(process.env.N||60));\n");
await import(pathToFileURL(f).href);
