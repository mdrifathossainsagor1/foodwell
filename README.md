# Foodwell Restaurant Platform

Multi-restaurant ordering and POS application with separate restaurant-owner and platform-admin workspaces.

## Run locally

Requires Node.js 20.19+ or 22.12+.

1. Copy `.env.example` to `.env` and set a private random `SESSION_SECRET`.
2. Start the API and web app:

   ```powershell
   npm run dev
   ```

3. Open `http://127.0.0.1:5173/#/admin` and create the first platform administrator. Setup closes after the first account is created. Sign in at the same address thereafter; password changes are available in the admin Security page. For CLI setup instead, set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env` and run `npm run admin:create`.

Create monthly plans before approving restaurant accounts. Restaurant owners use the regular `/` sign-in and signup page.

The local database is stored at `server/data/restaurant-pos.sqlite`; uploaded image files are stored under `server/uploads/`. Both locations are ignored by Git.

## Workflows

- Restaurant owners sign up with an email and password, receive a private management workspace, and maintain their restaurant profile, product menu, and order history.
- Platform admins set per-plan maximum product counts and Bangladesh-local daily store-view quotas; `0` means unlimited. Owners can see their current quotas, and product limits are enforced by the API.
- Menu photos and restaurant logos are uploaded from a device. JPEG, PNG, and WebP files up to 5 MB are accepted; remote image URLs are not used.
- Each restaurant gets a public URL at `/store/{slug}` and a branded downloadable QR card. Owners choose pickup-only or pickup-and-delivery; public checkout offers only the enabled options.
- Public store visits are counted per Bangladesh-local day, with live visitors estimated from active browser tabs in the last minute. The daily view cap comes from the restaurant's subscription plan; stores at their cap reject new visits until Bangladesh midnight.
- Online and POS orders share a zero-based serial sequence per restaurant and Bangladesh-local day. Serials restart at `0` daily and appear on customer confirmations, POS confirmations, order lists, and reports.
- Customers can create or sign into a restaurant-specific account using their name, phone number, and private 6–12 digit PIN. Their account shows order status and the number of active orders ahead across devices. Owners can block online ordering for a customer and record a reason.
- Owners can optionally require manual prepayment for online orders and provide transfer instructions or a payment QR. Customers submit a transaction reference and image proof; owners must verify payment before confirming or preparing the order. The app does not process payments automatically.
- Platform admins create BDT monthly plans and manually review subscription requests, approve or extend subscriptions, suspend stores, and inspect restaurant and order details. The platform-admin panel is entered at `/#/admin`; it has no link on the restaurant sign-in page.
- Restaurant owners and platform admins can view date-filtered reports with revenue, unpaid amounts, order status and channel breakdowns, item sales, restaurant performance, and paginated order-level details.
- A public restaurant store and counter POS orders are enabled only while the restaurant has an active subscription.
- The site can be installed from its **Install app** button on supported browsers. On iPhone, use Safari's Share menu and choose **Add to Home Screen**. Installation requires HTTPS in production; localhost is also treated as secure for development.

## Production notes

Set `NODE_ENV=production` and a strong `SESSION_SECRET`, run `npm run build`, then start the combined API/static server with `npm start` behind HTTPS. Keep the SQLite database, `UPLOAD_DIR`, and the separate private `PAYMENT_PROOF_DIR` on persistent storage and back them up. This setup runs as one application instance; use a shared database and object storage before deploying multiple server instances.

Subscription approval and customer prepayment verification are manual in this version. No payment gateway credentials or automatic payment processing are included.

## Checks

```powershell
npm run build
npm run lint
```
