/* Módulo Estudio. Datos (esquema 1):
   m materias       {id, n nombre, d días de cursada (0=dom…6=sáb)}
   e evaluaciones   {id, m id de materia, k "parcial"|"final"|"entrega", n título (opcional), f fecha AAAA-MM-DD, nota número o null, h 1 si ya se rindió o entregó}
   (cada materia puede tener st estado "c"|"r"|"a" y co correlativas [ids de materias que hay que aprobar antes])
   s sesiones       {id, m id de materia, f fecha AAAA-MM-DD, min minutos, c creada}
   El reloj en marcha vive en este dispositivo (clave sb_estudio_reloj) y no se sincroniza. Las notas de clase se crean en Notas con la etiqueta #clase #nombre-de-la-materia.
   «Resumir, desarrollar o traducir un texto» (1.39.0; traducir desde 1.40.0; guía para desarrollar desde 1.41.0): ver el bloque de más abajo; no guarda datos propios, solo crea notas con #resumen, #desarrollo, #guia o #traduccion. */
(function () {
const {esc, norm, ymd, uid, sumar, dias, dmy, eventos} = SB.u, D = () => SB.datos("estudio");
const TIPO = {parcial: "Parcial", final: "Final", entrega: "Entrega"}, AV = {parcial: [7, 3, 1], final: [7, 3, 1], entrega: [3, 1]};
const NOM = ["D", "L", "M", "M", "J", "V", "S"], ORDEN = [1, 2, 3, 4, 5, 6, 0], RK = "sb_estudio_reloj";
const mat = id => D().m.find(x => x.id === id);
const slug = s => norm(s).replace(/[^a-z0-9_]+/g, "-").replace(/^-+|-+$/g, "") || "materia";
const num = n => String(n).replace(".", ",");
const hm = min => min >= 60 ? Math.floor(min / 60) + " h" + (min % 60 ? " " + (min % 60) + " min" : "") : min + " min";
const hms = ms => { const s = Math.max(0, Math.floor(ms / 1000)), p = n => String(n).padStart(2, "0"); return p(Math.floor(s / 3600)) + ":" + p(Math.floor(s / 60) % 60) + ":" + p(s % 60); };
const reloj = () => { const r = SB.almacen.leer(RK, null); return r && r.m && r.t0 ? r : null; };
const cuando = (f, h) => { const d = dias(f, h); return d === 0 ? "Hoy" : d === 1 ? "Mañana" : "En " + d + " días"; };
const nomEval = e => TIPO[e.k] + (e.n ? ": " + e.n : "") + (mat(e.m) ? " · " + mat(e.m).n : "");
const sesiones7 = () => { const d = sumar(ymd(), -6); return D().s.filter(x => x.f >= d); };
const promedio = id => { const n = D().e.filter(e => e.m === id && typeof e.nota === "number").map(e => e.nota); return n.length ? {p: n.reduce((a, b) => a + b, 0) / n.length, n: n.length} : null; };
const ST = {"": "Sin cursar", c: "Cursando", r: "Regular", a: "Aprobada"};   // estado de la materia (m.st) y correlativas que hay que aprobar antes (m.co)
const faltan = m => (m.co || []).map(mat).filter(x => x && x.st !== "a");
const estadoHtml = m => { const fl = faltan(m), otras = D().m.filter(o => o.id !== m.id);
  return `<div class="fila-b"><select data-c="st" data-id="${esc(m.id)}" aria-label="Estado de la materia">${Object.keys(ST).map(k => `<option value="${k}"${(m.st || "") === k ? " selected" : ""}>${ST[k]}</option>`).join("")}</select></div>`
    + (!m.st ? `<small>${fl.length ? "🔒 Te falta aprobar: " + esc(fl.map(x => x.n).join(", ")) : "✅ Habilitada para cursar"}</small>` : "")
    + (otras.length ? `<details><summary>Correlativas (${(m.co || []).length})</summary><small>Marcá las que tenés que aprobar antes de esta.</small>${otras.map(o => `<label class="fila"><input type="checkbox" data-c="cor" data-id="${esc(m.id)}" data-o="${esc(o.id)}"${(m.co || []).includes(o.id) ? " checked" : ""}> ${esc(o.n)}</label>`).join("")}</details>` : ""); };
const progreso = () => { const M = D().m, t = M.length, a = M.filter(m => m.st === "a").length, cu = M.filter(m => m.st === "c").length, hab = M.filter(m => !m.st && !faltan(m).length), p = t ? Math.round(100 * a / t) : 0;
  return t ? `<section class="card"><h3>🎓 Avance de la carrera</h3><div style="height:8px;border-radius:4px;background:rgba(128,128,128,.25)"><i style="display:block;height:8px;border-radius:4px;background:#1c3556;width:${p}%"></i></div><p>${a} de ${t} materias aprobadas (${p} %)${cu ? " · " + cu + " cursando" : ""}</p>${hab.length ? `<small>Habilitadas para cursar: ${hab.map(m => esc(m.n)).join(", ")}</small>` : ""}</section>` : ""; };
let tic = 0;   // temporizador que mueve el reloj en pantalla
const guardar = () => SB.guardar("estudio");
const sesion = (m, min, f) => { D().s.unshift({id: uid(), m, f: f || ymd(), min, c: Date.now()}); guardar(); };

/* ======================= Resumir, desarrollar o traducir un texto (1.39.0; traducir, 1.40.0; guía, 1.41.0) =======================
   Material de estudio desde .txt, .md, .docx o .pdf (los lectores son los de Tarjetas) o escrito a mano, en cualquier idioma.
   - Resumir sin IA: elige las frases más importantes del propio texto (extractivo; sin diccionarios, así que sirve para cualquier idioma, incluidos los que no separan palabras con espacios).
   - Con IA local (Ajustes → IA local): resume reescribiendo, desarrolla o traduce; los textos largos se hacen por partes y se unen.
   - Guía para desarrollar (1.41.0), sin IA: saca las palabras clave del texto, agrupa las oraciones por tema y arma, para cada tema, la frase central y preguntas para que el desarrollo lo escribas vos (o se lo pidas a una IA). No inventa ni explica nada: solo ordena lo que ya está en tu texto.
   - Traducir a español (1.40.0): detecta solo el idioma del texto (por la escritura y por las palabras más comunes de cada idioma; si no está seguro, no adivina) y lo traduce con la IA local, por partes si es largo. Si el texto ya está en español lo avisa. Sin IA no se puede traducir.
   - «Copiar pedido para una IA»: el mismo pedido listo para pegar en una conversación.
   El resultado se puede guardar en Notas (#resumen, #desarrollo, #guia o #traduccion, y la etiqueta de la materia si elegiste una). El borrador y el resultado viven en memoria: no se guardan hasta que tocás «Guardar en Notas». */
const MAXTX = 100000, RS_TIT = {resumir: "Resumen", desarrollar: "Desarrollo", guia: "Guía", traducir: "Traducción"}, RS_ETQ = {resumir: "resumen", desarrollar: "desarrollo", guia: "guia", traducir: "traduccion"}, RS_BTN = {resumir: "Resumir", desarrollar: "Desarrollar", guia: "Armar guía", traducir: "Traducir"}, GUIA_MAX = {corto: 6, medio: 12, largo: 24}, RS_LARGO = {corto: "Corto", medio: "Medio", largo: "Largo"};
const RS_IDIOMA = [["", "Igual que el texto"], ["español", "Español"], ["inglés", "Inglés"], ["portugués", "Portugués"], ["francés", "Francés"], ["alemán", "Alemán"], ["italiano", "Italiano"]];
const rs = {texto: "", nombre: "", modo: "resumir", largo: "medio", mat: "", idioma: "", res: null, trab: null, msg: "", err: false, cargando: false, forzable: false, forzar: false};
const FIN = ".!?…。！？", CIERRE = "\"'”’»」』）)]", CJK = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\u0e00-\u0e7f]/;
/* Oraciones: corta en . ! ? … 。 ！ ？ (no en «3.5» ni «www.sitio.com») y en cada renglón; si lo que sigue empieza en minúscula (etc., p. ej.) se vuelve a unir. */
function oraciones(texto) {
  const out = []; let pi = 0;
  String(texto || "").replace(/\r/g, "").split(/\n+/).forEach(par => {
    par = par.replace(/[\u200b\u00a0]/g, " ").replace(/\s+/g, " ").trim(); if (!par) return; pi++;
    const tr = []; let ini = 0;
    for (let i = 0; i < par.length; i++) {
      if (FIN.indexOf(par[i]) < 0) continue;
      let j = i; while (j + 1 < par.length && FIN.indexOf(par[j + 1]) >= 0) j++;
      while (j + 1 < par.length && CIERRE.indexOf(par[j + 1]) >= 0) j++;
      if (/[。！？]/.test(par[i]) || j + 1 >= par.length || par[j + 1] === " ") { tr.push(par.slice(ini, j + 1).trim()); ini = j + 1; }
      i = j;
    }
    if (par.slice(ini).trim()) tr.push(par.slice(ini).trim());
    tr.forEach(x => { const p = out[out.length - 1]; if (p && p.p === pi && /^\p{Ll}/u.test(x)) p.s += " " + x; else out.push({s: x, p: pi}); });
  });
  return out.map(o => o.s);
}
/* Términos de una oración: palabras sin tildes y acortadas a 6 letras (agrupa «estudio», «estudiar», «estudiantes»); en chino, japonés y tailandés, pares de caracteres. */
function terminosPares(s) {   // [[término acortado, palabra tal cual estaba escrita]]
  const out = [];
  (String(s).toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || []).forEach(w => {
    if (CJK.test(w)) { const cs = Array.from(w); if (cs.length < 2) out.push([w, w]); else for (let i = 0; i + 1 < cs.length; i++) out.push([cs[i] + cs[i + 1], cs[i] + cs[i + 1]]); return; }
    const o = w; w = w.normalize("NFD").replace(/[\u0300-\u036f]/g, ""); if (w.length < 3 && !/\d/.test(w)) return;
    out.push([w.length > 6 ? w.slice(0, 6) : w, o]);
  });
  return out;
}
const terminos = s => terminosPares(s).map(x => x[0]);
const RS_CUPO = {corto: [0.08, 3, 5], medio: [0.18, 5, 10], largo: [0.3, 8, 20]};
/* Resumen sin IA: puntúa cada oración por cuánto pesan sus términos repetidos en todo el texto (los que están en casi todas las oraciones, como «de» o «the», casi no pesan),
   saltea las que repiten lo ya elegido y devuelve las mejores en el orden original. */
function resumirLocal(texto, largo) {
  const S = oraciones(texto), n = S.length, c = RS_CUPO[largo] || RS_CUPO.medio, k = Math.max(c[1], Math.min(c[2], Math.round(n * c[0])));
  if (n <= k) return {items: S, total: n, igual: true};
  const T = S.map(terminos), tf = new Map(), df = new Map();
  T.forEach(ts => { ts.forEach(t => tf.set(t, (tf.get(t) || 0) + 1)); new Set(ts).forEach(t => df.set(t, (df.get(t) || 0) + 1)); });
  const peso = t => { const f = tf.get(t); return f >= 2 ? (1 + Math.log(f)) * Math.log((n + 1) / df.get(t)) : 0; };
  const sets = T.map(ts => new Set(ts)), pts = T.map((ts, i) => ts.length < 3 ? -1 : [...sets[i]].reduce((a, t) => a + peso(t), 0) / Math.sqrt(ts.length) * (i === 0 ? 1.25 : 1));
  const orden = pts.map((p, i) => i).sort((a, b) => pts[b] - pts[a] || a - b), elegidas = [], rezago = [];
  const parecida = (a, b) => { let comun = 0; sets[a].forEach(t => { if (sets[b].has(t)) comun++; }); return comun / (sets[a].size + sets[b].size - comun || 1) > 0.5; };
  for (const i of orden) { if (elegidas.length >= k) break; if (pts[i] < 0) continue; if (elegidas.some(j => parecida(i, j))) rezago.push(i); else elegidas.push(i); }
  for (const i of rezago) { if (elegidas.length >= k) break; elegidas.push(i); }
  return {items: elegidas.sort((a, b) => a - b).map(i => S[i]), total: n, igual: false};
}
/* Detectar el idioma (1.40.0). Sin internet ni diccionarios grandes: primero mira la escritura (cirílico, kana, hangul, árabe…) y, si es alfabeto latino, cuenta las palabras más comunes de cada idioma (el, the, der, le…).
   Devuelve {cod, n nombre, seguro} o null si no puede (texto muy corto o idiomas parejos): prefiere decir «no sé» a adivinar. */
const ESCRITURAS = [["kana", /[\u3040-\u30ff]/gu], ["han", /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/gu], ["hangul", /[\u1100-\u11ff\uac00-\ud7af]/gu], ["cirilico", /[\u0400-\u04ff]/gu], ["arabe", /[\u0600-\u06ff]/gu], ["hebreo", /[\u0590-\u05ff]/gu], ["griego", /[\u0370-\u03ff]/gu], ["tailandes", /[\u0e00-\u0e7f]/gu], ["devanagari", /[\u0900-\u097f]/gu], ["latino", /\p{Script=Latin}/gu]];
const IDIOMAS_LAT = {
  es: ["español", "el la los las de del que y en un una es por con para no se su al lo como más pero sus le ya este sí porque esta entre cuando muy sin sobre también me hasta hay donde quien desde todo nos todos les ni contra otros ese eso ante ellos esto antes algunos unos yo otro otra tanto estos mucho nada cual poco ella son fue ser está están era han ha había tiene tienen"],
  en: ["inglés", "the of and to in is that it for as with was on be by this are from or an at not have but which you they his her has had we been will would there their what all were when can said if more one about out up so do them into than its who also these other our time only may some could now over such after most any new two first where just like even because how well those then through between before"],
  pt: ["portugués", "os as de do da dos das que e em um uma é por com para não se sua ao como mais mas seu já ou este isso também porque entre quando muito sem sobre até onde quem desde todo nós durante todos eles são foi ser está estão pelo pela nos na no nas uns mesmo ela ele você tem têm era foram há"],
  fr: ["francés", "le la les de des du un une et est en que qui dans pour pas sur au aux avec ce cette ces il elle ils elles nous vous je tu on ne se son sa ses leur leurs mais ou où donc car plus par comme tout tous être avoir fait sont été très aussi bien sans sous entre chez"],
  de: ["alemán", "der die das und ist in den von zu mit sich des auf für nicht ein eine als auch es an werden aus er hat dass sie nach wird bei einer um am sind noch wie einem über einen so zum war haben nur oder aber vor zur bis mehr durch man sein wurde sei hier ihre dem"],
  it: ["italiano", "il lo la gli le di del della dei delle che e in un una è per con non si su al come più ma suo sua anche perché quando molto senza sopra fino dove chi da tutto noi durante tutti loro sono stato essere nel nella nei questo questa quello cui ha hanno ci"]
};
const PAL_LAT = Object.keys(IDIOMAS_LAT).map(c => ({c, n: IDIOMAS_LAT[c][0], w: new Set(IDIOMAS_LAT[c][1].split(" "))}));
function detectarIdioma(texto) {
  const m = String(texto || "").replace(/https?:\/\/\S+/g, " ").slice(0, 6000), cuenta = {}; let total = 0;
  ESCRITURAS.forEach(([k, re]) => { cuenta[k] = (m.match(re) || []).length; total += cuenta[k]; });
  if (total < 3) return null;
  const sh = k => cuenta[k] / total, hay = re => (m.match(re) || []).length;
  if (sh("kana") + sh("han") > 0.3) return cuenta.kana > 0.05 * (cuenta.kana + cuenta.han) ? {cod: "ja", n: "japonés", seguro: true} : {cod: "zh", n: "chino", seguro: true};
  if (sh("hangul") > 0.3) return {cod: "ko", n: "coreano", seguro: true};
  if (sh("cirilico") > 0.3) { const uk = hay(/[іїєґІЇЄҐ]/g), ru = hay(/[ыэёъЫЭЁЪ]/g); return uk >= 2 && uk > ru ? {cod: "uk", n: "ucraniano", seguro: true} : {cod: "ru", n: "ruso", seguro: ru > 0}; }
  if (sh("arabe") > 0.3) return hay(/[پچژگ]/g) ? {cod: "fa", n: "persa", seguro: true} : {cod: "ar", n: "árabe", seguro: true};
  if (sh("hebreo") > 0.3) return {cod: "he", n: "hebreo", seguro: true};
  if (sh("griego") > 0.3) return {cod: "el", n: "griego", seguro: true};
  if (sh("tailandes") > 0.3) return {cod: "th", n: "tailandés", seguro: true};
  if (sh("devanagari") > 0.3) return {cod: "hi", n: "hindi", seguro: true};
  const toks = m.toLowerCase().match(/\p{L}+/gu) || []; if (toks.length < 4) return null;
  const extra = {es: hay(/[ñ¿¡]/g), pt: hay(/[ãõ]/g), de: hay(/ß/g)};
  const pun = PAL_LAT.map(x => { let h = extra[x.c] || 0; toks.forEach(w => { if (x.w.has(w)) h++; }); return {c: x.c, n: x.n, h}; }).sort((a, b) => b.h - a.h), a = pun[0], b = pun[1], r = a.h / toks.length;
  if (a.h < 2 || r < 0.1 || a.h < b.h * 1.15) return null;
  return {cod: a.c, n: a.n, seguro: a.h >= 3 && a.h >= b.h * 1.3 && r >= 0.15};
}
/* Guía para desarrollar (1.41.0), sin IA. Usa el mismo peso de términos que el resumen: las palabras que se repiten (y no son de las comunes de cada idioma) son los temas.
   Cada tema junta las oraciones donde aparece; si el texto son viñetas sueltas sin palabras repetidas, cada viñeta es un punto. Por punto devuelve la frase central, las palabras relacionadas y preguntas para desarrollarlo.
   Las preguntas se eligen por pistas del español («es el», «porque», «pero», números…); en otros idiomas salen las genéricas. Devuelve {puntos, total, omitidas, txt}. */
const TODAS_PAL = new Set(PAL_LAT.reduce((a, x) => a.concat([...x.w]), []));
const GUIA_PREG = [
  [/\b(se define como|se llama|se denomina|consiste en|significa|es el|es la|es un|es una|son los|son las)\b|^(?:[-*•·]|\d+[.)])?\s*[^:]{2,40}:\s/i, t => "¿Qué es «" + t + "» y en qué se diferencia de lo parecido?"],
  [/\b(porque|por eso|por lo tanto|debido a|se debe a|provoca|ocasiona|ya que|como resultado|causa)\b/i, () => "¿Cuál es la causa y cuál es la consecuencia?"],
  [/\b(pero|sin embargo|en cambio|a diferencia|mientras que|aunque)\b/i, () => "¿Qué contraste o diferencia hay, y por qué?"],
  [/\b(primero|luego|después|finalmente|etapas?|fases?|pasos?)\b/i, () => "¿Cuáles son los pasos, en orden?"],
  [/\d/, () => "¿Por qué importa este dato (cifra o fecha) y de dónde sale?"]
];
const VINETA = /^(?:[-*•·]|\d+[.)])\s+/;
function guiaLocal(texto, largo) {
  const S = oraciones(texto), n = S.length, vacio = {puntos: [], total: n, omitidas: 0, txt: ""}; if (n < 2) return vacio;
  const k = Math.min(n, GUIA_MAX[largo] || GUIA_MAX.medio), P = S.map(terminosPares), tf = new Map(), df = new Map(), forma = new Map();
  P.forEach(ps => { ps.forEach(([t, w]) => { tf.set(t, (tf.get(t) || 0) + 1); const f = forma.get(t) || new Map(); f.set(w, (f.get(w) || 0) + 1); forma.set(t, f); }); new Set(ps.map(x => x[0])).forEach(t => df.set(t, (df.get(t) || 0) + 1)); });
  const comun = t => { let b = "", c = 0; forma.get(t).forEach((v, w) => { if (v > c || (v === c && w.length > b.length)) { b = w; c = v; } }); return b; };
  const esStop = t => TODAS_PAL.has(comun(t)), peso = t => { const f = tf.get(t); return f >= 2 && !esStop(t) ? (1 + Math.log(f)) * Math.log((n + 1) / df.get(t)) : 0; };
  const sets = P.map(ps => new Set(ps.map(x => x[0]))), libre = new Set(S.map((s, i) => i)), puntos = [];
  /* ¿Son apuntes (viñetas o renglones cortos) o prosa? En apuntes cada renglón es una idea; en prosa solo cuentan las oraciones con algún término que se repite (las de relleno, como «Hoy es martes», se dejan). */
  const lineas = String(texto).split(/\n+/).map(x => x.trim()).filter(Boolean), conVineta = lineas.filter(l => VINETA.test(l)).length, largos = S.map(s => s.split(/\s+/).length).sort((a, b) => a - b);
  const apuntes = conVineta >= lineas.length / 2 || largos[Math.floor(largos.length / 2)] <= 8;
  const cand = [...tf.keys()].filter(t => peso(t) > 0).sort((a, b) => peso(b) * tf.get(b) - peso(a) * tf.get(a) || (a < b ? -1 : 1));
  for (const t of cand) { if (puntos.length >= k) break; const ids = [...libre].filter(i => sets[i].has(t)); if (ids.length < 2) continue; ids.forEach(i => libre.delete(i)); puntos.push({tema: t, ids}); }
  let omitidas = 0;
  [...libre].forEach(i => {   // oraciones sueltas: cada una es un punto; si dice «Tema: explicación», el tema es lo de antes de los dos puntos
    const ts = [...sets[i]].filter(x => !esStop(x)); if (ts.length < 2 || (!apuntes && !ts.some(x => peso(x) > 0))) return;
    if (puntos.length >= k) { omitidas++; return; }
    const m = S[i].match(/^(?:[-*•·]|\d+[.)])?\s*([^:.]{2,40}):\s/), pre = m ? new Set(terminos(m[1])) : null, base = m ? ts.filter(x => pre.has(x)) : ts;
    puntos.push({tema: (base.length ? base : ts).reduce((a, b) => comun(b).length > comun(a).length ? b : a), etq: m ? m[1].trim() : "", excl: pre, ids: [i]});
  });
  puntos.sort((a, b) => a.ids[0] - b.ids[0]);
  const pts = i => [...sets[i]].reduce((a, x) => a + peso(x), 0) / Math.sqrt(P[i].length || 1);
  const lista = puntos.map(pt => {
    const frase = S[pt.ids.reduce((a, b) => pts(b) > pts(a) ? b : a)].replace(VINETA, ""), cl = new Map();
    pt.ids.forEach(i => sets[i].forEach(x => { if (x !== pt.tema && !(pt.excl && pt.excl.has(x)) && !esStop(x)) cl.set(x, (cl.get(x) || 0) + 1); }));
    const claves = [...cl.keys()].sort((a, b) => peso(b) * cl.get(b) - peso(a) * cl.get(a) || comun(b).length - comun(a).length || (a < b ? -1 : 1)).slice(0, 3).map(comun), tema = pt.etq || comun(pt.tema), grupo = pt.ids.map(i => S[i]).join(" ");
    const preg = GUIA_PREG.filter(g => g[0].test(grupo)).slice(0, 2).map(g => g[1](tema)); if (!preg.length) preg.push("¿Cómo funciona «" + tema + "»?"); preg.push("Un ejemplo para explicarlo con tus palabras.");
    return {tema, claves, frase, mas: pt.ids.length - 1, preguntas: preg};
  });
  if (!lista.length) return vacio;
  const top = cand.slice(0, 8).map(comun);
  const txt = (top.length >= 3 ? "**Palabras clave:** " + top.join(" · ") + "\n\n" : "") + lista.map((x, i) => "## " + (i + 1) + ". " + x.tema + "\n" + (x.claves.length ? "**Relacionado:** " + x.claves.join(" · ") + "\n" : "") + "> " + x.frase + "\n" + (x.mas ? (x.mas === 1 ? "*Hay otra oración sobre esto en tu texto.*" : "*Hay otras " + x.mas + " oraciones sobre esto en tu texto.*") + "\n" : "") + x.preguntas.map(q => "- [ ] " + q).join("\n")).join("\n\n");
  return {puntos: lista, total: n, omitidas, txt};
}
/* Pedidos para la IA y para pegar en cualquier chat. */
const SISTEMA_RS = "Sos un docente que ayuda a estudiar y trabajás con textos en cualquier idioma. Usás solo la información del texto: no inventes datos, cifras, nombres ni citas. Respondés en Markdown, sin saludos ni comentarios sobre lo que hiciste.";
const LARGO_RES = {corto: "un resumen breve: de 3 a 5 viñetas con lo esencial", medio: "un resumen de 6 a 10 viñetas (o dos párrafos cortos) con las ideas principales", largo: "un resumen detallado, con subtítulos «##» por tema y viñetas que conserven las definiciones, fechas, cifras y nombres importantes"};
const LARGO_DES = {corto: "una explicación breve y clara, de unos pocos párrafos", medio: "una explicación completa, ordenada en secciones con subtítulos «##»", largo: "una explicación extensa y profunda, con subtítulos «##», el porqué de cada idea y un ejemplo corto cuando ayude"};
const idiomaDe = id => id ? "Escribí el resultado en " + id + "." : "Escribí el resultado en el mismo idioma del texto (si mezcla idiomas, el que predomine).";
function instruccion(modo, largo, idioma, parte) {   // al traducir, «idioma» es el idioma de origen (vacío si no se sabe)
  if (modo === "traducir") return "Traducí este texto al español" + (idioma ? " (está escrito en " + idioma + ")" : " (detectá vos en qué idioma está)") + ". Traducilo completo y fiel: sin resumir, sin explicar y sin agregar nada. Mantené el formato (títulos, viñetas, numeración, tablas y negritas). No traduzcas el código, las fórmulas, las direcciones web ni los nombres propios, y si alguna parte ya está en español, dejala tal cual. Usá un español claro y natural. Respondé solo con la traducción, en Markdown.";
  if (modo === "desarrollar") return "Desarrollá este material de estudio: tomá las ideas, apuntes o viñetas del texto y explicalos con más detalle, en prosa clara. Quiero " + (LARGO_DES[largo] || LARGO_DES.medio) + ". Definí los términos técnicos. Si sumás una explicación o un ejemplo que no está en el texto, marcalo con «(extra)». " + idiomaDe(idioma) + " Respondé en Markdown.";
  if (parte) return "Resumí esta parte de un texto más largo en viñetas, conservando las ideas, definiciones, fechas, cifras y nombres importantes. No agregues nada que no esté. " + idiomaDe("") + " Respondé en Markdown.";
  return "Hacé " + (LARGO_RES[largo] || LARGO_RES.medio) + ". Usá solo lo que dice el texto. " + idiomaDe(idioma) + " Respondé en Markdown.";
}
const pedidoRS = (texto, modo, largo, idioma, tope = 15000) => instruccion(modo, largo, idioma) + "\n\nTexto:\n---\n" + String(texto).slice(0, tope) + (String(texto).length > tope ? "\n[…el resto del texto no entró]" : "");
const limpiarMd = t => String(t || "").replace(/<think>[\s\S]*?<\/think>/gi, "").trim().replace(/^```(?:markdown|md)?[ \t]*\n/i, "").replace(/\n```\s*$/, "").trim();
/* Parte un texto largo en trozos de unos n caracteres, cortando en renglones o, si hace falta, en espacios. */
function partir(texto, n) {
  const out = []; let cur = "";
  String(texto || "").replace(/\r/g, "").split("\n").forEach(l => {
    l = l.trim(); if (!l) return;
    while (l.length > n) { let c = l.lastIndexOf(" ", n); if (c < n / 2) c = n; if (cur) { out.push(cur); cur = ""; } out.push(l.slice(0, c)); l = l.slice(c).trim(); }
    if (!l) return; if (cur && cur.length + l.length + 1 > n) { out.push(cur); cur = ""; } cur = cur ? cur + "\n" + l : l;
  });
  if (cur) out.push(cur); const res = [];   // un trozo muy corto se une al anterior en vez de perderse
  out.forEach(c => { if (res.length && c.length < 200) res[res.length - 1] += "\n" + c; else res.push(c); }); return res;
}
/* Con IA local. Resumir: cada parte se resume y, si hubo varias, se unen en un resumen final. Desarrollar y traducir: cada parte se procesa y se van pegando. */
async function procesarConIA(texto, op) {
  const I = window.SB && SB.ia && SB.ia.disponible() ? SB.ia : null; if (!I) throw new Error("La IA no está activada: activala en Ajustes → IA local.");
  const des = op.modo !== "resumir", todas = partir(texto, des ? 3000 : 6000), usar = todas.slice(0, des ? 10 : 14), sis = {role: "system", content: SISTEMA_RS}, hay = usar.length > 1;
  const pedir = async (instr, t) => limpiarMd(await I.chat([sis, {role: "user", content: instr + "\n\nTexto:\n" + t}], {signal: op.signal, temperatura: 0.3}));
  const avisar = (i, f) => { if (op.onProgreso) op.onProgreso(i, usar.length, f); }, cancelado = () => op.signal && op.signal.aborted, partes = []; let error = "";
  for (let i = 0; i < usar.length; i++) {
    if (cancelado()) break; avisar(i + 1);
    try { const t = await pedir(instruccion(op.modo, op.largo, op.idioma, !des && hay), usar[i]); if (t) partes.push(t); }
    catch (e) { if (e.tipo === "cancelado") break; if (!partes.length) throw e; error = e.message; break; }
  }
  const base = {partes: usar.length, total: todas.length, error};
  if (!partes.length) return Object.assign(base, {txt: "", cancelado: true});
  if (des || !hay) return Object.assign(base, {txt: partes.join("\n\n")});
  let acc = partes.join("\n\n");
  try {
    avisar(usar.length, "unir");
    for (let r = 0; r < 2 && acc.length > 7000 && !cancelado(); r++) { const m = []; for (const p of partir(acc, 6000)) m.push(await pedir(instruccion("resumir", "medio", "", true), p)); acc = m.join("\n\n"); }
    if (!cancelado()) acc = await pedir(instruccion("resumir", op.largo, op.idioma), acc);
  } catch (e) { if (e.tipo !== "cancelado") base.error = "no pude unir las partes (" + e.message + "): te muestro los resúmenes por separado"; }
  return Object.assign(base, {txt: acc});
}
const portapapeles = txt => (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(txt).then(() => true) : Promise.resolve(false)).catch(() => false);
async function leerArchivoRS(file) {   // los lectores de .docx y .pdf viven en Tarjetas
  const T = SB.mods.tarjetas && SB.mods.tarjetas.util; if (T && T.leerArchivo) return T.leerArchivo(file);
  const nom = file.name || "texto", ext = (nom.split(".").pop() || "").toLowerCase();
  if (["txt", "md", "markdown"].includes(ext) || (file.type || "").startsWith("text/")) return {n: nom, x: await file.text()};
  throw new Error("Para leer .docx o .pdf hace falta el módulo Tarjetas. Pegá el texto o usá un .txt.");
}
const idiomaPedido = () => { if (rs.modo !== "traducir") return rs.idioma; const d = detectarIdioma(rs.texto); return d && d.seguro && d.cod !== "es" ? d.n : ""; };
const leerRS = fm => { const e = fm.elements; if (!e) return; if (e.x) rs.texto = e.x.value; if (e.k) rs.modo = ["desarrollar", "guia", "traducir"].includes(e.k.value) ? e.k.value : "resumir"; if (e.l && RS_LARGO[e.l.value]) rs.largo = e.l.value; if (e.m) rs.mat = e.m.value; if (e.i) rs.idioma = e.i.value; };
const rsPaso = (i, k, f) => (f === "unir" ? "Uniendo los resúmenes…" : "Parte " + i + " de " + k + "…");
function resumir(fm) {
  leerRS(fm); const texto = rs.texto.trim().slice(0, MAXTX), forzar = rs.forzar; rs.forzar = false; rs.forzable = false; rs.res = null; rs.err = false; rs.msg = "";
  if (!texto) { rs.err = true; rs.msg = "Elegí un archivo o pegá algún texto primero."; return SB.pintar(); }
  const hayIA = !!(window.SB && SB.ia && SB.ia.disponible()); let de = null;
  if (rs.modo === "traducir") {
    de = detectarIdioma(texto);
    if (de && de.cod === "es" && de.seguro && !forzar) { rs.msg = "El texto ya está en español: no hace falta traducirlo."; rs.forzable = true; return SB.pintar(); }
    if (!hayIA) { rs.err = true; rs.msg = (de && de.seguro ? "Detecté que el texto está en " + de.n + ". " : "") + "Para traducir hace falta IA: activá la IA local en Ajustes o tocá «Copiar pedido para una IA» y pegalo en una conversación."; return SB.pintar(); }
  }
  if (rs.modo === "guia") {   // no usa IA, haya o no
    const g = guiaLocal(texto, rs.largo);
    if (!g.puntos.length) { rs.err = true; rs.msg = "Hay muy poco texto para armar una guía: pegá más apuntes (al menos dos oraciones o viñetas con algunas palabras propias de cada tema)."; }
    else rs.res = {txt: g.txt, motor: "local", modo: "guia", largo: rs.largo, n: g.total, k: g.puntos.length, omitidas: g.omitidas, nota: ""};
    return SB.pintar();
  }
  if (!hayIA) {
    if (rs.modo === "desarrollar") { rs.err = true; rs.msg = "Para desarrollar un texto hace falta IA: activá la IA local en Ajustes, tocá «Copiar pedido para una IA» y pegalo en una conversación, o elegí «Guía para desarrollar», que no necesita IA."; return SB.pintar(); }
    const r = resumirLocal(texto, rs.largo);
    if (r.igual) rs.msg = "El texto ya es corto (" + r.total + (r.total === 1 ? " oración" : " oraciones") + "): no hace falta resumirlo.";
    else rs.res = {txt: r.items.map(x => "- " + x).join("\n"), motor: "local", modo: "resumir", largo: rs.largo, n: r.total, k: r.items.length, nota: ""};
    return SB.pintar();
  }
  const ctrl = new AbortController(), modo = rs.modo, largo = rs.largo, origen = modo === "traducir" && de && de.seguro && !forzar ? de.n : ""; rs.trab = {txt: "Preparando…", ctrl};
  procesarConIA(texto, {modo, largo, idioma: modo === "traducir" ? origen : rs.idioma, signal: ctrl.signal, onProgreso: (i, k, f) => { if (rs.trab && rs.trab.ctrl === ctrl) { rs.trab.txt = rsPaso(i, k, f); SB.pintar(); } }})
    .then(r => { rs.trab = null;
      if (r.cancelado) rs.msg = "Cancelado."; else { rs.res = {txt: r.txt, motor: "ia", modo, largo, de: origen, nota: ""}; rs.err = !!r.error;
        rs.msg = (r.total > r.partes ? "El texto es largo: usé las primeras " + r.partes + " partes de " + r.total + ". " : "") + (r.error ? "Se cortó: " + r.error + "." : ""); }
      SB.pintar(); })
    .catch(e => { rs.trab = null; rs.err = true; rs.msg = e && e.message ? e.message : "No pude generar el resultado."; SB.pintar(); });
  SB.pintar();
}
function archivoRS(n) {
  const f = n.files && n.files[0]; if (!f) return; const fm = n.closest ? n.closest("form") : null; if (fm) leerRS(fm);
  rs.cargando = true; rs.msg = ""; rs.err = false; SB.pintar();
  leerArchivoRS(f).then(r => { rs.cargando = false; rs.nombre = r.n || f.name || "";
    if (!String(r.x || "").trim()) { rs.err = true; rs.msg = "El archivo no tiene texto."; }
    else { rs.res = null; rs.texto = r.x.length > MAXTX ? r.x.slice(0, MAXTX) : r.x; rs.msg = r.x.length > MAXTX ? "El archivo es muy largo: usé los primeros 100.000 caracteres." : ""; }
    SB.pintar(); }).catch(e => { rs.cargando = false; rs.err = true; rs.msg = e && e.message ? e.message : "No pude leer el archivo."; SB.pintar(); });
}
function accionRS(a, b) {
  const fm = b.closest ? b.closest("form") : null; if (fm) leerRS(fm);
  if (a === "rs-cancelar") { if (rs.trab && rs.trab.ctrl) rs.trab.ctrl.abort(); return; }
  if (a === "rs-limpiar") { Object.assign(rs, {texto: "", nombre: "", res: null, msg: "", err: false, forzable: false}); return SB.pintar(); }
  if (a === "rs-forzar") { rs.forzar = true; return resumir(fm || {}); }   // «Traducir igual»: el texto parecía español pero tiene partes en otro idioma
  if (a === "rs-descartar") { rs.res = null; return SB.pintar(); }
  if (a === "rs-pedido") { portapapeles(pedidoRS(rs.texto.trim() || "[pegá acá tu texto]", rs.modo, rs.largo, idiomaPedido())).then(ok => { rs.err = !ok; rs.msg = ok ? "Pedido copiado. Pegalo en una conversación con la IA que uses (Claude, ChatGPT, etc.)." : "No pude copiar: el navegador no deja usar el portapapeles."; SB.pintar(); }); return; }
  if (a === "rs-copiar" && rs.res) { portapapeles(rs.res.txt).then(ok => SB.aviso(ok ? "Copiado" : "No pude copiar")); return; }
  if (a === "rs-guardar" && rs.res) {
    const N = SB.mods.notas; if (!N || !N.crear) { rs.err = true; rs.msg = "El módulo Notas no está disponible."; return SB.pintar(); }
    const m = mat(rs.mat), tit = (rs.nombre || oraciones(rs.texto)[0] || "texto").replace(/\.(txt|md|markdown|docx|pdf)$/i, "").replace(/\s+/g, " ").trim(), corto = tit.length > 60 ? tit.slice(0, 60).replace(/\s+\S*$/, "") + "…" : tit;
    const n = N.crear(RS_TIT[rs.res.modo] + ": " + corto + "\n#" + (RS_ETQ[rs.res.modo] || "resumen") + (m ? " #" + slug(m.n) : "") + "\n\n" + rs.res.txt); rs.res.nota = n.id; SB.aviso("Guardado en Notas"); return SB.pintar();
  }
}
const rsHtml = M => {
  const hayIA = !!(window.SB && SB.ia && SB.ia.disponible()), des = rs.modo === "desarrollar", gui = rs.modo === "guia", trad = rs.modo === "traducir", dd = trad && rs.texto.trim() ? detectarIdioma(rs.texto) : null, sel = (n, ops, v) => `<select name="${n}" data-c="rs-${n === "k" ? "modo" : "campo"}" aria-label="${esc(ops.label)}">${ops.list.map(o => `<option value="${esc(o[0])}"${o[0] === v ? " selected" : ""}>${esc(o[1])}</option>`).join("")}</select>`;
  const r = rs.res, N = SB.mods.notas, md = r ? (N && N.md ? N.md(r.txt) : `<pre>${esc(r.txt)}</pre>`) : "";
  return `<section class="card"><h3>✍️ Resumir, desarrollar o traducir un texto</h3>
    <p class="ayuda">Subí tu material de estudio (.txt, .md, .docx o .pdf) o escribilo o pegalo abajo, en el idioma que sea. Se lee en este dispositivo.</p>
    <form data-f="resumir"><label class="btn lsub">＋ Elegir archivo<input type="file" accept=".txt,.md,.markdown,.docx,.pdf,text/plain,application/pdf" hidden data-c="rs-archivo"></label>
      ${rs.cargando ? `<p class="ayuda">Leyendo el archivo…</p>` : rs.nombre ? `<small>📄 ${esc(rs.nombre)}</small>` : ""}
      <textarea name="x" rows="6" placeholder="…o escribí o pegá acá el texto" data-c="rs-texto" aria-label="Texto a resumir, desarrollar o traducir">${esc(rs.texto)}</textarea>
      ${trad && rs.texto.trim() ? `<small>🌐 Idioma detectado: ${dd ? esc(dd.seguro ? dd.n : "posiblemente " + dd.n) : "no pude detectarlo (la IA lo va a intentar)"}</small>` : ""}
      <div class="fila-b">${sel("k", {label: "Qué hacer", list: [["resumir", "Resumir"], ["desarrollar", "Desarrollar"], ["guia", "Guía para desarrollar"], ["traducir", "Traducir a español"]]}, rs.modo)}${trad ? "" : sel("l", {label: "Extensión", list: Object.keys(RS_LARGO).map(k => [k, RS_LARGO[k]])}, rs.largo)}</div>
      <div class="fila-b">${M.length ? sel("m", {label: "Materia (opcional)", list: [["", "Sin materia"]].concat(M.map(m => [m.id, m.n]))}, rs.mat) : ""}${hayIA && !trad && !gui ? sel("i", {label: "Idioma del resultado", list: RS_IDIOMA}, rs.idioma) : ""}</div>
      <p class="ayuda">${gui ? "Sin IA: marca los temas que aparecen en tu texto y, para cada uno, deja preguntas para que las respondas vos. No escribe explicaciones ni agrega datos que no estén en tu texto. Si querés que la explicación la escriba una IA, usá «Desarrollar»." : trad ? (hayIA ? "La app detecta sola el idioma del texto y la IA local lo traduce completo al español. Revisalo: puede equivocarse." : "Traducir necesita IA: activá la IA local en Ajustes o copiá el pedido para una IA.") : hayIA ? "Con la IA local el resultado se escribe con palabras nuevas y podés elegir el idioma. Revisalo: puede equivocarse." : des ? "Desarrollar necesita IA: activá la IA local en Ajustes, copiá el pedido para una IA o armá una «Guía para desarrollar», que no necesita IA." : "Sin IA, el resumen elige las frases más importantes de tu texto, tal cual están escritas. Para que lo reescriba, lo desarrolle o lo traduzca, activá la IA local en Ajustes o copiá el pedido para una IA."}</p>
      <div class="fila-b"><button class="pri"${rs.trab ? " disabled" : ""}>${RS_BTN[rs.modo]}</button>${gui ? "" : `<button type="button" data-a="rs-pedido">📋 Copiar pedido para una IA</button>`}${rs.texto || r ? `<button type="button" data-a="rs-limpiar">Limpiar</button>` : ""}</div></form>
    ${rs.trab ? `<p class="ayuda" role="status">⏳ ${esc(rs.trab.txt)}</p><div class="fila-b"><button type="button" data-a="rs-cancelar">Cancelar</button></div>` : ""}
    ${rs.msg ? `<p class="${rs.err ? "sy-err" : "sy-ok"}" role="status">${esc(rs.msg)}</p>` : ""}
    ${rs.forzable ? `<div class="fila-b"><button type="button" data-a="rs-forzar">Traducir igual</button></div>` : ""}
    ${r ? `<h3>${r.modo === "traducir" ? "🌐 Traducción al español" : (r.modo === "resumir" ? "📌 Resumen" : r.modo === "guia" ? "🧭 Guía para desarrollar" : "📖 Desarrollo") + " (" + RS_LARGO[r.largo].toLowerCase() + ")"}</h3><small>${r.motor === "local" ? (r.modo === "guia" ? "Automática, sin IA: " + r.k + (r.k === 1 ? " punto armado" : " puntos armados") + " con las palabras clave de tu texto. Es solo el esqueleto: las frases son las tuyas y no se agregó nada. Para desarrollar cada punto, respondé las preguntas en tu nota (tildando cada casillero) o usá «Desarrollar» con IA." + (r.omitidas ? " Quedaron " + r.omitidas + (r.omitidas === 1 ? " oración afuera" : " oraciones afuera") + ": elegí «Largo» o pegá el texto por partes." : "") : "Automático, sin IA: " + r.k + " de " + r.n + " oraciones, en el orden del texto.") : r.modo === "traducir" ? "Traducido" + (r.de ? " del " + r.de : "") + " con tu IA local. Revisalo antes de estudiar de ahí." : "Hecho con tu IA local. Revisalo antes de estudiar de ahí."}</small><article class="card md">${md}</article>
      <div class="fila-b">${SB.mods.notas && SB.mods.notas.crear ? (r.nota ? `<a class="btn" href="#/notas/${esc(r.nota)}">📝 Abrir la nota</a>` : `<button class="pri" data-a="rs-guardar">📝 Guardar en Notas</button>`) : ""}<button data-a="rs-copiar">Copiar</button><button data-a="rs-descartar">Descartar</button></div>` : ""}</section>`;
};

