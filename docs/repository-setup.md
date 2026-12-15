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

After starting Expo in development, sign out if needed and choose **New rider** for empty history or **Returning rider** for a sample trip. Tap the destination on Home to review a fixed Algiers trip for 330 DZD. Confirming it adds a temporary ride. Use the sign-out icon to leave the demo. Reopen the same demo after a reload to restore its active trip. Each demo keeps its five most recent completed receipts and ratings locally. Cancelled demo history clears on reload. Neither demo creates a Clerk account or writes to PostgreSQL.

For an isolated local web export only, set EXPO_PUBLIC_PASSENGER_PREVIEW=1 during export to include the demo selector. Leave it unset for releases. The preview uses simulated booking data. Web maps use an OpenStreetMap embed and native maps use the device map component. Provider labels can differ from the app language.

## Try ride status and cancellation

1. Run `npm run db:up` to migrate local PostgreSQL and `npm run iphone` to start Expo Go.
2. Confirm a ride. Home shows the current status. Under **Driver simulation**, choose **Next step** to accept within two minutes. Watch the approach, then choose **Start ride** at pickup. The simulator drives to the destination. Payment stays due at drop-off.
3. Reload after acceptance and reopen the same account. A signed-in rider resumes from PostgreSQL. Each demo restores its own active ride and recent receipts.
4. On another trip choose **Cancel ride** and a reason before pickup. The trip appears in history with no cash due. To test an unanswered request, wait two minutes or use **No driver available** for an immediate refusal.

Server-side simulator actions require a development server and a loopback database. The isolated web preview simulates locally. Production riders can cancel their own trip before pickup. No driver dispatch service is connected yet. The server expires unanswered requests on ride API activity. The active view polls every six seconds while focused and checks again on foregrounding.

## Follow a simulated driver

Use a new booking after running the migration. Tracking needs a route and a leg start time. Old bookings may only have fares. The demo replays a fixed Algiers road route from [OSRM](https://project-osrm.org/) using © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) data under [ODbL](https://opendatacommons.org/licenses/odbl/1-0/). Its fictional vehicle, plate, fare and durations are for testing. Signed-in local bookings use the directions geometry captured with the quote.

The simulator runs at 12× speed. Its countdown shows simulated minutes and seconds. Expect 20 seconds for the demo pickup and 75 seconds for the passenger leg. Keep Home open for automatic transitions. Returning to Home recovers elapsed time from the saved leg start. The simulator waits at pickup for **Start ride**. The development buttons let you skip ahead.

To test interruptions, disable connectivity during the approach and reconnect. The car should disappear when offline or stale and then resume with one marker. A sample older than 18 seconds is hidden. Cancellation or completion removes the tracking view. On a signed-in device deny location access, use **Set pickup manually** and select both addresses. Map tiles and live place search require connectivity.

## Confirm cash and rate a ride

Run `npm run db:up` to apply the receipt migration to a local database. Open a completed ride from Home or Rides and tap **View receipt**. The total comes from the original DZD booking. Until the driver confirms collection the amount remains due.

In a demo or with a local development server and loopback database, use **Driver simulation** → **Confirm cash received**. Reopen the receipt from Rides to see the same payment status and confirmation time. The server records the assigned driver's ID and the first collection timestamp. Production rejects simulated cash confirmation. Real driver authentication is scheduled for Phase 6.

Choose one to five stars and tap **Submit rating**. Rating is independent of collection. Each completed ride accepts a single score. Repeating the same submission is safe. A different second score is rejected. Cancelled trips and legacy fares without a DZD amount have no receipt.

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
