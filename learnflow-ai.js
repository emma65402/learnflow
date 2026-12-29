// Gemini 經雲端 AI 服務呼叫；金鑰不進瀏覽器
const AI_BASE = "https://learnflow-ai.emma65402.workers.dev";
let AI = { ready: 0, checking: 1, msg: "正在確認教練狀態…" };
const gk = () => !!AI.ready;
try {
  localStorage.removeItem("learnflow_gmodel");
} catch (e) { }
try {
  sessionStorage.removeItem("learnflow_gkey");
  localStorage.removeItem("learnflow_gkey");
} catch (e) { }
function aiFetch(path, opt) {
  opt = opt || {};
  return fetch(AI_BASE + path, opt);
}
async function pingAI() {
  AI.checking = 1;
  try {
    const r = await aiFetch("/api/gemini");
    const d = await r.json().catch(() => ({}));
    AI.ready = !!(r.ok && d.ready);
    AI.msg = AI.ready ? "" : d.error || "教練連線失敗";
  } catch (e) {
    AI.ready = 0;
    AI.msg = "教練連線失敗";
  }
  AI.checking = 0;
  if (typeof render === "function") render();
}
async function ensureAI() {
  if (AI.ready) return true;
  await pingAI();
  return AI.ready;
}
function aiHint() {
  if (AI.ready) return "";
  if (AI.checking) return "正在確認教練狀態…";
  return AI.msg || "教練連線失敗";
}
function aiBanner() {
  if (AI.ready || AI.checking) return "";
  return `<div class="card banner err">${esc(aiHint())}</div>`;
}
function aiErr(message) {
  const m = String(message || "");
  if (/high demand|UNAVAILABLE|overloaded/i.test(m)) return "目前使用的人比較多，請稍後再試";
  if (/RESOURCE_EXHAUSTED|quota|rate limit|HTTP 429/i.test(m)) return "呼叫太頻繁，請稍後再試";
  if (/timeout|逾時|HTTP 504/i.test(m)) return "請求逾時，請稍後再試";
  return m || "代理失敗";
}
const gm = () => GM0;
const PLAN_SCHEMA = {
  type: "object",
  properties: {
    name: { type: "string" },
    goal: { type: "string" },
    stages: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string" },
          tasks: {
            type: "array",
            items: {
              type: "object",
              properties: { name: { type: "string" }, est: { type: "number" } },
              required: ["name"],
            },
          },
        },
        required: ["name", "tasks"],
      },
    },
  },
  required: ["name", "stages"],
};
function okPlan(p) {
  return (
    p &&
    typeof p.name === "string" &&
    p.name.trim() &&
    Array.isArray(p.stages) &&
    p.stages.length &&
    p.stages.every(
      (s) =>
        s &&
        typeof s.name === "string" &&
        Array.isArray(s.tasks) &&
        s.tasks.every((t) => t && typeof t.name === "string" && t.name.trim()),
    )
  );
}
async function gem(p, opt) {
  opt = opt || {};
  if (!(await ensureAI())) throw new Error(aiHint() || "教練連線失敗");
  const ctrl = new AbortController(),
    timer = setTimeout(() => ctrl.abort(), 70000);
  try {
    const r = await aiFetch("/api/gemini", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: gm(),
        prompt: p,
        contents: opt.contents,
        system: opt.system,
        json: !!opt.json,
        schema: opt.schema,
      }),
      signal: ctrl.signal,
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(aiErr(d.error || "HTTP " + r.status));
    if (!d.text) throw new Error("沒有收到內容");
    return d.text;
  } catch (e) {
    if (e.name === "AbortError") throw new Error("請求逾時，請稍後再試");
    throw new Error(aiErr(e.message));
  } finally {
    clearTimeout(timer);
  }
}
function ctx() {
  const open = srt(db.tasks.filter((x) => !x.done)),
    o = open
      .slice(0, 8)
      .map((x) => x.name + (x.due ? "（" + x.due + "）" : "") + (x.pri ? "／" + x.pri : ""))
      .join("、");
  const mins = [0, 1, 2, 3, 4, 5, 6].reduce((a, i) => a + focusMin(addD(-i)), 0),
    dn = db.tasks.filter((x) => x.doneDate && x.doneDate >= addD(-6)).length,
    hb = db.habits
      .map((h) => h.name + (h.log || []).filter((d) => d >= addD(-6)).length + "次")
      .join("、"),
    goals = (db.goals || [])
      .slice(0, 6)
      .map((g) => g.name + "（進度 " + (g.progress === "" || g.progress == null ? "未填" : g.progress + "%") + "）")
      .join("、"),
    notes = (db.notes || [])
      .slice(-5)
      .map((n) => n.title)
      .filter(Boolean)
      .join("、"),
    wrongOpen = (db.wrong || []).filter((x) => x.status !== "已掌握"),
    wrongDue = wrongOpen.filter((x) => !x.next || x.next <= td()).length;
  return (
    "今日模式：" +
    (MODES[db.mode] || MODES.keep)[0] +
    "；精神狀態：" +
    (db.mood || "未記錄") +
    "；未完成任務共 " +
    open.length +
    " 項：" +
    (o || "無") +
    "；進行中計畫：" +
    (db.plans.map((p) => p.name).join("、") || "無") +
    "；本週專注 " +
    mins +
    " 分鐘，完成任務 " +
    dn +
    " 項；習慣：" +
    (hb || "無") +
    "；生活探索這週新增 " +
    weekExplore() +
    " 筆，目前共有 " +
    db.explore.length +
    " 筆；目標：" +
    (goals || "無") +
    "；最近筆記標題：" +
    (notes || "無") +
    "；錯題尚未掌握 " +
    wrongOpen.length +
    " 題，其中今天該複習 " +
    wrongDue +
    " 題"
  );
}
function coachTurns() {
  const out = [];
  (db.coach || []).forEach((c) => {
    if (c.pending || !c.t) return;
    const role = c.me ? "user" : "model";
    if (out.length && out[out.length - 1].role === role)
      out[out.length - 1].parts[0].text += "\n" + c.t;
    else out.push({ role, parts: [{ text: c.t }] });
  });
  if (out.length && out[0].role !== "user")
    out.unshift({ role: "user", parts: [{ text: "（開始對話）" }] });
  if (!out.length || out[out.length - 1].role !== "user")
    out.push({ role: "user", parts: [{ text: "請繼續" }] });
  return out;
}
let ASK = 0;
async function ask(m) {
  m = String(m || "").trim();
  if (!m || ASK) return;
  CI = "";
  db.coach.push({ me: 1, t: m });
  if (await ensureAI()) {
    const pending = { t: "思考中…", pending: 1 };
    db.coach.push(pending);
    ASK = 1;
    render();
    try {
      pending.t = await gem("", {
        system:
          "你是「知序」的學習教練。用繁體中文、溫和簡短（200 字內）回答，不催促使用者做更多，休息也是合理選擇。若建議調整計畫，只提出建議，由使用者決定。提到今日模式時，只能使用「維持模式」「輕量模式」「休息模式」這三個原詞，不要改寫成其他名稱。目前狀態：" +
          ctx(),
        contents: coachTurns(),
      });
      delete pending.pending;
    } catch (e) {
      pending.t = "AI 呼叫失敗：" + e.message;
      delete pending.pending;
    }
    ASK = 0;
  } else db.coach.push({ t: aiHint() || "教練連線失敗" });
  db.coach = db.coach.filter((c) => !c.pending).slice(-20);
  save();
  render();
}
let AG = { goal: "", due: "", min: "", busy: 0, msg: "", pv: null },
  AW = { t: (db.weekReview && db.weekReview.t) || "", busy: 0 };
