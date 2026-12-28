// Məlumat qatı. Firebase və sınaq (demo) rejimi eyni funksiyaları verir.
import { firebaseConfig } from "./config.js";

// Sınaq rejimində hamı adminin görünüşünü görür, ona görə ?demo yalnız yerli kompüterdə işləyir, yayımlanmış saytda yox.
const local = ["localhost", "127.0.0.1"].includes(location.hostname);
export const isDemo = !firebaseConfig || (local && new URLSearchParams(location.search).has("demo"));
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

async function firebaseStore() {
  const V = "https://www.gstatic.com/firebasejs/13.5.1/";
  const [A, U, F] = await Promise.all([
    import(V + "firebase-app.js"), import(V + "firebase-auth.js"), import(V + "firebase-firestore.js"),
  ]);
  const app = A.initializeApp(firebaseConfig);
  const auth = U.getAuth(app);
  auth.languageCode = "az";
  const emu = firebaseConfig.emulator;
  const db = emu ? F.getFirestore(app) : F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) });
  if (emu) {
    U.connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
    F.connectFirestoreEmulator(db, "127.0.0.1", 8080);
    window.__login = (email) => U.signInWithCredential(auth, U.GoogleAuthProvider.credential(JSON.stringify({ sub: email, email, email_verified: true, name: email.split("@")[0] })));
  }
  const rows = (snap) => snap.docs.map((d) => ({ ...d.data(), id: d.id }));
  const col = (name, ...q) => F.getDocs(F.query(F.collection(db, name), ...q)).then(rows);
  return {
    onUser(cb) {
      U.onAuthStateChanged(auth, async (u) => {
        if (!u) return cb(null);
        let admin = false;
        try { await F.getDoc(F.doc(db, "admin", "me")); admin = true; } catch (e) { if (e.code !== "permission-denied") console.warn(e); }
        cb({ uid: u.uid, name: u.displayName || u.email, email: u.email, admin });
      });
    },
    signIn: () => U.signInWithPopup(auth, new U.GoogleAuthProvider()),
    signOut: () => U.signOut(auth),
    list: (name) => col(name),
    bySubject: (name, s) => col(name, F.where("s", "==", s)),
    myResults: (uid) => col("results", F.where("uid", "==", uid)),
    allResults: () => col("results", F.orderBy("at", "desc"), F.limit(500)),
    set: (name, id, data) => F.setDoc(F.doc(db, name, id), data),
    get: async (name, id) => { const d = await F.getDoc(F.doc(db, name, id)); return d.exists() ? { ...d.data(), id } : null; },
    mine: (name, uid) => col(name, F.where("uid", "==", uid)),
    putPage: (exam, n, bytes) => F.setDoc(F.doc(db, "pages", `${exam}_${n}`), { exam, n, img: F.Bytes.fromUint8Array(bytes) }),
    async getPage(exam, n) { const d = await F.getDoc(F.doc(db, "pages", `${exam}_${n}`)); return d.exists() ? d.data().img.toUint8Array() : null; },
    update: (name, id, data) => F.updateDoc(F.doc(db, name, id), data),
    remove: (name, id) => F.deleteDoc(F.doc(db, name, id)),
    async setMany(name, items) {
      for (let i = 0; i < items.length; i += 200) {
        const b = F.writeBatch(db);
        for (const { id, ...data } of items.slice(i, i + 200)) b.set(F.doc(db, name, id), data);
        await b.commit();
      }
    },
  };
}

function demoStore() {
  const KEY = "qebul_demo_v1";
  let mem = {};
  try { mem = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch {} };
  const all = (name) => Object.entries(mem[name] || {}).map(([id, d]) => ({ ...structuredClone(d), id }));
  const pages = new Map();
  const put = (name, id, d) => { (mem[name] ??= {})[id] = structuredClone(d); };
  return {
    onUser: (cb) => cb({ uid: "demo", name: "Sınaq", admin: true }),
    signIn: async () => {}, signOut: async () => {},
    list: async (n) => all(n),
    bySubject: async (n, s) => all(n).filter((x) => x.s === s),
    myResults: async () => all("results"),
    allResults: async () => all("results").sort((a, b) => b.at - a.at),
    set: async (n, id, d) => { put(n, id, d); save(); },
    get: async (n, id) => all(n).find((x) => x.id === id) || null,
    mine: async (n) => all(n),
    putPage: async (exam, n, bytes) => { pages.set(`${exam}_${n}`, bytes); },
    getPage: async (exam, n) => pages.get(`${exam}_${n}`) || null,
    update: async (n, id, d) => { put(n, id, { ...(mem[n]?.[id] || {}), ...d }); save(); },
    remove: async (n, id) => { delete mem[n]?.[id]; save(); },
    setMany: async (n, items) => { items.forEach(({ id, ...d }) => put(n, id, d)); save(); },
  };
}

export const openStore = async () => (isDemo ? demoStore() : firebaseStore());
