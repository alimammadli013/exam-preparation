// Bütöv imtahanlar: siyahı, imtahan otağı (kitabça + cavab vərəqi) və nəticə.
import { S, go } from "./app.js";
import { parseKey, scoreSection, blankAns, mark } from "./key.js";
import { app, $, esc, toast, ask, saving, fmtTime, fmtDate } from "./ui.js";

const XKEY = "qebul_imtahan_v1";
let run = null, clock = null, urls = new Map();
const wide = () => matchMedia("(min-width: 900px)").matches;
const view = { cols: !wide() };
export const saveRun = () => { try { run ? localStorage.setItem(XKEY, JSON.stringify(run)) : localStorage.removeItem(XKEY); } catch {} };
export const loadRun = (uid) => { try { run = JSON.parse(localStorage.getItem(XKEY)); } catch { run = null; } if (run?.uid !== uid) run = null; };
export const clearRun = () => { run = null; saveRun(); };
export const stopClock = () => clearInterval(clock);
export const getRun = () => run;

export async function loadExams(force) {
  if (S.exams && !force) return true;
  try { S.exams = (await S.store.list("exams")).sort((a, b) => (b.at || 0) - (a.at || 0)); return true; }
  catch (e) { if (e.code === "permission-denied") return false; throw e; }
}
export const secsOf = (x, alt) => x.sections.map((s, i) => ({ ...s, i })).filter((s) => !s.alt || s.i === alt);
const attempts = async () => (S.attempts ??= (await S.store.mine("attempts", S.user.uid)).sort((a, b) => b.at - a.at));
const count = (x) => secsOf(x, x.sections.findIndex((s) => s.alt)).reduce((n, s) => n + s.to - s.from + 1, 0);

export async function examList() {
  if (!await loadExams()) return `<h1>Sınaq imtahanları</h1><div class="note"><b>Bu bölmə üçün icazə lazımdır.</b><p>Sayt sahibinə bu ünvanı göndər: ${esc(S.user.email || "")}</p></div>`;
  const mine = await attempts(), list = S.exams.filter((x) => x.open || S.user.admin);
  return `${run ? `<div class="note row"><span class="sp"><b>Yarımçıq imtahanın var:</b> ${esc(run.title)}</span><a class="btn pen" href="#imtahan-${run.exam}">Davam et</a></div>` : ""}<h1>Sınaq imtahanları</h1>
  ${list.map((x) => { const m = mine.filter((a) => a.exam === x.id); return `<div class="line"><div class="g"><b>${esc(x.title)}</b><div class="muted small">${count(x)} sual · ${x.minutes} dəqiqə${x.open ? "" : " · şagirddən gizlidir"}${m.length ? ` · ${m.length} dəfə işlənib` : ""}</div></div>${m[0] ? `<a class="btn ghost sm" href="#cavab-${m[0].id}">Son nəticə</a>` : ""}<a class="btn sm" href="#imtahan-${x.id}">${run?.exam === x.id ? "Davam et" : "Aç"}</a></div>`; }).join("") || `<p class="muted">Hələ imtahan əlavə olunmayıb.${S.user.admin ? ` <a href="#panel-imtahanlar">PDF yüklə</a>` : ""}</p>`}`;
}

