# Repository setup and verification

This checkout uses Expo SDK 51, React Native 0.74.5, Expo Router 3.5 and TypeScript. Use Node.js and npm with the committed lockfile. The [manifest](../package.json) defines the scripts and [EAS](../eas.json) has development, preview and production profiles.

## Prepare a development environment

1. Run `npm ci` in the repository root for a fresh dependency installation. This command recreates `node_modules`.
2. Create a local `.env` from [the example](../.env.example) if needed. Preserve any existing local configuration. Use a development database, synthetic driver profiles and Stripe test credentials.
3. Check that `users`, `drivers` and `rides` already exist. The repository lacks a baseline provisioning script. `npm run migrate` extends existing tables and creates a forecast table. It cannot bootstrap the core database. See [schema notes](database-schema.md).
4. Confirm the API host before sending credentials or rider data. [app.json](../app.json) sets the router origin to `https://uber.com/` in two places. [lib/fetch.ts](../lib/fetch.ts) uses relative URLs. The template’s `EXPO_PUBLIC_SERVER_URL` is unused. Configure a development host you control and verify the actual request destination from a device.
5. Start Metro with `npm start`. The repository also defines `npm run android`, `npm run ios` and `npm run web`. Use a compatible native build to check maps, OAuth callbacks and Stripe. The configured deep-link scheme is `urride`.

| Setting | Purpose |
|---|---|
| `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY` | Clerk initialization. The root layout throws if it is missing. |
| `EXPO_PUBLIC_GOOGLE_API_KEY` | Places search, route drawing and duration requests. |
| `EXPO_PUBLIC_GEOAPIFY_API_KEY` | Destination thumbnails in history. |
| `EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY` | PaymentSheet provider. |
| `DATABASE_URL` | Server and migration access to PostgreSQL. |
| `STRIPE_SECRET_KEY` | Stripe server operations. |

The public values are available to the app. Keep database credentials, payment secrets and any future model credentials on the server. The `reset-project` script moves the app directory and creates a starter, so it is unsuitable for ordinary setup.

## Verify a change

```sh
npx tsc --noEmit
npm run lint
npx jest --listTests --runInBand
```

At commit `04f3904`, TypeScript passed and Jest discovered zero tests. Listing tests checks discovery only. For manual verification, run the [two-account checkout scenario](use-cases.md) on a test deployment. Record the build, resolved host, test amounts and observed outcomes without logging credentials or exact addresses. The review did not exercise a live payment or a device build.
