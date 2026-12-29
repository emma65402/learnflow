// 本機 Gemini 代理。只處理 AI 請求，不提供網頁。
"use strict";

const fs = require("fs");
const http = require("http");
const path = require("path");

const ROOT = __dirname;
const HOST = "127.0.0.1";
const PORT = Number(process.env.PORT) || 3000;
const GM0 = "gemini-3.5-flash-lite";
const BODY_LIMIT = 200 * 1024;
const RATE_WINDOW_MS = 60 * 1000;
const RATE_MAX = 30;

const hits = [];

function loadLocalEnv() {
  const file = path.join(ROOT, ".env.local");
  let text = "";
  try {
    text = fs.readFileSync(file, "utf8");
  } catch (e) {
    return;
  }
  text.split(/\r?\n/).forEach((line) => {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!m || process.env[m[1]]) return;
    process.env[m[1]] = m[2].replace(/^["']|["']$/g, "").trim();
  });
}

function apiKey() {
  const fromEnv = String(process.env.GEMINI_API_KEY || "").trim();
  if (fromEnv) return fromEnv;
  try {
    return fs.readFileSync(path.join(ROOT, "gemini.key"), "utf8").trim();
  } catch (e) {
    return "";
  }
}

const SITE_ORIGIN = "https://emma65402.github.io";
const SITE_PATH = "/learnflow";

function allowedOrigins() {
  const fromEnv = String(process.env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return fromEnv.length ? fromEnv : [SITE_ORIGIN];
}

function originAllowed(origin) {
  if (!origin || origin === "null") return false;
  return allowedOrigins().indexOf(origin) !== -1;
}

function refererAllowed(referer) {
  if (!referer) return true;
  try {
    const u = new URL(referer);
    if (!originAllowed(u.origin)) return false;
    return u.pathname === SITE_PATH || u.pathname.indexOf(SITE_PATH + "/") === 0;
  } catch (e) {
    return false;
  }
}

function requestAllowed(req) {
  return originAllowed(req.headers.origin) && refererAllowed(req.headers.referer);
}

function safeModel(name) {
  const m = String(name || "").trim();
  if (!m || m === "gemini-2.5-flash") return GM0;
  return /^[a-zA-Z0-9._-]+$/.test(m) ? m : GM0;
}

function allowRequest() {
  const now = Date.now();
  while (hits.length && now - hits[0] > RATE_WINDOW_MS) hits.shift();
  if (hits.length >= RATE_MAX) return false;
  hits.push(now);
  return true;
}

function corsHeaders(req) {
  const origin = req.headers.origin;
  const headers = {
    "Cache-Control": "no-store",
  };
  if (originAllowed(origin) && refererAllowed(req.headers.referer)) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers.Vary = "Origin";
    headers["Access-Control-Allow-Methods"] = "GET,POST,OPTIONS";
    headers["Access-Control-Allow-Headers"] = "Content-Type";
  }
  return headers;
}

function json(req, res, status, body) {
  const data = JSON.stringify(body);
  const headers = corsHeaders(req);
  headers["Content-Type"] = "application/json; charset=utf-8";
  headers["Content-Length"] = Buffer.byteLength(data);
  res.writeHead(status, headers);
  res.end(data);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let n = 0;
    const chunks = [];
    req.on("data", (c) => {
      n += c.length;
      if (n > BODY_LIMIT) {
        reject(new Error("too_large"));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function extractText(d) {
  if (d.promptFeedback && d.promptFeedback.blockReason)
    throw new Error("內容被安全機制擋下：" + d.promptFeedback.blockReason);
  const cand = d.candidates && d.candidates[0],
    parts = (cand && cand.content && cand.content.parts) || [];
  const t = parts
    .filter((x) => !x.thought)
    .map((x) => x.text || "")
    .join("");
  if (!t)
    throw new Error(
      cand && cand.finishReason ? "沒有收到內容（" + cand.finishReason + "）" : "沒有收到內容",
    );
  return t;
}

async function callGemini(payload) {
  const key = apiKey();
  if (!key) {
    const err = new Error("AI 尚未就緒");
    err.status = 503;
    throw err;
  }
  const model = GM0;
  const body = {
    contents: payload.contents || [
      { role: "user", parts: [{ text: String(payload.prompt || "") }] },
    ],
    generationConfig: {},
  };
  if (payload.system)
    body.systemInstruction = { parts: [{ text: String(payload.system) }] };
  if (payload.json) {
    body.generationConfig.responseMimeType = "application/json";
    if (payload.schema) body.generationConfig.responseJsonSchema = payload.schema;
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 45000);
  try {
    const r = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/" +
      encodeURIComponent(model) +
      ":generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": key,
        },
        body: JSON.stringify(body),
        signal: ctrl.signal,
      },
    );
    const d = await r.json().catch(() => ({}));
    if (!r.ok) {
      const err = new Error((d.error && d.error.message) || "HTTP " + r.status);
      err.status = r.status;
      throw err;
    }
    return extractText(d);
  } catch (e) {
    if (e.name === "AbortError") {
      const err = new Error("請求逾時，請稍後再試");
      err.status = 504;
      throw err;
    }
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

function isLocalHost(req) {
  const host = String(req.headers.host || "")
    .split(":")[0]
    .toLowerCase();
  return host === "127.0.0.1" || host === "localhost";
}

loadLocalEnv();

const server = http.createServer(async (req, res) => {
  if (!isLocalHost(req)) {
    res.writeHead(403);
    res.end();
    return;
  }

  const urlPath = String(req.url || "/").split("?")[0];

  if (urlPath === "/" && req.method === "GET") {
    json(req, res, 200, {
      service: "learnflow-ai",
      ready: !!apiKey(),
    });
    return;
  }

  if (!requestAllowed(req)) {
    json(req, res, 403, { error: "這個網站尚未被允許使用 AI" });
    return;
  }

  if (req.method === "OPTIONS" && urlPath === "/api/gemini") {
    res.writeHead(204, corsHeaders(req));
    res.end();
    return;
  }

  if (urlPath === "/api/gemini" && req.method === "GET") {
    const ready = !!apiKey();
    json(req, res, 200, {
      ready,
      error: ready ? "" : "AI 尚未就緒",
    });
    return;
  }

  if (urlPath === "/api/gemini" && req.method === "POST") {
    if (!allowRequest()) {
      json(req, res, 429, { error: "呼叫太頻繁，請稍後再試" });
      return;
    }
    try {
      const raw = await readBody(req);
      let payload = {};
      try {
        payload = raw ? JSON.parse(raw) : {};
      } catch (e) {
        json(req, res, 400, { error: "請求格式錯誤" });
        return;
      }
      const text = await callGemini(payload);
      json(req, res, 200, { text });
    } catch (e) {
      const status = e.status || (e.message === "too_large" ? 413 : 500);
      const message =
        e.message === "too_large" ? "請求太大" : e.message || "代理失敗";
      json(req, res, status, { error: message });
    }
    return;
  }

  json(req, res, 404, { error: "找不到這個 AI 路徑" });
});

server.listen(PORT, HOST, () => {
  const ready = apiKey() ? "已讀到金鑰" : "尚未設定 GEMINI_API_KEY";
  const origins = allowedOrigins();
  console.log("知序本機 AI 代理 http://" + HOST + ":" + PORT);
  console.log(ready);
  console.log("允許的網站來源：" + origins.join(", "));
  console.log("允許的頁面路徑：" + SITE_PATH);
});
