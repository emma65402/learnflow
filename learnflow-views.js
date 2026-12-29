// 列表、表單與各頁畫面
function planProg(id) {
  const t = db.tasks.filter((x) => x.plan == id);
  return t.length ? Math.round((t.filter((x) => x.done).length / t.length) * 100) : 0;
}
function fieldText(f, x) {
  const v = x[f[0]];
  if (f[2] === "plan") return planName(v);
  if (f[2] === "note") return noteTitle(v);
  return v;
}
function itemHtml(k, x) {
  const s = SC[k],
    id = sid(x.id);
  let t = x[s.title || s.f[0][0]],
    m = s.f
      .filter(
        (f) =>
          f[0] !== (s.title || s.f[0][0]) &&
          x[f[0]] !== "" &&
          x[f[0]] != null &&
          f[2] !== "textarea",
      )
      .map((f) => f[1].split("（")[0] + "：" + esc(fieldText(f, x)))
      .join("　");
  let ex = "",
    chk = "";
  if (s.done)
    chk = `<input type="checkbox" style="width:auto" ${x.done ? "checked" : ""} data-change="tog" data-id="${id}">`;
  if (k === "plans")
    ex =
      `<div class="bar"><i style="width:${planProg(x.id)}%"></i></div><div class="meta">進度 ${planProg(x.id)}%</div>` +
      String(x.stages || "")
        .split("\n")
        .filter(Boolean)
        .map((l, i) => `<div class="meta">階段${i + 1}｜${esc(l)}</div>`)
        .join("");
  if (k === "goals")
    ex = `<div class="bar"><i style="width:${Math.min(100, Math.max(0, +x.progress || 0))}%"></i></div>`;
  if (k === "habits") {
    chk = `<button class="s p" data-act="hab" data-id="${id}">${(x.log || []).includes(td()) ? "已做 ✓" : "完成"}</button>`;
    ex = wk(x);
  }
  if (k === "notes") ex = `<div class="meta">${md(x.content)}</div>`;
  if (k === "explore")
    ex =
      `<div class="meta">${esc(x.note || "")}</div>` +
      (x.cat === "閱讀"
        ? `<button class="s" data-act="toNote" data-id="${id}">轉成閱讀筆記</button>`
        : "") +
      (x.cat === "興趣研究"
        ? `<button class="s" data-act="toPlan" data-id="${id}">建立探索計畫</button>`
        : "");
  if (k === "wrong") ex = `<div class="meta">正確觀念：${esc(x.concept)}</div>`;
  if (k === "tasks" && x.due && !x.done) ex += dl(x.due);
  if (x.nlink)
    ex += `<div class="meta"><a style="text-decoration:underline;cursor:pointer" data-act="nl" data-t="${esc(x.nlink)}">📝 ${esc(noteTitle(x.nlink))}</a></div>`;
  return `<div class="item ${x.done ? "done" : ""}">${chk}<div class="b"><div class="t"><b>${esc(t)}</b></div><div class="meta">${m}</div>${ex}</div><button class="s" data-act="openF" data-k="${k}" data-id="${id}">編輯</button><button class="s" data-act="del" data-k="${k}" data-id="${id}">刪</button></div>`;
}
function wk(h) {
  let s = "";
  for (let i = 6; i >= 0; i--)
    s += `<span class="dot ${(h.log || []).includes(addD(-i)) ? "on" : ""}"></span>`;
  return `<div>${s} <span class="meta">近 7 天</span></div>`;
}
function hay(k, x) {
  const s = SC[k];
  return s.f
    .map((f) => fieldText(f, x))
    .concat([x[s.title], x.note, x.content, x.stages, x.q, x.right])
    .filter((v) => v != null && v !== "")
    .join(" ")
    .toLowerCase();
}
function filtered(k) {
  const s = SC[k];
  let a = (db[k] || []).filter(
    (x) => x && typeof x === "object" && hay(k, x).includes(q.toLowerCase()),
  );
  if (k === "tasks") a = srt(a);
  if (k === "explore" && tab !== "全部") a = a.filter((x) => x.cat === tab);
  if (k === "tasks") {
    const w = weekBounds();
    a = a.filter((x) =>
      tf === "待完成"
        ? !x.done
        : tf === "已完成"
          ? x.done
          : tf === "今日"
            ? x.due === td()
            : tf === "本週"
              ? x.due && x.due >= w[0] && x.due <= w[1]
              : 1,
    );
  }
  return a;
}
function listBody(k) {
  return (
    filtered(k)
      .map((x) => itemHtml(k, x))
      .join("") || '<div class="meta">尚無資料</div>'
  );
}
function paintList() {
  const box = document.getElementById("lst");
  if (box) box.innerHTML = listBody(view);
}
function list(k) {
  const s = SC[k];
  let tabs = "";
  if (k === "explore")
    tabs =
      '<div class="row chips">' +
      ["全部", "閱讀", "影視", "創作", "興趣研究", "自由收藏"]
        .map(
          (c) =>
            `<button class="${tab === c ? "on" : ""}" data-act="tab" data-v="${c}">${c}</button>`,
        )
        .join("") +
      "</div>";
  if (k === "tasks")
    tabs =
      '<div class="row chips">' +
      ["全部", "今日", "本週", "待完成", "已完成"]
        .map(
          (c) =>
            `<button class="${tf === c ? "on" : ""}" data-act="tf" data-v="${c}">${c}</button>`,
        )
        .join("") +
      "</div>";
  return `<h2>${s.t}</h2>${k === "plans" ? aiPlan() : ""}${k === "wrong" ? rev() : ""}${k === "explore" ? '<p class="meta">這裡不計算完成率，也不需要期限，只是記錄你看過、讀過、在意的事。</p>' : ""}<div class="row"><input id="sq" placeholder="搜尋" value="${esc(q)}"><button class="p" data-act="openF" data-k="${k}">＋ 新增</button></div>${tabs}<div class="card" id="lst">${listBody(k)}</div>`;
}
function optList(f, v) {
  let o =
    f[2] === "plan"
      ? [{ v: "", t: "" }].concat(db.plans.map((p) => ({ v: p.id, t: p.name })))
      : f[2] === "note"
        ? [{ v: "", t: "" }].concat(db.notes.map((n) => ({ v: n.id, t: n.title })))
        : (f[3] || []).map((z) => ({ v: z, t: z || "（未指定）" }));
  if (v !== "" && v != null && !o.some((z) => String(z.v) === String(v)))
    o = o.concat([
      { v: v, t: f[2] === "plan" ? planName(v) : f[2] === "note" ? noteTitle(v) : String(v) },
    ]);
  return o;
}
function openF(k, id) {
  const s = SC[k],
    x = id ? db[k].find((y) => y.id === id) : {};
  FORM_ERR = "";
  document.getElementById("form").innerHTML =
    `<h3 id="ft">${id ? "編輯" : "新增"}${s.t}</h3>` +
    s.f
      .map((f) => {
        const v = x[f[0]] == null ? "" : x[f[0]],
          ty = f[2] || "text",
          n = "f_" + f[0];
        if (ty === "select" || ty === "plan" || ty === "note") {
          const o = optList(f, v);
          return `<label for="${n}">${f[1]}</label><select id="${n}">${o.map((z) => `<option value="${esc(z.v)}" ${String(z.v) === String(v) ? "selected" : ""}>${esc(z.t)}</option>`).join("")}</select>`;
        }
        if (ty === "textarea")
          return `<label for="${n}">${f[1]}</label><textarea id="${n}" rows="4">${esc(v)}</textarea>`;
        const extra =
          f[0] === "progress"
            ? ' min="0" max="100" step="1"'
            : ty === "number"
              ? ' step="1" min="0"'
              : "";
        return `<label for="${n}">${f[1]}</label><input id="${n}" type="${ty}" value="${esc(v)}"${extra}>`;
      })
      .join("") +
    `<div class="err" id="fe"></div><div class="row" style="margin-top:12px"><button class="p" data-act="saveF" data-k="${k}" data-id="${id || ""}">儲存</button><button data-act="closeF">取消</button></div>`;
  document.getElementById("ov").classList.add("on");
  document.getElementById("ov").setAttribute("aria-hidden", "false");
  const first = document.querySelector("#form input,#form select,#form textarea");
  if (first) first.focus();
}
const closeF = () => {
  document.getElementById("ov").classList.remove("on");
  document.getElementById("ov").setAttribute("aria-hidden", "true");
  FORM_ERR = "";
};
function saveF(k, id) {
  const old = id ? db[k].find((y) => y.id === id) : null,
    o = old || {
      id: uid(),
      ...(k === "habits" ? { log: [] } : {}),
      ...(k === "explore" ? { created: td() } : {}),
    };
  SC[k].f.forEach((f) => {
    let v = document.getElementById("f_" + f[0]).value;
    if (f[2] === "number") {
      if (v === "") v = "";
      else {
        v = +v;
        if (f[0] === "progress") v = Math.max(0, Math.min(100, Math.round(v) || 0));
        else v = Math.max(0, Math.round(v) || 0);
      }
    }
    o[f[0]] = v;
  });
  if (!o[SC[k].title || SC[k].f[0][0]]) {
    FORM_ERR =
      "請先填寫" +
      (SC[k].f.find((f) => f[0] === (SC[k].title || SC[k].f[0][0])) || ["", "名稱"])[1];
    const e = document.getElementById("fe");
    if (e) e.textContent = FORM_ERR;
    return;
  }
  if (!id) db[k].push(o);
  save();
  closeF();
  render();
}
function del(k, id) {
  if (!confirm("確定要刪除這筆資料嗎？")) return;
  db[k] = db[k].filter((x) => x.id !== id);
  save();
  render();
}
function tog(id) {
  const t = db.tasks.find((x) => x.id === id);
  if (!t) return;
  t.done = !t.done;
  t.doneDate = t.done ? td() : "";
  save();
  render();
}
function hab(id) {
  const h = db.habits.find((x) => x.id === id);
  if (!h) return;
  h.log = h.log || [];
  const i = h.log.indexOf(td());
  i < 0 ? h.log.push(td()) : h.log.splice(i, 1);
  save();
  render();
}
const MODES = {
  keep: ["維持模式", "正常節奏", "按原定計畫進行，可安排額外探索。"],
  light: ["輕量模式", "降低負擔", "只留最重要的任務，先做五分鐘就好。"],
  rest: ["休息模式", "暫時休息", "暫停非必要任務，只保留必要期限提醒。休息不是失敗。"],
};
const MOODS = ["精神充足", "狀態普通", "有些疲倦", "壓力較大", "今天想休息"];
const sug = {
  精神充足: "keep",
  狀態普通: "light",
  有些疲倦: "light",
  壓力較大: "rest",
  今天想休息: "rest",
};
function setMood(m) {
  db.mood = m;
  db.day = td();
  save();
  render();
}
function setMode(m) {
  db.mode = m;
  db.day = td();
  save();
  render();
}
function focusMin(d) {
  return db.sessions
    .filter((s) => s.date === d && s.kind !== "rest")
    .reduce((a, s) => a + (+s.min || 0), 0);
}
function estText(x, m) {
  if (m === "light") return "· 先做 5 分鐘";
  if (x.est === "" || x.est == null) return "";
  return "· 約 " + esc(x.est) + " 分";
}
function today() {
  rollDay();
  const d = new Date(),
    m = db.mode;
  let tk = srt(db.tasks.filter((x) => !x.done));
  if (m === "keep") tk = tk.slice(0, 6);
  else if (m === "light") tk = tk.filter((x) => x.pri === "高").slice(0, 3);
  else tk = tk.filter((x) => x.due && x.due <= addD(2));
  let hb = db.habits.filter((h) => h.state === "進行中");
  if (m === "light") hb = hb.slice(0, 2);
  if (m === "rest") hb = [];
  const wkm = [0, 1, 2, 3, 4, 5, 6].reduce((a, i) => a + focusMin(addD(-i)), 0),
    dn = db.tasks.filter((x) => x.doneDate === td()).length,
    ex = db.explore.filter((x) => x.status === "進行中" || x.status === "想讀／想看").slice(0, 3);
  return `<h2>${d.getMonth() + 1}月${d.getDate()}日 星期${"日一二三四五六"[d.getDay()]}｜今天也不用急</h2>
<div class="card mb"><h3>今日狀態</h3><div class="row chips">${MOODS.map((x) => `<button class="${db.mood === x ? "on" : ""}" data-act="setMood" data-v="${x}">${x}</button>`).join("")}</div>
<input placeholder="想補充一句話…" value="${esc(db.moodNote)}" data-change="moodNote">${db.mood ? `<p class="meta">建議：${MODES[sug[db.mood]][0]}（只是建議，由你決定）</p>` : ""}</div>
<div class="card mb"><h3>今日模式</h3><div class="modes">${Object.keys(MODES)
      .map(
        (k) =>
          `<div class="mode ${m === k ? "on" : ""}" role="button" tabindex="0" data-act="setMode" data-v="${k}"><b>${MODES[k][0]}</b><span class="tag">${MODES[k][1]}</span><div class="meta">${MODES[k][2]}</div></div>`,
      )
      .join(
        "",
      )}</div><p class="meta">切換模式只影響今天的顯示，不會改動或刪除原本的計畫。隔天會回到維持模式。</p></div>
<div class="grid g3"><div class="card"><div class="meta">今日專注</div><div class="num">${focusMin(td())} 分</div></div><div class="card"><div class="meta">今日完成任務</div><div class="num">${dn}</div></div><div class="card"><div class="meta">近 7 天累計</div><div class="num">${wkm} 分</div></div></div>
<div class="grid"><div class="card"><h3>今日任務</h3>${tk.map((x) => `<div class="item"><input type="checkbox" style="width:auto" data-change="tog" data-id="${sid(x.id)}"><div class="b"><b>${esc(x.name)}</b><div class="meta"><span class="tag">${esc(x.pri)}</span>${esc(planName(x.plan))} ${estText(x, m)}</div></div><button class="s" data-act="start5" data-id="${sid(x.id)}">五分鐘起步</button></div>`).join("") || '<div class="meta">今天沒有需要處理的任務。</div>'}</div>
<div class="card"><h3>今日習慣</h3>${hb.map((h) => `<div class="item"><button class="s p" data-act="hab" data-id="${sid(h.id)}">${(h.log || []).includes(td()) ? "✓" : "做"}</button><div class="b"><b>${esc(h.name)}</b><div class="meta">最低：${esc(h.minimum)}　觸發：${esc(h.trigger)}</div></div></div>`).join("") || `<div class="meta">${m === "rest" ? "休息模式先暫停習慣提醒。" : "沒有習慣。"}</div>`}</div>
<div class="card"><h3>生活探索</h3>${ex.map((x) => `<div class="item"><span class="tag">${esc(x.cat)}</span><b>${esc(x.name)}</b></div>`).join("") || '<div class="meta">想讀什麼、看什麼，隨時記下。</div>'}<div class="meta">不必完成，也沒有期限。</div></div>
<div class="card"><h3>進行中的計畫</h3>${db.plans.map((p) => `<div><b>${esc(p.name)}</b><div class="bar"><i style="width:${planProg(p.id)}%"></i></div></div>`).join("") || '<div class="meta">尚無計畫</div>'}</div></div>`;
}
let T = {
  left: 1500,
  total: 1500,
  run: 0,
  id: null,
  task: "",
  msg: "",
  kind: "focus",
  started: 0,
  endAt: 0,
};
function remain() {
  return T.run ? Math.max(0, Math.ceil((T.endAt - Date.now()) / 1000)) : T.left;
}
function busyT() {
  if (!T.run && !T.started) return false;
  T.msg = "請先結束目前的計時。";
  render();
  return true;
}
function start5(id) {
  if (busyT()) return;
  const t = db.tasks.find((x) => x.id === id);
  if (!t) return;
  T = {
    left: 300,
    total: 300,
    run: 0,
    id: id,
    task: t.name,
    msg: "",
    kind: "focus",
    started: 0,
    endAt: 0,
  };
  go("focus");
}
function startRest() {
  if (busyT()) return;
  T = {
    left: 600,
    total: 600,
    run: 0,
    id: null,
    task: "數位休息",
    msg: "",
    kind: "rest",
    started: 0,
    endAt: 0,
  };
  go("focus");
}
function preset(s, kind) {
  if (T.run || T.started) {
    T.msg = "請先結束目前的計時。";
    render();
    return;
  }
  T.left = T.total = Math.max(1, Math.round(+s || 25)) * 60;
  T.kind = kind || "focus";
  T.started = 0;
  T.msg = "";
  render();
}
function customMin() {
  const n = Math.round(+document.getElementById("cm").value);
  if (!n || n < 1) {
    T.msg = "請輸入至少 1 的整數分鐘。";
    render();
    return;
  }
  preset(n, "focus");
}
function pickTask(sel) {
  T.id = sel.value;
  T.task = sel.value ? sel.options[sel.selectedIndex].text : "";
}
function tick() {
  T.left = remain();
  const e = document.getElementById("tm");
  if (e)
    e.textContent =
      String(Math.floor(T.left / 60)).padStart(2, "0") + ":" + String(T.left % 60).padStart(2, "0");
}
setInterval(() => {
  if (!T.run) return;
  tick();
  if (T.left <= 0) {
    T.run = 0;
    finish(true);
  }
}, 250);
function toggleT() {
  if (T.run) {
    T.left = remain();
    T.run = 0;
  } else {
    T.started = 1;
    T.run = 1;
    T.endAt = Date.now() + T.left * 1000;
  }
  render();
}
function finish(ok) {
  const left = remain(),
    elapsed = T.started ? Math.max(0, T.total - left) : 0;
  T.run = 0;
  T.left = left;
  if (!T.started) {
    T.msg = "還沒開始計時。";
    render();
    return;
  }
  if (elapsed < 30) {
    T.msg = "計時太短，這次不記錄。";
    T.started = 0;
    T.left = T.total;
    render();
    return;
  }
  const m = Math.max(1, Math.round(elapsed / 60));
  db.sessions.push({
    date: td(),
    task: T.task || (T.kind === "rest" ? "休息" : "自由專注"),
    min: m,
    done: !!ok,
    note: "",
    kind: T.kind || "focus",
  });
  const t = db.tasks.find((x) => x.id === T.id);
  if (t && T.kind !== "rest") t.actual = (t.actual || 0) + m;
  save();
  T.left = T.total;
  T.started = 0;
  T.msg = `已記錄 ${m} 分鐘。${T.kind === "rest" ? "休息也算照顧自己。" : T.total === 300 ? "五分鐘也算數，想繼續可以選 25 分鐘。" : "辛苦了，休息一下。"}`;
  render();
}
function focus() {
  return `<h2>專注計時</h2><div class="card"><div class="row chips">${[
    [5, "五分鐘起步", "focus"],
    [25, "25 分專注", "focus"],
    [5, "5 分短休", "rest"],
    [15, "15 分長休", "rest"],
  ]
    .map((p) => `<button data-act="preset" data-s="${p[0]}" data-k="${p[2]}">${p[1]}</button>`)
    .join(
      "",
    )}<input id="cm" type="number" min="1" step="1" placeholder="自訂分鐘" class="w-min" data-change="customMin"></div>
<select data-change="pickTask"><option value="">（自由專注）</option>${db.tasks
      .filter((x) => !x.done)
      .map(
        (x) =>
          `<option value="${sid(x.id)}" ${x.id === T.id ? "selected" : ""}>${esc(x.name)}</option>`,
      )
      .join("")}</select>
<div class="timer" id="tm"></div><div class="row center" style="justify-content:center"><button class="p" data-act="toggleT">${T.run ? "暫停" : "開始／繼續"}</button><button data-act="finish">結束並記錄</button></div><p class="meta center">${esc(T.msg)}　今日累計 ${focusMin(td())} 分鐘</p></div>
<div class="card mt"><h3>最近紀錄</h3>${db.sessions
      .slice(-6)
      .reverse()
      .map(
        (s) =>
          `<div class="meta">${esc(s.date)}｜${esc(s.task)}｜${esc(s.min)} 分｜${s.kind === "rest" ? "休息" : s.done ? "完成" : "提前結束"}</div>`,
      )
      .join("") || '<div class="meta">尚無紀錄</div>'
    }</div>`;
}
function stats() {
  const days = [6, 5, 4, 3, 2, 1, 0].map((i) => addD(-i)),
    mx = Math.max(30, ...days.map(focusMin)),
    tot = db.sessions.filter((s) => s.kind !== "rest").reduce((a, s) => a + (+s.min || 0), 0),
    tt = db.tasks.length,
    dn = db.tasks.filter((x) => x.done).length,
    by = {};
  db.sessions
    .filter((s) => s.kind !== "rest")
    .forEach((s) => (by[s.task] = (by[s.task] || 0) + (+s.min || 0)));
  return `<h2>學習數據</h2><div class="grid"><div class="card"><div class="meta">累計專注</div><div class="num">${(tot / 60).toFixed(1)} 小時</div></div><div class="card"><div class="meta">任務完成</div><div class="num">${dn}/${tt}</div></div><div class="card"><div class="meta">筆記／錯題</div><div class="num">${db.notes.length}/${db.wrong.length}</div></div><div class="card"><div class="meta">生活探索紀錄</div><div class="num">${db.explore.length}</div><div class="meta">僅作回顧，不計完成率</div></div></div>
<div class="card mb"><h3>近 7 天專注分鐘</h3><div class="col">${days
      .map((d) => {
        const v = focusMin(d);
        return `<div><i style="height:${Math.round((v / mx) * 90)}px"></i><span>${v}</span><span>${d.slice(5)}</span></div>`;
      })
      .join("")}</div></div>
<div class="grid"><div class="card"><h3>各任務投入時間</h3>${Object.entries(by)
      .map(([k, v]) => `<div class="meta">${esc(k)}：${v} 分</div>`)
      .join("") || '<div class="meta">完成一次專注計時後會出現</div>'
    }</div><div class="card"><h3>習慣近 7 天</h3>${db.habits.map((h) => `<div><b>${esc(h.name)}</b> ${wk(h)}</div>`).join("")}</div></div>`;
}
function weekExplore() {
  return db.explore.filter((x) => x.created && x.created >= addD(-6)).length;
}
function reply(m) {
  const n = db.tasks.filter((x) => !x.done);
  const hi = n.filter((x) => x.pri === "高")[0];
  if (/累|休息|輕鬆/.test(m))
    return (
      "今天可以切到輕量或休息模式。只保留一件最重要的事，先做五分鐘；其餘延到之後，不算失敗。" +
      (hi ? "\n候選：「" + hi.name + "」" : "")
    );
  if (/今天要讀|不知道/.test(m))
    return hi
      ? `先從「${hi.name}」開始${hi.est !== "" && hi.est != null ? "，預估 " + hi.est + " 分" : ""}，可以先用五分鐘起步。`
      : "目前沒有待辦。可以翻翻想讀的書，或記下一個靈感。";
  if (/落後|重新安排/.test(m))
    return `目前有 ${n.length} 項未完成。建議把低優先的延後，只保留高優先與近期期限。調整前我會先請你確認。`;
  if (/整理|成果/.test(m))
    return `這週累計專注 ${[0, 1, 2, 3, 4, 5, 6].reduce((a, i) => a + focusMin(addD(-i)), 0)} 分鐘，完成 ${db.tasks.filter((x) => x.doneDate && x.doneDate >= addD(-6)).length} 項任務。生活探索這週新增 ${weekExplore()} 筆，目前共有 ${db.explore.length} 筆紀錄。`;
  if (/拆解/.test(m))
    return "請到「學習計畫」新增計畫，在階段欄每行寫一個階段；每階段再拆成 15–30 分鐘的小任務。";
  if (/探索|新領域/.test(m))
    return "先選一個好奇的主題，到「生活探索」建立興趣研究：寫下動機、三個想問的問題，再找一份入門資料。";
  return "我是前端示範邏輯，只能回應快速提問的主題。";
}
function coach() {
  const qs = [
    "我不知道今天要讀什麼。",
    "幫我把這個目標拆解成計畫。",
    "最近進度落後，幫我重新安排。",
    "今天很累，有沒有輕鬆一點的安排？",
    "幫我整理這週的學習成果。",
    "我最近想探索一個新領域，該從哪裡開始？",
  ];
  return `<h2>學習教練</h2><div class="card"><p class="meta">${gk() ? "✅ 教練已就緒" : "⚠️ " + esc(typeof aiHint === "function" ? aiHint() : "教練連線失敗")}</p><div class="row chips">${qs.map((x) => `<button data-act="ask" data-v="${esc(x)}" ${ASK ? "disabled" : ""}>${x}</button>`).join("")}<button data-act="clearCoach">清除對話</button></div>${db.coach.map((c) => `<div class="bub ${c.me ? "me" : ""}">${c.me ? esc(c.t) : md(c.t)}</div>`).join("")}<div class="row"><input id="ci" placeholder="輸入問題" value="${esc(CI)}"><button class="p" data-act="askInput" ${ASK ? "disabled" : ""}>送出</button></div></div>`;
}
function clearCoach() {
  if (!db.coach.length) return;
  if (!confirm("確定要清除對話嗎？")) return;
  db.coach = [];
  save();
  render();
}
let CM = new Date(),
  CD = td();