SB.registrar({
  id: "estudio", nombre: "Estudio", icono: "🎓", esquema: 1,
  inicial: () => ({m: [], e: [], s: []}), migraciones: {},
  util: {oraciones, terminos, terminosPares, detectarIdioma, guiaLocal, resumirLocal, partir, instruccion, pedidoRS, limpiarMd, procesarConIA, estadoResumen: () => rs},
  sync: [{k: "m", orden: "asc"}, {k: "e", orden: "asc", t: x => Date.parse(x.f) || 0}, {k: "s", orden: "desc", t: x => x.c || 0}],
  hoy() {
    const f = ymd(), dow = new Date(f + "T12:00:00").getDay(), out = [];
    D().m.filter(m => (m.d || []).includes(dow)).forEach(m => out.push({t: "Cursada: " + m.n, s: "Hoy tenés clase", hecho: false, ir: "#/estudio"}));
    D().e.filter(e => !e.h && e.f >= f && dias(e.f, f) <= (e.k === "entrega" ? 3 : 7)).sort((a, b) => a.f < b.f ? -1 : 1).forEach(e => {
      const it = {t: nomEval(e), s: cuando(e.f, f) + " · " + dmy(e.f), hecho: false, ir: "#/estudio"};
      if (e.k === "entrega") it.tocar = () => { e.h = 1; guardar(); };
      out.push(it);
    });
    return out;
  },
  buscar: q => { const n = norm(q);
    return D().m.filter(m => norm(m.n).includes(n)).map(m => ({t: m.n, s: "materia"}))
      .concat(D().e.filter(e => norm((e.n || "") + " " + TIPO[e.k] + " " + ((mat(e.m) || {}).n || "")).includes(n)).map(e => ({t: nomEval(e), s: dmy(e.f) + (e.h ? " · hecho" : "")}))); },
  avisos: () => D().e.filter(e => !e.h && e.f >= ymd()).map(e => ({f: e.f, t: TIPO[e.k] + (mat(e.m) ? " de " + mat(e.m).n : ""), c: e.n || "", k: e.id, av: AV[e.k] || [3, 1], hoy: true})),
  semana() {
    const min = sesiones7().reduce((s, x) => s + (x.min || 0), 0), f = ymd(), prox = D().e.filter(e => !e.h && e.f >= f && dias(e.f, f) <= 7).length;
    return [min ? "Estudiaste " + hm(min) + " en los últimos 7 días." : "No cargaste sesiones de estudio esta semana.", prox ? prox + (prox === 1 ? " evaluación o entrega" : " evaluaciones o entregas") + " en los próximos 7 días." : "Nada para rendir o entregar en los próximos 7 días."];
  },
  pantalla(el) {
    const f = ymd(), M = D().m, r = reloj(), tipoSel = `<select name="k" aria-label="Tipo">${Object.keys(TIPO).map(k => `<option value="${k}">${TIPO[k]}</option>`).join("")}</select>`, matSel = (n, sel) => `<select name="${n}" aria-label="Materia" required>${M.map(m => `<option value="${esc(m.id)}"${m.id === sel ? " selected" : ""}>${esc(m.n)}</option>`).join("")}</select>`;
    const pend = D().e.filter(e => !e.h).sort((a, b) => a.f < b.f ? -1 : 1), hechas = D().e.filter(e => e.h).sort((a, b) => a.f < b.f ? 1 : -1).slice(0, 6);
    const notaIn = e => `<input type="number" step="0.01" min="0" max="10" inputmode="decimal" placeholder="Nota" value="${typeof e.nota === "number" ? e.nota : ""}" data-c="nota" data-id="${esc(e.id)}" aria-label="Nota" style="width:84px;margin:0">`;
    const filaE = e => `<div class="fila"><button class="chk${e.h ? " on" : ""}" data-a="eok" data-id="${esc(e.id)}" aria-label="${e.h ? "Deshacer" : "Marcar como hecho"}">${e.h ? "✓" : ""}</button><div class="tx${e.h ? " hecha" : ""}"><span>${esc(nomEval(e))}</span><small>${esc(dmy(e.f))}${!e.h && e.f >= f ? " · " + cuando(e.f, f).toLowerCase() : !e.h ? " · venció hace " + dias(f, e.f) + (dias(f, e.f) === 1 ? " día" : " días") : ""}</small></div>${notaIn(e)}<button class="x" data-a="edel" data-id="${esc(e.id)}" aria-label="Borrar">✕</button></div>`;
    const sem = sesiones7(), minSem = id => sem.filter(x => x.m === id).reduce((s, x) => s + (x.min || 0), 0);
    const clases = m => SB.mods.notas && SB.mods.notas.porEtiqueta ? SB.mods.notas.porEtiqueta(slug(m.n)).slice(0, 5) : [];
    const tarjeta = m => { const pr = promedio(m.id), cl = clases(m);
      return `<section class="card"><div class="fila"><div class="tx"><span><b>${esc(m.n)}</b></span><small>${ORDEN.filter(d => (m.d || []).includes(d)).map(d => NOM[d]).join(" ") || "sin días de cursada"} · ${minSem(m.id) ? hm(minSem(m.id)) + " esta semana" : "sin estudio esta semana"}${pr ? " · promedio " + num(Math.round(pr.p * 100) / 100) + " (" + pr.n + ")" : ""}</small></div><button class="x" data-a="mdel" data-id="${esc(m.id)}" aria-label="Borrar materia">✕</button></div>
        ${estadoHtml(m)}
        ${cl.map(n => `<a class="item" href="#/notas/${esc(n.id)}">📝 ${esc(SB.mods.notas.titulo(n.x))}</a>`).join("")}
        ${SB.mods.notas && SB.mods.notas.crear ? `<div class="fila-b"><button data-a="clase" data-id="${esc(m.id)}">📝 Nota de clase</button></div>` : ""}</section>`; };
    el.innerHTML = `<section class="card"><h3>⏱️ Sesión de estudio</h3>
      ${r ? `<div class="reloj" id="rl">${hms(Date.now() - r.t0)}</div><p class="centro">${esc((mat(r.m) || {n: "Materia borrada"}).n)}</p><div class="fila-b"><button class="pri" data-a="parar">Parar y guardar</button><button data-a="descartar">Descartar</button></div>`
        : M.length ? `<form data-f="iniciar"><div class="fila-b">${matSel("m")}<button class="pri" style="width:auto;margin:0">▶ Iniciar</button></div></form>
          <details><summary>Cargar una sesión a mano</summary><form data-f="manual">${matSel("m")}<div class="fila-b"><input type="number" name="min" min="1" max="1440" placeholder="Minutos" required><input type="date" name="f" value="${f}" aria-label="Fecha"></div><button class="pri">Guardar sesión</button></form></details>`
        : `<p class="ayuda">Cargá una materia para medir tu tiempo de estudio.</p>`}
      <small>Últimos 7 días: ${sem.length ? hm(sem.reduce((s, x) => s + (x.min || 0), 0)) + " en " + sem.length + (sem.length === 1 ? " sesión" : " sesiones") : "sin sesiones"}.</small></section>
      <section class="card"><h3>📅 Parciales, finales y entregas</h3>${pend.length ? pend.map(filaE).join("") : `<p class="ayuda">Nada pendiente.</p>`}
      ${hechas.length ? `<details><summary>Hechas hace poco</summary>${hechas.map(filaE).join("")}</details>` : ""}
      ${M.length ? `<details><summary>Agregar evaluación o entrega</summary><form data-f="eval"><div class="fila-b">${tipoSel}${matSel("m")}</div><input name="n" placeholder="Título (opcional, ej: Unidades 1 a 3)" autocomplete="off"><input type="date" name="f" required aria-label="Fecha"><button class="pri">Agregar</button></form></details>` : ""}</section>
      ${rsHtml(M)}${progreso()}<h3>Materias</h3>${M.length ? M.map(tarjeta).join("") : `<p class="vacio">Todavía no cargaste materias.</p>`}
      <form data-f="materia"><input name="n" placeholder="Nueva materia (ej: Álgebra)" required autocomplete="off"><div class="chips">${ORDEN.map(d => `<label class="chip off"><input type="checkbox" name="d" value="${d}" hidden><span>${NOM[d]}</span></label>`).join("")}</div><small>Los días de cursada aparecen en Hoy.</small><button class="pri">Agregar materia</button></form>`;
    el.querySelectorAll(".chips label input").forEach(i => { i.onchange = () => i.parentNode.classList.toggle("off", !i.checked); });
    clearInterval(tic);
    if (r) tic = setInterval(() => { const n = document.getElementById("rl"); if (!n) return clearInterval(tic); n.textContent = hms(Date.now() - r.t0); }, 1000);
    eventos(el, {
      f: (a, fm) => {
        if (a === "resumir") return resumir(fm);
        if (a === "materia") { const n = fm.n.value.trim(); if (!n) return; D().m.push({id: uid(), n, d: [...fm.querySelectorAll("input[name=d]:checked")].map(i => +i.value)}); guardar(); }
        else if (a === "iniciar") { if (!fm.m.value) return; SB.almacen.poner(RK, {m: fm.m.value, t0: Date.now()}); }
        else if (a === "manual") { const min = Math.round(+fm.min.value); if (!fm.m.value || !(min > 0)) return; sesion(fm.m.value, min, fm.f.value || f); SB.aviso("Sesión guardada"); }
        else if (a === "eval") { if (!fm.m.value || !fm.f.value) return; D().e.push({id: uid(), m: fm.m.value, k: TIPO[fm.k.value] ? fm.k.value : "parcial", n: fm.n.value.trim(), f: fm.f.value, nota: null, h: 0}); guardar(); }
        SB.pintar();
      },
      c: (a, n) => {
        if (a === "rs-archivo") return archivoRS(n);
        if (a.slice(0, 3) === "rs-") { const fm = n.closest ? n.closest("form") : null; if (fm) leerRS(fm); return a === "rs-modo" ? SB.pintar() : undefined; }
        if (a === "st" || a === "cor") { const m = mat(n.dataset.id); if (!m) return; if (a === "st") { if (n.value) m.st = n.value; else delete m.st; } else { const co = new Set(m.co || []); if (n.checked) co.add(n.dataset.o); else co.delete(n.dataset.o); if (co.size) m.co = [...co]; else delete m.co; } guardar(); return a === "st" ? SB.pintar() : undefined; }
        if (a !== "nota") return; const e = D().e.find(x => x.id === n.dataset.id); if (!e) return; const v = parseFloat(String(n.value).replace(",", ".")); e.nota = isFinite(v) ? v : null; guardar(); SB.pintar(); },
      a: (a, b) => {
        if (a.slice(0, 3) === "rs-") return accionRS(a, b);
        if (a === "parar") { const x = reloj(); SB.almacen.quitar(RK); if (x) { const min = Math.max(1, Math.round((Date.now() - x.t0) / 60000)); if (mat(x.m)) sesion(x.m, min); SB.aviso("Sesión guardada: " + hm(min)); } return SB.pintar(); }
        if (a === "descartar") { if (confirm("¿Descartar esta sesión sin guardarla?")) SB.almacen.quitar(RK); return SB.pintar(); }
        if (a === "clase") { const m = mat(b.dataset.id); if (!m) return; const n = SB.mods.notas.crear("Clase: " + m.n + "\n#clase #" + slug(m.n) + "\n\n**Fecha:** " + new Date().toLocaleDateString("es-AR") + "\n\n## Temas\n- \n\n## Apuntes\n\n\n## Para repasar\n- [ ] \n\n## Dudas\n- "); location.hash = "#/notas/" + n.id + "/e"; return; }
        if (a === "eok") { const e = D().e.find(x => x.id === b.dataset.id); if (e) { e.h = e.h ? 0 : 1; guardar(); } }
        else if (a === "edel") { const e = D().e.find(x => x.id === b.dataset.id); if (e && confirm("¿Borrar «" + nomEval(e) + "»?")) { D().e = D().e.filter(x => x !== e); guardar(); } }
        else if (a === "mdel") { const m = mat(b.dataset.id); if (m && confirm("¿Borrar «" + m.n + "» con sus evaluaciones y sesiones? Las notas de clase quedan en Notas.")) { D().m = D().m.filter(x => x !== m); D().m.forEach(o => { if (o.co) { o.co = o.co.filter(i => i !== m.id); if (!o.co.length) delete o.co; } }); D().e = D().e.filter(x => x.m !== m.id); D().s = D().s.filter(x => x.m !== m.id); guardar(); } }
        SB.pintar();
      }
    });
  }
});
})();