function aiPlan() {
  return `<div class="card mb"><h3>AI 拆解學習目標 <span class="tag">Gemini</span></h3><div class="row"><input id="ag" placeholder="我想達成…（例如：三個月內學會日文 N4）" value="${esc(AG.goal)}" data-input="agGoal"><input type="date" value="${esc(AG.due)}" data-change="agDue" class="w-date"><input type="number" min="1" step="1" placeholder="每日分鐘" value="${esc(AG.min)}" data-input="agMin" class="w-min"><button class="p" data-act="planAI" ${AG.busy ? "disabled" : ""}>${AG.busy ? "產生中…" : "請 Gemini 拆解"}</button></div><div class="meta">${esc(AG.msg || (gk() ? "" : aiHint()))}</div>${AG.pv ? pv() : ""}</div>`;
}
function pv() {
  const p = AG.pv;
  return `<div class="card" style="background:var(--gray)"><b>${esc(p.name)}</b><div class="meta">${esc(p.goal || "")}</div>${p.stages.map((s, i) => `<div style="margin-top:6px"><b>階段 ${i + 1}｜${esc(s.name)}</b>${(s.tasks || []).map((t) => `<div class="meta">・${esc(t.name)}（${+t.est || 15} 分）</div>`).join("")}</div>`).join("")}<div class="row" style="margin-top:10px"><button class="p" data-act="useAP">採用（只建立第一階段任務）</button><button data-act="dropAP">放棄</button></div></div>`;
}
async function planAI() {
  if (!AG.goal.trim()) {
    AG.msg = "請先輸入目標";
    return render();
  }
  if (AG.busy) return;
  AG.busy = 1;
  AG.msg = "";
  AG.pv = null;
  render();
  try {
    const t = await gem(
      "你是學習規劃師。請用繁體中文，依目標產生計畫。要求：3 到 4 個階段，每階段 3 到 5 個任務，每個任務 10 到 40 分鐘，從容易開始的小步驟出發，不要塞滿。提到今日模式時，只能使用「維持模式」「輕量模式」「休息模式」這三個原詞。今天是 " +
      td() +
      "。目標：" +
      AG.goal +
      "；截止日：" +
      (AG.due || "未定") +
      "；每日可用：" +
      (AG.min || "未提供") +
      " 分鐘。目前負荷與狀態：" +
      ctx(),
      { json: 1, schema: PLAN_SCHEMA },
    );
    const p = JSON.parse(
      String(t)
        .replace(/^\s*```(?:json)?|```\s*$/g, "")
        .trim(),
    );
    if (!okPlan(p)) throw new Error("格式不符，請再試一次");
    AG.pv = p;
  } catch (e) {
    AG.msg = "失敗：" + e.message;
  }
  AG.busy = 0;
  render();
}
function useAP() {
  const p = AG.pv;
  if (!okPlan(p)) return;
  const id = uid();
  db.plans.push({
    id: id,
    name: p.name,
    goal: p.goal || AG.goal,
    area: "",
    level: "",
    target: AG.goal,
    start: td(),
    due: AG.due,
    weekly: AG.min ? Math.round((((+AG.min || 0) * 7) / 60) * 10) / 10 : "",
    stages: p.stages
      .map((s) => s.name + "：" + (s.tasks || []).map((t) => t.name).join("、"))
      .join("\n"),
  });
  (p.stages[0].tasks || []).forEach((t) =>
    db.tasks.push({
      id: uid(),
      name: t.name,
      type: "學習任務",
      plan: id,
      pri: "中",
      est: +t.est || 15,
      due: "",
      prep: "",
      note: "",
    }),
  );
  AG = { goal: "", due: "", min: "", busy: 0, msg: "", pv: null };
  save();
  render();
}
function aiWeek() {
  const saved = db.weekReview && db.weekReview.t ? db.weekReview.t : AW.t;
  return `<div class="card mt"><h3>AI 本週回顧 <span class="tag">Gemini</span></h3><button class="p" data-act="weekAI" ${AW.busy ? "disabled" : ""}>${AW.busy ? "產生中…" : "產生本週回顧"}</button>${gk() ? "" : `<div class="meta">${esc(aiHint())}</div>`}<div class="bub ${saved ? "" : "hide"}">${esc(saved)}</div></div>`;
}
async function weekAI() {
  if (AW.busy) return;
  AW.busy = 1;
  render();
  const mins = [0, 1, 2, 3, 4, 5, 6].reduce((a, i) => a + focusMin(addD(-i)), 0),
    dn = db.tasks.filter((x) => x.doneDate && x.doneDate >= addD(-6)).length,
    hb = db.habits
      .map((h) => h.name + (h.log || []).filter((d) => d >= addD(-6)).length + "次")
      .join("、"),
    ex = weekExplore();
  try {
    AW.t = await gem(
      "請用繁體中文、溫和且不說教的語氣，寫一段 150 字內的本週學習回顧，先肯定做到的事，再給一個輕鬆的小建議。資料：專注 " +
      mins +
      " 分鐘；完成任務 " +
      dn +
      " 項；習慣：" +
      (hb || "無") +
      "；這週新增生活探索 " +
      ex +
      " 筆，目前共有 " +
      db.explore.length +
      " 筆。",
    );
    db.weekReview = { d: td(), t: AW.t };
    save();
  } catch (e) {
    AW.t = "失敗：" + e.message;
  }
  AW.busy = 0;
  render();
}
function aiSet() {
  return `<div class="card mt"><h3>Gemini AI 設定</h3><div class="row"><button data-act="testK">測試連線</button></div><div class="meta" id="gt">${esc(GT)}</div></div>`;
}
async function testK() {
  GT = "測試中…";
  render();
  await pingAI();
  try {
    await gem("請只回覆：OK");
    GT = "連線成功 ✓";
  } catch (x) {
    GT = "失敗：" + x.message;
  }
  render();
}
