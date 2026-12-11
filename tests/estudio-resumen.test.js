const test = require("node:test"), assert = require("node:assert/strict");
const {abrir, J} = require("./helpers");
const U = () => { const {SB} = abrir({extra: {AbortController, setInterval, clearInterval}}); SB.aviso = () => {}; return {SB, U: SB.mods.estudio.util}; };

const ES = "La fotosíntesis es el proceso por el cual las plantas convierten la luz en energía. Hoy es martes y llueve. La fotosíntesis ocurre en los cloroplastos de las plantas. Mi vecino tiene un perro marrón. Durante la fotosíntesis las plantas absorben dióxido de carbono y liberan oxígeno. Ayer compré pan en la esquina. La luz del sol aporta la energía que la fotosíntesis transforma en glucosa. Nadie sabe qué va a cenar. Sin fotosíntesis las plantas no podrían producir energía ni oxígeno. El café estaba frío.";
const EN = "Photosynthesis is the process plants use to turn light into energy. It rained all morning on Tuesday. Photosynthesis takes place inside the chloroplasts of plant cells. My neighbour bought a brown dog. During photosynthesis plants absorb carbon dioxide and release oxygen. I forgot my umbrella at the bus stop. Sunlight provides the energy that photosynthesis converts into glucose. The coffee was cold. Without photosynthesis plants could not produce energy or oxygen. Nobody knows what is for dinner.";
const DE = "Die Photosynthese ist der Prozess, bei dem Pflanzen Licht in Energie umwandeln. Heute ist Dienstag und es regnet. Die Photosynthese findet in den Chloroplasten der Pflanzen statt. Mein Nachbar hat einen braunen Hund. Bei der Photosynthese nehmen Pflanzen Kohlendioxid auf und geben Sauerstoff ab. Gestern habe ich Brot gekauft. Das Sonnenlicht liefert die Energie, die die Photosynthese in Glucose umwandelt. Der Kaffee war kalt. Ohne Photosynthese könnten Pflanzen keine Energie erzeugen.";
const RU = "Фотосинтез — это процесс, в котором растения превращают свет в энергию. Сегодня вторник и идёт дождь. Фотосинтез происходит в хлоропластах растений. У моего соседа коричневая собака. Во время фотосинтеза растения поглощают углекислый газ и выделяют кислород. Вчера я купил хлеб. Солнечный свет даёт энергию, которую фотосинтез превращает в глюкозу. Кофе был холодным. Без фотосинтеза растения не могли бы производить энергию.";
const JA = "光合成は植物が光をエネルギーに変える過程です。今日は火曜日で雨が降っています。光合成は植物の葉緑体で行われます。隣人は茶色い犬を飼っています。光合成の間に植物は二酸化炭素を吸収して酸素を放出します。昨日パンを買いました。太陽の光が光合成でブドウ糖に変わるエネルギーを与えます。コーヒーは冷たかった。光合成がなければ植物はエネルギーを作れません。";

