// Firebase 雲端同步
const FBK = "learnflow_fbcfg",
  LSK = "learnflow_lastsync";
let FB = null,
  SY = { user: null, msg: ls(FBK) ? "連線中…" : "尚未設定", conflict: null, timer: 0 };
async function fbi() {
  if (FB) return FB;
  const c = JSON.parse(ls(FBK) || "null");
  if (!c) throw new Error("尚未設定");
  const B = "https://www.gstatic.com/firebasejs/10.14.1/";
  const [a, au, fs] = await Promise.all([
    import(B + "firebase-app.js"),
    import(B + "firebase-auth.js"),
    import(B + "firebase-firestore.js"),
  ]);
  const app = a.initializeApp(c);
  FB = { au, fs, auth: au.getAuth(app), fdb: fs.getFirestore(app) };
  return FB;
}
const sref = () => FB.fs.doc(FB.fdb, "users", SY.user.uid, "data", "main");
const tm = () => new Date().toLocaleTimeString();
async function initSync() {
  try {
    const f = await fbi();
    f.au.onAuthStateChanged(f.auth, (u) => {
      SY.user = u;
      SY.msg = u ? "已登入：" + (u.email || "") : "尚未登入";
      render();
      if (u) pull();
    });
  } catch (e) {
    SY.msg = "Firebase 初始化失敗：" + e.message;
    render();
  }
}
function useRemote(r) {
  try {
    localStorage.setItem("learnflow_backup", JSON.stringify(db));
  } catch (e) {}
  db = norm(JSON.parse(r.json));
  db._ts = r.updatedAt;
  try {
    localStorage.setItem(K, JSON.stringify(db));
    localStorage.setItem(LSK, r.updatedAt);
  } catch (e) {}
  SY.conflict = null;
}
async function pull() {
  if (!SY.user) return;
  let ch = false;
  try {
    const s = await FB.fs.getDoc(sref()),
      last = +ls(LSK) || 0;
    if (!s.exists()) {
      await push();
      return;
    }
    const r = s.data(),
      lt = db._ts || 0;
    if (r.updatedAt > last && lt > last && r.updatedAt != lt) {
      SY.conflict = r;
      SY.msg = "雲端與本機都有新變更，請選擇要保留哪一份";
      ch = true;
    } else if (r.updatedAt > last) {
      useRemote(r);
      SY.msg = "已從雲端更新 " + tm();
      ch = true;
    } else if (lt > last) {
      await push();
      return;
    } else SY.msg = "已是最新 ✓ " + tm();
  } catch (e) {
    SY.msg = "同步失敗：" + e.message;
    ch = true;
  }
  if (ch || view === "set" || SY.conflict) render();
}
async function push() {
  if (!SY.user || SY.conflict) return;
  try {
    const s = await FB.fs.getDoc(sref()),
      last = +ls(LSK) || 0,
      lt = db._ts || Date.now();
    if (s.exists()) {
      const r = s.data();
      if (r.updatedAt > last && lt > last && r.updatedAt != lt) {
        SY.conflict = r;
        SY.msg = "雲端與本機都有新變更，請選擇要保留哪一份";
        render();
        return;
      }
      if (r.updatedAt > last) {
        await pull();
        return;
      }
    }
    db._ts = lt;
    await FB.fs.setDoc(sref(), {
      json: JSON.stringify(
        Object.assign({}, db, { coach: (db.coach || []).filter((c) => !c.pending) }),
      ),
      updatedAt: lt,
    });
    localStorage.setItem(LSK, lt);
    SY.msg = "已同步 ✓ " + tm();
  } catch (e) {
    SY.msg = "上傳失敗：" + e.message;
  }
  if (view === "set" || SY.conflict) render();
}
window.syncPush = () => {
  if (!SY.user) return;
  clearTimeout(SY.timer);
  SY.timer = setTimeout(push, 2000);
};
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    rollDay();
    if (SY.user && !SY.conflict) pull();
    if (view === "today") render();
    if (view === "focus") tick();
    if (view === "well") bz();
  }
});
async function fbLogin() {
  try {
    const f = await fbi();
    await f.au.signInWithPopup(f.auth, new f.au.GoogleAuthProvider());
  } catch (e) {
    SY.msg = "登入失敗：" + e.message;
    render();
  }
}
async function fbOut() {
  try {
    const f = await fbi();
    await f.au.signOut(f.auth);
  } catch (e) {}
}
function keepRemote() {
  useRemote(SY.conflict);
  SY.msg = "已使用雲端版本（原本機資料已備份在瀏覽器）";
  render();
}
function keepLocal() {
  if (SY.conflict)
    try {
      localStorage.setItem("learnflow_backup_remote", SY.conflict.json);
    } catch (e) {}
  SY.conflict = null;
  db._ts = Date.now();
  push();
  render();
}
function parseFb(t) {
  t = String(t || "").trim();
  try {
    const j = JSON.parse(t);
    if (j && j.apiKey && j.projectId) return j;
  } catch (e) {}
  const m = t.match(/\{[\s\S]*\}/);
  if (m) {
    try {
      const j = JSON.parse(
        m[0].replace(/([,{]\s*)([A-Za-z_]\w*)\s*:/g, '$1"$2":').replace(/'/g, '"'),
      );
      if (j.apiKey && j.projectId) return j;
    } catch (e) {}
  }
  const c = {};
  t.replace(/(\w+)\s*:\s*["']([^"']+)["']/g, (m, k, v) => {
    c[k] = v;
  });
  return c;
}
function saveFb() {
  const c = parseFb(document.getElementById("fbc").value);
  if (!c.apiKey || !c.projectId) {
    SY.msg = "設定內容不完整，請貼上完整的 firebaseConfig";
    return render();
  }
  try {
    localStorage.setItem(FBK, JSON.stringify(c));
  } catch (e) {}
  location.reload();
}
function clearFb() {
  try {
    localStorage.removeItem(FBK);
    localStorage.removeItem(LSK);
  } catch (e) {}
  location.reload();
}
function restoreBackup(which) {
  const raw = ls(which === "remote" ? "learnflow_backup_remote" : "learnflow_backup");
  if (!raw) return;
  try {
    db = norm(JSON.parse(raw));
    save();
    go("today");
  } catch (e) {
    alert("備份內容無法讀取");
  }
}
function syncBanner() {
  return SY.conflict
    ? `<div class="card mb" style="background:var(--yel)"><b>雲端同步：發現兩邊都有新資料</b><div class="meta">請選擇要保留哪一份。選雲端時會先備份本機；選這台裝置時會先備份雲端。</div><div class="row" style="margin-top:8px"><button class="p" data-act="keepRemote">用雲端版本</button><button data-act="keepLocal">用這台裝置的版本</button></div></div>`
    : "";
}
function syncSet() {
  const b1 = ls("learnflow_backup"),
    b2 = ls("learnflow_backup_remote");
  return `<div class="card mt"><h3>雲端同步（Firebase）</h3><p class="meta">狀態：${esc(SY.msg)}</p>${SY.conflict ? syncBanner() : ""}
<div class="meta">設定步驟：<br>1. 到 console.firebase.google.com 建立專案。<br>2. 專案設定 → 新增網頁應用程式，複製 firebaseConfig 貼到下方。<br>3. Authentication → 啟用 Google 登入；在「已授權網域」加入你的 GitHub Pages 網域（你的帳號.github.io）。<br>4. Firestore Database → 建立資料庫 → 規則，貼上下方規則並發布。</div>
<textarea id="fbc" rows="4" placeholder="貼上 firebaseConfig（apiKey、authDomain、projectId…）">${ls(FBK) ? "（已儲存設定，貼上新內容可取代）" : ""}</textarea>
<div class="row" style="margin-top:8px"><button class="p" data-act="saveFb">儲存設定</button><button data-act="fbLogin">Google 登入</button><button data-act="fbOut">登出</button><button data-act="pull">立即同步</button><button data-act="clearFb">清除設定</button></div>
${b1 || b2 ? `<div class="row">${b1 ? '<button data-act="restoreBackup" data-v="local">還原本機備份</button>' : ""}${b2 ? '<button data-act="restoreBackup" data-v="remote">還原雲端備份</button>' : ""}</div>` : ""}
<div class="meta">Firestore 規則（只有本人能讀寫自己的資料）：</div><textarea rows="8" readonly data-act="sel">${"rules_version = '2';\nservice cloud.firestore {\n  match /databases/{database}/documents {\n    match /users/{uid}/{document=**} {\n      allow read, write: if request.auth != null && request.auth.uid == uid;\n    }\n  }\n}"}</textarea><p class="meta">設定只存在這個瀏覽器，不寫在程式碼裡，所以不會被上傳到 GitHub。資料超過約 1 MB 時，需要再調整做法。</p></div>`;
}
if (ls(FBK)) setTimeout(initSync, 0);
