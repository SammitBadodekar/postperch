export default {
  async fetch(request, env) {
    if (!env.UPLOAD_KEY || request.headers.get("Authorization") !== "Bearer " + env.UPLOAD_KEY)
      return new Response(null, { status: 403 });
    const digest = request.headers.get("X-SHA256");
    if (request.method !== "PUT" || !request.body || !/^[a-f0-9]{64}$/.test(digest ?? ""))
      return new Response(null, { status: 400 });
    const key = "daily/" + new Date().toISOString().slice(0,10) + ".dump.gz";
    const existing = await env.BACKUPS.head(key);
    if (existing) return new Response(null, { status: 409 });
    const saved = await env.BACKUPS.put(key, request.body, {
      sha256: digest, onlyIf: { etagDoesNotMatch: "*" }
    });
    return new Response(null, { status: saved ? 201 : 409 });
  }
};
