import { SUBJECTS } from "./config.js";
import { MODELS, LETTERS, TYPES, KINDS, MAX_Q, kindOf, buildExam, buildTopicTest, modelSize, isEmpty, check, score, topicStats } from "./exam.js";
import { openStore, isDemo, newId } from "./store.js";
import { app, $, esc, rich, typeset, toast, ask, fmtTime, fmtDate, saving } from "./ui.js";
import { adminView } from "./admin.js";
import { examList, examView, attemptView, drawExam, stopClock, loadRun, clearRun } from "./exams.js";

export const S = { store: null, user: undefined, topics: [], questions: {}, texts: {}, mine: [], all: null, settings: {} };
export { app };
const TKEY = "qebul_test_v1";
let test = null, timer = null, viewNo = 0;

const dec = (n) => String(n).replace(".", ",");
export const topicName = (id) => S.topics.find((t) => t.id === id)?.name || "Silinmiş mövzu";
export const topicsOf = (s) => S.topics.filter((t) => t.s === s).sort((a, b) => (a.order || 0) - (b.order || 0));
export const modelId = (s) => (SUBJECTS[s].model === "dil" ? S.settings.dil || "dil30" : SUBJECTS[s].model);
export async function loadSubject(s, force) {
  if (S.questions[s] && !force) return;
  const [q, t] = await Promise.all([S.store.bySubject("questions", s), S.store.bySubject("texts", s)]);
  S.questions[s] = q; S.texts[s] = t;
}
const color = (s) => `--c:${SUBJECTS[s]?.color || "var(--ink)"}`;
const saveTest = () => { try { test ? localStorage.setItem(TKEY, JSON.stringify(test)) : localStorage.removeItem(TKEY); } catch {} };

