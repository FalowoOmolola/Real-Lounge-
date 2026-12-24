# Real Obafunso Lounge

The public menu and admin dashboard use Firebase directly. Firebase Authentication handles admin sign-in, and Cloud Firestore stores menu items in the `menuItems` collection. No separate Node API or service-account key is needed to run or deploy the website.

## Firebase setup

1. In Firebase Authentication, enable Email/Password and create the admin user.
2. In Cloud Firestore, publish the rules in `firestore.rules`. Anyone can read the menu; only the configured admin email can add, update, or delete menu items.
3. In the app's environment settings, add the values from the Firebase web app config:
   - `REACT_APP_FIREBASE_API_KEY`
   - `REACT_APP_FIREBASE_AUTH_DOMAIN`
   - `REACT_APP_FIREBASE_PROJECT_ID`
   - `REACT_APP_FIREBASE_APP_ID`
   - `REACT_APP_FIREBASE_ADMIN_EMAIL` (the admin user's email)
4. In Vercel, add these for the Production environment and redeploy. These are browser Firebase settings; do not add a service-account key.

For local development, copy `.env.example` to `.env`, fill in the Firebase web app values, then run `npm start`.

## Firestore menu documents

Each document in `menuItems` needs `name` (string), `price` (number), and `category` (one of `alcoholic-beverages`, `beers`, `soft-drinks`, `bitters-spirits`, `hot-beverages`, or `other`). The app listens for Firestore changes, so menu edits appear on the public page automatically.
