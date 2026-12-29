const GM0 = "gemini-3.5-flash-lite";
const BODY_LIMIT = 200 * 1024;
const RATE_WINDOW_MS = 60 * 1000;
const RATE_MAX = 30;
const SITE_ORIGIN = "https://emma65402.github.io";
const SITE_PATH = "/learnflow";

const hits = [];

function originAllowed(origin) {
  return origin === SITE_ORIGIN;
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

function requestAllowed(request) {
  return originAllowed(request.headers.get("Origin")) && refererAllowed(request.headers.get("Referer"));
}

function allowRequest() {
  const now = Date.now();
  while (hits.length && now - hits[0] > RATE_WINDOW_MS) hits.shift();
  if (hits.length >= RATE_MAX) return false;
  hits.push(now);
  return true;
}

function corsHeaders(request) {
  const origin = request.headers.get("Origin");
  const headers = { "Cache-Control": "no-store" };
  if (originAllowed(origin) && refererAllowed(request.headers.get("Referer"))) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers.Vary = "Origin";
    headers["Access-Control-Allow-Methods"] = "GET,POST,OPTIONS";
    headers["Access-Control-Allow-Headers"] = "Content-Type";
  }
  return headers;
}

function json(request, status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders(request),
      "Content-Type": "application/json; charset=utf-8",
    },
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

async function callGemini(payload, key) {
  if (!key) {
    const err = new Error("AI 尚未就緒");
    err.status = 503;
    throw err;
  }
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
        encodeURIComponent(GM0) +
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

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const key = String((env && env.GEMINI_API_KEY) || "").trim();

    if (url.pathname === "/" && request.method === "GET") {
      return json(request, 200, {
        service: "learnflow-ai",
        ready: !!key,
      });
    }

    if (!requestAllowed(request)) {
      return json(request, 403, { error: "這個網站尚未被允許使用 AI" });
    }

    if (request.method === "OPTIONS" && url.pathname === "/api/gemini") {
      return new Response(null, { status: 204, headers: corsHeaders(request) });
    }

    if (url.pathname === "/api/gemini" && request.method === "GET") {
      return json(request, 200, {
        ready: !!key,
        error: key ? "" : "AI 尚未就緒",
      });
    }

    if (url.pathname === "/api/gemini" && request.method === "POST") {
      if (!allowRequest()) {
        return json(request, 429, { error: "呼叫太頻繁，請稍後再試" });
      }
      try {
        const raw = await request.text();
        if (raw.length > BODY_LIMIT) {
          return json(request, 413, { error: "請求太大" });
        }
        let payload = {};
        try {
          payload = raw ? JSON.parse(raw) : {};
        } catch (e) {
          return json(request, 400, { error: "請求格式錯誤" });
        }
        const text = await callGemini(payload, key);
        return json(request, 200, { text });
      } catch (e) {
        return json(request, e.status || 500, { error: e.message || "代理失敗" });
      }
    }

    return json(request, 404, { error: "找不到這個 AI 路徑" });
  },
};
