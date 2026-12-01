#!/usr/bin/env node
/* ---------------------------------------------------------------------------
   A LOCAL PREVIEW SERVER, NOTHING MORE.

   Serves a folder of GEAR pages the way a static host does: "/" is
   index.html, "/governance" is governance.html, and a missing page is the
   site's own 404.html. It listens on 127.0.0.1 only, sends nothing anywhere,
   and is not meant to face the internet.

     node tools/serve.mjs                       apps/web on port 8080
     node tools/serve.mjs dist/<deployment>     a built community copy
     PORT=9000 node tools/serve.mjs             another port
--------------------------------------------------------------------------- */
import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { join, extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(process.argv[2] || join(fileURLToPath(new URL("..", import.meta.url)), "apps", "web"));
const PORT = Number(process.env.PORT || 8080);
const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json", ".svg": "image/svg+xml",
  ".jpg": "image/jpeg", ".png": "image/png", ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml", ".ico": "image/x-icon",
};

if (!existsSync(join(ROOT, "index.html"))) {
  console.error(`serve: ${ROOT} has no index.html`);
  process.exit(1);
}

const isFile = (f) => existsSync(f) && statSync(f).isFile();

createServer((req, res) => {
  let p;
  try { p = decodeURIComponent((req.url || "/").split("?")[0].split("#")[0]); }
  catch { res.writeHead(400); return res.end("bad request"); }
  if (p.endsWith("/")) p += "index.html";
  let f = resolve(ROOT, "." + p);
  if (f !== ROOT && !f.startsWith(ROOT + sep)) { res.writeHead(403); return res.end("forbidden"); }
  if (!isFile(f) && isFile(f + ".html")) f += ".html";
  let status = 200;
  if (!isFile(f)) { status = 404; f = join(ROOT, "404.html"); }
  if (!isFile(f)) { res.writeHead(404); return res.end("not found"); }
  res.writeHead(status, { "Content-Type": MIME[extname(f)] || "application/octet-stream" });
  res.end(readFileSync(f));
}).listen(PORT, "127.0.0.1", () => {
  console.log(`serve: ${ROOT} at http://127.0.0.1:${PORT}/ (Ctrl+C to stop)`);
});
