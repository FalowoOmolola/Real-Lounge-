require("./load-env");
const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");
const crypto = require("node:crypto");
const { randomUUID } = crypto;

const port = Number(process.env.PORT || 4000);
const dataFile = path.join(__dirname, "data", "menu.json");
const buildDirectory = path.join(__dirname, "..", "build");
const contentTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
};
const adminPassword = process.env.ADMIN_PASSWORD;
const sessions = new Map();
const sessionDurationMs = 12 * 60 * 60 * 1000;

function cookieValue(request, name) {
  const cookies = request.headers.cookie || "";
  const match = cookies.split(";").map((cookie) => cookie.trim()).find((cookie) => cookie.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : "";
}

function isAdmin(request) {
  const token = cookieValue(request, "lounge_admin");
  const expiresAt = sessions.get(token);
  if (!expiresAt) return false;
  if (expiresAt <= Date.now()) {
    sessions.delete(token);
    return false;
  }
  return true;
}

function passwordsMatch(candidate) {
  const expectedHash = crypto.createHash("sha256").update(adminPassword || "").digest();
  const candidateHash = crypto.createHash("sha256").update(candidate).digest();
  return crypto.timingSafeEqual(expectedHash, candidateHash);
}

function requireAdmin(request, response) {
  if (!isAdmin(request)) {
    send(response, 401, { error: "Admin login required" });
    return false;
  }
  return true;
}

async function readMenu() {
  try {
    const content = await fs.readFile(dataFile, "utf8");
    const menu = JSON.parse(content);
    if (!Array.isArray(menu)) throw new Error("Menu data must be an array");
    return menu;
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    await fs.mkdir(path.dirname(dataFile), { recursive: true });
    await fs.writeFile(dataFile, "[]\n", "utf8");
    return [];
  }
}

async function writeMenu(menu) {
  await fs.mkdir(path.dirname(dataFile), { recursive: true });
  const temporaryFile = `${dataFile}.tmp`;
  await fs.writeFile(temporaryFile, `${JSON.stringify(menu, null, 2)}\n`, "utf8");
  await fs.rename(temporaryFile, dataFile);
}

function send(response, status, payload) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  });
  response.end(JSON.stringify(payload));
}

function readBody(request) {
  return new Promise((resolve, reject) => {
    let body = "";
    request.on("data", (chunk) => {
      body += chunk;
      if (body.length > 1_000_000) {
        reject(new Error("Request body is too large"));
        request.destroy();
      }
    });
    request.on("end", () => {
      try {
        resolve(JSON.parse(body || "{}"));
      } catch {
        reject(new Error("Request body must be valid JSON"));
      }
    });
    request.on("error", reject);
  });
}

function validateProduct(product) {
  if (!product || typeof product !== "object" || Array.isArray(product)) return "Product must be an object";
  if (typeof product.name !== "string" || !product.name.trim()) return "Name is required";
  if (product.price === undefined || product.price === null || product.price === "") return "Price is required";
  if (!Number.isFinite(Number(product.price)) || Number(product.price) < 0) return "Price must be a non-negative number";
  return null;
}

async function serveBuiltApp(request, response, pathname) {
  try {
    await fs.access(path.join(buildDirectory, "index.html"));
  } catch {
    return false;
  }

  const requestedPath = decodeURIComponent(pathname).replace(/^\/+/, "");
  const candidate = path.resolve(buildDirectory, requestedPath || "index.html");
  if (candidate !== buildDirectory && !candidate.startsWith(`${buildDirectory}${path.sep}`)) return false;

  let filePath = candidate;
  try {
    const details = await fs.stat(filePath);
    if (details.isDirectory()) filePath = path.join(filePath, "index.html");
    const body = await fs.readFile(filePath);
    response.writeHead(200, { "Content-Type": contentTypes[path.extname(filePath)] || "application/octet-stream" });
    response.end(body);
    return true;
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    const body = await fs.readFile(path.join(buildDirectory, "index.html"));
    response.writeHead(200, { "Content-Type": contentTypes[".html"] });
    response.end(body);
    return true;
  }
}