// ---------- imtahan otağı ----------
export async function examView(id) {
  await loadExams();
  const x = S.exams?.find((e) => e.id === id);
  if (!x) return `<p>Bu imtahan tapılmadı. <a href="#imtahanlar">İmtahanlara qayıt</a></p>`;
  if (run?.exam !== id) {
    const alts = x.sections.map((s, i) => [s, i]).filter(([s]) => s.alt);
    return `<h1>${esc(x.title)}</h1><section class="panel"><ul class="spec">${x.sections.map((s) => `<li>${esc(s.name)}: <b>${s.from}–${s.to}</b></li>`).join("")}<li><b>${x.minutes}</b> dəqiqə</li></ul>
      ${alts.length ? `<fieldset class="alts"><legend>Üçüncü fənni seç</legend>${alts.map(([s, i], j) => `<label class="row"><input type="radio" name="alt" value="${i}" ${j ? "" : "checked"}><span>${esc(s.name)}</span></label>`).join("")}</fieldset>` : ""}
      <p class="small muted">Vaxt başlayandan sonra səhifəni bağlasan da, cavabların bu cihazda qalır.</p><button class="btn pen" data-x="start" data-id="${esc(id)}">İmtahana başla</button></section>`;
  }
  return `<div id="xr"><div class="row xhead"><h3 class="sp">${esc(x.title)}</h3><span class="pill" id="xDone"></span><span class="pill" id="xClock"></span><button class="btn ghost sm" data-x="cols">${view.cols ? "Tam səhifə" : "Böyüt"}</button></div>
    ${x.audio ? `<div class="note small"><a href="${esc(x.audio)}" target="_blank" rel="noopener">Dinləmə yazısını aç</a></div>` : ""}
    <div class="xroom"><div id="xPages" class="${view.cols ? "cols" : ""}" tabindex="0" aria-label="Sual kitabçası">${pageBoxes(x)}</div>
    <aside id="xSheet"><div id="xList"></div><button class="btn pen" data-x="finish" style="width:100%">İmtahanı bitir</button></aside></div>
    <div id="xBar"></div></div>`;
}
export const pageBoxes = (x) => Array.from({ length: x.pages }, (_, i) => i + 1).filter((n) => !(x.skip || []).includes(n)).map((n) => `<div class="pg" data-exam="${esc(x.id)}" data-n="${n}"><span class="muted small">Səhifə ${n} yüklənir…</span></div>`).join("");
export function lazyPages(root) {
  const io = new IntersectionObserver((es) => es.forEach(async (e) => {
    if (!e.isIntersecting) return;
    const b = e.target, k = b.dataset.exam + "_" + b.dataset.n; io.unobserve(b);
    try {
      if (!urls.has(k)) { const u = await S.store.getPage(b.dataset.exam, +b.dataset.n); if (!u) throw 0; urls.set(k, URL.createObjectURL(new Blob([u], { type: "image/webp" }))); }
      const img = `<img src="${urls.get(k)}" alt="Səhifə ${b.dataset.n}">`;
      b.innerHTML = `<div class="hl">${img}</div><div class="hr">${img}</div>`; b.classList.add("on");
    } catch { b.innerHTML = `<button class="btn ghost sm" data-x="page">Səhifə ${b.dataset.n} açılmadı. Yenidən yüklə</button>`; }
  }), { root: null, rootMargin: "1200px" });
  root.querySelectorAll(".pg:not(.on)").forEach((p) => io.observe(p));
}
const exam = () => S.exams.find((x) => x.id === run.exam);
const flat = () => secsOf(exam(), run.alt).flatMap((s) => Array.from({ length: s.to - s.from + 1 }, (_, i) => ({ n: s.from + i, type: s.types[s.from + i], sec: s.name })));
function input(q) {
  const a = run.ans[q.n];
  if (q.type === "c") return `<div class="bubs">${[..."ABCDE"].map((l) => `<button data-v="${l}" data-n="${q.n}" class="${a === l ? "pick" : ""}" aria-pressed="${a === l}" aria-label="Sual ${q.n}, ${l}">${l}</button>`).join("")}</div>`;
  if (q.type[0] === "t") return `<div class="tfs">${Array.from({ length: +q.type.slice(1) }, (_, i) => `<div><span class="small">${q.n}.${i + 1}</span>${["T", "F"].map((l) => `<button data-t="${i}" data-v="${l}" data-n="${q.n}" class="${a?.[i] === l ? "pick" : ""}" aria-pressed="${a?.[i] === l}" aria-label="${q.n}.${i + 1}, ${l === "T" ? "doğru" : "yanlış"}">${l}</button>`).join("")}</div>`).join("")}</div>`;
  if (q.type === "o") return `<input data-free="${q.n}" value="${esc(a || "")}" autocomplete="off" placeholder="Cavab" aria-label="Sual ${q.n}, cavab">`;
  return `<textarea data-free="${q.n}" rows="2" placeholder="Yazılı cavab" aria-label="Sual ${q.n}, yazılı cavab">${esc(a || "")}</textarea>`;
}
function drawSheet() {
  let sec = "";
  $("#xList").innerHTML = flat().map((q) => `${q.sec !== sec ? `<h3>${esc(sec = q.sec)}</h3>` : ""}<div class="xq" data-q="${q.n}"><b>${q.n}</b>${input(q)}</div>`).join("");
}
function drawBar() {
  const L = flat(), i = Math.max(0, L.findIndex((q) => q.n === run.cur)), q = L[i];
  $("#xBar").innerHTML = `<div class="row"><button class="btn ghost sm" data-x="prev" ${i ? "" : "disabled"} aria-label="Əvvəlki sual">‹</button><b class="sp" style="text-align:center">Sual ${q.n}</b><button class="btn ghost sm" data-x="sheet">Bütün cavablar</button><button class="btn ghost sm" data-x="next" ${i < L.length - 1 ? "" : "disabled"} aria-label="Növbəti sual">›</button></div>${input(q)}`;
}
function info() {
  const L = flat(), x = exam(), left = x.minutes * 60 - Math.round((Date.now() - run.t0) / 1000);
  $("#xDone").textContent = `${L.filter((q) => !blankAns(q.type, run.ans[q.n])).length} / ${L.length}`;
  $("#xClock").textContent = left >= 0 ? `Qalıb ${fmtTime(left)}` : `Vaxt keçib +${fmtTime(-left)}`;
  if (left === 0) toast("İmtahan vaxtı bitdi. Bitirə və ya davam edə bilərsən.", 8000);
}
export function drawExam() {
  if (!$("#xr")) return;
  run.cur ??= flat()[0].n;
  drawSheet(); drawBar(); info(); lazyPages($("#xPages"));
  clearInterval(clock); clock = setInterval(info, 1000);
}
function set(n, v, keepFocus) {
  run.ans[n] = v; run.cur = n; saveRun(); info();
  if (keepFocus) return document.querySelectorAll(`[data-free="${n}"]`).forEach((e) => { if (e !== keepFocus) e.value = v; });
  const q = flat().find((x) => x.n === n), f = document.activeElement, inBar = $("#xBar").contains(f), sel = f?.dataset.v ? `[data-n="${n}"][data-v="${f.dataset.v}"]${f.dataset.t != null ? `[data-t="${f.dataset.t}"]` : ""}` : null;
  $(`.xq[data-q="${n}"]`).innerHTML = `<b>${n}</b>${input(q)}`; drawBar();
  if (sel) $(sel, inBar ? $("#xBar") : $("#xList"))?.focus({ preventScroll: true });
}
async function finish() {
  const x = exam(), L = flat(), empty = L.filter((q) => blankAns(q.type, run.ans[q.n])).length, R = run;
  if (!await ask("İmtahanı bitirək?", empty ? `${empty} sual cavabsız qalıb.` : "Bütün suallara cavab vermisən.", "Bitir") || run !== R) return;
  const first = `${R.uid}_${x.id}`, id = (await attempts()).some((a) => a.id === first) ? `${first}_${Date.now().toString(36)}` : first;
  const a = { uid: R.uid, name: S.user.name, exam: x.id, title: x.title, at: Date.now(), dur: Math.round((Date.now() - R.t0) / 1000), alt: R.alt, ans: R.ans, grades: {} };
  if (!await saving(S.store.set("attempts", id, a))) return;
  S.attempts.unshift({ ...a, id }); S.allAttempts = null; clearRun(); go("#cavab-" + id);
}

