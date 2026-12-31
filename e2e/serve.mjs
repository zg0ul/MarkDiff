// Serves the built site for the browser tests, and for `npm start` on a host that doesn't use the Dockerfile. Python's http.server drops connections when Chrome opens several.
import { readFile, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";

const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".woff2": "font/woff2" };
// The production policy, so a test fails if it blocks something the app needs.
const policy = /Content-Security-Policy "(.+)"/.exec(readFileSync("Caddyfile", "utf8"))[1];

createServer((request, response) => {
  const path = normalize(new URL(request.url, "http://localhost").pathname);
  const file = join("out", path === "/" ? "index.html" : path);
  readFile(file, (error, data) => {
    response.writeHead(error ? 404 : 200, { "content-type": types[extname(file)] ?? "application/octet-stream", "content-security-policy": policy });
    response.end(data);
  });
}).listen(Number(process.env.PORT ?? 4398), process.env.HOST ?? "127.0.0.1");
