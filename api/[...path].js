const { randomUUID } = require("node:crypto");
const { getFirebaseAuth, getMenuCollection, readMenu } = require("../server/firestore");

const menuCategories = new Set([
  "alcoholic-beverages",
  "beers",
  "soft-drinks",
  "bitters-spirits",
  "hot-beverages",
  "other",
]);

function send(response, status, payload) {
  return response.status(status).json(payload);
}

function validateProduct(product) {
  if (!product || typeof product !== "object" || Array.isArray(product)) return "Product must be an object";
  if (typeof product.name !== "string" || !product.name.trim()) return "Name is required";
  if (product.price === undefined || product.price === null || product.price === "") return "Price is required";
  if (!Number.isFinite(Number(product.price)) || Number(product.price) < 0) return "Price must be a non-negative number";
  if (product.category !== undefined && !menuCategories.has(product.category)) return "Category is not supported";
  return null;
}

async function requireAdmin(request, response) {
  const adminEmail = process.env.FIREBASE_ADMIN_EMAIL?.trim().toLowerCase();
  if (!adminEmail) {
    send(response, 503, { error: "Set FIREBASE_ADMIN_EMAIL in Vercel project settings to enable admin access." });
    return false;
  }

  const tokenMatch = (request.headers.authorization || "").match(/^Bearer\s+(.+)$/i);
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
    if (error.message.includes("service-account") || error.message.includes("FIREBASE_PROJECT_ID") || error.message.includes("FIREBASE_SERVICE_ACCOUNT_JSON")) {
      send(response, 503, { error: error.message });
      return false;
    }
    send(response, 401, { error: "Your Firebase sign-in expired. Sign in again." });
    return false;
  }
}

module.exports = async function menuApi(request, response) {
  if (request.method === "OPTIONS") return response.status(204).end();

  const pathname = new URL(request.url, "http://localhost").pathname.replace(/^\/api/, "");
  const itemMatch = pathname.match(/^\/products\/menu\/([^/]+)$/);

  try {
    if (pathname === "/health" && request.method === "GET") {
      return send(response, 200, { status: "ok" });
    }
    if (pathname === "/products/menu" && request.method === "GET") {
      return send(response, 200, { data: await readMenu() });
    }
    if (pathname === "/products/menu" && request.method === "POST") {
      if (!await requireAdmin(request, response)) return;
      const issue = validateProduct(request.body);
      if (issue) return send(response, 400, { error: issue });
      const id = randomUUID();
      const created = { id, name: request.body.name.trim(), price: Number(request.body.price), category: request.body.category || "other" };
      await getMenuCollection().doc(id).set({ name: created.name, price: created.price, category: created.category });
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
      const issue = validateProduct(request.body);
      if (issue) return send(response, 400, { error: issue });
      const updated = { id, name: request.body.name.trim(), price: Number(request.body.price), category: request.body.category || "other" };
      await productRef.set({ name: updated.name, price: updated.price, category: updated.category });
      return send(response, 200, { data: updated });
    }
    return send(response, 404, { error: "Route not found" });
  } catch (error) {
    console.error("Menu API request failed:", error);
    const status = error.message.includes("service-account") || error.message.includes("FIREBASE_PROJECT_ID") || error.message.includes("FIREBASE_SERVICE_ACCOUNT_JSON")
      ? 503
      : 500;
    return send(response, status, { error: error.message });
  }
};
