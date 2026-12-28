// İdarə paneli: mövzular, suallar, mətnlər, nəticələr, parametrlər. Yalnız admin görür.
import { SUBJECTS } from "./config.js";
import { MODELS, TYPES, LETTERS, KINDS, kindOf, validate, topicStats } from "./exam.js";
import { newId, isDemo } from "./store.js";
import { S, route, go, loadSubject, topicsOf, topicName, rightAnswer, resultLine, statRows } from "./app.js";
import { examsTab } from "./exam-admin.js";
import { app, $, esc, rich, typeset, toast, ask, saving } from "./ui.js";

const f = { s: Object.keys(SUBJECTS)[0], topic: "", text: "", who: "" };
let ed = null; // redaktə olunan sual
const opts = (o, sel) => Object.entries(o).map(([k, v]) => `<option value="${esc(k)}" ${k === String(sel) ? "selected" : ""}>${esc(v)}</option>`).join("");
const subjOpts = () => opts(Object.fromEntries(Object.entries(SUBJECTS).map(([k, v]) => [k, v.name])), f.s);
const topicOpts = (sel, first) => (first ? `<option value="">${first}</option>` : "") + opts(Object.fromEntries(topicsOf(f.s).map((t) => [t.id, t.name])), sel);

export async function adminView(tab = "suallar") {
  await loadSubject(f.s);
  const tabs = { imtahanlar: "İmtahanlar", suallar: "Suallar", movzular: "Mövzular", metnler: "Mətnlər", neticeler: "Nəticələr", parametrler: "Parametrlər" };
  if (!tabs[tab]) tab = "suallar";
  const body = await { imtahanlar: examsTab, suallar: questions, movzular: topics, metnler: texts, neticeler: results, parametrler: settings }[tab]();
  return `<div id="adm"><h1>İdarə paneli</h1><div class="tabs">${Object.entries(tabs).map(([k, v]) => `<a href="#panel-${k}" class="${k === tab ? "on" : ""}">${v}</a>`).join("")}</div>${body}</div>`;
}
const subjPick = (extra = "") => `<div class="filters"><select data-f="s" aria-label="Fənn">${subjOpts()}</select>${extra}</div>`;