function mv(id, n) {
  const t = db.tasks.find((x) => x.id === id);
  if (!t || !t.due) return;
  const d = new Date(t.due + "T12:00:00");
  d.setDate(d.getDate() + n);
  t.due = ymd(d);
  save();
  render();
}
function cal() {
  const y = CM.getFullYear(),
    m = CM.getMonth(),
    f = new Date(y, m, 1).getDay(),
    n = new Date(y, m + 1, 0).getDate();
  let c = "";
  for (let i = 0; i < f; i++) c += "<div></div>";
  for (let d = 1; d <= n; d++) {
    const s = `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
      tk = db.tasks.filter((x) => x.due === s && !x.done).length,
      fm = focusMin(s);
    c += `<button type="button" class="cd ${s === CD ? "on" : ""} ${s === td() ? "now" : ""}" data-act="cc" data-v="${s}" data-drop="${s}">${d}<br>${tk ? '<i class="dot on"></i>' : ""}${fm ? '<i class="dot" style="background:var(--lav)"></i>' : ""}</button>`;
  }
  const dt = db.tasks.filter((x) => x.due === CD),
    ds = db.sessions.filter((s) => s.date === CD),
    dp = db.plans.filter((p) => p.due === CD);
  return `<h2>月曆</h2><div class="calw"><div class="card"><div class="row"><button data-act="calM" data-n="-1">‹</button><b style="flex:1;text-align:center">${y} 年 ${m + 1} 月</b><button data-act="calM" data-n="1">›</button></div><div class="cg">${[..."日一二三四五六"].map((x) => `<div class="meta" style="text-align:center">${x}</div>`).join("")}${c}</div><p class="meta">綠點＝有任務到期　紫點＝有專注紀錄。可把右側任務拖到日期上；手機請按「移到…」再點日期</p></div>
<div class="card"><h3>${esc(CD)}</h3>${dp.map((p) => `<div class="meta">🏁 計畫截止：${esc(p.name)}</div>`).join("")}${dt.map((x) => `<div class="item ${x.done ? "done" : ""}" draggable="true" data-drag="${sid(x.id)}"><input type="checkbox" style="width:auto" ${x.done ? "checked" : ""} data-change="tog" data-id="${sid(x.id)}"><div class="b t">${esc(x.name)}</div><button class="s" data-act="pick" data-id="${sid(x.id)}">${PK === x.id ? "選取中，點日期" : "移到…"}</button><button class="s" data-act="mv" data-id="${sid(x.id)}" data-n="-1">前一天</button><button class="s" data-act="mv" data-id="${sid(x.id)}" data-n="1">後一天</button></div>`).join("") || '<div class="meta">這天沒有任務到期。</div>'}${ds.map((s) => `<div class="meta">⏱ ${esc(s.task)} ${esc(s.min)} 分${s.kind === "rest" ? "（休息）" : ""}</div>`).join("")}</div></div>`;
}
let B = { on: 0, p: 0, s: 4, endAt: 0 };
const PH = ["吸氣", "停", "吐氣", "停"];
function bz() {
  const e = document.getElementById("bz"),
    c = document.getElementById("bc");
  if (!e || !c) return;
  if (B.on) {
    B.s = Math.max(1, Math.ceil((B.endAt - Date.now()) / 1000));
  }
  e.textContent = B.on ? PH[B.p] + " " + B.s : "開始";
  c.style.transform = B.on && B.p < 2 ? "scale(1.25)" : "scale(.8)";
}
function toggleB() {
  if (B.on) {
    B = { on: 0, p: 0, s: 4, endAt: 0 };
    bz();
    return;
  }
  B = { on: 1, p: 0, s: 4, endAt: Date.now() + 4000 };
  bz();
}
setInterval(() => {
  if (!B.on) return;
  if (Date.now() < B.endAt) {
    bz();
    return;
  }
  B.p = (B.p + 1) % 4;
  B.endAt = Date.now() + 4000;
  bz();
}, 200);
function addG() {
  const v = document.getElementById("gi").value.trim();
  if (!v) return;
  db.grat = db.grat || [];
  db.grat.push({ d: td(), t: v });
  save();
  render();
}
function well() {
  db.grat = db.grat || [];
  if (db.alt == null) db.alt = "散步\n閱讀紙本書\n喝杯茶發呆";
  return `<h2>身心調節</h2><div class="grid"><div class="card center"><h3>箱式呼吸</h3><div class="meta">吸氣 4 秒、停 4 秒、吐氣 4 秒、停 4 秒</div><div class="bc" id="bc"><span id="bz">開始</span></div><button class="p" data-act="toggleB">開始／停止</button></div>
<div class="card"><h3>感官扎根 5-4-3-2-1</h3><div class="meta">說出或寫下：<br>5 樣看得到的東西<br>4 樣摸得到的東西<br>3 種聽得到的聲音<br>2 種聞得到的味道<br>1 件此刻感謝的事</div></div>
<div class="card"><h3>每日感恩</h3><div class="row"><input id="gi" placeholder="今天感謝…"><button class="p" data-act="addG">記下</button></div>${db.grat
      .slice(-5)
      .reverse()
      .map((g) => `<div class="meta">${esc(g.d)}｜${esc(g.t)}</div>`)
      .join("")}</div>
<div class="card"><h3>數位休息</h3><p class="meta">不必完全戒除手機，只是給注意力一段喘息。</p><button class="p" data-act="startRest">開始 10 分鐘休息</button><h3 class="mt">我的替代活動</h3><textarea rows="3" data-change="alt">${esc(db.alt)}</textarea></div></div>`;
}
function quad(x) {
  return [
    x.imp || (x.pri === "低" ? "不重要" : "重要"),
    x.urg || (x.due && x.due <= addD(2) ? "緊急" : "不緊急"),
  ];
}
function setQ(id, v) {
  const t = db.tasks.find((x) => x.id === id),
    a = v.split("|");
  if (!t) return;
  t.imp = a[0];
  t.urg = a[1];
  save();
  render();
}
function addQ(i, u) {
  openF("tasks");
  document.getElementById("f_imp").value = i;
  document.getElementById("f_urg").value = u;
  document.getElementById("f_pri").value = i === "重要" ? "高" : "低";
}
const QS = [
  [
    "重要",
    "不緊急",
    "第二象限｜排入計畫",
    "最值得投入：長期學習、複習、健康。先排時間，不要等到變緊急。",
  ],
  ["重要", "緊急", "第一象限｜立即處理", "期限逼近的重要事項。可以先做五分鐘起步。"],
  ["不重要", "不緊急", "第四象限｜減少或捨棄", "可有可無的事，不一定要做。"],
  ["不重要", "緊急", "第三象限｜縮短或簡化", "要快點處理但價值不高：能簡化就簡化。"],
];
function matrix() {
  const o = srt(db.tasks.filter((x) => !x.done)),
    h = {
      keep: "",
      light: "輕量模式：今天只看「重要・緊急」就好。",
      rest: "休息模式：除了必要期限，其餘可以先放著。",
    }[db.mode];
  return `<h2>艾森豪矩陣</h2><p class="meta">依「重要」與「緊急」分類未完成任務。未手動指定時，會依優先級與截止日自動判斷；可用下拉選單改象限。${h ? "<br><b>" + h + "</b>" : ""}</p><div class="mxw"><div class="ax">▲ 重要</div><div class="mxr"><div class="ax l">◀ 不緊急</div><div class="mx">${QS.map(
    (s, n) => {
      const l = o.filter((x) => quad(x).join() === s[0] + "," + s[1]);
      return `<div class="qd ${["q2", "q1", "q4", "q3"][n]}"><div class="qh"><h3>${s[0]}・${s[1]}</h3><button class="s p" data-act="addQ" data-i="${s[0]}" data-u="${s[1]}">＋</button></div>${l.map((x) => `<div class="item"><input type="checkbox" style="width:auto" data-change="tog" data-id="${sid(x.id)}"><div class="b"><b>${esc(x.name)}</b><div class="meta">${x.due ? "截止 " + esc(x.due) : ""}</div></div><select data-change="setQ" data-id="${sid(x.id)}">${QS.map((z) => `<option value="${z[0]}|${z[1]}" ${z[0] === s[0] && z[1] === s[1] ? "selected" : ""}>${z[0]}・${z[1]}</option>`).join("")}</select></div>`).join("")}</div>`;
    },
  ).join("")}</div><div class="ax r">緊急 ▶</div></div><div class="ax">▼ 不重要</div></div>`;
}
const NM = Object.fromEntries(NAV),
  GR = [
    ["", ["today"]],
    ["規劃", ["plans", "habits", "tasks", "cal", "matrix"]],
    ["探索與紀錄", ["explore", "notes", "wrong"]],
    ["專注與調節", ["focus", "well"]],
    ["回顧與目標", ["stats", "coach", "goals"]],
    ["", ["set"]],
  ];
let OG = {};
function banners() {
  return (
    (SAVE_ERR ? `<div class="card banner err">${esc(SAVE_ERR)}</div>` : "") +
    (typeof aiBanner === "function" ? aiBanner() : "") +
    syncBanner()
  );
}
function render() {
  rollDay();
  const li = (k) =>
    `<a class="${k === view ? "on" : ""} ${"today tasks habits focus".includes(k) ? "m" : ""}" role="button" tabindex="0" data-act="go" data-v="${k}">${NM[k]}</a>`;
  document.getElementById("nav").innerHTML =
    '<h1>知序 LearnFlow</h1><a class="m more" role="button" tabindex="0" data-act="more">更多</a>' +
    GR.map((g, i) => {
      if (!g[0]) return g[1].map(li).join("");
      const op = OG[i] !== undefined ? OG[i] : g[1].includes(view);
      return `<div class="gh" role="button" tabindex="0" data-act="og" data-i="${i}">${op ? "▾" : "▸"} ${g[0]}</div><div class="gb ${op ? "" : "cl"}">${g[1].map(li).join("")}</div>`;
    }).join("");
  const v =
    banners() +
    (view === "today" ? nbn() : "") +
    (SC[view] ? list(view) : { today, focus, stats, coach, set, cal, well, matrix }[view]()) +
    (view === "stats" ? lines() + heat() + more() + aiWeek() : "") +
    (view === "well" ? nph() : "") +
    (view === "set" ? prof() + thm() + aiSet() + syncSet() : "");
  document.getElementById("main").innerHTML = v;
  if (view === "focus") tick();
  if (view === "well") bz();
  if (view === "stats") draw();
  if (view === "set" && GT) {
    const e = document.getElementById("gt");
    if (e) e.textContent = GT;
  }
  bindLive();
}
function bindLive() {
  const sq = document.getElementById("sq");
  if (sq) {
    sq.oncompositionstart = () => {
      QC = 1;
    };
    sq.oncompositionend = () => {
      QC = 0;
      q = sq.value;
      paintList();
    };
    sq.oninput = () => {
      if (!QC) {
        q = sq.value;
        paintList();
      }
    };
  }
  const ci = document.getElementById("ci");
  if (ci) {
    ci.oninput = () => {
      CI = ci.value;
    };
    ci.onkeydown = (e) => {
      if (e.key === "Enter" && !e.isComposing) {
        e.preventDefault();
        ask(ci.value);
      }
    };
  }
}
function md(s) {
  const links = [];
  let t = String(s || "").replace(/\[\[(.+?)\]\]/g, (_, a) => {
    links.push(a);
    return "\u0000" + (links.length - 1) + "\u0000";
  });
  t = esc(t)
    .replace(/^#+ (.*)$/gm, "<b>$1</b>")
    .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
    .replace(/^- /gm, "• ")
    .replace(/\n/g, "<br>");
  return t.replace(/\u0000(\d+)\u0000/g, (_, i) => {
    const a = links[+i] || "";
    return `<a style="text-decoration:underline;cursor:pointer" data-act="nl" data-t="${esc(a)}">${esc(a)}</a>`;
  });
}
function nl(t) {
  const n = db.notes.find((x) => x.id === t || x.title === t);
  view = "notes";
  q = n ? n.title : t;
  render();
}
function rv(id, ok) {
  const w = db.wrong.find((x) => x.id === id);
  if (!w) return;
  const p = w.iv || 0,
    gap = [1, 3, 7, 14, 30];
  if (ok) {
    if (p >= 4) w.status = "已掌握";
    w.next = addD(gap[Math.min(p, 4)]);
    w.iv = Math.min(p + 1, 4);
  } else {
    w.iv = 0;
    w.next = addD(1);
  }
  delete SHOW[id];
  save();
  render();
}
function rev() {
  const d = db.wrong.filter((x) => x.status !== "已掌握" && (!x.next || x.next <= td()));
  return `<div class="card mb"><h3>今日複習（間隔 1、3、7、14、30 天）</h3>${d
    .map((w) => {
      const id = sid(w.id);
      return `<div class="item"><div class="b"><b>${esc(w.q)}</b>${SHOW[id] ? `<div class="meta">答案：${esc(w.right)}</div>` : '<div class="meta">先回想答案，再決定要不要揭曉。</div>'}</div>${SHOW[id] ? `<button class="s p" data-act="rv" data-id="${id}" data-ok="1">記得</button><button class="s" data-act="rv" data-id="${id}" data-ok="0">忘了</button>` : `<button class="s" data-act="showA" data-id="${id}">看答案</button>`}</div>`;
    })
    .join("") || '<div class="meta">今天沒有需要複習的題目。</div>'
    }</div>`;
}
function heat() {
  let c = "";
  const start = addD(-83),
    pad = new Date(start + "T12:00:00").getDay();
  for (let i = 0; i < pad; i++) c += '<i class="pad"></i>';
  for (let i = 83; i >= 0; i--) {
    const d = addD(-i),
      a = focusMin(d) + db.habits.filter((h) => (h.log || []).includes(d)).length * 10;
    c += `<i tabindex="0" role="img" aria-label="${d}，活動量 ${a}" title="${d} ${a}" style="${a ? "opacity:" + Math.min(1, 0.25 + a / 90) : "background:var(--gray)"}"></i>`;
  }
  return `<div class="card mt"><h3>學習熱力圖（近 12 週）</h3><div class="hm">${c}</div><p class="meta">顏色越深，代表當天專注與習慣紀錄越多；空白的日子也沒關係。格子由左到右、由上到下對齊星期日到星期六。可用 Tab 逐格閱讀日期與活動量。</p></div>`;
}
if (db.prof && db.prof.theme) document.documentElement.dataset.theme = db.prof.theme;
function bars(r) {
  const m = Math.max(1, ...r.map((x) => x[1]));
  return (
    r
      .map(
        (x) =>
          `<div class="meta" style="display:flex;gap:8px;align-items:center"><span style="width:84px;flex:none">${esc(x[0])}</span><div class="bar" style="flex:1"><i style="width:${(x[1] / m) * 100}%"></i></div><span>${x[1]}</span></div>`,
      )
      .join("") || '<div class="meta">尚無資料</div>'
  );
}
function more() {
  const ws = [3, 2, 1, 0].map((w) => {
    let s = 0;
    for (let i = 0; i < 7; i++) s += focusMin(addD(-(w * 7 + i)));
    return [w ? w + " 週前" : "本週", s];
  }),
    ty = {};
  db.sessions
    .filter((s) => s.kind !== "rest")
    .forEach((s) => {
      const t = db.tasks.find((x) => x.name === s.task),
        k = t ? t.type : "其他";
      ty[k] = (ty[k] || 0) + (+s.min || 0);
    });
  return `<div class="grid mt"><div class="card"><h3>每週專注比較（分鐘）</h3>${bars(ws)}</div><div class="card"><h3>活動類型時間分布（分鐘）</h3>${bars(Object.entries(ty))}</div><div class="card"><h3>習慣近 4 週次數</h3>${bars(db.habits.map((h) => [h.name, (h.log || []).filter((d) => d >= addD(-27)).length]))}</div></div>`;
}
function nbn() {
  const n = new Date(),
    hm = pz(n.getHours()) + ":" + pz(n.getMinutes()),
    p = db.prof || {},
    act = (db.nophone || []).filter((x) =>
      x.s <= x.e ? hm >= x.s && hm < x.e : hm >= x.s || hm < x.e,
    );
  let h = "";
  if (act.length)
    h += `<div>📵 現在是無手機時段：${esc(act[0].l || "")}（到 ${esc(act[0].e)}）</div>`;
  if (p.goal) {
    const m = focusMin(td());
    h += `<div class="meta">${esc(p.name || "")} 今日專注目標 ${m}/${esc(p.goal)} 分鐘（參考就好，不達標也沒關係）</div><div class="bar"><i style="width:${Math.min(100, (m / p.goal) * 100)}%"></i></div>`;
  }
  return h ? `<div class="card mb">${h}</div>` : "";
}
function addN() {
  const s = document.getElementById("n1").value,
    e = document.getElementById("n2").value;
  if (!s || !e) return;
  (db.nophone = db.nophone || []).push({
    id: uid(),
    s: s,
    e: e,
    l: document.getElementById("n3").value,
  });
  save();
  render();
}
function delN(id) {
  if (!confirm("確定要刪除這個時段嗎？")) return;
  db.nophone = db.nophone.filter((x) => x.id !== id);
  save();
  render();
}
function nph() {
  return `<div class="card mt"><h3>無手機時段</h3><p class="meta">自己設定哪些時間讓手機休息，不需要完全戒除。時間到了，今日總覽會提醒。</p>${(db.nophone || []).map((x) => `<div class="item"><div class="b"><b>${esc(x.s)}–${esc(x.e)}</b> ${esc(x.l)}</div><button class="s" data-act="delN" data-id="${sid(x.id)}">刪</button></div>`).join("")}<div class="row"><input id="n1" type="time"><input id="n2" type="time"><input id="n3" placeholder="用途（如晚餐、睡前）"><button class="p" data-act="addN">新增</button></div></div>`;
}
function prof() {
  const p = db.prof || {};
  return `<div class="card mt"><h3>個人資料</h3><div class="row"><input placeholder="暱稱" value="${esc(p.name || "")}" data-change="profName"><input type="number" min="0" step="1" placeholder="每日專注目標（分鐘，選填）" value="${esc(p.goal || "")}" data-change="profGoal"><select data-change="profTheme"><option value="">跟隨系統</option><option value="light" ${p.theme === "light" ? "selected" : ""}>淺色</option><option value="dark" ${p.theme === "dark" ? "selected" : ""}>深色</option></select></div></div>`;
}
let PK = null,
  CH = [];
function cc(s) {
  if (PK) {
    const t = db.tasks.find((x) => x.id === PK);
    if (t) {
      t.due = s;
      save();
    }
    PK = null;
  }
  CD = s;
  render();
}
function dr(e, s) {
  e.preventDefault();
  const t = db.tasks.find((x) => x.id === e.dataTransfer.getData("text/plain"));
  if (t) {
    t.due = s;
    save();
  }
  CD = s;
  render();
}
function toNote(id) {
  const e = db.explore.find((x) => x.id === id);
  if (!e) return;
  const t = "閱讀筆記｜" + e.name;
  if (!db.notes.some((n) => n.title === t))
    db.notes.push({
      id: uid(),
      title: t,
      subject: "閱讀",
      tags: "閱讀",
      plan: "",
      content: "# " + e.name + "\n" + (e.note || ""),
    });
  save();
  view = "notes";
  q = t;
  render();
}
function toPlan(id) {
  const e = db.explore.find((x) => x.id === id);
  if (!e) return;
  const n = "探索：" + e.name;
  if (!db.plans.some((p) => p.name === n))
    db.plans.push({
      id: uid(),
      name: n,
      goal: e.note || "",
      area: "興趣研究",
      level: "",
      target: "",
      start: td(),
      due: "",
      weekly: "",
      stages: "初探：找入門資料\n深入：整理筆記與延伸問題\n輸出：寫下目前理解",
    });
  save();
  go("plans");
}
function lines() {
  return `<div class="grid mt"><div class="card"><h3>近 14 天專注分鐘</h3><div class="chart"><canvas id="c1"></canvas></div></div><div class="card"><h3>近 14 天完成任務與習慣</h3><div class="chart"><canvas id="c2"></canvas></div></div></div>`;
}
function draw() {
  CH.forEach((c) => c.destroy());
  CH = [];
  const a = document.getElementById("c1");
  if (!a) return;
  if (typeof Chart === "undefined") {
    a.parentNode.innerHTML = '<div class="meta">圖表函式庫未載入（需要網路連線）</div>';
    const b = document.getElementById("c2");
    if (b) b.parentNode.innerHTML = "";
    return;
  }
  const cs = getComputedStyle(document.documentElement),
    f = cs.getPropertyValue("--forest").trim(),
    s = cs.getPropertyValue("--sage").trim(),
    tx = cs.getPropertyValue("--mute").trim(),
    L = [],
    ds = [];
  for (let i = 13; i >= 0; i--) {
    const d = addD(-i);
    L.push(d.slice(5));
    ds.push(d);
  }
  const o = {
    maintainAspectRatio: false,
    scales: {
      x: { ticks: { color: tx } },
      y: { beginAtZero: true, ticks: { color: tx, precision: 0 } },
    },
    plugins: { legend: { labels: { color: tx } } },
  };
  CH.push(
    new Chart(a, {
      type: "line",
      data: {
        labels: L,
        datasets: [
          {
            label: "專注分鐘",
            data: ds.map(focusMin),
            borderColor: f,
            backgroundColor: s,
            tension: 0.3,
          },
        ],
      },
      options: o,
    }),
  );
  CH.push(
    new Chart(document.getElementById("c2"), {
      type: "line",
      data: {
        labels: L,
        datasets: [
          {
            label: "完成任務",
            data: ds.map((d) => db.tasks.filter((x) => x.doneDate === d).length),
            borderColor: f,
            tension: 0.3,
          },
          {
            label: "習慣紀錄",
            data: ds.map((d) => db.habits.filter((h) => (h.log || []).includes(d)).length),
            borderColor: "#c58bd6",
            tension: 0.3,
          },
        ],
      },
      options: o,
    }),
  );
}
function srt(a) {
  const d = (x) => x.due || (x.urg === "緊急" ? td() : "9999"),
    p = (x) => "高中低".indexOf(x.pri);
  return a.slice().sort((x, y) => (d(x) < d(y) ? -1 : d(x) > d(y) ? 1 : p(x) - p(y)));
}
function dl(d) {
  const n = Math.round((new Date(d + "T12:00:00") - new Date(td() + "T12:00:00")) / 864e5),
    t =
      n < 0
        ? "已過期 " + -n + " 天"
        : n === 0
          ? "今天到期"
          : n === 1
            ? "明天到期"
            : n + " 天後到期";
  return `<span class="tag ${n <= 1 ? "due1" : n <= 3 ? "due3" : ""}">${t}</span>`;
}
if (db.prof && db.prof.dl) document.documentElement.style.setProperty("--dl", db.prof.dl);
function setDL(v) {
  v = +v;
  document.documentElement.style.setProperty("--dl", v);
  (db.prof = db.prof || {}).dl = v;
  save();
}
function thm() {
  const v = (db.prof && db.prof.dl) || 21;
  return `<div class="card mt"><h3>深色模式深淺</h3><div class="row chips">${[
    ["原色（深）", 13],
    ["柔和", 21],
    ["淡", 30],
  ]
    .map(
      (p) =>
        `<button class="${v === p[1] ? "on" : ""}" data-act="setDL" data-v="${p[1]}">${p[0]}</button>`,
    )
    .join(
      "",
    )}</div><input type="range" min="10" max="34" value="${v}" data-input="setDL" data-change="thmR"><p class="meta">只影響深色模式（上方選「深色」，或系統為深色時）。</p></div>`;
}
