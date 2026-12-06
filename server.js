// Serveur de La Cuisine : sert les pages et enregistre les recettes
// (recipes.json) et leurs photos (images/restaurant/recettes/perso).
// Lancement : node server.js  →  http://localhost:5180
import http from "node:http";
import { createHash, randomBytes } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL(".", import.meta.url));
const PORT = Number(process.env.PORT) || 5180;
const RECIPES_FILE = join(ROOT, "recipes.json");
const RECIPE_PHOTOS_DIR = "images/restaurant/recettes/perso";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon",
};

// Les écritures passent l'une après l'autre
let writeQueue = Promise.resolve();

// ── Utilitaires ───────────────────────────────────────────────────────
function sendJson(res, status, data) {
  res.writeHead(status, { "Content-Type": MIME[".json"], "Cache-Control": "no-store" });
  res.end(JSON.stringify(data));
}

// Écrit dans un fichier temporaire puis le met à la place de l'ancien d'un seul
// coup : une coupure pendant l'écriture laisse l'ancien fichier intact.
let tmpSeq = 0;
async function writeSafe(file, data, encoding) {
  const tmp = `${file}.${process.pid}-${++tmpSeq}.tmp`;
  await writeFile(tmp, data, encoding);
  await rename(tmp, file);
}

async function readBody(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  return JSON.parse(Buffer.concat(chunks).toString("utf8") || "null");
}

// ── Les recettes (recipes.json) ─────────────────────────────
const RECIPE_COURSES = ["aperos", "entrees", "plats", "desserts"];

