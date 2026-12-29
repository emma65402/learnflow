// 設定頁、事件處理與啟動
function backupNow() {
  try {
    localStorage.setItem("learnflow_backup", JSON.stringify(db));
    return true;
  } catch (e) {
    SAVE_ERR = "備份失敗：瀏覽器無法寫入資料。";
    return false;
  }
}
function validDb(d) {
  if (!d || typeof d !== "object" || !Array.isArray(d.tasks)) return false;
  return [
    "plans",
    "tasks",
    "habits",
    "explore",
    "notes",
    "wrong",
    "goals",
    "sessions",
    "coach",
  ].every(
    (k) => d[k] == null || (Array.isArray(d[k]) && d[k].every((x) => x && typeof x === "object")),
  );
}
function set() {
  return `<h2>資料與設定</h2><div class="card"><h3>匯出 JSON</h3><p class="meta">複製下方內容即可備份。</p><textarea id="ex" rows="5" readonly data-act="sel">${esc(JSON.stringify(db))}</textarea></div><div class="card mt"><h3>匯入 JSON</h3><textarea id="im" rows="4" placeholder="貼上備份內容"></textarea><div class="row" style="margin-top:8px"><button class="p" data-act="imp">匯入</button><button data-act="resetDemo">重設示範資料</button></div></div>`;
}
function imp() {
  try {
    const d = JSON.parse(document.getElementById("im").value);
    if (!validDb(d)) throw 0;
    if (!confirm("匯入會覆蓋目前資料。目前資料會先備份。確定要繼續嗎？")) return;
    if (!backupNow()) {
      render();
      return;
    }
    db = norm(d);
    save();
    go("today");
  } catch (e) {
    document.getElementById("im").value = "格式不正確，請貼上完整匯出內容。";
  }
}
function resetDemo() {
  if (!confirm("重設會換成示範資料。目前資料會先備份。確定嗎？")) return;
  if (!backupNow()) {
    render();
    return;
  }
  db = seed();
  save();
  go("today");
}

