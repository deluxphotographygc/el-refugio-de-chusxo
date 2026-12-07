const GRAPH = "https://graph.facebook.com/v27.0";
const ALLOWED_ORIGIN = "https://elrefugiodechusxo.com";

function cors(origin) {
  const allowed = origin === ALLOWED_ORIGIN || origin === "https://www.elrefugiodechusxo.com";
  return {
    ...(allowed ? { "Access-Control-Allow-Origin": origin } : {}),
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin",
    "Cache-Control": "public, max-age=300"
  };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") || "";
    const headers = cors(origin);

    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    if (request.method !== "GET" || url.pathname !== "/api/instagram") {
      return Response.json({ error: "Not found" }, { status: 404, headers });
    }
    if (!env.IG_ACCESS_TOKEN) {
      return Response.json({ error: "Falta configurar IG_ACCESS_TOKEN en Cloudflare" }, { status: 503, headers });
    }

    try {
      const accountRes = await fetch(`${GRAPH}/me/assigned_instagram_accounts?fields=id,username&limit=10`, {
        headers: { Authorization: `Bearer ${env.IG_ACCESS_TOKEN}` }
      });
      const accountData = await accountRes.json();
      if (!accountRes.ok || !accountData.data?.length) {
        return Response.json({ error: "Meta no ha devuelto una cuenta de Instagram asignada", details: accountData.error?.message || null }, { status: 502, headers });
      }

      const account = accountData.data.find(a => a.username?.toLowerCase() === "elrefugiodechusxo") || accountData.data[0];
      const mediaUrl = new URL(`${GRAPH}/${account.id}/media`);
      mediaUrl.searchParams.set("fields", "id,caption,media_type,media_url,permalink,thumbnail_url,timestamp");
      mediaUrl.searchParams.set("limit", "9");

      const mediaRes = await fetch(mediaUrl, {
        headers: { Authorization: `Bearer ${env.IG_ACCESS_TOKEN}` }
      });
      const mediaData = await mediaRes.json();
      if (!mediaRes.ok) {
        return Response.json({ error: "Meta no ha permitido consultar las publicaciones", details: mediaData.error?.message || null }, { status: 502, headers });
      }

      const posts = (mediaData.data || []).map(post => ({
        id: post.id,
        caption: post.caption || "",
        type: post.media_type,
        image: post.media_type === "VIDEO" ? (post.thumbnail_url || post.media_url) : post.media_url,
        url: post.permalink,
        timestamp: post.timestamp
      })).filter(post => post.image && post.url);

      return Response.json({ username: account.username || "elrefugiodechusxo", posts }, { headers });
    } catch (error) {
      return Response.json({ error: "Error conectando con Instagram", details: error.message }, { status: 500, headers });
    }
  }
};