// ---------- mövzular ----------
function topics() {
  const list = topicsOf(f.s), n = (id) => S.questions[f.s].filter((q) => q.topic === id).length;
  return subjPick() + `<form data-form="topic" class="row"><input name="name" required maxlength="120" placeholder="Yeni mövzunun adı" aria-label="Yeni mövzunun adı" style="flex:1 1 220px;width:auto"><button class="btn">Əlavə et</button></form>
  ${list.map((t, i) => `<div class="line"><div class="g"><b>${esc(t.name)}</b> <span class="muted small">${n(t.id)} sual</span></div>
    <button class="btn ghost sm" data-a="tUp" data-id="${esc(t.id)}" ${i ? "" : "disabled"} aria-label="Yuxarı qaldır">↑</button>
    <button class="btn ghost sm" data-a="tRen" data-id="${esc(t.id)}">Adını dəyiş</button><button class="btn ghost sm" data-a="tDel" data-id="${esc(t.id)}">Sil</button></div>`).join("") || `<p class="muted">Bu fəndə hələ mövzu yoxdur.</p>`}`;
}
// ---------- mətnlər ----------
let edText = null;
function texts() {
  const t = edText || { kind: "read", title: "", body: "", audio: "" };
  return subjPick() + `<p class="muted small">Oxu və dinləmə mətnləri dil fənləri üçündür. Mətni burada əlavə et, sonra sual yazanda onu seç.</p>
  <form data-form="text" class="panel"><h3>${edText ? "Mətni düzəlt" : "Yeni mətn"}</h3><div class="two"><label class="f">Növü<select name="kind">${opts({ read: "Oxu mətni", listen: "Dinləmə mətni" }, t.kind)}</select></label><label class="f">Başlıq<input name="title" required value="${esc(t.title)}"></label></div>
  <label class="f">Mətn<textarea name="body" rows="7" required>${esc(t.body)}</textarea></label>
  <label class="f">Səs faylının linki (yalnız dinləmə üçün, boş qalsa brauzer mətni özü səsləndirir)<input name="audio" type="url" value="${esc(t.audio)}" placeholder="https://"></label>
  <div class="row"><button class="btn">Yadda saxla</button>${edText ? `<button type="button" class="btn ghost" data-a="xCancel">Ləğv et</button>` : ""}</div></form>
  ${S.texts[f.s].map((x) => `<div class="line"><div class="g"><b>${esc(x.title)}</b><div class="muted small">${x.kind === "listen" ? "Dinləmə" : "Oxu"} · ${S.questions[f.s].filter((q) => q.textId === x.id).length} sual</div></div><button class="btn ghost sm" data-a="xEd" data-id="${esc(x.id)}">Düzəlt</button><button class="btn ghost sm" data-a="xDel" data-id="${esc(x.id)}">Sil</button></div>`).join("")}`;
}
// ---------- suallar ----------
function questions() {
  if (!topicsOf(f.s).length) return subjPick() + `<div class="note">Bu fəndə hələ mövzu yoxdur. Sual əlavə etmək üçün əvvəlcə <a href="#panel-movzular">mövzu yarat</a>.</div>`;
  const k = f.text.trim().toLowerCase();
  const list = S.questions[f.s].filter((q) => (!f.topic || q.topic === f.topic) && (!k || JSON.stringify([q.q, q.opts]).toLowerCase().includes(k))).sort((a, b) => (b.at || 0) - (a.at || 0));
  const by = { closed: 0, coded: 0, written: 0 }; list.forEach((q) => by[kindOf(q.type)]++);
  return subjPick(`<select data-f="topic" aria-label="Mövzu">${topicOpts(f.topic, "Bütün mövzular")}</select><input data-f="text" value="${esc(f.text)}" placeholder="Sualda axtar" aria-label="Sualda axtar">`) +
  (ed ? editor() : `<button class="btn pen" data-a="qNew">Yeni sual</button>`) +
  `<p class="muted small">${list.length} sual: ${Object.entries(by).map(([t, n]) => `${KINDS[t].toLocaleLowerCase("az")} ${n}`).join(", ")}</p>
  ${list.slice(0, 200).map((q) => `<div class="line"><div class="g"><div class="muted small">${esc(topicName(q.topic))} · ${TYPES[q.type]}</div><div style="white-space:pre-wrap">${rich(q.q)}</div><div class="small">Cavab: ${q.type === "written" ? "yazılı" : rightAnswer(q)}</div></div><button class="btn ghost sm" data-a="qEd" data-id="${esc(q.id)}">Düzəlt</button><button class="btn ghost sm" data-a="qDel" data-id="${esc(q.id)}">Sil</button></div>`).join("")}${list.length > 200 ? `<p class="muted">İlk 200 sual göstərilir. Qalanını axtarışla tap.</p>` : ""}`;
}
const blank = (q = {}) => ({ id: null, topic: q.topic || f.topic || topicsOf(f.s)[0]?.id, type: q.type || "closed", textId: q.textId || "", q: "", img: "", opts: [], left: [], a: null, e: "" });
function editor() {
  const q = ed, t = q.type, row = (i, lab, inner, name, v) => `<div class="orow">${inner}<b>${lab}</b><input name="${name}${i}" value="${esc(v ?? "")}" aria-label="${lab}"></div>`;
  let a = "";
  if (t === "closed") a = `<b class="small">Variantlar (düzgün olanı işarələ)</b>` + [0, 1, 2, 3, 4].map((i) => row(i, LETTERS[i], `<input type="radio" name="right" value="${i}" ${q.a === i ? "checked" : ""} aria-label="${LETTERS[i]} düzgündür">`, "o", q.opts[i])).join("");
  if (t === "multi") a = `<b class="small">Bəndlər (düzgün olanların hamısını işarələ, artıq xanaları boş saxla)</b>` + [0, 1, 2, 3, 4, 5].map((i) => row(i, i + 1, `<input type="checkbox" name="right" value="${i}" ${(q.a || []).includes(i) ? "checked" : ""} aria-label="${i + 1} düzgündür">`, "o", q.opts[i])).join("");
  if (t === "match") a = `<b class="small">Sol tərəf və ona uyğun hərflər (məsələn: a və ya bd)</b>` + [0, 1, 2, 3].map((i) => `<div class="orow"><b>${i + 1}</b><input name="l${i}" value="${esc(q.left[i] || "")}" aria-label="Sol ${i + 1}"><input class="key" name="k${i}" value="${esc(q.a?.[i] || "")}" placeholder="hərf" aria-label="${i + 1} üçün hərflər"></div>`).join("") + `<b class="small">Sağ tərəf</b>` + [0, 1, 2, 3, 4].map((i) => row(i, LETTERS[i].toLowerCase(), "", "o", q.opts[i])).join("");
  if (t === "num") a = `<label class="f">Düzgün cavab (bir neçə yazılış mümkündürsə, ; ilə ayır)<input name="ans" value="${esc(q.a || "")}" placeholder="məsələn: 12,5"></label>`;
  if (t === "written") a = `<label class="f">Nümunə cavab / həll<textarea name="ans" rows="4">${esc(q.a || "")}</textarea></label>`;
  const tx = S.texts[f.s];
  return `<form data-form="q" class="panel"><h3>${q.id ? "Sualı düzəlt" : "Yeni sual"}</h3>
  <div class="two"><label class="f">Mövzu<select name="topic">${topicOpts(q.topic)}</select></label><label class="f">Sualın tipi<select name="type">${opts(TYPES, t)}</select></label>
  ${tx.length ? `<label class="f">Aid olduğu mətn<select name="textId"><option value="">Mətnsiz</option>${opts(Object.fromEntries(tx.map((x) => [x.id, x.title])), q.textId)}</select></label>` : ""}</div>
  <label class="f">Sual (düsturu iki $ arasında yaz: $\\frac{1}{2}$, $\\sqrt{x}$, $x^2$)<textarea name="q" rows="4">${esc(q.q)}</textarea></label>
  <div class="row"><label class="btn ghost sm">Şəkil əlavə et<input type="file" name="file" accept="image/*" style="position:absolute;width:1px;height:1px;opacity:0"></label>${q.img ? `<img src="${esc(q.img)}" alt="Sualın şəkli" style="max-height:80px;background:#fff"><button type="button" class="btn ghost sm" data-a="noImg">Şəkli sil</button>` : ""}</div>
  <div style="margin-top:14px">${a}</div><label class="f">İzah<textarea name="e" rows="3">${esc(q.e)}</textarea></label>
  <div class="note"><span class="muted small">Belə görünəcək:</span><div id="prev" style="white-space:pre-wrap"></div></div>
  <div class="row"><button class="btn">Yadda saxla</button>${q.id ? "" : `<button class="btn ghost" name="more" value="1">Saxla və növbətini yaz</button>`}<button type="button" class="btn ghost" data-a="qCancel">Ləğv et</button><span class="err" id="qErr" role="alert"></span></div></form>`;
}
// Formadakı yazıları `ed`-ə köçürür (keepAll: boş xanalar da qalır).
function readForm(keepAll) {
  const F = $("[data-form=q]"); if (!F) return;
  const v = (n) => F.elements[n]?.value ?? "", t = ed.type;
  const arr = (p, n) => Array.from({ length: n }, (_, i) => v(p + i).trim());
  Object.assign(ed, { topic: v("topic"), textId: v("textId"), q: v("q"), e: v("e") });
  if (t === "num" || t === "written") ed.a = v("ans").trim();
  if (t === "closed") { ed.opts = arr("o", 5); const r = F.querySelector("[name=right]:checked"); ed.a = r ? +r.value : null; }
  if (t === "multi") { ed.opts = arr("o", 6); ed.a = [...F.querySelectorAll("[name=right]:checked")].map((x) => +x.value); }
  if (t === "match") { ed.left = arr("l", 4); ed.opts = arr("o", 5); ed.a = arr("k", 4).map((x) => x.toLowerCase().replace(/[\s,]/g, "")); }
  if (!keepAll) {
    const trim = (a) => { while (a.length && !a.at(-1)) a.pop(); };
    if (t === "multi" || t === "match") trim(ed.opts);
    if (t === "match") { trim(ed.left); while (ed.a.length > ed.left.length && !ed.a.at(-1)) ed.a.pop(); }
  }
}
function preview() {
  const p = $("#prev"); if (!p) return;
  const F = $("[data-form=q]"), os = [...F.querySelectorAll("input[name^=o]")].map((x) => x.value).filter(Boolean);
  p.innerHTML = rich([F.elements.q.value, os.join("   ")].filter(Boolean).join("\n")); typeset(p);
}
// Firestore-a yalnız tipə aid sahələr yazılır.
export function pack(q, s) {
  const d = { s, topic: q.topic, type: q.type, q: String(q.q || "").trim(), a: q.a, e: String(q.e || "").trim(), at: q.at || Date.now() };
  if (["closed", "multi", "match"].includes(q.type)) d.opts = q.opts;
  if (q.type === "match") d.left = q.left;
  if (q.img) d.img = q.img;
  if (q.textId) d.textId = q.textId;
  return d;
}
async function shrink(file) {
  const bmp = await createImageBitmap(file), k = Math.min(1, 1000 / Math.max(bmp.width, bmp.height));
  const c = Object.assign(document.createElement("canvas"), { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) }), x = c.getContext("2d");
  x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, 0, 0, c.width, c.height);
  for (const q of [0.85, 0.7, 0.5, 0.3]) { const u = c.toDataURL("image/jpeg", q); if (u.length < 400000) return u; }
  throw new Error("big");
}
// ---------- nəticələr ----------
async function results() {
  S.all = await S.store.allResults();
  const names = Object.fromEntries(S.all.map((r) => [r.uid, r.name]));
  const rs = S.all.filter((r) => !f.who || r.uid === f.who), st = topicStats(rs);
  const rows = Object.entries(st).filter(([, v]) => v.n >= 3).sort((a, b) => a[1].p - b[1].p).slice(0, 10).map(([k, v]) => [`${SUBJECTS[v.s]?.name}: ${topicName(k)}`, v]);
  return `<div class="filters"><select data-f="who" aria-label="Şagird"><option value="">Hamı</option>${opts(names, f.who)}</select></div>
  ${rows.length ? `<h2>Ən zəif mövzular</h2>${statRows(rows)}` : ""}<h2>Testlər</h2>${rs.map((r) => resultLine(r, true)).join("") || `<p class="muted">Hələ nəticə yoxdur.</p>`}`;
}
// ---------- parametrlər ----------
function settings() {
  const m = S.settings.dil || "dil30";
  return `<section class="panel"><h3>İngilis və rus dili üçün ümumi testin formatı</h3>${["dil30", "dil26"].map((k) => `<label class="row" style="margin:12px 0;flex-wrap:nowrap"><input type="radio" name="dil" value="${k}" ${m === k ? "checked" : ""}><span>${esc(MODELS[k].name)}</span></label>`).join("")}</section>
  <section class="panel"><h3>Toplu əlavə və ehtiyat nüsxə</h3><p class="muted small">Seçilən fənnə JSON faylından çoxlu sual əlavə olunur. Olmayan mövzular özü yaranır.</p>${subjPick()}
  <div class="row"><label class="btn">Fayldan əlavə et<input type="file" id="imp" accept=".json,application/json" style="position:absolute;width:1px;height:1px;opacity:0"></label><button class="btn ghost" data-a="exp">Bu fənnin nüsxəsini endir</button></div><p class="err" id="impErr" role="alert"></p></section>
  ${isDemo ? `<section class="panel"><h3>Sınaq rejimi</h3><p class="muted small">Saytı yoxlamaq üçün dörd fənnə süni nümunə sualları əlavə edir. Məlumat yalnız bu brauzerdədir.</p><div class="row"><button class="btn" data-a="demoFill">Nümunə suallarla doldur</button><button class="btn ghost" data-a="demoClear">Hamısını sil</button></div></section>` : ""}`;
}
// Fayl: {topics:[ad], texts:[{key,kind,title,body,audio}], questions:[{topic: ad, type, q, opts, left, a, e, text: key}]}
export async function importJson(data, s) {
  if (!Array.isArray(data?.questions)) throw new Error("Faylda “questions” siyahısı yoxdur.");
  await loadSubject(s);
  const have = Object.fromEntries(topicsOf(s).map((t) => [t.name, t.id])), newT = [], newX = [], keys = {};
  let order = Math.max(0, ...topicsOf(s).map((t) => t.order || 0));
  const topicId = (name) => { name = String(name || "").trim(); if (!name) return ""; if (!have[name]) { have[name] = newId(); newT.push({ id: have[name], s, name, order: ++order }); } return have[name]; };
  (data.topics || []).forEach(topicId);
  for (const x of data.texts || []) { keys[x.key] = newId(); newX.push({ id: keys[x.key], s, kind: x.kind === "listen" ? "listen" : "read", title: String(x.title || "Mətn"), body: String(x.body || ""), audio: /^https:\/\//.test(x.audio) ? x.audio : "" }); }
  const seen = new Set(S.questions[s].map((q) => q.type + q.q.trim())), out = []; let skipped = 0;
  data.questions.forEach((x, i) => {
    if (x.text && !keys[x.text]) throw new Error(`${i + 1}-ci sual: “${x.text}” adlı mətn faylda yoxdur.`);
    const q = { opts: [], left: [], ...x, topic: topicId(x.topic), textId: x.text ? keys[x.text] : "", img: /^data:image\//.test(x.img) ? x.img : "" };
    const err = validate(q); if (err) throw new Error(`${i + 1}-ci sual: ${err}`);
    if (!q.textId && seen.has(q.type + String(q.q).trim())) { skipped++; return; }
    seen.add(q.type + String(q.q).trim());
    out.push({ id: newId(), ...pack({ ...q, at: Date.now() + i }, s) });
  });
  await S.store.setMany("topics", newT); await S.store.setMany("texts", newX); await S.store.setMany("questions", out);
  S.topics.push(...newT); await loadSubject(s, true);
  return { added: out.length, skipped };
}
function exportJson(s) {
  return {
    topics: topicsOf(s).map((t) => t.name),
    texts: S.texts[s].map(({ id, kind, title, body, audio }) => ({ key: id, kind, title, body, audio })),
    questions: S.questions[s].map(({ topic, type, q, opts, left, a, e, img, textId }) => ({ topic: topicName(topic), type, q, opts, left, a, e, img, text: textId })),
  };
}

// ---------- hadisələr ----------
const find = (l, id) => l.find((x) => x.id === id);
const A = {
  qNew: () => { ed = blank(); route(); },
  qEd: (id) => { ed = { ...blank(), ...structuredClone(find(S.questions[f.s], id)) }; route(); },
  qCancel: () => { ed = null; route(); },
  noImg: () => { readForm(true); ed.img = ""; route(); },
  qDel: async (id) => { if (await ask("Sual silinsin?", find(S.questions[f.s], id).q.slice(0, 140), "Sil") && await saving(S.store.remove("questions", id))) { S.questions[f.s] = S.questions[f.s].filter((q) => q.id !== id); if (ed?.id === id) ed = null; route(); } },
  tRen: async (id) => {
    const t = find(S.topics, id), line = $(`[data-a=tRen][data-id="${CSS.escape(id)}"]`).closest(".line");
    line.innerHTML = `<form data-form="ren" data-id="${esc(id)}" class="row" style="width:100%"><input name="name" required maxlength="120" value="${esc(t.name)}" aria-label="Mövzunun adı" style="flex:1 1 200px;width:auto"><button class="btn sm">Yadda saxla</button></form>`; $("input", line).focus();
  },
  tDel: async (id) => {
    if (S.questions[f.s].some((q) => q.topic === id)) return toast("Bu mövzuda suallar var. Əvvəlcə onları sil və ya başqa mövzuya keçir.");
    if (await ask("Mövzu silinsin?", topicName(id), "Sil") && await saving(S.store.remove("topics", id))) { S.topics = S.topics.filter((t) => t.id !== id); route(); }
  },
  tUp: async (id) => {
    const l = topicsOf(f.s), i = l.findIndex((t) => t.id === id); [l[i - 1], l[i]] = [l[i], l[i - 1]];
    l.forEach((t, j) => (t.order = j + 1));
    await saving(S.store.setMany("topics", l)); route();
  },
  xEd: (id) => { edText = find(S.texts[f.s], id); route(); },
  xCancel: () => { edText = null; route(); },
  xDel: async (id) => {
    if (S.questions[f.s].some((q) => q.textId === id)) return toast("Bu mətnə bağlı suallar var. Əvvəlcə onları sil.");
    if (await ask("Mətn silinsin?", find(S.texts[f.s], id).title, "Sil") && await saving(S.store.remove("texts", id))) { S.texts[f.s] = S.texts[f.s].filter((t) => t.id !== id); edText = null; route(); }
  },
  exp: () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(exportJson(f.s), null, 1)], { type: "application/json" }));
    Object.assign(document.createElement("a"), { href: url, download: `suallar-${f.s}.json` }).click(); setTimeout(() => URL.revokeObjectURL(url), 5000);
  },
  demoFill: async () => { const { sample } = await import("./demo.js"); for (const s of Object.keys(SUBJECTS)) await importJson(sample(s, SUBJECTS[s]), s); toast("Nümunə sualları əlavə olundu."); go("#fenler"); },
  demoClear: async () => { if (!await ask("Hər şey silinsin?", "Bu brauzerdəki mövzular, suallar və nəticələr silinəcək.", "Sil")) return; for (const n of ["topics", "questions", "texts", "results"]) for (const x of await S.store.list(n)) await S.store.remove(n, x.id); Object.assign(S, { topics: [], questions: {}, texts: {}, mine: [], all: null }); route(); },
};
app.addEventListener("click", (e) => { const b = e.target.closest("[data-a]"); if (b) A[b.dataset.a]?.(b.dataset.id); });
app.addEventListener("input", (e) => {
  if (e.target.closest("[data-form=q]")) return preview();
  if (e.target.dataset.f === "text") { f.text = e.target.value; clearTimeout(f.t); f.t = setTimeout(async () => { readForm(true); await route(); const i = $("[data-f=text]"); i?.focus(); i?.setSelectionRange(9999, 9999); }, 350); }
});
app.addEventListener("change", async (e) => {
  const t = e.target;
  if (t.dataset.f && t.dataset.f !== "text") { f[t.dataset.f] = t.value; if (t.dataset.f === "s") { f.topic = ""; ed = edText = null; } else readForm(true); return route(); }
  if (t.name === "type" && t.form.dataset.form === "q") { readForm(true); ed.type = t.value; ed.a = null; await route(); return preview(); }
  if (t.name === "file" && t.files[0]) { readForm(true); try { ed.img = await shrink(t.files[0]); } catch { return toast("Bu şəkil açılmadı və ya çox böyükdür."); } await route(); return preview(); }
  if (t.name === "dil") { S.settings = { dil: t.value }; if (await saving(S.store.set("settings", "exam", { dil: t.value }))) toast("Yadda saxlanıldı."); }
  if (t.id === "imp" && t.files[0]) {
    try { const r = await importJson(JSON.parse(await t.files[0].text()), f.s); toast(`${r.added} sual əlavə olundu${r.skipped ? `, ${r.skipped} təkrar sual buraxıldı` : ""}.`); route(); }
    catch (x) { $("#impErr").textContent = x instanceof SyntaxError ? "Fayl düzgün JSON deyil." : x.message; t.value = ""; }
  }
});
app.addEventListener("submit", async (e) => {
  const F = e.target, kind = F.dataset.form; if (!kind) return;
  e.preventDefault();
  const v = (n) => F.elements[n].value.trim();
  if (kind === "topic") {
    if (topicsOf(f.s).some((t) => t.name.toLocaleLowerCase("az") === v("name").toLocaleLowerCase("az"))) return toast("Bu adda mövzu artıq var.");
    const id = newId(), t = { s: f.s, name: v("name"), order: Math.max(0, ...topicsOf(f.s).map((x) => x.order || 0)) + 1 };
    if (await saving(S.store.set("topics", id, t))) { S.topics.push({ ...t, id }); await route(); $("[data-form=topic] input")?.focus(); }
  }
  if (kind === "ren") { const t = find(S.topics, F.dataset.id), name = v("name"); if (await saving(S.store.update("topics", t.id, { name }))) { t.name = name; route(); } }
  if (kind === "text") {
    const id = edText?.id || newId(), t = { s: f.s, kind: v("kind"), title: v("title"), body: v("body"), audio: v("audio") };
    if (await saving(S.store.set("texts", id, t))) { S.texts[f.s] = S.texts[f.s].filter((x) => x.id !== id).concat({ ...t, id }); edText = null; route(); toast("Mətn yadda saxlanıldı."); }
  }
  if (kind === "q") {
    readForm();
    const err = validate(ed); if (err) { $("#qErr").textContent = err; return; }
    const id = ed.id || newId(), d = pack(ed, f.s), more = e.submitter?.name === "more";
    if (!await saving(S.store.set("questions", id, d))) return;
    S.questions[f.s] = S.questions[f.s].filter((q) => q.id !== id).concat({ ...d, id });
    ed = more ? blank(ed) : null; await route(); toast("Sual yadda saxlanıldı."); if (more) $("[name=q]").focus();
  }
});