const ACT = {
  go: (el) => go(el.dataset.v),
  more: () => document.getElementById("nav").classList.toggle("open"),
  og: (el) => {
    const i = +el.dataset.i,
      op = OG[i] !== undefined ? OG[i] : GR[i][1].includes(view);
    OG[i] = !op;
    render();
  },
  tab: (el) => {
    tab = el.dataset.v;
    render();
  },
  tf: (el) => {
    tf = el.dataset.v;
    render();
  },
  openF: (el) => openF(el.dataset.k, el.dataset.id || ""),
  closeF: () => closeF(),
  saveF: (el) => saveF(el.dataset.k, el.dataset.id || ""),
  del: (el) => del(el.dataset.k, el.dataset.id),
  hab: (el) => hab(el.dataset.id),
  toNote: (el) => toNote(el.dataset.id),
  toPlan: (el) => toPlan(el.dataset.id),
  nl: (el) => nl(el.dataset.t),
  setMood: (el) => setMood(el.dataset.v),
  setMode: (el) => setMode(el.dataset.v),
  start5: (el) => start5(el.dataset.id),
  startRest: () => startRest(),
  preset: (el) => preset(+el.dataset.s, el.dataset.k),
  toggleT: () => toggleT(),
  finish: () => finish(false),
  ask: (el) => ask(el.dataset.v),
  askInput: () => ask((document.getElementById("ci") || {}).value),
  clearCoach: () => clearCoach(),
  cc: (el) => cc(el.dataset.v),
  calM: (el) => {
    CM = new Date(CM.getFullYear(), CM.getMonth() + +el.dataset.n, 1);
    render();
  },
  pick: (el) => {
    PK = el.dataset.id;
    render();
  },
  mv: (el) => mv(el.dataset.id, +el.dataset.n),
  toggleB: () => toggleB(),
  addG: () => addG(),
  addQ: (el) => addQ(el.dataset.i, el.dataset.u),
  rv: (el) => rv(el.dataset.id, +el.dataset.ok),
  showA: (el) => {
    SHOW[el.dataset.id] = 1;
    render();
  },
  delN: (el) => delN(el.dataset.id),
  addN: () => addN(),
  setDL: (el) => {
    setDL(el.dataset.v);
    render();
  },
  planAI: () => planAI(),
  useAP: () => useAP(),
  dropAP: () => {
    AG.pv = null;
    render();
  },
  weekAI: () => weekAI(),
  saveK: () => saveK(),
  testK: () => testK(),
  keepRemote: () => keepRemote(),
  keepLocal: () => keepLocal(),
  saveFb: () => saveFb(),
  fbLogin: () => fbLogin(),
  fbOut: () => fbOut(),
  pull: () => pull(),
  clearFb: () => clearFb(),
  restoreBackup: (el) => restoreBackup(el.dataset.v),
  imp: () => imp(),
  resetDemo: () => resetDemo(),
  sel: (el) => el.select(),
};
const CHG = {
  tog: (el) => tog(el.dataset.id),
  moodNote: (el) => {
    db.moodNote = el.value;
    save();
  },
  customMin: () => customMin(),
  pickTask: (el) => pickTask(el),
  setQ: (el) => setQ(el.dataset.id, el.value),
  alt: (el) => {
    db.alt = el.value;
    save();
  },
  profName: (el) => {
    (db.prof = db.prof || {}).name = el.value;
    save();
  },
  profGoal: (el) => {
    (db.prof = db.prof || {}).goal = Math.max(0, Math.round(+el.value || 0));
    save();
  },
  profTheme: (el) => {
    (db.prof = db.prof || {}).theme = el.value;
    save();
    if (el.value) document.documentElement.dataset.theme = el.value;
    else delete document.documentElement.dataset.theme;
  },
  agDue: (el) => {
    AG.due = el.value;
  },
  thmR: (el) => render(),
};
const INP = {
  setDL: (el) => setDL(el.value),
  agGoal: (el) => {
    AG.goal = el.value;
  },
  agMin: (el) => {
    AG.min = el.value;
  },
};
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-act]");
  if (!el || el.disabled) return;
  if (el.dataset.act === "sel") {
    el.select();
    return;
  }
  e.preventDefault();
  const fn = ACT[el.dataset.act];
  if (fn) fn(el, e);
});
document.addEventListener("change", (e) => {
  const el = e.target.closest("[data-change]");
  if (!el) return;
  const fn = CHG[el.dataset.change];
  if (fn) fn(el, e);
});
document.addEventListener("input", (e) => {
  const el = e.target.closest("[data-input]");
  if (!el) return;
  const fn = INP[el.dataset.input];
  if (fn) fn(el, e);
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Enter" || e.key === " ") {
    const el = e.target.closest('[data-act][tabindex], [data-act][role="button"]');
    if (el && el.dataset.act !== "sel") {
      e.preventDefault();
      el.click();
    }
  }
  const ov = document.getElementById("ov");
  if (ov.classList.contains("on")) {
    if (e.key === "Escape") {
      e.preventDefault();
      closeF();
      return;
    }
    if (e.key === "Tab") {
      const f = [
        ...ov.querySelectorAll('button,input,select,textarea,[tabindex]:not([tabindex="-1"])'),
      ].filter((x) => !x.disabled);
      if (!f.length) return;
      const i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) {
        e.preventDefault();
        f[f.length - 1].focus();
      } else if (!e.shiftKey && (i === f.length - 1 || i < 0)) {
        e.preventDefault();
        f[0].focus();
      }
    }
  }
});
document.addEventListener("dragstart", (e) => {
  const el = e.target.closest("[data-drag]");
  if (el) e.dataTransfer.setData("text/plain", el.dataset.drag);
});
document.addEventListener("dragover", (e) => {
  if (e.target.closest("[data-drop]")) e.preventDefault();
});
document.addEventListener("drop", (e) => {
  const el = e.target.closest("[data-drop]");
  if (el) dr(e, el.dataset.drop);
});
rollDay();
render();
if (typeof pingAI === "function" && typeof isPublicPage === "function" && !isPublicPage())
  pingAI();