const server = http.createServer(async (request, response) => {
  if (request.method === "OPTIONS") return send(response, 204, {});
  const url = new URL(request.url, `http://${request.headers.host || "localhost"}`);
  const itemMatch = url.pathname.match(/^\/products\/menu\/([^/]+)$/);

  try {
    if (url.pathname === "/" && request.method === "GET") {
      return send(response, 200, {
        service: "Real Obafunso Lounge menu API",
        status: "ok",
        menu: "/products/menu",
        health: "/health",
        note: "Open the React app at http://localhost:3000 when running npm start.",
      });
    }
    if (url.pathname === "/health" && request.method === "GET") {
      return send(response, 200, { status: "ok" });
    }
    if (url.pathname === "/api/admin/session" && request.method === "GET") {
      return send(response, 200, { configured: Boolean(adminPassword), authenticated: isAdmin(request) });
    }
    if (url.pathname === "/api/admin/login" && request.method === "POST") {
      if (!adminPassword) return send(response, 503, { error: "Admin password is not configured. Add ADMIN_PASSWORD to .env and restart the server." });
      const { password } = await readBody(request);
      if (typeof password !== "string" || !passwordsMatch(password)) return send(response, 401, { error: "That password is not correct." });
      const token = crypto.randomBytes(32).toString("hex");
      sessions.set(token, Date.now() + sessionDurationMs);
      const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
      response.setHeader("Set-Cookie", `lounge_admin=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${sessionDurationMs / 1000}${secure}`);
      return send(response, 200, { authenticated: true });
    }
    if (url.pathname === "/api/admin/logout" && request.method === "POST") {
      sessions.delete(cookieValue(request, "lounge_admin"));
      response.setHeader("Set-Cookie", "lounge_admin=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0");
      return send(response, 200, { authenticated: false });
    }
    if (url.pathname === "/products/menu" && request.method === "GET") {
      return send(response, 200, { data: await readMenu() });
    }
    if (url.pathname === "/products/menu" && request.method === "POST") {
      if (!requireAdmin(request, response)) return;
      const product = await readBody(request);
      const issue = validateProduct(product);
      if (issue) return send(response, 400, { error: issue });
      const menu = await readMenu();
      const created = { ...product, id: product.id || randomUUID(), name: product.name.trim(), price: Number(product.price) };
      menu.push(created);
      await writeMenu(menu);
      return send(response, 201, { data: created });
    }
    if (itemMatch && ["PUT", "DELETE"].includes(request.method)) {
      if (!requireAdmin(request, response)) return;
      const id = decodeURIComponent(itemMatch[1]);
      const menu = await readMenu();
      const index = menu.findIndex((item) => String(item.id) === id);
      if (index < 0) return send(response, 404, { error: "Menu item not found" });
      if (request.method === "DELETE") {
        menu.splice(index, 1);
        await writeMenu(menu);
        return send(response, 200, { data: { id } });
      }
      const update = await readBody(request);
      const issue = validateProduct(update);
      if (issue) return send(response, 400, { error: issue });
      menu[index] = { ...menu[index], ...update, id, name: update.name.trim(), price: Number(update.price) };
      await writeMenu(menu);
      return send(response, 200, { data: menu[index] });
    }
    if (request.method === "GET" && await serveBuiltApp(request, response, url.pathname)) return;
    return send(response, 404, { error: "Route not found" });
  } catch (error) {
    console.error(error);
    return send(response, error.message.includes("valid JSON") || error.message.includes("too large") ? 400 : 500, { error: error.message });
  }
});

server.on("error", (error) => {
  if (error.code === "EADDRINUSE") {
    console.error(`Port ${port} is already in use. Stop the other server using this port, or set PORT to another value.`);
    process.exitCode = 1;
    return;
  }
  console.error("Unable to start menu API:", error);
  process.exitCode = 1;
});

server.listen(port, () => console.log(`Menu API listening on http://localhost:${port}`));
