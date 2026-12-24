require("./load-env");

const fs = require("node:fs");
const path = require("node:path");
const { applicationDefault, cert, getApps, initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const { getAuth } = require("firebase-admin/auth");

const appName = "real-obafunso-lounge";

function getFirebaseApp() {
  let serviceAccount;
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    try {
      serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
    } catch {
      throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON must contain valid service-account JSON.");
    }
  }

  const projectId = process.env.FIREBASE_PROJECT_ID || serviceAccount?.project_id;
  if (!projectId) {
    throw new Error("Set FIREBASE_PROJECT_ID in .env to connect to Cloud Firestore.");
  }
  const credentialsPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  if (credentialsPath && !fs.existsSync(path.resolve(credentialsPath))) {
    throw new Error(`Firestore service-account file not found. Save the Firebase key to ${credentialsPath}, then restart npm start.`);
  }

  let app = getApps().find((candidate) => candidate.name === appName);
  if (!app) {
    app = initializeApp({
      credential: serviceAccount ? cert(serviceAccount) : applicationDefault(),
      projectId,
    }, appName);
  }

  return app;
}

function getMenuCollection() {
  return getFirestore(getFirebaseApp()).collection("menuItems");
}

function getFirebaseAuth() {
  return getAuth(getFirebaseApp());
}

async function readMenu() {
  const snapshot = await getMenuCollection().get();
  return snapshot.docs
    .map((document) => ({ ...document.data(), id: document.id }))
    .sort((first, second) => first.name.localeCompare(second.name));
}

module.exports = { getFirebaseAuth, getMenuCollection, readMenu };
