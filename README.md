# Real Obafunso Lounge

React menu site with a Node.js API, Firebase Authentication for the admin dashboard, and Cloud Firestore menu storage in collection `menuItems`.

## Firebase setup

1. In the Firebase project `real-lounge`, create a Cloud Firestore database.
2. Enable Email/Password under Firebase Authentication and add the admin user matching `FIREBASE_ADMIN_EMAIL` in Authentication → Users. The app has no public sign-up form.
3. Register a Firebase web app and copy its API key, auth domain, and app ID from Project settings → Your apps.
4. Create a service account key for the server and save it locally as `server/firebase-service-account.json`. Never commit or share this file.
5. Copy `.env.example` to `.env`, then put your web app config values in the `REACT_APP_FIREBASE_*` entries. Set `GOOGLE_APPLICATION_CREDENTIALS=server/firebase-service-account.json`.
6. Set the Firestore Rules to the deny-all rules in `firestore.rules`. The server's Admin SDK bypasses client rules; browser access should stay denied.
7. Run `npm run migrate:menu` to copy starter items from `server/data/menu.json` into Firestore. Existing documents are skipped, so rerunning the migration won’t overwrite menu edits.
8. Run `npm start`. Open the public menu at `http://localhost:3000` and admin dashboard at `http://localhost:3000/admin`.

The browser uses Firebase Authentication for the admin sign-in and sends Firebase ID tokens to the API. The API verifies the token and permits writes only for `FIREBASE_ADMIN_EMAIL`. The Admin SDK service-account credential stays on the server. Public menu reads remain available without admin sign-in.

## Deploying to Vercel

The project includes a Vercel serverless API at `/api/*`; the public menu reads Firestore through this function. In Vercel, open Project Settings → Environment Variables and add these values for Production (and Preview if needed):

- `REACT_APP_FIREBASE_API_KEY`
- `REACT_APP_FIREBASE_AUTH_DOMAIN`
- `REACT_APP_FIREBASE_PROJECT_ID`
- `REACT_APP_FIREBASE_APP_ID`
- `REACT_APP_FIREBASE_ADMIN_EMAIL`
- `FIREBASE_ADMIN_EMAIL`
- `FIREBASE_PROJECT_ID`
- `FIREBASE_SERVICE_ACCOUNT_JSON` (the full contents of the service-account JSON file; keep this server-only and never use a `REACT_APP_` prefix)

Save the variables and redeploy so the React build receives its `REACT_APP_*` values. The service-account JSON is used only by the API function.

## API routes

- `GET /products/menu` lists Firestore menu items.
- `POST /products/menu` adds a product with `name`, `price`, and optional `category` (Firebase admin sign-in required).
- `PUT /products/menu/:id` updates a product (Firebase admin sign-in required).
- `DELETE /products/menu/:id` removes a product (Firebase admin sign-in required).
- `GET /health` checks API status.

Valid category IDs: `alcoholic-beverages`, `beers`, `soft-drinks`, `bitters-spirits`, `hot-beverages`, and `other`.

`.env` and `server/firebase-service-account*.json` are ignored by Git. Menu reads refresh automatically within 10 seconds or when the public menu tab regains focus.