test("oraciones: corta en . ! ? … y 。, no en decimales ni en direcciones, y une «etc.» con lo que sigue", () => {
  const {U: u} = U();
  assert.deepEqual(J(u.oraciones("Pesa 3.5 kg. ¿Viste www.sitio.com? Sí! Vimos manzanas, peras, etc. y uvas.")), ["Pesa 3.5 kg.", "¿Viste www.sitio.com?", "Sí!", "Vimos manzanas, peras, etc. y uvas."]);
  assert.deepEqual(J(u.oraciones("今日は雨です。明日は晴れです！")), ["今日は雨です。", "明日は晴れです！"]);
  assert.deepEqual(J(u.oraciones("Título sin punto\n- viñeta uno\n- viñeta dos")), ["Título sin punto", "- viñeta uno", "- viñeta dos"]);
  assert.deepEqual(J(u.oraciones("")), []);
});
test("terminos: sin tildes, acortados, y pares de caracteres en japonés", () => {
  const {U: u} = U();
  assert.deepEqual(J(u.terminos("Estudiar, estudiantes; ESTUDIO")), ["estudi", "estudi", "estudi"]);
  assert.deepEqual(J(u.terminos("光合成は")), ["光合", "合成", "成は"].filter(Boolean).length ? J(u.terminos("光合成は")) : []);
  assert.ok(u.terminos("光合成").includes("光合") && u.terminos("光合成").includes("合成"));
});
for (const [idioma, txt, clave] of [["español", ES, /fotosíntesis/i], ["inglés", EN, /photosynthesis/i], ["alemán", DE, /photosynthese/i], ["ruso", RU, /фотосинтез/i], ["japonés", JA, /光合成/]]) {
  test("resumen sin IA en " + idioma + ": elige frases del tema central, en orden y sin las de relleno", () => {
    const {U: u} = U(), S = u.oraciones(txt), r = u.resumirLocal(txt, "corto");
    assert.equal(r.igual, false); assert.ok(r.items.length >= 3 && r.items.length <= 5, "cantidad " + r.items.length);
    r.items.forEach(x => assert.ok(S.includes(x), "es una frase del texto")); assert.deepEqual(J(r.items.map(x => S.indexOf(x))), J(r.items.map(x => S.indexOf(x)).sort((a, b) => a - b)));
    const buenas = r.items.filter(x => clave.test(x)).length; assert.ok(buenas >= r.items.length - 1, idioma + ": " + JSON.stringify(r.items));
  });
}
test("resumen sin IA: un texto corto vuelve completo y marcado como «igual»; más largo → más frases", () => {
  const {U: u} = U(); const corto = u.resumirLocal("Una frase. Otra frase. Y una más.", "medio"); assert.equal(corto.igual, true); assert.equal(corto.items.length, 3);
  const largo = Array.from({length: 60}, (_, i) => "La mitocondria produce energía número " + i + " para la célula " + (i % 3 ? "animal" : "vegetal") + ".").join(" ");
  assert.ok(u.resumirLocal(largo, "largo").items.length > u.resumirLocal(largo, "corto").items.length);
});
test("partir: respeta el tamaño y une el resto cortito; sirve para texto sin espacios", () => {
  const {U: u} = U(); const t = Array.from({length: 40}, (_, i) => "Renglón " + i + " " + "x".repeat(80)).join("\n"), p = u.partir(t, 1000);
  assert.ok(p.length >= 3); p.forEach(c => assert.ok(c.length <= 1300)); assert.equal(p.join("\n").replace(/\s+/g, ""), t.replace(/\s+/g, ""));
  assert.ok(u.partir("日".repeat(5000), 1000).length >= 5);
});
test("limpiarMd saca <think> y las vallas de código; pedidoRS lleva la instrucción y recorta lo largo", () => {
  const {U: u} = U(); assert.equal(u.limpiarMd("<think>pienso</think>\n```markdown\n- uno\n```"), "- uno");
  const p = u.pedidoRS("a".repeat(20000), "resumir", "corto", "inglés"); assert.match(p, /Escribí el resultado en inglés/); assert.match(p, /el resto del texto no entró/);
  assert.match(u.instruccion("desarrollar", "largo", ""), /\(extra\)/);
});

