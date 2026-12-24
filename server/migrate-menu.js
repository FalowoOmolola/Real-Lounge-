require("./load-env");

const fs = require("node:fs/promises");
const path = require("node:path");
const { getMenuCollection } = require("./firestore");

async function migrateMenu() {
  const menuFile = path.join(__dirname, "data", "menu.json");
  const menu = JSON.parse(await fs.readFile(menuFile, "utf8"));
  const collection = getMenuCollection();
  const existingSnapshot = await collection.get();
  const existingIds = new Set(existingSnapshot.docs.map((document) => document.id));
  const batch = collection.firestore.batch();
  let migrated = 0;

  for (const item of menu) {
    const { id, ...fields } = item;
    if (existingIds.has(String(id))) continue;
    batch.set(collection.doc(String(id)), fields, { merge: true });
    migrated += 1;
  }

  if (migrated) await batch.commit();
  console.log(`Added ${migrated} menu items to Firestore; skipped ${menu.length - migrated} existing items.`);
}

migrateMenu().catch((error) => {
  console.error("Menu migration failed:", error.message);
  process.exitCode = 1;
});
