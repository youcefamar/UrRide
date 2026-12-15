# Development setup

Use Node 24, Docker Desktop and Expo Go for SDK 58. Run `npm ci` for a fresh install. Copy missing variables from [.env.example](../.env.example) into your untracked .env. Keep existing credentials private.

- EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY enables authentication.
- EXPO_PUBLIC_GOOGLE_API_KEY enables Places and directions. Set GOOGLE_PLACES_KEY for server-side place search and GOOGLE_DIRECTIONS_KEY for fare routing. Both fall back to the existing Google key.
- EXPO_PUBLIC_GEOAPIFY_API_KEY enables ride history thumbnails.
- Keep DATABASE_URL server-side. For Docker set `DATABASE_URL=postgresql://uber:localdev@127.0.0.1:5433/uber` in .env.local.

~~~sh
npm run db:up
npm run db:seed
npm run iphone
~~~

Use `npm run android` for the emulator. The API runs on the Expo host. The local seed adds three fictional drivers and three sample rides owned by dev_seed_algiers. They are isolated from signed-in riders. Repeating the seed does not duplicate records.

## Language and passenger demos

English is the default. Choose Français or العربية on the welcome screen, on the sign-in and registration forms or in Profile. Language and night mode are saved separately. On web, a language cookie sets the document language and reading direction on the next server render.

After starting Expo in development, sign out if needed and choose **New rider** for empty history or **Returning rider** for a sample trip. Tap the destination on Home to review a fixed Algiers trip for 330 DZD. Confirming it adds a temporary ride. Use the sign-out icon to leave the demo. Reloading clears demo rides. Neither demo creates a Clerk account or writes to PostgreSQL.

For an isolated local web export only, set EXPO_PUBLIC_PASSENGER_PREVIEW=1 during export to include the demo selector. Leave it unset for releases. The preview uses simulated booking data. Web maps use an OpenStreetMap embed and native maps use the device map component. Provider labels can differ from the app language.

## Cash booking checks

~~~sh
npx tsc --noEmit
npm run test:locale
npm run test:rides
npm run test:cash
~~~

The last command requires local Docker PostgreSQL and creates a disposable test schema. It uses simulated directions and identities. The API tests cover real signature verification with a test key.

On a phone, choose two addresses and compare two drivers. The fare should match and pickup estimates can differ. Confirm once and refresh history. Expect one requested ride with cash due. To check expiration, wait five minutes on a new quote before confirming. Request a fresh quote and review the fare again.

The migration retains old fare_price values without converting them. Only fare_dzd is displayed for new rides. Run migrations before switching any existing environment to the new API.
