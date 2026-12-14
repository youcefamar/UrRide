# Development setup

Use Node 24, Docker Desktop and Expo Go for SDK 58. Run `npm ci` for a fresh install. Copy missing variables from [.env.example](../.env.example) into your untracked .env. Keep existing credentials private.

- EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY enables authentication.
- EXPO_PUBLIC_GOOGLE_API_KEY enables Places and directions. GOOGLE_DIRECTIONS_KEY optionally supplies a separate server key for route pricing.
- EXPO_PUBLIC_GEOAPIFY_API_KEY enables ride history thumbnails.
- Keep DATABASE_URL server-side. For Docker set `DATABASE_URL=postgresql://uber:localdev@127.0.0.1:5433/uber` in .env.local.

~~~sh
npm run db:up
npm run db:seed
npm run iphone
~~~

Use `npm run android` for the emulator. The API runs on the Expo host. The local seed adds three fictional drivers and three sample rides owned by dev_seed_algiers. They are isolated from signed-in riders. Repeating the seed does not duplicate records.

## Cash booking checks

~~~sh
npx tsc --noEmit
npm run test:rides
npm run test:cash
~~~

The last command requires local Docker PostgreSQL and creates a disposable test schema. It uses simulated directions and identities. The API tests cover real signature verification with a test key.

On a phone, choose two addresses and compare two drivers. The fare should match and pickup estimates can differ. Confirm once and refresh history. Expect one requested ride with cash due. To check expiration, wait five minutes on a new quote before confirming. Request a fresh quote and review the fare again.

The migration retains old fare_price values without converting them. Only fare_dzd is displayed for new rides. Run migrations before switching any existing environment to the new API.