// ---------- ünvanlar ----------
export const go = (h) => { if (location.hash === h) route(); else location.hash = h; };
export async function route() {
  clearInterval(timer); stopClock();
  speechSynthesis?.cancel();
  const no = ++viewNo;
  const [view, a, b] = location.hash.replace(/^#\/?/, "").split("-").map(decodeURIComponent);
  nav(view);
  if (!S.user) return S.user === null ? loginView() : undefined;
  const views = { fenler: home, fenn: subject, test: testView, netice: resultView, neticeler: history, panel: adminView, imtahanlar: examList, imtahan: examView, cavab: attemptView };
  const fn = (view === "fenn" && !SUBJECTS[a]) || (view === "panel" && !S.user.admin) ? home : views[view] || home;
  try {
    const html = await fn(a, b);
    if (no !== viewNo || html == null) return;
    app.innerHTML = html;
    if (view === "test") drawTest();
    if (view === "imtahan") drawExam();
    await typeset(app);
  } catch (e) {
    console.error(e);
    if (no === viewNo) app.innerHTML = `<div class="note"><b>Məlumat yüklənmədi.</b><p>İnterneti yoxla və yenidən cəhd et.</p><button class="btn" data-act="retry">Yenidən yüklə</button></div>`;
  }
  scrollTo(0, 0);
}
function nav(v) {
  const l = (h, t, on) => `<a href="#${h}" class="${on ? "on" : ""}">${t}</a>`;
  $("#nav").innerHTML = !S.user ? "" : l("fenler", "Fənlər", ["", "fenler", "fenn", "test"].includes(v)) + l("imtahanlar", "İmtahanlar", ["imtahanlar", "imtahan", "cavab"].includes(v)) + l("neticeler", "Nəticələrim", ["neticeler", "netice"].includes(v)) +
    (S.user.admin ? l("panel", "İdarə paneli", v === "panel") : "") + (isDemo ? "" : `<button data-act="logout">Çıxış</button>`);
}
function loginView() {
  app.innerHTML = `<div class="login"><h1>Qəbul imtahanına hazırlıq</h1><p>Fənni və mövzunu seç, sual sayını özün təyin et və ya imtahan formatında ümumi test işlə.</p>
  <p style="margin:24px 0"><button class="btn pen" data-act="login">Google ilə daxil ol</button></p>
  <p class="muted small">Nəticələrin hesabında saxlanılır və başqa cihazda da görünür.</p></div>`;
}

// ---------- fənlər ----------
function home() {
  const st = Object.values(topicStats(S.mine));
  return `${test ? `<div class="note row"><span class="sp"><b>Yarımçıq testin var:</b> ${esc(test.title)}</span><a class="btn pen" href="#test">Davam et</a></div>` : ""}
  <h1>Hansı fəndən başlayırıq?</h1><div class="grid">${Object.entries(SUBJECTS).map(([k, s]) => {
    const mine = st.filter((x) => x.s === k), n = mine.reduce((a, x) => a + x.n, 0), p = n ? Math.round(mine.reduce((a, x) => a + x.ok, 0) / n * 100) : null;
    return `<a class="subj" href="#fenn-${k}" style="${color(k)}"><h3>${esc(s.name)}</h3><div class="meter"><i style="width:${p || 0}%"></i></div><span class="muted small">${p == null ? "Hələ test işlənməyib" : `Düzgün cavab: ${p}%`}</span></a>`;
  }).join("")}</div>`;
}
async function subject(s) {
  await loadSubject(s);
  const qs = S.questions[s], m = MODELS[modelId(s)], plan = buildExam(m, qs, S.texts[s]);
  const st = topicStats(S.mine), topics = topicsOf(s), n = (id) => qs.filter((q) => q.topic === id).length;
  const total = modelSize(m);
  return `<div style="${color(s)}"><h1>${esc(SUBJECTS[s].name)}</h1>
  <section class="panel"><h3>Ümumi test: ${total} təsadüfi sual</h3>
    <ul class="spec">${plan.parts.map((p) => `<li class="${p.have < p.need ? "low" : ""}"><b>${p.need}</b> ${esc(p.label)}</li>`).join("")}<li><b>${m.minutes}</b> dəqiqə</li></ul>
    ${plan.full ? "" : `<p class="small">${plan.ids.length ? `Bazada bu format üçün hələlik ${plan.ids.length} sual var, test onlarla başlayacaq.` : "Bu fənnin sual bazası hələ boşdur."}${plan.ids.length ? ` Çatışmır: ${plan.parts.filter((p) => p.have < p.need).map((p) => `${esc(p.label)} ${p.need - p.have}`).join(", ")}.` : ""}</p>`}
    <button class="btn pen" data-act="exam" data-s="${s}" ${plan.ids.length ? "" : "disabled"}>Ümumi testə başla</button></section>
  <section class="panel"><h3>Mövzu üzrə test</h3>
    ${topics.length ? `<p class="muted small">Bir və ya bir neçə mövzu seç.</p><form id="tf" data-s="${s}"><div class="topics">${topics.map((t) => `<label class="topic"><input type="checkbox" name="t" value="${esc(t.id)}" ${n(t.id) ? "" : "disabled"}><span>${esc(t.name)}</span><span class="muted small">${n(t.id)} sual${st[t.id] ? ` · ${st[t.id].p}% düzgün` : ""}</span></label>`).join("")}</div>
    <p style="margin-top:18px"><b>Sual sayı</b> <span class="muted small" id="cInfo">Əvvəlcə mövzu seç</span></p>
    <div class="count"><input type="range" id="cR" min="1" max="${MAX_Q}" value="10" aria-label="Sual sayı"><input type="number" id="cN" min="1" max="${MAX_Q}" value="10" inputmode="numeric" aria-label="Sual sayı, rəqəmlə"></div>
    <label class="row" style="margin-bottom:16px;flex-wrap:nowrap"><input type="checkbox" id="practice"><span>Düzgün cavabı hər sualdan sonra göstər</span></label>
    <button class="btn" id="tGo" disabled>Testə başla</button></form>` : `<p class="muted">Bu fəndə hələ mövzu yoxdur.</p>`}
    ${S.user.admin && !qs.length ? `<p><a href="#panel-${topics.length ? "suallar" : "movzular"}">${topics.length ? "Sual əlavə et" : "Mövzu əlavə et"}</a></p>` : ""}</section></div>`;
}
function syncCount(src) {
  const f = $("#tf"); if (!f) return;
  const ids = [...f.querySelectorAll("[name=t]:checked")].map((x) => x.value);
  const have = S.questions[f.dataset.s].filter((q) => ids.includes(q.topic)).length, max = Math.min(MAX_Q, have);
  const r = $("#cR"), c = $("#cN");
  if (src === c && c.value === "") { $("#tGo").disabled = true; return; }
  let v = Math.max(1, Math.min(MAX_Q, Math.floor(+(src === c ? c : r).value) || 1));
  if (max) { r.max = c.max = max; v = Math.min(v, max); }
  r.value = c.value = v;
  $("#cInfo").textContent = max ? `Seçilən mövzularda ${have} sual var, ən çoxu ${max} seçə bilərsən` : "Əvvəlcə mövzu seç";
  $("#tGo").disabled = !max;
  return { ids, n: v };
}
async function start(t) {
  if (test && !await ask("Yarımçıq test silinsin?", "Yeni test başlasa, yarımçıq testin cavabları itəcək.", "Yenisini başlat")) return;
  test = { id: newId(), i: 0, el: 0, ans: {}, practice: false, shown: {}, uid: S.user.uid, ...t };
  saveTest(); go("#test");
}

// ---------- test ----------
async function testView() {
  if (!test) { go("#fenler"); return null; }
  await loadSubject(test.s);
  const have = new Set(S.questions[test.s].map((q) => q.id));
  if (test.ids.some((id) => !have.has(id))) { test.ids = test.ids.filter((id) => have.has(id)); test.full = false; test.i = 0; }
  if (!test.ids.length) { test = null; saveTest(); go("#fenler"); return null; }
  return `<div id="tv" style="${color(test.s)}"></div>`;
}
const findQ = (s, id) => S.questions[s]?.find((q) => q.id === id);
const textOf = (q) => q.textId && S.texts[q.s]?.find((t) => t.id === q.textId);

function answerInput(q, ans, lock) {
  const dis = lock ? "disabled" : "";
  if (q.type === "closed") return q.opts.map((o, i) => {
    const c = lock ? (i === q.a ? "right" : i === ans ? "wrong" : "") : i === ans ? "pick" : "";
    return `<button class="opt ${c}" data-pick="${i}" aria-pressed="${i === ans}" ${dis}><span class="bub">${LETTERS[i]}</span><span>${rich(o)}</span></button>`;
  }).join("");
  if (q.type === "multi") return `<p class="muted small">Düzgün olanların hamısını seç.</p>` + q.opts.map((o, i) => {
    const on = (ans || []).includes(i), c = lock ? (q.a.includes(i) ? "right" : on ? "wrong" : "") : on ? "pick" : "";
    return `<button class="opt ${c}" data-multi="${i}" aria-pressed="${on}" ${dis}><span class="bub">${i + 1}</span><span>${rich(o)}</span></button>`;
  }).join("");
  if (q.type === "match") return `<div>${q.opts.map((o, i) => `<div><b>${LETTERS[i].toLowerCase()})</b> ${rich(o)}</div>`).join("")}</div><p class="muted small">Hər bəndə uyğun hərfləri seç.</p>` +
    q.left.map((l, i) => `<div class="mline"><span><b>${i + 1}.</b> ${rich(l)}</span><div class="bubs">${q.opts.map((_, j) => {
      const ch = LETTERS[j].toLowerCase(), on = (ans?.[i] || "").includes(ch);
      return `<button class="${on ? "pick" : ""}" data-m="${i}" data-ch="${ch}" aria-pressed="${on}" ${dis}>${ch}</button>`;
    }).join("")}</div></div>`).join("");
  if (q.type === "num") return `<input id="free" autocomplete="off" placeholder="Cavabı yaz" aria-label="Cavab" value="${esc(ans || "")}" ${dis}>`;
  return `<textarea id="free" rows="7" placeholder="Həllini və ya cavabını yaz" aria-label="Yazılı cavab" ${dis}>${esc(ans || "")}</textarea>`;
}
export function rightAnswer(q) {
  if (q.type === "closed") return `${LETTERS[q.a]}) ${rich(q.opts[q.a])}`;
  if (q.type === "multi") return q.a.map((i) => i + 1).sort().join(", ");
  if (q.type === "match") return q.a.map((x, i) => `${i + 1} – ${esc([...x].join(", "))}`).join("; ");
  if (q.type === "num") return esc(String(q.a).split(";")[0].trim());
  return rich(q.a);
}
function givenAnswer(q, ans) {
  if (isEmpty(q.type, ans)) return "cavab verilməyib";
  if (q.type === "closed") return `${LETTERS[ans]}) ${rich(q.opts[ans])}`;
  if (q.type === "multi") return ans.map((i) => i + 1).sort().join(", ");
  if (q.type === "match") return q.left.map((_, i) => `${i + 1} – ${esc([...(ans[i] || "–")].sort().join(", "))}`).join("; ");
  return esc(ans);
}
const doneText = () => `${test.ids.filter((id) => !isEmpty(findQ(test.s, id).type, test.ans[id])).length} / ${test.ids.length} cavab`;
function drawTest() {
  const T = test, q = findQ(T.s, T.ids[T.i]), tx = textOf(q), lock = !!T.shown[q.id], m = MODELS[T.model];
  const ok = lock ? check(q, T.ans[q.id]) : null;
  $("#tv").innerHTML = `<div class="row" style="margin-bottom:14px"><h3 class="sp">${esc(T.title)}</h3><span class="pill" id="done">${doneText()}</span><span class="pill" id="clock"></span></div>
  ${tx ? (tx.kind === "listen" ? `<div class="note"><b>${esc(tx.title)}</b> ${tx.audio ? `<audio controls src="${esc(tx.audio)}" style="width:100%;margin-top:8px"></audio>` : `<div class="row" style="margin-top:8px"><button class="btn sm" data-act="speak">Mətni dinlə</button><button class="btn ghost sm" data-act="hush">Dayandır</button></div>`}</div>` : `<div class="passage" tabindex="0"><b>${esc(tx.title)}</b>\n${rich(tx.body)}</div>`) : ""}
  <div class="qcard"><div class="row small"><b style="color:var(--c)">Sual ${T.i + 1}</b><span class="muted">${KINDS[kindOf(q.type)]}</span></div>
    <div class="qtext">${rich(q.q)}</div>${q.img ? `<img class="qimg" src="${esc(q.img)}" alt="Sualın şəkli">` : ""}
    <div class="ans">${answerInput(q, T.ans[q.id], lock)}</div>
    ${lock ? `<div class="expl"><b>${q.type === "written" ? "Nümunə cavab:" : ok ? "Düzdür." : "Səhvdir. Düzgün cavab:"}</b> ${ok ? "" : rightAnswer(q)}${q.e ? "\n" + rich(q.e) : ""}</div>` : T.practice ? `<p style="margin-top:14px"><button class="btn sm" data-act="show" ${isEmpty(q.type, T.ans[q.id]) ? "disabled" : ""}>Cavabı yoxla</button></p>` : ""}
  </div>
  <div class="row" style="margin:16px 0"><button class="btn ghost" data-act="prev" ${T.i ? "" : "disabled"}>Əvvəlki</button><button class="btn" data-act="next" ${T.i < T.ids.length - 1 ? "" : "disabled"}>Növbəti</button><span class="sp"></span><button class="btn pen" data-act="finish">Testi bitir</button></div>
  <div class="pal">${T.ids.map((id, i) => {
    const x = findQ(T.s, id); let c = isEmpty(x.type, T.ans[id]) ? "" : "done";
    if (T.shown[id] && x.type !== "written") c = check(x, T.ans[id]) ? "ok" : "no";
    return `<button class="${c} ${i === T.i ? "cur" : ""}" data-i="${i}" aria-label="Sual ${i + 1}${c ? ", cavablanıb" : ""}">${i + 1}</button>`;
  }).join("")}</div>`;
  typeset($("#tv"));
  const limit = T.mode === "exam" ? m.minutes * 60 : 0;
  const tick = () => { const left = limit - T.el; $("#clock").textContent = limit ? (left >= 0 ? `Qalıb ${fmtTime(left)}` : `Vaxt keçib +${fmtTime(-left)}`) : fmtTime(T.el); };
  tick(); clearInterval(timer);
  timer = setInterval(() => { T.el++; if (T.el % 5 === 0) saveTest(); if (limit && T.el === limit) toast("İmtahan vaxtı bitdi. Testi bitirə və ya davam edə bilərsən.", 8000); tick(); }, 1000);
}
function speak() {
  const tx = textOf(findQ(test.s, test.ids[test.i]));
  if (!("speechSynthesis" in window)) return toast("Bu brauzer səsləndirməni dəstəkləmir.");
  speechSynthesis.cancel();
  // Uzun mətni cümlələrə bölürük, yoxsa bəzi brauzerlər yarıda kəsir.
  for (const part of tx.body.match(/[^.!?\n]+[.!?]*/g) || []) {
    const u = new SpeechSynthesisUtterance(part.trim()); u.lang = SUBJECTS[test.s].lang || "az-AZ"; u.rate = 0.9; speechSynthesis.speak(u);
  }
}
async function finish() {
  const T = test, empty = T.ids.filter((id) => isEmpty(findQ(T.s, id).type, T.ans[id])).length;
  if (!await ask("Testi bitirək?", empty ? `${empty} sual cavabsız qalıb.` : "Bütün suallara cavab vermisən.", "Bitir") || test !== T) return;
  const items = T.ids.map((id) => { const q = findQ(T.s, id), ans = T.ans[id] ?? null; return { id, t: q.topic, type: q.type, ans, ok: check(q, ans) }; });
  const r = { uid: S.user.uid, name: S.user.name, s: T.s, mode: T.mode, model: T.model, full: !!T.full, title: T.title, at: Date.now(), dur: T.el, items, grades: {} };
  if (!await saving(S.store.set("results", T.id, r))) return;
  S.mine.unshift({ ...r, id: T.id }); S.all = null;
  test = null; saveTest(); go("#netice-" + T.id);
}