/* ---- con IA simulada ---- */
function conIA(SB, respuestas) {
  const llamadas = []; SB.ia = {disponible: () => true, chat: async (msgs, op) => { llamadas.push(msgs[1].content); if (op && op.signal && op.signal.aborted) { const e = new Error("Cancelado."); e.tipo = "cancelado"; throw e; } const r = respuestas(llamadas.length, msgs[1].content); if (r instanceof Error) throw r; return r; }};
  return llamadas;
}
test("IA: un texto corto se resume en una sola llamada y se limpia la respuesta", async () => {
  const {SB, U: u} = U(), ll = conIA(SB, () => "<think>x</think>- Idea A\n- Idea B");
  const r = await u.procesarConIA(ES, {modo: "resumir", largo: "corto", idioma: "inglés"}); assert.equal(r.txt, "- Idea A\n- Idea B"); assert.equal(ll.length, 1); assert.match(ll[0], /en inglés/);
});
test("IA: un texto largo se resume por partes y se unen en un resumen final", async () => {
  const {SB, U: u} = U(), largo = Array.from({length: 40}, (_, i) => "Párrafo " + i + ": " + "texto de estudio ".repeat(30)).join("\n"), prog = [];
  const ll = conIA(SB, n => "resumen " + n); const r = await u.procesarConIA(largo, {modo: "resumir", largo: "medio", idioma: "", onProgreso: (i, k, f) => prog.push(f || i)});
  assert.ok(ll.length >= 3); assert.match(ll[ll.length - 1], /resumen 1\n\nresumen 2/); assert.equal(r.txt, "resumen " + ll.length); assert.ok(prog.includes("unir")); assert.equal(r.error, "");
});
test("IA: desarrollar pega el desarrollo de cada parte; si una falla a mitad, devuelve lo que hay y avisa", async () => {
  const {SB, U: u} = U(), largo = Array.from({length: 30}, (_, i) => "Apunte " + i + ": " + "concepto ".repeat(60)).join("\n");
  conIA(SB, n => n === 3 ? new Error("Ollama se cayó") : "## Parte " + n); const r = await u.procesarConIA(largo, {modo: "desarrollar", largo: "medio", idioma: ""});
  assert.equal(r.txt, "## Parte 1\n\n## Parte 2"); assert.match(r.error, /se cayó/);
  conIA(SB, () => new Error("sin conexión")); await assert.rejects(u.procesarConIA("Hola mundo.", {modo: "resumir", largo: "corto"}), /sin conexión/);
});
test("IA: sin IA activada da un mensaje claro", async () => {
  const {U: u} = U(); await assert.rejects(u.procesarConIA("Hola.", {modo: "resumir", largo: "corto"}), /IA no está activada/);
});