// ---------- nəticə ----------
export async function loadKey(x) {
  const d = await S.store.get("keys", x.id);
  return x.sections.map((s, i) => parseKey(d?.k?.[i], s.from, s.to));
}
export async function attemptView(id) {
  await loadExams();
  let a = (await attempts()).find((x) => x.id === id);
  if (!a && S.user.admin) a = await S.store.get("attempts", id);
  const x = a && S.exams?.find((e) => e.id === a.exam);
  if (!x) return `<p>Bu nəticə tapılmadı. <a href="#imtahanlar">İmtahanlara qayıt</a></p>`;
  const keys = await loadKey(x), secs = secsOf(x, a.alt), g = a.grades || {}, rs = secs.map((s) => scoreSection(s, a.ans, keys[s.i], g));
  const wait = rs.reduce((n, r) => n + r.wait, 0), nokey = rs.reduce((n, r) => n + r.nokey, 0), total = rs.every((r) => r.bal != null) && secs.every((s) => s.coef) && secs.length === 3 ? rs.reduce((n, r, i) => n + r.bal * secs[i].coef, 0) : null;
  const dec = (n) => String(Math.round(n * 10) / 10).replace(".", ","), G = [[0, "0"], [0.3333, "1/3"], [0.5, "1/2"], [0.6667, "2/3"], [1, "1"]], pts = rs.reduce((n, r) => n + r.points, 0), all = rs.reduce((n, r) => n + r.total, 0);
  return `<div class="score"><div class="big">${total != null ? dec(total) : Math.round(pts / all * 100) + "%"}</div><div><h2 style="margin:0">${esc(x.title)}</h2><p>${total != null ? "400 üzərindən bal · " : ""}${S.user.uid === a.uid ? "" : esc(a.name) + " · "}${fmtDate(a.at)} · ${fmtTime(a.dur)}</p>
    ${wait ? `<p>${wait} yazılı cavab hələ yoxlanmayıb, nəticə yoxlamadan sonra dəqiqləşəcək.</p>` : ""}${nokey ? `<p>${nokey} sualın düzgün cavabı hələ daxil edilməyib.</p>` : ""}</div></div>
  ${x.src ? `<p class="small muted">Cavablar: ${esc(x.src)}</p>` : ""}
  ${secs.map((s, j) => { const r = rs[j]; return `<h2>${esc(s.name)}</h2><p>${r.bal != null ? `<b>${dec(r.bal)} bal</b> · ` : ""}${r.ok} düz, ${r.no} səhv, ${r.empty} cavabsız${r.wait ? `, ${r.wait} yoxlanmayıb` : ""}</p>
    <div class="cells">${Array.from({ length: s.to - s.from + 1 }, (_, i) => s.from + i).map((n) => { const ty = s.types[n], k = keys[s.i][n], v = mark(ty, a.ans[n], k, g[n]), show = blankAns(ty, a.ans[n]) ? "–" : a.ans[n];
      if (ty === "w") return "";
      return `<div class="cell ${v}"><b>${n}</b><span>${esc(show)}</span>${v === "ok" || !k ? "" : `<small>düz: ${esc(k.a === "ABCDE" ? "istənilən" : ty === "c" ? [...k.a].join(", ") : k.a)}</small>`}</div>`; }).join("")}</div>
    ${Object.keys(s.types).filter((n) => s.types[n] === "w" && (!blankAns("w", a.ans[n]) || keys[s.i][n]?.a)).map((n) => `<div class="rev"><b>${n}. Yazılı</b><p style="white-space:pre-wrap">${esc(a.ans[n] || "Cavab verilməyib")}</p>${keys[s.i][n]?.a ? `<p><b>Düzgün cavab:</b> ${esc(keys[s.i][n].a)}</p>` : ""}${a.ans[n] ? `<p class="small">${g[n] == null ? "Yoxlanmayıb" : `Qiymət: ${G.find((q) => Math.abs(q[0] - g[n]) < .01)?.[1]}`}</p>${S.user.admin ? `<div class="row small" role="group" aria-label="Qiymət ver"><b>Qiymət ver:</b>${G.map(([v, l]) => `<button class="btn sm ${g[n] === v ? "" : "ghost"}" data-xg="${v}" data-n="${n}" data-id="${esc(id)}">${l}</button>`).join("")}</div>` : ""}` : ""}</div>`).join("")}`; }).join("")}
  <h2>Kitabça</h2><details id="xBook"><summary>Sualları göstər</summary><div class="${view.cols ? "cols" : ""}">${pageBoxes(x)}</div></details>`;
}
async function grade(b) {
  const id = b.dataset.id, a = S.attempts?.find((x) => x.id === id) || await S.store.get("attempts", id), grades = { ...a.grades, [b.dataset.n]: +b.dataset.xg };
  if (!await saving(S.store.update("attempts", id, { grades }))) return;
  a.grades = grades; S.allAttempts = null;
  const y = scrollY; app.innerHTML = await attemptView(id); scrollTo(0, y);
}

