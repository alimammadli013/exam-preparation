import test from "node:test";
import assert from "node:assert/strict";
import { parseKey, keyText, readAnswer, mark, scoreSection, sectionTypes, TEMPLATES } from "../js/key.js";
const flat = (k) => Object.fromEntries(Object.entries(k).map(([n, v]) => [n, v.type + "=" + v.a]));
test("açar yazılışları", () => {
  assert.deepEqual(flat(parseKey("1:B 2:C 3:TFFT 4:– 5:A–E 6:B,E 7:2024 8:*x = 5", 1, 8)), { 1: "c=B", 2: "c=C", 3: "t4=TFFT", 4: "w=", 5: "c=ABCDE", 6: "c=BE", 7: "o=2024", 8: "w=x = 5" });
  assert.deepEqual(flat(parseKey("1. А\n2) в\n3 C\n4.D", 1, 4)), { 1: "c=A", 2: "c=B", 3: "c=C", 4: "c=D" });
  assert.deepEqual(flat(parseKey("BCD AE*", 27, 32)), { 27: "c=B", 28: "c=C", 29: "c=D", 30: "c=A", 31: "c=E", 32: "w=" });
  assert.deepEqual(flat(parseKey("70:1,5 71:1.5 72:-3 73:1/4 74:2 3", 70, 74)), { 70: "o=1,5", 71: "o=1.5", 72: "o=-3", 73: "o=1/4", 74: "o=2 3" });
  assert.deepEqual(flat(parseKey("1:B\n3:D 90:A", 1, 30)), { 1: "c=B", 3: "c=D" });
  assert.deepEqual(flat(parseKey("1:A 2: 3:C", 1, 3)), { 1: "c=A", 3: "c=C" });
  assert.deepEqual(parseKey("", 1, 3), {});
  assert.deepEqual(flat(parseKey("87:1-b, 2-a, 3-c 88:*12", 61, 90)), { 87: "o=1-b, 2-a, 3-c", 88: "w=12" });
});
test("yazılış geri oxunur", () => { const s = "1:B 2:TFFT 3:– 4:A–E 5:B,E 6:103"; assert.equal(keyText(parseKey(s, 1, 6), 1, 6), s); });
test("yoxlama", () => {
  assert.equal(mark("c", "E", { type: "c", a: "BE" }), "ok"); assert.equal(mark("c", "A", { type: "c", a: "BE" }), "no");
  assert.equal(mark("t4", "TF_T", { type: "t4", a: "TFFT" }), "no"); assert.equal(mark("t4", "____", { type: "t4", a: "TFFT" }), "empty");
  assert.equal(mark("o", "1b 2a 3c", { type: "o", a: "1-b, 2-a, 3-c" }), "ok");
  assert.equal(mark("w", "x", null, undefined), "wait"); assert.equal(mark("c", "A", undefined), "nokey");
});
test("bütün şablonlarda maksimum bal 100", () => {
  for (const [id, t] of Object.entries(TEMPLATES)) for (const s of t.sections) {
    const key = {}, ans = {}, g = {}; assert.equal(Object.keys(s.types).length, s.to - s.from + 1);
    for (const [n, ty] of Object.entries(s.types)) { const a = ty === "c" ? "A" : ty === "o" ? "7" : ty === "w" ? "" : "TFTF"; key[n] = { type: ty, a }; ans[n] = a || "x"; if (ty === "w") g[n] = 1; }
    const r = scoreSection(s, ans, key, g); assert.equal(r.ok, r.total);
    if (s.k) assert.equal(r.bal, 100, id + s.name); else assert.equal(r.bal, null);
  }
});
test("açar tipi şablonu əvəz edir, açarsız sual bala mane olur", () => {
  const s = TEMPLATES.bur9.sections[0], t = sectionTypes(s, parseKey("12:134 25:–", 1, 26)); assert.equal(t[12], "o"); assert.equal(t[25], "w"); assert.equal(t[1], "c");
  const b = TEMPLATES.blok1.sections[0]; assert.equal(scoreSection(b, { 1: "A" }, parseKey("1:A", 1, 30)).bal, null);
});

test("seçim cavabı müxtəlif yazılışda qəbul olunur, onluq kəsr qarışmır", () => {
  const k = { type: "o", a: "1,3" };
  for (const g of ["1,3", "13", "1 3", "1;3"]) assert.equal(mark("o", g, k), "ok");
  assert.equal(mark("o", "1,2", k), "no");
  assert.equal(mark("o", "2,25", { type: "o", a: "2.25" }), "ok");
  assert.equal(mark("o", "225", { type: "o", a: "2.25" }), "no");
  assert.equal(mark("o", "1c 1e 2b 3a 3d", { type: "o", a: "1-c,e,2-b,3-a,d" }), "no");
  assert.equal(mark("o", "1-c,e; 2-b; 3-a,d", { type: "o", a: "1-c,e,2-b,3-a,d" }), "ok");
});