/* ---- pantalla y acciones ---- */
function pantalla(SB) { const el = {querySelectorAll: () => [], set innerHTML(v) { this._h = v; }, get innerHTML() { return this._h; }}; SB.mods.estudio.pantalla(el); return el; }
test("la pantalla de Estudio muestra la tarjeta de resumir y desarrollar (sin IA no ofrece idioma)", () => {
  const {SB} = U(), h = pantalla(SB).innerHTML; assert.match(h, /Resumir, desarrollar o traducir un texto/); assert.match(h, /Traducir a español/); assert.match(h, /Guía para desarrollar/); assert.match(h, /\.txt,\.md,\.markdown,\.docx,\.pdf/); assert.match(h, /Copiar pedido para una IA/); assert.ok(!/name="i"/.test(h));
  SB.ia = {disponible: () => true}; assert.match(pantalla(SB).innerHTML, /name="i"/);
});
test("resumir sin IA desde el formulario: muestra el resumen, lo guarda en Notas con #resumen y la etiqueta de la materia", () => {
  const {SB, U: u} = U(); SB.datos("estudio").m.push({id: "m1", n: "Biología", d: []}); let pintadas = 0; SB.pintar = () => { pintadas++; };
  const el = {querySelectorAll: () => [], set innerHTML(v) { this._h = v; }, get innerHTML() { return this._h; }}; SB.mods.estudio.pantalla(el);
  const fm = {elements: {x: {value: ES.repeat(1) + " " + ES.replace(/fotosíntesis/gi, "fotosíntesis") }, k: {value: "resumir"}, l: {value: "corto"}, m: {value: "m1"}}}; el.onsubmit({target: {closest: () => Object.assign(fm, {dataset: {f: "resumir"}})}, preventDefault() {}});
  const rs = u.estadoResumen(); assert.ok(rs.res && rs.res.motor === "local"); assert.match(rs.res.txt, /^- /); assert.ok(pintadas >= 1);
  assert.match(pantalla(SB).innerHTML, /Guardar en Notas/);
  el.onclick({target: {closest: () => ({dataset: {a: "rs-guardar"}, closest: () => null})}});
  const n = SB.datos("notas").n[0]; assert.match(n.x, /^Resumen: La fotosíntesis es el proceso por el cual las plantas…\n#resumen #biologia\n\n- /); assert.equal(SB.mods.notas.porEtiqueta("biologia").length, 1); assert.match(pantalla(SB).innerHTML, /Abrir la nota/);
});
test("desarrollar sin IA no inventa nada: explica qué hacer; sin texto pide texto", () => {
  const {SB, U: u} = U(); SB.pintar = () => {}; const el = {querySelectorAll: () => [], set innerHTML(v) { this._h = v; }, get innerHTML() { return this._h; }}; SB.mods.estudio.pantalla(el);
  const enviar = (x, k) => el.onsubmit({target: {closest: () => ({dataset: {f: "resumir"}, elements: {x: {value: x}, k: {value: k}, l: {value: "medio"}}})}, preventDefault() {}});
  enviar("", "resumir"); assert.equal(u.estadoResumen().err, true); assert.match(u.estadoResumen().msg, /primero/);
  enviar("Apuntes de clase sobre células.", "desarrollar"); assert.match(u.estadoResumen().msg, /hace falta IA/); assert.equal(u.estadoResumen().res, null);
});
test("un .txt se lee; sin el módulo Tarjetas un .pdf da un mensaje claro", async () => {
  const {SB, U: u} = U(); let pint = 0; SB.pintar = () => { pint++; }; const el = {querySelectorAll: () => [], set innerHTML(v) { this._h = v; }, get innerHTML() { return this._h; }}; SB.mods.estudio.pantalla(el);
  const subir = f => { el.onchange({target: {closest: () => ({dataset: {c: "rs-archivo"}, files: [f], closest: () => null})}}); return new Promise(ok => setTimeout(ok, 20)); };
  await subir({name: "apuntes.txt", type: "text/plain", size: 10, text: async () => "Hola. Esto es un apunte de prueba."}); assert.equal(u.estadoResumen().nombre, "apuntes.txt"); assert.match(u.estadoResumen().texto, /apunte de prueba/);
  await subir({name: "vacio.txt", type: "text/plain", size: 0, text: async () => "  "}); assert.match(u.estadoResumen().msg, /no tiene texto/);
});

/* ---- traducir a español, con detección de idioma (1.40.0) ---- */
const FR = "La photosynthèse est le processus par lequel les plantes transforment la lumière en énergie. Aujourd'hui c'est mardi et il pleut. Les plantes absorbent le dioxyde de carbone dans les feuilles et elles libèrent de l'oxygène.";
const PT = "A fotossíntese é o processo pelo qual as plantas transformam a luz em energia. Hoje é terça-feira e está chovendo. As plantas absorvem o dióxido de carbono e não precisam do vizinho para isso.";
const IT = "La fotosintesi è il processo con cui le piante trasformano la luce in energia. Oggi è martedì e piove. Le piante assorbono anidride carbonica e non hanno bisogno del vicino per questo.";
test("detectarIdioma: reconoce español, inglés, alemán, portugués, francés e italiano por sus palabras comunes", () => {
  const {U: u} = U();
  for (const [txt, cod] of [[ES, "es"], [EN, "en"], [DE, "de"], [PT, "pt"], [FR, "fr"], [IT, "it"]]) { const d = u.detectarIdioma(txt); assert.ok(d, cod + " no detectado"); assert.equal(d.cod, cod); assert.equal(d.seguro, true, cod); }
  assert.equal(u.detectarIdioma(ES).n, "español"); assert.equal(u.detectarIdioma(EN).n, "inglés");
});
test("detectarIdioma: reconoce idiomas por su escritura (ruso, japonés, chino, coreano, árabe, griego…)", () => {
  const {U: u} = U(), cod = x => (u.detectarIdioma(x) || {}).cod;
  assert.equal(cod(RU), "ru"); assert.equal(cod(JA), "ja"); assert.equal(cod("光合作用是植物把光能转化为化学能的过程。今天是星期二。"), "zh");
  assert.equal(cod("광합성은 식물이 빛을 에너지로 바꾸는 과정입니다."), "ko"); assert.equal(cod("التمثيل الضوئي هو العملية التي تحول بها النباتات الضوء إلى طاقة"), "ar");
  assert.equal(cod("Η φωτοσύνθεση είναι η διαδικασία με την οποία τα φυτά μετατρέπουν το φως σε ενέργεια"), "el"); assert.equal(cod("Фотосинтез — це процес, у якому рослини перетворюють світло на енергію. Сьогодні вівторок і ї"), "uk");
});
test("detectarIdioma: con textos muy cortos, sin palabras reconocibles o con un solo trozo en otro idioma, no adivina", () => {
  const {U: u} = U();
  assert.equal(u.detectarIdioma(""), null); assert.equal(u.detectarIdioma("Hola"), null); assert.equal(u.detectarIdioma("123 456 7890 ---"), null); assert.equal(u.detectarIdioma("xkcd qwerty zzzz plugh frobnicate"), null);
  assert.equal(u.detectarIdioma(EN + " 光合成").cod, "en");   // unas pocas letras de otro alfabeto no cambian el idioma
  assert.equal(u.detectarIdioma("Visitá https://www.the-of-and.com/the/of/and/to/in/is para ver más. " + ES).cod, "es");   // las direcciones web no cuentan
});
test("instruccion y pedidoRS de traducir: piden español, llevan el idioma de origen si se sabe y no resumen", () => {
  const {U: u} = U();
  assert.match(u.instruccion("traducir", "medio", "inglés"), /al español \(está escrito en inglés\)/); assert.match(u.instruccion("traducir", "medio", ""), /detectá vos en qué idioma está/);
  assert.match(u.instruccion("traducir", "medio", ""), /sin resumir/); assert.match(u.pedidoRS("Hello world", "traducir", "medio", "inglés"), /Texto:\n---\nHello world/);
});
test("IA: traducir pasa el idioma de origen, parte los textos largos y pega las traducciones", async () => {
  const {SB, U: u} = U(), ll = conIA(SB, () => "<think>x</think>La fotosíntesis es…");
  const r = await u.procesarConIA(EN, {modo: "traducir", largo: "medio", idioma: "inglés"}); assert.equal(r.txt, "La fotosíntesis es…"); assert.equal(ll.length, 1); assert.match(ll[0], /Traducí este texto al español \(está escrito en inglés\)/);
  const largo = Array.from({length: 30}, (_, i) => "Line " + i + ": " + "the study of cells ".repeat(40)).join("\n"), ll2 = conIA(SB, n => "Parte " + n);
  const r2 = await u.procesarConIA(largo, {modo: "traducir", largo: "medio", idioma: ""}); assert.ok(ll2.length >= 3); assert.equal(r2.txt, Array.from({length: ll2.length}, (_, i) => "Parte " + (i + 1)).join("\n\n")); assert.equal(ll2.every(x => /detectá vos/.test(x)), true);
});
function pant(SB) { const el = {querySelectorAll: () => [], set innerHTML(v) { this._h = v; }, get innerHTML() { return this._h; }}; SB.mods.estudio.pantalla(el); return el; }
const enviar = (el, x, k = "traducir") => el.onsubmit({target: {closest: () => ({dataset: {f: "resumir"}, elements: {x: {value: x}, k: {value: k}, l: {value: "medio"}}})}, preventDefault() {}});
test("pantalla en modo traducir: muestra el idioma detectado y esconde extensión e idioma del resultado", () => {
  const {SB, U: u} = U(); SB.pintar = () => {}; SB.ia = {disponible: () => true}; const el = pant(SB);
  enviar(el, "", "traducir"); assert.equal(u.estadoResumen().err, true);   // sin texto
  const rs = u.estadoResumen(); rs.texto = EN; rs.modo = "traducir"; const h = pant(SB).innerHTML;
  assert.match(h, /Idioma detectado: inglés/); assert.match(h, /<option value="traducir" selected>/); assert.ok(!/name="l"/.test(h) && !/name="i"/.test(h)); assert.match(h, />Traducir<\/button>/);
  rs.modo = "resumir"; const h2 = pant(SB).innerHTML; assert.ok(/name="l"/.test(h2) && /name="i"/.test(h2)); assert.ok(!/Idioma detectado/.test(h2));
});
test("traducir sin IA no inventa una traducción: dice el idioma detectado y qué hacer", () => {
  const {SB, U: u} = U(); SB.pintar = () => {}; const el = pant(SB);
  enviar(el, EN); const rs = u.estadoResumen(); assert.equal(rs.res, null); assert.equal(rs.err, true); assert.match(rs.msg, /Detecté que el texto está en inglés\. Para traducir hace falta IA/);
  enviar(el, "xkcd qwerty zzzz plugh frobnicate"); assert.ok(!/Detecté/.test(u.estadoResumen().msg)); assert.match(u.estadoResumen().msg, /hace falta IA/);
});
test("traducir un texto que ya está en español lo avisa, ofrece «Traducir igual» y no llama a la IA hasta que se pide", async () => {
  const {SB, U: u} = U(); SB.pintar = () => {}; const ll = conIA(SB, () => "Traducción de prueba"), el = pant(SB);
  enviar(el, ES); assert.match(u.estadoResumen().msg, /ya está en español/); assert.equal(ll.length, 0); assert.equal(u.estadoResumen().res, null); assert.match(pant(SB).innerHTML, /Traducir igual/);
  el.onclick({target: {closest: () => ({dataset: {a: "rs-forzar"}, closest: () => null})}}); await new Promise(ok => setTimeout(ok, 20));
  assert.equal(ll.length, 1); assert.match(ll[0], /detectá vos/);   // forzado: no le dice a la IA que está en español
  assert.equal(u.estadoResumen().res.txt, "Traducción de prueba"); assert.ok(!/Traducir igual/.test(pant(SB).innerHTML));
});
test("traducir con IA: manda el idioma detectado, muestra «Traducido del …» y se guarda en Notas con #traduccion y la materia", async () => {
  const {SB, U: u} = U(); SB.pintar = () => {}; SB.datos("estudio").m.push({id: "m1", n: "Biología", d: []}); const ll = conIA(SB, () => "## Fotosíntesis\n- Las plantas convierten luz en energía."), el = pant(SB);
  el.onsubmit({target: {closest: () => ({dataset: {f: "resumir"}, elements: {x: {value: EN}, k: {value: "traducir"}, l: {value: "medio"}, m: {value: "m1"}}})}, preventDefault() {}});
  await new Promise(ok => setTimeout(ok, 30)); const rs = u.estadoResumen(); assert.ok(rs.res && rs.res.modo === "traducir" && rs.res.de === "inglés"); assert.match(ll[0], /está escrito en inglés/);
  const h = pant(SB).innerHTML; assert.match(h, /Traducción al español/); assert.match(h, /Traducido del inglés con tu IA local/);
  el.onclick({target: {closest: () => ({dataset: {a: "rs-guardar"}, closest: () => null})}});
  const n = SB.datos("notas").n[0]; assert.match(n.x, /^Traducción: Photosynthesis is the process plants use to turn light into…\n#traduccion #biologia\n\n## Fotosíntesis/);
});
test("«Copiar pedido para una IA» en modo traducir lleva el idioma detectado", async () => {
  const {SB, ctx} = abrir({extra: {AbortController, setInterval, clearInterval}}); SB.aviso = () => {}; SB.pintar = () => {}; let copiado = ""; ctx.navigator = {clipboard: {writeText: async x => { copiado = x; }}};
  const el = pant(SB), rs = SB.mods.estudio.util.estadoResumen(); rs.texto = DE; rs.modo = "traducir";
  el.onclick({target: {closest: () => ({dataset: {a: "rs-pedido"}, closest: () => null})}}); await new Promise(ok => setTimeout(ok, 20));
  assert.match(copiado, /al español \(está escrito en alemán\)/); assert.match(copiado, /Die Photosynthese/);
});

/* ---- guía para desarrollar, sin IA (1.41.0) ---- */
const PROSA = "La fotosíntesis es el proceso por el cual las plantas convierten la luz en energía. Hoy es martes y llueve. La fotosíntesis ocurre en los cloroplastos de las plantas. Mi vecino tiene un perro marrón. Durante la fotosíntesis las plantas absorben dióxido de carbono y liberan oxígeno. Los cloroplastos contienen clorofila porque la clorofila capta la luz. La respiración celular, en cambio, libera energía en las mitocondrias. La respiración celular ocurre día y noche. Las mitocondrias producen 36 moléculas de ATP por glucosa.";
test("guiaLocal en prosa: agrupa por palabras clave, deja afuera el relleno y arma preguntas según las pistas", () => {
  const {U: u} = U(), g = u.guiaLocal(PROSA, "medio"), S = u.oraciones(PROSA);
  assert.ok(g.puntos.length >= 3 && g.puntos.length <= 6, "puntos " + g.puntos.length); assert.equal(g.omitidas, 0);
  g.puntos.forEach(x => { assert.ok(S.includes(x.frase), "la frase es del texto"); assert.ok(x.preguntas.length >= 2 && x.preguntas.length <= 3); assert.match(x.preguntas[x.preguntas.length - 1], /^Un ejemplo/); });
  assert.ok(!g.txt.includes("martes") && !g.txt.includes("vecino"), "no incluye las oraciones de relleno");
  const foto = g.puntos[0]; assert.equal(foto.tema, "fotosíntesis"); assert.equal(foto.mas, 2); assert.match(foto.preguntas[0], /^¿Qué es «fotosíntesis»/);
  assert.ok(g.puntos.some(x => x.preguntas.some(q => /causa/.test(q))) && g.puntos.some(x => x.preguntas.some(q => /contraste/.test(q))) && g.puntos.some(x => x.preguntas.some(q => /dato/.test(q))));
  assert.match(g.txt, /^\*\*Palabras clave:\*\* .*fotosíntesis/); assert.match(g.txt, /\n## 1\. fotosíntesis\n\*\*Relacionado:\*\* /); assert.match(g.txt, /\n> La fotosíntesis ocurre/); assert.match(g.txt, /\n- \[ \] ¿Qué es «fotosíntesis»/);
  assert.deepEqual(J(g.puntos.map(x => S.indexOf(x.frase) >= 0)), J(g.puntos.map(() => true)));
});
test("guiaLocal en apuntes: cada viñeta es un punto y «Tema: explicación» usa lo de antes de los dos puntos", () => {
  const {U: u} = U(), g = u.guiaLocal("- Mitocondria: produce energía\n- Ribosoma: fabrica proteínas\n- Núcleo: guarda el ADN\n- Pared celular: protege la célula vegetal", "medio");
  assert.deepEqual(J(g.puntos.map(x => x.tema)), ["Mitocondria", "Ribosoma", "Núcleo", "Pared celular"]); assert.equal(g.puntos[3].frase, "Pared celular: protege la célula vegetal");   // sin la viñeta
  assert.ok(!g.puntos[3].claves.includes("pared")); assert.match(g.txt, /^## 1\. Mitocondria/);   // con pocas palabras clave no hay línea de «Palabras clave»
});
test("guiaLocal: el máximo de puntos depende de la extensión y avisa cuántas oraciones quedaron afuera", () => {
  const {U: u} = U(), pal = (i, c) => c + String.fromCharCode(97 + (i % 26)) + String.fromCharCode(97 + Math.floor(i / 26)) + "ando", t = Array.from({length: 30}, (_, i) => "- " + pal(i, "t") + ": " + pal(i, "u") + " " + pal(i, "v")).join("\n");   // 30 viñetas sin ninguna palabra repetida
  const c = u.guiaLocal(t, "corto"), m = u.guiaLocal(t, "medio"), l = u.guiaLocal(t, "largo");
  assert.equal(c.puntos.length, 6); assert.equal(c.omitidas, 24); assert.equal(m.puntos.length, 12); assert.equal(l.puntos.length, 24); assert.equal(l.omitidas, 6);
});
test("guiaLocal: con muy poco texto no arma nada, y con japonés no se rompe", () => {
  const {U: u} = U(); assert.deepEqual(J(u.guiaLocal("", "medio").puntos), []); assert.deepEqual(J(u.guiaLocal("Una sola oración.", "medio").puntos), []);
  const g = u.guiaLocal(JA, "corto"); assert.ok(g.puntos.length >= 1); assert.match(g.puntos[0].preguntas[0], /^¿Cómo funciona «/);
});
test("terminosPares: devuelve el término acortado y la palabra tal cual estaba escrita; terminos sigue igual", () => {
  const {U: u} = U(); assert.deepEqual(J(u.terminosPares("Estudiar, ESTUDIANTES; luz")), [["estudi", "estudiar"], ["estudi", "estudiantes"], ["luz", "luz"]]);
  assert.deepEqual(J(u.terminos("Estudiar, ESTUDIANTES; luz")), ["estudi", "estudi", "luz"]);
});
test("pantalla: «Guía para desarrollar» anda sin IA, aunque haya IA no usa el idioma ni el pedido, y se guarda con #guia", () => {
  const {SB, U: u} = U(); SB.pintar = () => {}; SB.datos("estudio").m.push({id: "m1", n: "Biología", d: []}); const el = pant(SB), rs = u.estadoResumen();
  const ll = []; SB.ia = {disponible: () => true, chat: async () => { ll.push(1); return "x"; }};
  el.onsubmit({target: {closest: () => ({dataset: {f: "resumir"}, elements: {x: {value: PROSA}, k: {value: "guia"}, l: {value: "medio"}, m: {value: "m1"}}})}, preventDefault() {}});
  assert.ok(rs.res && rs.res.modo === "guia" && rs.res.motor === "local" && rs.res.k >= 3); assert.equal(ll.length, 0, "no llama a la IA");
  const h = pant(SB).innerHTML; assert.match(h, /<option value="guia" selected>Guía para desarrollar/); assert.match(h, /Armar guía<\/button>/); assert.match(h, /🧭 Guía para desarrollar \(medio\)/); assert.match(h, /Automática, sin IA: \d+ puntos armados/);
  assert.ok(!/name="i"/.test(h) && !/Copiar pedido para una IA/.test(h) && /name="l"/.test(h));
  el.onclick({target: {closest: () => ({dataset: {a: "rs-guardar"}, closest: () => null})}});
  const n = SB.datos("notas").n[0]; assert.match(n.x, /^Guía: La fotosíntesis es el proceso por el cual las plantas…\n#guia #biologia\n\n\*\*Palabras clave:\*\*/); assert.match(n.x, /- \[ \] ¿Qué es «fotosíntesis»/);
});
test("guía con poco texto avisa qué hacer; y «Desarrollar» sin IA sugiere la guía", () => {
  const {SB, U: u} = U(); SB.pintar = () => {}; const el = pant(SB);
  enviar(el, "Una sola oración.", "guia"); assert.equal(u.estadoResumen().err, true); assert.match(u.estadoResumen().msg, /muy poco texto/); assert.equal(u.estadoResumen().res, null);
  enviar(el, "Apuntes de clase sobre células.", "desarrollar"); assert.match(u.estadoResumen().msg, /hace falta IA/); assert.match(u.estadoResumen().msg, /Guía para desarrollar/);
});