// ---------- hadisələr ----------
const X = {
  start: async (b) => {
    if (run && !await ask("Yarımçıq imtahan silinsin?", "Yeni imtahan başlasa, yarımçıq imtahanın cavabları itəcək.", "Yenisini başlat")) return;
    const x = S.exams.find((e) => e.id === b.dataset.id), alt = $("[name=alt]:checked");
    run = { exam: x.id, title: x.title, uid: S.user.uid, alt: alt ? +alt.value : -1, t0: Date.now(), ans: {} }; saveRun(); go("#imtahan-" + x.id);
  },
  cols: (b) => { view.cols = !view.cols; $("#xPages").classList.toggle("cols", view.cols); b.textContent = view.cols ? "Tam səhifə" : "Böyüt"; },
  page: (b) => { const p = b.closest(".pg"); p.innerHTML = "Yüklənir…"; lazyPages(p.parentElement); },
  prev: () => step(-1), next: () => step(1), finish,
  sheet: () => { $("#xSheet").scrollIntoView(); $(`.xq[data-q="${run.cur}"]`)?.scrollIntoView({ block: "center" }); },
};
const step = (d) => { const L = flat(); run.cur = L[Math.max(0, Math.min(L.length - 1, L.findIndex((q) => q.n === run.cur) + d))].n; saveRun(); drawBar(); };
app.addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  if (X[b.dataset.x]) return X[b.dataset.x](b);
  if (b.dataset.xg != null) return grade(b);
  if (!$("#xr") || !b.dataset.v) return;
  const n = +b.dataset.n, q = flat().find((x) => x.n === n);
  if (b.dataset.t != null) { const a = (run.ans[n] || "").padEnd(+q.type.slice(1), "_").split(""); a[b.dataset.t] = a[b.dataset.t] === b.dataset.v ? "_" : b.dataset.v; set(n, a.join("")); }
  else set(n, run.ans[n] === b.dataset.v ? "" : b.dataset.v);
});
app.addEventListener("input", (e) => { if (e.target.dataset.free && $("#xr")) set(+e.target.dataset.free, e.target.value, e.target); });
app.addEventListener("toggle", (e) => { if (e.target.id === "xBook" && e.target.open) lazyPages(e.target); }, true);
