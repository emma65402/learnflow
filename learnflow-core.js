// 資料、日期、儲存與共用狀態
const K = "learnflow_v1",
  GM0 = "gemini-3.5-flash-lite";
const ymd = (d) =>
  d.getFullYear() +
  "-" +
  String(d.getMonth() + 1).padStart(2, "0") +
  "-" +
  String(d.getDate()).padStart(2, "0");
const td = () => ymd(new Date());
const addD = (n) => {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + n);
  return ymd(d);
};
const uid = () => Math.random().toString(36).slice(2, 9);
const sid = (id) => String(id || "").replace(/[^a-zA-Z0-9_-]/g, "");
const esc = (s) =>
  String(s == null ? "" : s).replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
const pz = (n) => String(n).padStart(2, "0");
const ls = (k) => {
  try {
    return localStorage.getItem(k);
  } catch (e) {
    return null;
  }
};
const ss = (k, v) => {
  try {
    localStorage.setItem(k, v);
    return true;
  } catch (e) {
    return false;
  }
};
function weekBounds() {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  const a = new Date(d);
  a.setDate(d.getDate() - d.getDay());
  const b = new Date(a);
  b.setDate(a.getDate() + 6);
  return [ymd(a), ymd(b)];
}
function seed() {
  const pid = uid(),
    nid = uid();
  return {
    mode: "keep",
    mood: "",
    moodNote: "",
    day: td(),
    sessions: [],
    plans: [
      {
        id: pid,
        name: "日文基礎到N4",
        goal: "能閱讀簡單短文",
        area: "語言",
        level: "五十音已會",
        target: "通過 N4 模擬測驗",
        start: td(),
        due: addD(90),
        weekly: 5,
        stages:
          "基礎建立：五十音、基礎單字、基本文法\n能力提升：閱讀、聽力、句型\n實際應用：短文閱讀與寫作\n成果檢驗：模擬測驗與弱點整理",
      },
    ],
    tasks: [
      {
        id: uid(),
        name: "背 10 個單字",
        type: "學習任務",
        plan: pid,
        pri: "高",
        est: 15,
        due: addD(1),
        prep: "單字本",
        note: "",
      },
      {
        id: uid(),
        name: "整理文法筆記",
        type: "複習任務",
        plan: pid,
        pri: "中",
        est: 30,
        due: addD(3),
        prep: "",
        note: "",
      },
      {
        id: uid(),
        name: "畫一張小插圖",
        type: "創作任務",
        plan: "",
        pri: "低",
        est: 40,
        due: "",
        prep: "",
        note: "",
      },
      {
        id: uid(),
        name: "繳交報名表",
        type: "行政及日常事項",
        plan: "",
        pri: "高",
        est: 10,
        due: addD(1),
        prep: "",
        note: "",
      },
    ],
    habits: [
      {
        id: uid(),
        name: "閱讀",
        freq: "每日",
        time: "睡前",
        min: 5,
        trigger: "刷牙後",
        minimum: "5 分鐘",
        plan: "",
        state: "進行中",
        log: [],
      },
      {
        id: uid(),
        name: "散步",
        freq: "每週3次",
        time: "傍晚",
        min: 10,
        trigger: "晚餐後",
        minimum: "10 分鐘",
        plan: "",
        state: "進行中",
        log: [],
      },
    ],
    explore: [
      {
        id: uid(),
        cat: "閱讀",
        name: "敘事學導論",
        status: "進行中",
        rating: "",
        note: "",
        url: "",
      },
      {
        id: uid(),
        cat: "影視",
        name: "想看的電影",
        status: "想讀／想看",
        rating: "",
        note: "",
        url: "",
      },
      {
        id: uid(),
        cat: "自由收藏",
        name: "一個有趣的網站",
        status: "",
        rating: "",
        note: "隨手記下的靈感",
        url: "",
      },
    ],
    notes: [
      {
        id: nid,
        title: "て形變化整理",
        subject: "日文",
        tags: "文法",
        content: "動詞て形：依詞尾變化。",
        plan: pid,
      },
    ],
    wrong: [
      {
        id: uid(),
        q: "「食べる」的て形？",
        right: "食べて",
        mine: "食べって",
        reason: "誤用促音規則",
        concept: "一段動詞直接去る加て",
        subject: "日文",
        status: "待複習",
        next: addD(2),
      },
    ],
    goals: [
      {
        id: uid(),
        name: "完成 N4 基礎",
        cat: "長期目標",
        desc: "",
        due: addD(90),
        metric: "模擬測驗 70 分",
        progress: 10,
      },
    ],
    coach: [],
  };
}
function migrateRels(d) {
  const plans = (d.plans || []).filter((x) => x && typeof x === "object"),
    notes = (d.notes || []).filter((x) => x && typeof x === "object");
  plans.forEach((p) => {
    if (!p.id) p.id = uid();
  });
  notes.forEach((n) => {
    if (!n.id) n.id = uid();
  });
  const pids = new Set(plans.map((p) => p.id)),
    nids = new Set(notes.map((n) => n.id)),
    pBy = {},
    nBy = {};
  plans.forEach((p) => {
    if (p.name && pBy[p.name] == null) pBy[p.name] = p.id;
  });
  notes.forEach((n) => {
    if (n.title && nBy[n.title] == null) nBy[n.title] = n.id;
  });
  const fp = (x) => {
    if (!x || !x.plan) return;
    if (!pids.has(x.plan)) x.plan = pBy[x.plan] || "";
  };
  const fn = (x) => {
    if (!x || !x.nlink) return;
    if (!nids.has(x.nlink) && nBy[x.nlink]) x.nlink = nBy[x.nlink];
  };
  (d.tasks || []).forEach((x) => {
    fp(x);
    fn(x);
  });
  (d.habits || []).forEach(fp);
  notes.forEach(fp);
  (d.wrong || []).forEach(fn);
}
function norm(d) {
  const s = seed();
  if (!d || typeof d !== "object") return s;
  ["plans", "tasks", "habits", "explore", "notes", "wrong", "goals", "sessions", "coach"].forEach(
    (k) => {
      if (!Array.isArray(d[k])) d[k] = [];
      d[k] = d[k].filter((x) => x && typeof x === "object");
    },
  );
  d.mode = d.mode || "keep";
  d.mood = d.mood || "";
  d.moodNote = d.moodNote || "";
  d.explore.forEach((x) => {
    if (x.status === "閱讀中") x.status = "進行中";
    if (x.status === "想看") x.status = "想讀／想看";
  });
  d.sessions.forEach((x) => {
    if (!x.kind) x.kind = "focus";
  });
  d.coach = (d.coach || []).filter((c) => c && c.t && c.t !== "思考中…");
  d.goals.forEach((g) => {
    if (g.progress !== "" && g.progress != null)
      g.progress = Math.max(0, Math.min(100, +g.progress || 0));
  });
  migrateRels(d);
  return d;
}
let db;
try {
  db = norm(JSON.parse(ls(K)));
  try {
    localStorage.setItem(
      K,
      JSON.stringify(Object.assign({}, db, { coach: (db.coach || []).filter((c) => !c.pending) })),
    );
  } catch (e) {}
} catch (e) {
  db = seed();
}
let SAVE_ERR = "",
  FORM_ERR = "";
