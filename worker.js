const GM0 = "gemini-3.5-flash-lite";
const BODY_LIMIT = 200 * 1024;
const SITE_ORIGIN = "https://emma65402.github.io";
const SITE_PATH = "/learnflow";

function originAllowed(origin) {
  return origin === SITE_ORIGIN;
}

function refererAllowed(referer) {
  if (!referer) return false;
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

async function allowGemini(env) {
  if (!env || !env.GEMINI_RATE_LIMITER || typeof env.GEMINI_RATE_LIMITER.limit !== "function") {
    return false;
  }
  const { success } = await env.GEMINI_RATE_LIMITER.limit({ key: "learnflow-gemini-post" });
  return !!success;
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

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function retryableStatus(status) {
  return status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
}

function zhError(status, message) {
  const m = String(message || "");
  if (status === 503 || /high demand|UNAVAILABLE|overloaded/i.test(m))
    return "目前使用的人比較多，請稍後再試";
  if (status === 429 || /RESOURCE_EXHAUSTED|quota|rate limit/i.test(m))
    return "呼叫太頻繁，請稍後再試";
  if (status === 504 || /timeout|逾時/i.test(m)) return "請求逾時，請稍後再試";
  if (/API key not valid|API_KEY_INVALID|invalid.*key/i.test(m)) return "AI 尚未就緒";
  return m || "代理失敗";
}

async function callGeminiOnce(payload, key) {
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
  const timer = setTimeout(() => ctrl.abort(), 25000);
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

async function callGemini(payload, key) {
  if (!key) {
    const err = new Error("AI 尚未就緒");
    err.status = 503;
    throw err;
  }
  let last;
  for (let i = 0; i < 3; i++) {
    try {
      return await callGeminiOnce(payload, key);
    } catch (e) {
      last = e;
      if (!retryableStatus(e.status) || i === 2) break;
      await sleep(1000 * Math.pow(2, i) + Math.floor(Math.random() * 250));
    }
  }
  const err = new Error(zhError(last && last.status, last && last.message));
  err.status = (last && last.status) || 500;
  throw err;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const key = String((env && env.GEMINI_API_KEY) || "").trim();

    if (url.pathname === "/" && request.method === "GET") {
      return json(request, 404, { error: "找不到這個 AI 路徑" });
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
      if (!(await allowGemini(env))) {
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