// ---------- nəticələr ----------
export const resultLine = (r, who) => { const c = score(r); return `<div class="line" style="${color(r.s)}"><div class="g"><b>${who ? esc(r.name) + ": " : ""}${esc(r.title)}</b><div class="muted small">${fmtDate(r.at)} · ${fmtTime(r.dur)} · ${r.items.length} sual${c.pending ? ` · ${c.pending} yazılı cavab yoxlanmayıb` : ""}</div></div><span class="v">${c.bal != null ? dec(c.bal) + " bal" : c.percent + "%"}</span><a class="btn ghost sm" href="#netice-${r.id}">Bax</a></div>`; };
export const statRows = (rows) => rows.map(([name, v]) => `<div class="weak"><span>${esc(name)}</span><div class="meter" style="--c:${v.p >= 70 ? "var(--ok)" : v.p >= 40 ? "var(--pen)" : "var(--bad)"}"><i style="width:${v.p}%"></i></div><b>${v.p}%</b></div>`).join("");
function history() {
  return `<h1>Nəticələrim</h1>${S.mine.length ? S.mine.map((r) => resultLine(r)).join("") : `<p class="muted">Hələ test işlənməyib. <a href="#fenler">Fənn seç</a> və başla.</p>`}`;
}
async function resultView(id) {
  let r = S.mine.find((x) => x.id === id);
  if (!r && S.user.admin) { S.all ??= await S.store.allResults(); r = S.all.find((x) => x.id === id); }
  if (!r) return `<p>Bu nəticə tapılmadı. <a href="#neticeler">Nəticələrə qayıt</a></p>`;
  await loadSubject(r.s);
  const c = score(r), m = MODELS[r.model], closedN = r.items.filter((x) => x.type === "closed").length;
  return `<div style="${color(r.s)}"><div class="score"><div class="big">${c.bal != null ? dec(c.bal) : c.percent + "%"}</div><div><h2 style="margin:0">${esc(r.title)}</h2>
    <p>${c.bal != null ? "100 üzərindən nisbi bal. " : ""}${c.right} düz, ${c.wrong} səhv, ${c.empty} cavabsız · ${fmtTime(r.dur)}</p>
    ${c.pending ? `<p>${c.pending} yazılı cavab hələ yoxlanmayıb, nəticə yoxlamadan sonra dəqiqləşəcək.</p>` : ""}
    ${c.bal != null && m.penalty ? `<p class="small">Qapalı suallarda 4 səhv 1 düzü aparır (${closedN} sualdan ${c.closedRight} düz, ${c.closedWrong} səhv).</p>` : ""}</div></div>
  <h2>Mövzular üzrə</h2>${statRows(Object.entries(topicStats([r])).map(([k, v]) => [topicName(k), v]).sort((a, b) => a[1].p - b[1].p)) || `<p class="muted">Yazılı cavablar yoxlanandan sonra görünəcək.</p>`}
  <h2>Cavablar və izahlar</h2>${r.items.map((it, i) => {
    const q = findQ(r.s, it.id);
    if (!q || q.type !== it.type) return `<div class="rev"><b>${i + 1}.</b> Bu sual bazadan silinib və ya dəyişdirilib.</div>`;
    const g = r.grades?.[it.id], w = it.type === "written" && !isEmpty("written", it.ans), tx = textOf(q);
    const d = isEmpty(it.type, it.ans) || (w && g == null) ? "var(--mute)" : (w ? g >= .5 : it.ok) ? "var(--ok)" : "var(--bad)";
    return `<article class="rev" style="--d:${d}"><div class="small muted">${i + 1}. ${esc(topicName(it.t))}</div>${tx ? `<details><summary>${esc(tx.title)}</summary><div class="passage" style="margin-top:8px">${rich(tx.body)}</div></details>` : ""}
      <div class="qtext">${rich(q.q)}</div>${q.img ? `<img class="qimg" src="${esc(q.img)}" alt="Sualın şəkli">` : ""}
      ${q.type === "multi" || q.type === "match" ? `<div class="small">${(q.left || []).map((l, j) => `<div>${j + 1}. ${rich(l)}</div>`).join("")}${q.opts.map((o, j) => `<div>${q.type === "match" ? LETTERS[j].toLowerCase() : j + 1}) ${rich(o)}</div>`).join("")}</div>` : ""}
      <p style="white-space:pre-wrap">Cavabın: ${givenAnswer(q, it.ans)}${w ? `\n<b>${g == null ? "Yoxlanmayıb" : `Qiymət: ${gradeLabel(g)}`}</b>` : ""}</p>
      ${it.ok ? "" : `<p style="white-space:pre-wrap"><b>${q.type === "written" ? "Nümunə cavab" : "Düzgün cavab"}:</b> ${rightAnswer(q)}</p>`}${q.e ? `<p class="muted" style="white-space:pre-wrap">${rich(q.e)}</p>` : ""}
      ${w && S.user.admin ? `<div class="row small" role="group" aria-label="Qiymət ver"><b>Qiymət ver:</b>${GRADES.map(([v, l]) => `<button class="btn sm ${g === v ? "" : "ghost"}" data-grade="${v}" data-r="${esc(r.id)}" data-q="${esc(it.id)}">${l}</button>`).join("")}</div>` : ""}</article>`;
  }).join("")}<p><a class="btn" href="#fenn-${r.s}">Yeni test</a></p></div>`;
}
const GRADES = [[0, "0"], [0.3333, "1/3"], [0.5, "1/2"], [0.6667, "2/3"], [1, "1"]];
const gradeLabel = (g) => GRADES.find((x) => Math.abs(x[0] - g) < 0.01)?.[1] ?? g;
async function grade(b) {
  const id = b.dataset.r, list = [S.mine, S.all || []].map((l) => l.find((x) => x.id === id)).filter(Boolean);
  const grades = { ...list[0].grades, [b.dataset.q]: +b.dataset.grade };
  if (!await saving(S.store.update("results", id, { grades }))) return;
  list.forEach((r) => (r.grades = grades));
  const y = scrollY; await route(); scrollTo(0, y);
}

