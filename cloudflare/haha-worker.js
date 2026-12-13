// Cloudflare Worker + KV 全局「哈哈 +1」计数接口
// 绑定变量名要求：HAHA_KV（在 Worker Settings -> Variables -> KV Namespace Bindings 中绑定）

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type"
};

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...CORS_HEADERS
    }
  });
}

function isValidId(id) {
  return typeof id === "string" && /^[a-zA-Z0-9_-]{1,80}$/.test(id);
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (!env.HAHA_KV) {
      return jsonResponse({ error: "Missing KV binding HAHA_KV" }, 500);
    }

    const url = new URL(request.url);

    if (request.method === "GET" && (url.pathname === "/counts" || url.pathname === "/")) {
      const rawIds = url.searchParams.get("ids") || "";
      const ids = rawIds
        .split(",")
        .map((s) => s.trim())
        .filter(isValidId)
        .slice(0, 100);

      const counts = {};
      await Promise.all(
        ids.map(async (id) => {
          const val = await env.HAHA_KV.get("haha:" + id);
          counts[id] = Math.max(0, Number(val || 0));
        })
      );

      return jsonResponse({ counts });
    }

    if (request.method === "POST" && url.pathname === "/toggle") {
      let body;
      try {
        body = await request.json();
      } catch (_) {
        return jsonResponse({ error: "Invalid JSON" }, 400);
      }

      const id = body && body.id;
      const delta = body && body.delta;
      if (!isValidId(id) || (delta !== 1 && delta !== -1)) {
        return jsonResponse({ error: "Invalid id or delta" }, 400);
      }

      const key = "haha:" + id;
      const current = Math.max(0, Number((await env.HAHA_KV.get(key)) || 0));
      const next = Math.max(0, current + delta);
      await env.HAHA_KV.put(key, String(next));

      return jsonResponse({ id, count: next });
    }

    return jsonResponse({ error: "Not found" }, 404);
  }
};