function rollDay() {
  if (!db.day) {
    db.day = td();
    save();
    return;
  }
  if (db.day === td()) return;
  db.day = td();
  db.mood = "";
  db.moodNote = "";
  db.mode = "keep";
  save();
}
const save = () => {
  db._ts = Date.now();
  const snap = Object.assign({}, db, { coach: (db.coach || []).filter((c) => !c.pending) });
  try {
    localStorage.setItem(K, JSON.stringify(snap));
    SAVE_ERR = "";
  } catch (e) {
    SAVE_ERR = "儲存失敗：瀏覽器無法寫入資料。請檢查儲存空間或權限。";
    render();
    return false;
  }
  if (window.syncPush) syncPush();
  return true;
};
const planName = (id) => {
  const p = db.plans.find((x) => x.id === id);
  return p ? p.name : id ? "（已刪除的計畫）" : "";
};
const noteTitle = (id) => {
  const n = db.notes.find((x) => x.id === id);
  return n ? n.title : id || "";
};
const SC = {
  plans: {
    t: "學習計畫",
    title: "name",
    f: [
      ["name", "計畫名稱"],
      ["goal", "學習目的"],
      ["area", "所屬領域"],
      ["level", "目前程度"],
      ["target", "預期達成目標"],
      ["start", "開始日期", "date"],
      ["due", "截止日期", "date"],
      ["weekly", "每週可用小時", "number"],
      ["stages", "階段（每行一個，格式：階段名：內容）", "textarea"],
    ],
  },
  habits: {
    t: "習慣管理",
    title: "name",
    f: [
      ["name", "習慣名稱"],
      ["freq", "頻率", "select", ["每日", "每週3次", "每週1次", "自訂"]],
      ["time", "預計時間"],
      ["min", "單次分鐘", "number"],
      ["trigger", "觸發點（做完某事後）"],
      ["minimum", "最低執行標準"],
      ["plan", "關聯計畫（選填）", "plan"],
      ["state", "狀態", "select", ["進行中", "暫停", "休息日調整"]],
    ],
  },
  tasks: {
    t: "任務管理",
    title: "name",
    done: 1,
    f: [
      ["name", "名稱"],
      [
        "type",
        "類型",
        "select",
        ["學習任務", "習慣任務", "複習任務", "生活活動", "創作任務", "行政及日常事項"],
      ],
      ["plan", "所屬計畫", "plan"],
      ["pri", "優先級", "select", ["高", "中", "低"]],
      ["imp", "重要性（矩陣用，可留空自動判斷）", "select", ["", "重要", "不重要"]],
      ["urg", "緊急度（矩陣用，可留空自動判斷）", "select", ["", "緊急", "不緊急"]],
      ["est", "預估分鐘", "number"],
      ["due", "截止日期", "date"],
      ["prep", "前置準備"],
      ["nlink", "相關筆記", "note"],
      ["note", "備註", "textarea"],
    ],
  },
  explore: {
    t: "生活探索",
    title: "name",
    f: [
      ["cat", "類別", "select", ["閱讀", "影視", "創作", "興趣研究", "自由收藏"]],
      ["name", "名稱／書名／主題"],
      ["status", "狀態", "select", ["", "想讀／想看", "進行中", "已完成", "暫停", "棄讀"]],
      ["rating", "個人評價（選填）"],
      ["note", "心得／筆記／靈感", "textarea"],
      ["url", "網址或相關資料"],
    ],
  },
  notes: {
    t: "知識庫",
    title: "title",
    f: [
      ["title", "標題"],
      ["subject", "科目／資料夾"],
      ["tags", "標籤"],
      ["plan", "關聯計畫", "plan"],
      ["content", "內容（可用 Markdown 純文字）", "textarea"],
    ],
  },
  wrong: {
    t: "筆記與錯題",
    title: "q",
    f: [
      ["q", "題目"],
      ["right", "正確答案"],
      ["mine", "原本答案"],
      ["reason", "錯誤原因"],
      ["concept", "正確觀念"],
      ["subject", "科目"],
      ["status", "複習狀態", "select", ["待複習", "已掌握"]],
      ["next", "下次複習日", "date"],
      ["nlink", "相關筆記", "note"],
    ],
  },
  goals: {
    t: "目標設定",
    title: "name",
    f: [
      ["name", "目標名稱"],
      [
        "cat",
        "分類",
        "select",
        ["長期目標", "學期目標", "月目標", "週目標", "個人習慣", "興趣探索"],
      ],
      ["desc", "描述", "textarea"],
      ["due", "期限", "date"],
      ["metric", "衡量標準"],
      ["progress", "進度 %", "number"],
    ],
  },
};
const NAV = [
  ["today", "今日總覽"],
  ["plans", "學習計畫"],
  ["habits", "習慣管理"],
  ["tasks", "任務管理"],
  ["cal", "月曆"],
  ["matrix", "艾森豪矩陣"],
  ["explore", "生活探索"],
  ["focus", "專注計時"],
  ["well", "身心調節"],
  ["notes", "知識庫"],
  ["wrong", "筆記與錯題"],
  ["stats", "學習數據"],
  ["coach", "學習教練"],
  ["goals", "目標設定"],
  ["set", "資料與設定"],
];
let view = "today",
  q = "",
  tab = "全部",
  tf = "全部",
  QC = 0,
  CI = "",
  SHOW = {},
  GT = "";
const keyNav = (e) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    e.currentTarget.click();
  }
};
const go = (v) => {
  view = v;
  q = "";
  tab = "全部";
  PK = null;
  document.getElementById("nav").classList.remove("open");
  window.scrollTo(0, 0);
  GR.forEach((g, i) => {
    if (g[1].includes(v)) delete OG[i];
  });
  render();
};
