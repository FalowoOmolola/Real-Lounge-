require("./load-env");
const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const { getFirebaseAuth, getMenuCollection, readMenu } = require("./firestore");

const port = Number(process.env.PORT || 4000);
const buildDirectory = path.join(__dirname, "..", "build");
const menuCategories = new Set([
  "alcoholic-beverages",
  "beers",
  "soft-drinks",
  "bitters-spirits",
  "hot-beverages",
  "other",
]);
const contentTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
};
async function requireAdmin(request, response) {
  const adminEmail = process.env.FIREBASE_ADMIN_EMAIL?.trim().toLowerCase();
  if (!adminEmail) {
    send(response, 503, { error: "Set FIREBASE_ADMIN_EMAIL in .env to enable admin access." });
    return false;
  }
  const authorization = request.headers.authorization || "";
  const tokenMatch = authorization.match(/^Bearer\s+(.+)$/i);
  if (!tokenMatch) {
    send(response, 401, { error: "Firebase sign-in required." });
    return false;
  }
  try {
    const token = await getFirebaseAuth().verifyIdToken(tokenMatch[1], true);
    if (token.email?.trim().toLowerCase() !== adminEmail) {
      send(response, 403, { error: "This Firebase account is not allowed to manage the menu." });
      return false;
    }
    return true;
  } catch (error) {
    if (error.message.includes("service-account file not found") || error.message.includes("FIREBASE_PROJECT_ID")) {
      send(response, 503, { error: error.message });
      return false;
    }
    send(response, 401, { error: "Your Firebase sign-in expired. Sign in again." });
    return false;
  }
}

function send(response, status, payload) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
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
  if (product.category !== undefined && !menuCategories.has(product.category)) return "Category is not supported";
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
    if (url.pathname === "/products/menu" && request.method === "GET") {
      return send(response, 200, { data: await readMenu() });
    }
    if (url.pathname === "/products/menu" && request.method === "POST") {
      if (!await requireAdmin(request, response)) return;
      const product = await readBody(request);
      const issue = validateProduct(product);
      if (issue) return send(response, 400, { error: issue });
      const id = randomUUID();
      const created = { ...product, id, name: product.name.trim(), price: Number(product.price) };
      await getMenuCollection().doc(id).set({ name: created.name, price: created.price, category: created.category || "other" });
      return send(response, 201, { data: created });
    }
    if (itemMatch && ["PUT", "DELETE"].includes(request.method)) {
      if (!await requireAdmin(request, response)) return;
      const id = decodeURIComponent(itemMatch[1]);
      const productRef = getMenuCollection().doc(id);
      const productSnapshot = await productRef.get();
      if (!productSnapshot.exists) return send(response, 404, { error: "Menu item not found" });
      if (request.method === "DELETE") {
        await productRef.delete();
        return send(response, 200, { data: { id } });
      }
      const update = await readBody(request);
      const issue = validateProduct(update);
      if (issue) return send(response, 400, { error: issue });
      const updated = { ...productSnapshot.data(), ...update, id, name: update.name.trim(), price: Number(update.price) };
      await productRef.set({ name: updated.name, price: updated.price, category: updated.category || "other" });
      return send(response, 200, { data: updated });
    }
    if (request.method === "GET" && await serveBuiltApp(request, response, url.pathname)) return;
    return send(response, 404, { error: "Route not found" });
  } catch (error) {
    console.error(error);
    const status = error.message.includes("valid JSON") || error.message.includes("too large")
      ? 400
      : error.message.includes("service-account file not found") || error.message.includes("FIREBASE_PROJECT_ID")
        ? 503
        : 500;
    return send(response, status, { error: error.message });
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