// ---------- hadisələr ----------
const acts = {
  retry: () => route(),
  login: async () => {
    try { await S.store.signIn(); } catch (e) {
      console.warn(e);
      if (!/popup-closed|cancelled/.test(e.code || "")) toast(e.code === "auth/popup-blocked" ? "Brauzer giriş pəncərəsini blokladı. Bu sayt üçün pəncərələrə icazə ver." : "Giriş alınmadı. Linki WhatsApp və ya Instagram içində açmısansa, Chrome və ya Safari-də aç.", 9000);
    }
  },
  logout: async () => { if (await ask("Hesabdan çıxırsan?", "Yarımçıq testin və ya imtahanın varsa, silinəcək.", "Çıx")) { test = null; saveTest(); clearRun(); S.store.signOut(); } },
  exam: (b) => {
    const s = b.dataset.s, model = modelId(s), x = buildExam(MODELS[model], S.questions[s], S.texts[s]);
    start({ s, mode: "exam", model, full: x.full, ids: x.ids, title: `${SUBJECTS[s].name}, ümumi test` });
  },
  prev: () => { test.i--; saveTest(); drawTest(); },
  next: () => { test.i++; saveTest(); drawTest(); },
  show: () => { test.shown[test.ids[test.i]] = 1; saveTest(); drawTest(); },
  finish, speak, hush: () => speechSynthesis?.cancel(),
};
app.addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  const d = b.dataset;
  if (acts[d.act]) return acts[d.act](b);
  if (d.grade != null) return grade(b);
  if (!$("#tv")) return;
  const id = test.ids[test.i], q = findQ(test.s, id);
  if (d.i != null) test.i = +d.i;
  else if (d.pick != null) test.ans[id] = test.ans[id] === +d.pick ? null : +d.pick;
  else if (d.multi != null) { const a = new Set(test.ans[id] || []); a.has(+d.multi) ? a.delete(+d.multi) : a.add(+d.multi); test.ans[id] = [...a]; }
  else if (d.m != null) { const a = q.left.map((_, i) => test.ans[id]?.[i] || ""); a[d.m] = a[d.m].includes(d.ch) ? a[d.m].replace(d.ch, "") : a[d.m] + d.ch; test.ans[id] = a; }
  else return;
  const sel = d.pick != null ? `[data-pick="${d.pick}"]` : d.multi != null ? `[data-multi="${d.multi}"]` : d.m != null ? `[data-m="${d.m}"][data-ch="${d.ch}"]` : `[data-i="${d.i}"]`;
  saveTest(); drawTest(); $(sel)?.focus({ preventScroll: true });
});
app.addEventListener("input", (e) => {
  if (e.target.id === "free") {
    test.ans[test.ids[test.i]] = e.target.value; saveTest();
    const b = $("[data-act=show]"); if (b) b.disabled = !e.target.value.trim();
    $("#done").textContent = doneText();
    $(".pal .cur").classList.toggle("done", !!e.target.value.trim());
  } else if (e.target.closest("#tf")) syncCount(e.target);
});
app.addEventListener("submit", (e) => {
  if (e.target.id !== "tf") return;
  e.preventDefault();
  const s = e.target.dataset.s, c = syncCount($("#cN")); if (!c) return;
  const ids = buildTopicTest(S.questions[s], c.ids, c.n);
  start({ s, mode: "topic", model: modelId(s), full: false, ids, practice: $("#practice").checked, title: `${SUBJECTS[s].name}: ${c.ids.length === 1 ? topicName(c.ids[0]) : c.ids.length + " mövzu"}` });
});
$("#nav").addEventListener("click", (e) => { const a = e.target.closest("[data-act]"); if (a) acts[a.dataset.act](); });
addEventListener("hashchange", route);
addEventListener("pagehide", saveTest);

(async () => {
  try { S.store = await openStore(); } catch (e) {
    console.error(e);
    app.innerHTML = `<div class="note"><b>Sayt açılmadı.</b><p>İnterneti yoxla və səhifəni yenilə.</p></div>`; return;
  }
  S.store.onUser(async (u) => {
    if (u) {
      try {
        const [topics, mine, settings] = await Promise.all([S.store.list("topics"), S.store.myResults(u.uid), S.store.list("settings")]);
        Object.assign(S, { topics, mine: mine.sort((a, b) => b.at - a.at), settings: settings.find((x) => x.id === "exam") || {}, questions: {}, texts: {}, all: null, exams: null, attempts: null, allAttempts: null });
      } catch (e) { console.error(e); toast("Məlumat yüklənmədi. İnterneti yoxla və səhifəni yenilə.", 9000); }
      try { test = JSON.parse(localStorage.getItem(TKEY)); } catch {}
      if (test && (test.uid !== u.uid || !SUBJECTS[test.s])) test = null;
      loadRun(u.uid);
    }
    S.user = u; route();
  });
})();
