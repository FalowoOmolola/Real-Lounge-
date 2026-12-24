# Real Obafunso Lounge

React menu site with a small Node.js API and a password-protected admin dashboard. Menu items are stored in `server/data/menu.json`.

The React startup code is in `src/main.js`. `src/index.js` is the small entry shim required by Create React App.

## Run locally

1. Copy `.env.example` to `.env` and replace the sample `ADMIN_PASSWORD` with a private password.
2. Run `npm start`.
3. Open the public menu at `http://localhost:3000` or the dashboard at `http://localhost:3000/admin`.

The API runs at `http://localhost:4000`. Its root and `/health` routes report status. The public menu API is `GET /products/menu`.

## Admin dashboard

The dashboard supports searching, adding, editing, and deleting menu products. Writes require an admin login; menu reads remain public. Changes are saved to `server/data/menu.json` and the public menu refreshes automatically within 10 seconds or when its tab regains focus.

The starter menu contains example prices. Replace them with the lounge's actual prices before publishing.

## API routes

- `GET /products/menu` lists products.
- `POST /products/menu` adds a product with `name`, `price`, and optional `category` (admin login required).
- `PUT /products/menu/:id` updates a product (admin login required).
- `DELETE /products/menu/:id` removes a product (admin login required).
- `GET /health` checks API status.

Valid category IDs: `alcoholic-beverages`, `beers`, `soft-drinks`, `bitters-spirits`, `hot-beverages`, and `other`.

`.env` is local configuration and is ignored by Git. The API is local to this project and is not hosted publicly.
