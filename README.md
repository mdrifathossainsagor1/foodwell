# FoodWell

## Browser and push notifications

The app stores order, review, and subscription notifications in the application database. Signed-in owners, staff, and customers can open the notification bell to view updates and mark them read. The bell also polls while the app is open; browser push notifications can arrive after the app is closed once the user enables them.

Generate one VAPID key pair and keep the private key secret:

```sh
node scripts/generateVapidKeys.js
```

For local development, add the generated `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` values to `.env`. For Cloudflare, configure the same pair as Worker secrets:

```sh
npx wrangler secret put VAPID_PUBLIC_KEY
npx wrangler secret put VAPID_PRIVATE_KEY
```

Set `VAPID_SUBJECT` to a contact URI such as `mailto:notifications@foodwell.website` in `.env` or the Worker environment. Deploy the Worker and apply the notification table migration (`0023_notifications.sql`) before enabling push. Each browser/device must separately allow notifications from the user-initiated **Enable** action in the notification panel. If VAPID keys are not configured, in-app notifications still work while the app is open; background push is unavailable.