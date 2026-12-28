import test from "node:test";
import assert from "node:assert/strict";
import { MODELS, modelSize, buildExam, buildTopicTest, sameValue, check, score, validate, topicStats } from "../js/exam.js";
import { sample } from "../js/demo.js";
import { SUBJECTS } from "../js/config.js";

const bank = (s) => { const d = sample(s, SUBJECTS[s]); return { q: d.questions.map((x, i) => ({ ...x, id: "q" + i, textId: x.text || "" })), t: (d.texts || []).map((x) => ({ ...x, id: x.key })) }; };
test("format ölçüləri", () => { assert.equal(modelSize(MODELS.blok), 30); assert.equal(modelSize(MODELS.dil30), 30); assert.equal(modelSize(MODELS.dil26), 26); });
test("nümunə sualları düzgün yazılıb", () => { for (const s in SUBJECTS) bank(s).q.forEach((q) => assert.equal(validate(q), "")); });
test("blok: 22 + 5 + 3, təkrarsız", () => {
  const b = bank("riy");
  for (let i = 0; i < 200; i++) {
    const x = buildExam(MODELS.blok, b.q, b.t), ty = x.ids.map((id) => b.q.find((q) => q.id === id).type);
    assert.ok(x.full); assert.equal(new Set(x.ids).size, 30);
    assert.ok(ty.slice(0, 22).every((t) => t === "closed")); assert.ok(ty.slice(22, 27).every((t) => ["num", "multi", "match"].includes(t))); assert.ok(ty.slice(27).every((t) => t === "written"));
  }
});
test("dil: hər iki model tam yığılır, oxu mətnləri təkrarlanmır", () => {
  const b = bank("ing");
  for (const m of ["dil30", "dil26"]) for (let i = 0; i < 100; i++) { const x = buildExam(MODELS[m], b.q, b.t); assert.ok(x.full, m); assert.equal(new Set(x.ids).size, modelSize(MODELS[m])); }
});
test("boş və natamam baza", () => {
  assert.deepEqual(buildExam(MODELS.blok, [], []).ids, []);
  const b = bank("riy"), x = buildExam(MODELS.blok, b.q.filter((q) => q.type === "closed"), []);
  assert.equal(x.ids.length, 22); assert.equal(x.full, false);
});
test("mövzu testi: say və mövzu", () => {
  const b = bank("riy"), T = "Nümunə mövzu 1", n = b.q.filter((q) => q.topic === T).length;
  assert.equal(buildTopicTest(b.q, [T], 5).length, 5); assert.equal(buildTopicTest(b.q, [T], 30).length, n);
  assert.equal(buildTopicTest(b.q, ["Nümunə mövzu 1", "Nümunə mövzu 2", "Nümunə mövzu 3"], 99).length, 30);
  assert.ok(buildTopicTest(b.q, [T], 8).every((id) => b.q.find((q) => q.id === id).topic === T));
});
test("cavab müqayisəsi", () => {
  for (const [a, b, r] of [["4.75", "4,75", true], ["−2", "-2", true], ["3/4", "0,75", true], [" 12 ", "12", true], ["12", "12,0", true], ["12a", "12", false], ["", "0", false], ["0", "0", true], ["Is", "is", true], ["İki", "iki", true], ["b", "a; b", true], ["1/0", "5", false]]) assert.equal(sameValue(a, b), r, `${a} ~ ${b}`);
});
test("seçim və uyğunluq", () => {
  assert.equal(check({ type: "multi", a: [0, 2] }, [2, 0]), true); assert.equal(check({ type: "multi", a: [0, 2] }, [0]), false); assert.equal(check({ type: "multi", a: [0] }, []), null);
  assert.equal(check({ type: "match", a: ["ad", "b"] }, ["da", "b"]), true); assert.equal(check({ type: "match", a: ["ad", "b"] }, ["a", "b"]), false);
});
const mk = (model, spec, grades = {}) => ({ s: "riy", mode: "exam", full: true, model, grades, items: spec.flatMap(([type, ok, n, ans = "x"]) => Array.from({ length: n }, (_, i) => ({ id: type + ok + i, t: "t", type, ans, ok }))) });
test("nisbi bal", () => {
  assert.equal(score(mk("blok", [["closed", true, 22, 1], ["num", true, 5], ["written", null, 3]], { writtennull0: 1, writtennull1: 1, writtennull2: 1 })).bal, 100);
  // 14 düz, 8 səhv: 14 - 2 = 12; kod 3; yazılı 0,5 × 2 = 1 → 16/33
  const r = score(mk("blok", [["closed", true, 14, 1], ["closed", false, 8, 1], ["num", true, 3], ["num", false, 2], ["written", null, 3]], { writtennull0: 0.5 }));
  assert.equal(r.bal, 48.5); assert.equal(r.pending, 2);
  assert.equal(score(mk("blok", [["closed", false, 22, 1]])).bal, 0);
  assert.equal(score(mk("dil30", [["closed", true, 23, 1], ["written", null, 7, null]])).bal, 62.2);
  assert.equal(score(mk("dil30", [["closed", true, 20, 1], ["closed", false, 3, 1]])).bal, 54.1);
});
test("yoxlanmamış yazılı cavab statistikaya düşmür", () => { assert.deepEqual(topicStats([mk("blok", [["written", null, 1]])]), {}); });
