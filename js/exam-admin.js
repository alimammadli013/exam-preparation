// İdarə paneli: PDF-dən imtahan əlavə etmək, cavab açarını yazmaq, nəticələr və giriş icazəsi.
import { S, route } from "./app.js";
import { TEMPLATES, parseKey, keyText, sectionTypes } from "./key.js";
import { loadExams, loadKey, secsOf } from "./exams.js";
import { newId } from "./store.js";
import { app, $, esc, toast, ask, saving, fmtDate } from "./ui.js";

let drafts = [], known = {}, busy = "", emails = null;
const clone = (o) => JSON.parse(JSON.stringify(o));
const opts = (o, sel) => Object.entries(o).map(([k, v]) => `<option value="${k}" ${k === sel ? "selected" : ""}>${esc(v)}</option>`).join("");

export async function examsTab() {
  await loadExams(); S.attempts ??= [];
  S.allAttempts ??= (await S.store.list("attempts")).sort((a, b) => b.at - a.at);
  emails ??= (await S.store.get("admin", "access"))?.emails || [];
  return `<section class="panel"><h3>PDF-dən imtahan əlavə et</h3><ol class="steps"><li>Bir və ya bir neçə PDF seç. Səhifələr özü hazırlanır.</li><li>Başlığı və şablonu yoxla.</li><li>Düzgün cavabları yapışdır: <code>1:B 2:C 3:A</code> və ya sadəcə <code>BCA…</code></li></ol>
    <label class="btn">Fayl seç<input type="file" id="xFiles" multiple accept="application/pdf,.pdf,.json" class="vh"></label> <span class="small muted" id="xBusy" role="status">${esc(busy)}</span>
    <details><summary>Cavab yazılışları</summary><ul class="small"><li><code>4:TFFT</code> doğru/yanlış bəndləri</li><li><code>70:256</code> kodlaşdırılan cavab. Bir neçə yazılış: <code>70:0.5;1/2</code>. Onluq kəsri nöqtə ilə yaz.</li><li><code>25:1,3</code> bir neçə bəndin seçimi, <code>87:1-c,2-a,3-b</code> uyğunluq</li><li><code>75:–</code> yazılı sual, <code>75:*12</code> yazılı sual və nümunə cavabı</li><li><code>42:B,E</code> hər iki variant düzdür, <code>41:A–E</code> ləğv olunmuş sual</li><li>Açar hələ yoxdursa, xananı boş saxla, sonra əlavə edərsən.</li></ul></details></section>
  ${drafts.map(draftForm).join("")}${drafts.length > 1 ? `<p><button class="btn pen" data-xa="saveAll">Hamısını yadda saxla (${drafts.length})</button></p>` : ""}
  <h2>İmtahanlar</h2>${S.exams.map((x) => `<div class="line"><div class="g"><b>${esc(x.title)}</b><div class="muted small">${x.sections.map((s) => esc(s.name)).join(", ")} · ${esc(x.src || "cavab mənbəyi yazılmayıb")} · ${x.open ? "şagird görür" : "şagirddən gizlidir"}</div></div>
    <button class="btn ghost sm" data-xa="edit" data-id="${x.id}">Cavablar və ayarlar</button><button class="btn ghost sm" data-xa="open" data-id="${x.id}">${x.open ? "Gizlət" : "Göstər"}</button><button class="btn ghost sm" data-xa="del" data-id="${x.id}">Sil</button></div>`).join("") || `<p class="muted">Hələ imtahan yoxdur.</p>`}
  <h2>İşlənmiş imtahanlar</h2>${S.allAttempts.map((a) => `<div class="line"><div class="g"><b>${esc(a.name)}: ${esc(a.title)}</b><div class="muted small">${fmtDate(a.at)}</div></div><a class="btn ghost sm" href="#cavab-${esc(a.id)}">Bax və yoxla</a></div>`).join("") || `<p class="muted">Hələ heç kim imtahan işləməyib.</p>`}
  <section class="panel"><h3>İmtahanları kim görə bilər</h3><p class="small muted">Yalnız burada yazılan Google hesabları imtahan kitabçalarını açır. Onlar idarə panelini görmür. Hər sətirdə bir e-poçt. Bu ünvanları Firebase qaydalarına yazma: orada yazılan hər kəs admin olur.</p><textarea id="xMails" rows="3" aria-label="İcazəli e-poçtlar">${esc(emails.join("\n"))}</textarea><p><button class="btn" data-xa="mails">Yadda saxla</button></p></section>`;
}
function draftForm(d) {
  return `<form class="panel" data-form="exam" data-id="${d.id}"><h3>${d.edit ? "İmtahanı düzəlt" : esc(d.file)}</h3>
  <label class="f">Başlıq<input name="title" required maxlength="150" value="${esc(d.title)}"></label>
  <div class="two"><label class="f">Şablon<select name="tpl">${opts({ ...Object.fromEntries(Object.entries(TEMPLATES).map(([k, t]) => [k, t.name])), ...(d.tpl ? {} : { "": "Öz quruluşu" }) }, d.tpl || "")}</select></label><label class="f">Vaxt (dəqiqə)<input name="minutes" type="number" min="1" max="600" value="${d.minutes}"></label></div>
  <div class="two"><label class="f">Gizlədilən səhifələr (üz qabığı, reklam)<input name="skip" value="${esc((d.skip || []).join(", "))}" placeholder="məsələn: 1, 16"></label><label class="f">Cavabların mənbəyi<input name="src" value="${esc(d.src || "")}"></label></div>
  <label class="f">Dinləmə yazısının linki<input name="audio" type="url" value="${esc(d.audio || "")}" placeholder="https://"></label>
  ${d.sections.map((s, i) => `<fieldset class="sec"><legend>Bölmə ${i + 1}</legend><div class="secrow"><label class="f">Fənn<input name="n${i}" value="${esc(s.name)}"></label><label class="f">İlk sual<input name="a${i}" type="number" value="${s.from}"></label><label class="f">Son sual<input name="b${i}" type="number" value="${s.to}"></label></div>
    <label class="f">Düzgün cavablar<textarea name="k${i}" rows="4" placeholder="${s.from}:B ${s.from + 1}:C …">${esc(d.keys[i] || "")}</textarea></label><p class="small" data-chk="${i}">${chk(s, d.keys[i])}</p></fieldset>`).join("")}
  <div class="row"><button class="btn">Yadda saxla</button><button type="button" class="btn ghost" data-xa="addSec" data-id="${d.id}">Bölmə əlavə et</button>${d.sections.length > 1 ? `<button type="button" class="btn ghost" data-xa="rmSec" data-id="${d.id}">Son bölməni sil</button>` : ""}<button type="button" class="btn ghost" data-xa="drop" data-id="${d.id}">Ləğv et</button></div></form>`;
}
function chk(s, text) {
  const k = parseKey(text, s.from, s.to), miss = []; for (let n = s.from; n <= s.to; n++) if (!k[n]) miss.push(n);
  const got = s.to - s.from + 1 - miss.length;
  return !got ? "Açar hələ yazılmayıb." : miss.length ? `${got} cavab oxundu. Çatışmır: ${miss.slice(0, 12).join(", ")}${miss.length > 12 ? "…" : ""}` : `Bütün ${got} cavab oxundu.`;
}
function read(F) {
  const d = drafts.find((x) => x.id === F.dataset.id), v = (n) => F.elements[n]?.value.trim() ?? "";
  Object.assign(d, { title: v("title"), minutes: Math.max(1, +v("minutes") || 180), src: v("src"), audio: /^https:\/\//.test(v("audio")) ? v("audio") : "", skip: v("skip").split(/[^\d]+/).filter(Boolean).map(Number) });
  d.sections.forEach((s, i) => { s.name = v("n" + i) || "Fənn"; s.from = Math.max(1, +v("a" + i) || 1); s.to = Math.min(s.from + 199, Math.max(s.from, +v("b" + i) || s.from)); d.keys[i] = v("k" + i); });
  return d;
}
const readAll = () => document.querySelectorAll("[data-form=exam]").forEach(read);
export const guess = (name) => /blok|M[SŞ][İİI]|TPE/i.test(name) ? "blok1" : /(^|\D)[89](\D|$).*sinif|8[-_ ]*(ve_)?9/i.test(name) && !/1[01][-_ ]*(ci|cu)?[-_ ]*sinif/i.test(name) ? "bur9" : "bur11";
const apply = (d, tpl) => { const t = clone(TEMPLATES[tpl]); d.tpl = tpl; d.sections = t.sections; d.minutes = t.minutes; d.keys = t.sections.map((_, i) => d.keys?.[i] || ""); };

let pdfjs;
async function pdfPages(buf, each) {
  pdfjs ??= await import("../vendor/pdfjs/pdf.min.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("../vendor/pdfjs/pdf.worker.min.mjs", import.meta.url).href;
  const doc = await pdfjs.getDocument({ data: buf, isEvalSupported: false }).promise;
  if (doc.numPages > 60) throw new Error("PDF 60 səhifədən uzundur.");
  for (let n = 1; n <= doc.numPages; n++) {
    const p = await doc.getPage(n), w0 = p.getViewport({ scale: 1 }).width, c = document.createElement("canvas");
    let out;
    for (const [w, q] of [[1500, 0.82], [1500, 0.65], [1240, 0.6], [1000, 0.5]]) {
      const vp = p.getViewport({ scale: w / w0 }); c.width = vp.width; c.height = vp.height;
      const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height);
      await p.render({ canvasContext: x, viewport: vp }).promise;
      out = await new Promise((r) => c.toBlob(r, "image/webp", q)); if (out && out.type !== "image/webp") out = await new Promise((r) => c.toBlob(r, "image/jpeg", q));
      if (out.size < 700000) break;
    }
    if (out.size > 1000000) throw new Error(`${n}-ci səhifə çox böyükdür.`);
    await each(n, new Uint8Array(await out.arrayBuffer()), doc.numPages);
  }
  const n = doc.numPages; await doc.destroy(); return n;
}
const say = (t) => { busy = t; const e = $("#xBusy"); if (e) e.textContent = t; };
async function pick(files) {
  readAll();
  for (const f of files.filter((x) => /\.json$/i.test(x.name))) {
    try { const j = JSON.parse(await f.text()); if (!j.exams) throw 0; for (const x of j.exams) known[x.sha] = x; } catch { toast(`${f.name} açar faylı kimi oxunmadı.`); }
  }
  for (const f of files.filter((x) => /\.pdf$/i.test(x.name))) {
    say(`${f.name} oxunur…`);
    const buf = await f.arrayBuffer(), sha = [...new Uint8Array(await crypto.subtle.digest("SHA-256", buf))].map((b) => b.toString(16).padStart(2, "0")).join("");
    if (drafts.some((d) => d.sha === sha) || S.exams.some((x) => x.sha === sha)) { toast(`${f.name} artıq əlavə olunub.`); continue; }
    const d = { id: newId(), sha, file: f.name, blob: f, title: f.name.replace(/\.pdf$/i, "").replace(/[_\s]+/g, " ").trim(), keys: [] }, k = known[sha];
    apply(d, k?.tpl || guess(f.name)); if (k) fill(d, k); drafts.push(d);
  }
  for (const d of drafts) if (d.sha && known[d.sha] && !d.keys.some(Boolean)) { apply(d, known[d.sha].tpl); fill(d, known[d.sha]); }
  say(""); route();
}
const fill = (d, k) => Object.assign(d, { title: k.title, skip: k.skip || [], src: k.src || "", keys: d.sections.map((_, i) => k.keys[i] || "") });
async function save(d) {
  const at = d.edit ? S.exams.find((x) => x.id === d.id) : null; let pages = at?.pages;
  if (!d.edit) pages = await pdfPages(await d.blob.arrayBuffer(), async (n, bytes, of) => { say(`${d.title}: səhifə ${n} / ${of}`); await S.store.putPage(d.id, n, bytes); });
  const k = {}, sections = d.sections.map((s, i) => { const key = parseKey(d.keys[i], s.from, s.to); k[i] = keyText(key, s.from, s.to); return { ...s, types: sectionTypes({ ...s, types: s.types || {} }, key) }; });
  const x = { title: d.title, minutes: d.minutes, pages, skip: d.skip || [], src: d.src || "", audio: d.audio || "", sections, tpl: d.tpl || "", sha: d.sha || "", open: at ? at.open : true, at: at?.at || Date.now() };
  await S.store.set("keys", d.id, { k }); await S.store.set("exams", d.id, x);
  S.exams = [{ ...x, id: d.id }, ...S.exams.filter((e) => e.id !== d.id)].sort((a, b) => b.at - a.at); drafts = drafts.filter((q) => q !== d);
}
async function saveMany(list) {
  if (busy) return; let done = 0;
  try { for (const d of list) { say("Yadda saxlanılır…"); await save(d); done++; } toast(`${done} imtahan yadda saxlanıldı.`); }
  catch (e) { console.error(e); toast(e.code === "permission-denied" ? "Bazanın qaydaları yenilənməyib və ya icazən yoxdur." : `Alınmadı: ${e.message || "bağlantını yoxla"}`, 9000); }
  say(""); route();
}
const A = {
  saveAll: () => { readAll(); saveMany([...drafts]); },
  drop: (id) => { readAll(); drafts = drafts.filter((d) => d.id !== id); route(); },
  addSec: (id) => { readAll(); const d = drafts.find((x) => x.id === id), from = (d.sections.at(-1)?.to || 0) + 1; d.tpl = ""; d.sections.push({ name: "Fənn", from, to: from + 29, types: {} }); route(); },
  rmSec: (id) => { readAll(); const d = drafts.find((x) => x.id === id); d.tpl = ""; d.sections.pop(); d.keys.length = d.sections.length; route(); },
  edit: async (id) => {
    readAll(); if (drafts.some((d) => d.id === id)) return;
    const x = S.exams.find((e) => e.id === id), keys = await loadKey(x);
    drafts.unshift({ ...clone(x), edit: true, keys: x.sections.map((s, i) => keyText(keys[i], s.from, s.to)) }); await route(); $("[data-form=exam]").scrollIntoView();
  },
  open: async (id) => { const x = S.exams.find((e) => e.id === id); if (await saving(S.store.update("exams", id, { open: !x.open }))) { x.open = !x.open; route(); } },
  del: async (id) => {
    const x = S.exams.find((e) => e.id === id);
    if (!await ask("İmtahan silinsin?", `${x.title}. Kitabça və cavab açarı birdəfəlik silinəcək. İşlənmiş nəticələr açılmayacaq.`, "Sil")) return;
    if (await saving((async () => { await S.store.remove("exams", id); await S.store.remove("keys", id); for (let n = 1; n <= x.pages; n++) await S.store.remove("pages", `${id}_${n}`); })())) { S.exams = S.exams.filter((e) => e !== x); route(); }
  },
  mails: async () => { const l = [...new Set($("#xMails").value.toLowerCase().split(/[\s,;]+/).filter((m) => m.includes("@")))]; if (await saving(S.store.set("admin", "access", { emails: l }))) { emails = l; toast("Yadda saxlanıldı."); route(); } },
};
app.addEventListener("click", (e) => { const b = e.target.closest("[data-xa]"); if (b) A[b.dataset.xa](b.dataset.id); });
app.addEventListener("change", (e) => {
  const t = e.target;
  if (t.id === "xFiles") { const l = [...t.files]; t.value = ""; return pick(l).catch((x) => { console.error(x); say(""); toast("Fayl oxunmadı."); }); }
  if (t.name === "tpl" && t.form?.dataset.form === "exam" && t.value) { readAll(); apply(drafts.find((d) => d.id === t.form.dataset.id), t.value); route(); }
});
app.addEventListener("input", (e) => {
  const F = e.target.closest("[data-form=exam]"), m = e.target.name?.match(/^[kab](\d)$/); if (!F || !m) return;
  const d = read(F), i = +m[1]; $(`[data-chk="${i}"]`, F).textContent = chk(d.sections[i], d.keys[i]);
});
app.addEventListener("submit", (e) => { if (e.target.dataset.form === "exam") { e.preventDefault(); readAll(); saveMany([drafts.find((d) => d.id === e.target.dataset.id)]); } });