async function readRecipes() {
  try {
    const data = JSON.parse(await readFile(RECIPES_FILE, "utf8"));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function cleanRecipes(list) {
  if (!Array.isArray(list)) throw new Error("Format de recettes invalide");
  const text = (v, max) => String(v ?? "").trim().slice(0, max);
  const lines = (v, max) => (Array.isArray(v) ? v : []).map((l) => text(l, 500)).filter(Boolean).slice(0, max);
  return list.map((r) => ({
    id: text(r.id, 40),
    title: text(r.title, 200) || "Sans titre",
    course: RECIPE_COURSES.includes(r.course) ? r.course : "plats",
    time: Number(r.time) > 0 ? Math.round(Number(r.time)) : null, // minutes
    servings: Number(r.servings) > 0 ? Math.round(Number(r.servings)) : null,
    ingredients: lines(r.ingredients, 80),
    steps: lines(r.steps, 60),
    link: /^https?:\/\//.test(r.link) ? text(r.link, 500) : "",
    // Adresse web, ou photo copiée dans images/restaurant/
    photo: /^(https?:\/\/|images\/restaurant\/[\w\-/]+\.jpg$)/.test(r.photo) ? text(r.photo, 500) : "",
    added: Number(r.added) || Date.now(),
  }));
}

// Une recette à la fois : deux personnes peuvent enregistrer en même temps
// sans que l'une efface ce que l'autre vient d'ajouter.
function changeRecipes(change) {
  const job = writeQueue.then(async () => {
    const recipes = change(await readRecipes());
    await writeSafe(RECIPES_FILE, `${JSON.stringify(recipes, null, 2)}\n`, "utf8");
  });
  writeQueue = job.catch(() => {});
  return job;
}

// ── Copies locales des polices (voir sw.js) ─────────────────────────
const CACHE_DIR = join(ROOT, "cache");
const CACHE_HOSTS = /(^|\.)(dzcdn\.net|ytimg\.com|wikimedia\.org|googleapis\.com|gstatic\.com|lrclib\.net|flagcdn\.com|tmdb\.org|openlibrary\.org|jsdelivr\.net|cdnjs\.cloudflare\.com)$/;
const cacheFetches = new Map(); // même ressource demandée deux fois en même temps : un seul téléchargement

async function handleCache(req, res, url) {
  let target;
  try { target = new URL(url.searchParams.get("u") || ""); } catch { return sendJson(res, 400, { error: "Adresse invalide" }); }
  if (!/^https?:$/.test(target.protocol) || !CACHE_HOSTS.test(target.hostname)) return sendJson(res, 403, { error: "Site non pris en charge" });
  // Google Fonts adapte sa feuille au navigateur : une copie par famille de navigateur
  const ua = req.headers["user-agent"] || "Mozilla/5.0";
  const variant = target.hostname === "fonts.googleapis.com" ? (/Firefox/.test(ua) ? "ff" : /Chrome|Edg/.test(ua) ? "chromium" : "autre") : "";
  const key = createHash("sha1").update(`${variant}|${target.href}`).digest("hex");
  const file = join(CACHE_DIR, key.slice(0, 2), key);
  const send = (type, body) => {
    res.writeHead(200, { "Content-Type": type, "Content-Length": body.length, "Cache-Control": "max-age=31536000", "Access-Control-Allow-Origin": "*" });
    res.end(body);
  };
  try {
    const [meta, body] = await Promise.all([readFile(`${file}.json`, "utf8"), readFile(file)]);
    return send(JSON.parse(meta).type, body);
  } catch {}
  if (!cacheFetches.has(key)) {
    cacheFetches.set(key, (async () => {
      const r = await fetch(target, { headers: { "User-Agent": ua, Accept: req.headers.accept || "*/*" }, signal: AbortSignal.timeout(20000) });
      if (!r.ok) return { status: r.status };
      const body = Buffer.from(await r.arrayBuffer());
      const type = r.headers.get("content-type") || "application/octet-stream";
      await mkdir(join(CACHE_DIR, key.slice(0, 2)), { recursive: true });
      await writeFile(file, body);
      await writeFile(`${file}.json`, JSON.stringify({ url: target.href, type }));
      return { type, body };
    })().finally(() => cacheFetches.delete(key)));
  }
  try {
    const got = await cacheFetches.get(key);
    if (got.body) return send(got.type, got.body);
    return sendJson(res, got.status, { error: "Introuvable" });
  } catch {
    return sendJson(res, 504, { error: "Hors ligne et pas encore en cache" });
  }
}

// ── Routes API ────────────────────────────────────────────────────────
async function handleApi(req, res, url) {
  if (req.method === "GET" && url.pathname === "/api/cache") return handleCache(req, res, url);

  if (req.method === "GET" && url.pathname === "/api/recipes") {
    return sendJson(res, 200, { recipes: await readRecipes() });
  }
  // Photo choisie sur l'ordinateur (déjà réduite en JPEG par la page)
  if (req.method === "POST" && url.pathname === "/api/recipe-photos") {
    const m = String((await readBody(req))?.image || "").match(/^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/);
    const data = m ? Buffer.from(m[1], "base64") : null;
    if (!data || data.length > 5e6 || data[0] !== 0xff || data[1] !== 0xd8) return sendJson(res, 400, { error: "Image invalide" });
    const photo = `${RECIPE_PHOTOS_DIR}/${Date.now().toString(36)}-${randomBytes(4).toString("hex")}.jpg`;
    await mkdir(join(ROOT, RECIPE_PHOTOS_DIR), { recursive: true });
    await writeSafe(join(ROOT, photo), data);
    return sendJson(res, 200, { photo });
  }
  const recipeMatch = url.pathname.match(/^\/api\/recipes\/([\w-]+)$/);
  if (recipeMatch && req.method === "PUT") {
    const [recipe] = cleanRecipes([{ ...(await readBody(req))?.recipe, id: recipeMatch[1] }]);
    await changeRecipes((list) => {
      const i = list.findIndex((r) => r.id === recipe.id);
      if (i < 0) list.push(recipe);
      else list[i] = recipe;
      return list;
    });
    return sendJson(res, 200, { recipe });
  }
  if (recipeMatch && req.method === "DELETE") {
    await changeRecipes((list) => list.filter((r) => r.id !== recipeMatch[1]));
    return sendJson(res, 200, { ok: true });
  }

  sendJson(res, 404, { error: "Route inconnue" });
}

// ── Fichiers statiques ────────────────────────────────────────────────
async function serveStatic(res, pathname) {
  const rel = normalize(decodeURIComponent(pathname === "/" ? "/index.html" : pathname)).replace(/^([\\/])+/, "");
  if (rel.startsWith("..")) { res.writeHead(403); return res.end(); }
  try {
    const data = await readFile(join(ROOT, rel));
    res.writeHead(200, {
      "Content-Type": MIME[extname(rel)] || "application/octet-stream",
      "Cache-Control": "no-store",
    });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end("Introuvable");
  }
}

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host}`);
    // une page d'un autre site ne doit pas pouvoir piloter le serveur
    const origin = req.headers.origin;
    if (origin && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
      res.writeHead(403);
      return res.end();
    }
    try {
      if (url.pathname.startsWith("/api/")) await handleApi(req, res, url);
      else await serveStatic(res, url.pathname);
    } catch (err) {
      sendJson(res, 500, { error: err.message || "Erreur serveur" });
    }
  })
  .listen(PORT, "127.0.0.1", () => console.log(`La Cuisine : http://localhost:${PORT}`));
