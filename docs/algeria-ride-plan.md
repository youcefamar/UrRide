# UrRide • Algeria ride plan

**Phase 1 implemented · Device check pending · 14 December 2026**

The first milestone is a rider booking a trip in Algeria, seeing one fare in Algerian dinars, completing a simulated ride and paying the driver in cash. Ship one phase at a time. Review its acceptance checks before starting the next.

## Decisions and assumptions

| Confirmed direction | Proposed starting point for review |
| --- | --- |
| Cash only. Remove Stripe, card checkout and dollar displays. | Pay the driver at drop-off. The driver confirms cash received. |
| Price the ride in DZD. | Quote a fixed whole-dinar fare before booking. Exclude travel to pickup. |
| English is the default. French and Arabic are available. | Save the selection on the device in Profile, with a language picker before sign-in. |
| Target Algeria. | Begin with simulated drivers and test routes in one city. Confirm the pilot city before field testing. |

## Baseline before Phase 1

- [Route calculation](../lib/map.ts) adds driver approach time to passenger travel time, then multiplies total minutes by 0.5. Different drivers can produce different prices for the same ride.
- [Booking](../app/%28root%29/book-ride.tsx) and [Payment](../components/Payment.tsx) rely on Stripe. The client submits a price multiplied by 100 and marks the ride paid. [Ride history](../components/RideCard.tsx) divides by 100.
- [Ride creation](../app/%28api%29/ride/create+api.ts) checks the Clerk session but accepts fare and payment status from the phone. The [local database](../db/init.sql) has no explicit currency or ride lifecycle field.
- Driver positions are simulated. [Place search](../components/GoogleTextInput.tsx) requests English results. Screen text is embedded in components.

## Proposed fare for development

These are editable test values, not a researched Algerian tariff. Confirm rates against sample trips before any public use.

| Parameter | Trial value |
| --- | ---: |
| Base | 100 DZD |
| Passenger route distance | 30 DZD/km |
| Estimated passenger travel time | 5 DZD/min |
| Minimum | 200 DZD |
| Cash rounding | Nearest 10 DZD, ties upward |

~~~text
raw = 100 + 30 × (route_metres / 1000) + 5 × (route_seconds / 60)
fare_dzd = max(200, 10 × round(raw / 10))
~~~

Calculate once using the full route distance and duration. Round only the final amount. The driver's approach changes the pickup ETA only. No surge, waiting fee or cancellation fee in the pilot.

| Passenger trip | Raw | Rider sees |
| --- | ---: | ---: |
| 1 km, 5 min | 155 | 200 DZD |
| 5 km, 15 min | 325 | 330 DZD |
| 12 km, 25 min | 585 | 590 DZD |

If routing fails, show a retry action and disable booking. Never use the minimum as a fallback for missing data.

## Implementation phases

### 1. Replace Stripe with cash booking and DZD

**Goal** — A rider can book with no card, Stripe credentials or payment sheet. Deliver the following tasks together so the first working build has consistent money units.

- [x] Add a server-side pricing function with versioned rates. Fetch route metres and seconds from the directions service. Keep pickup ETA separate. Return a short-lived quote tied to the signed-in rider and route.
- [x] Add a migration for existing Docker volumes and update fresh installs. Store new amounts as integer `fare_dzd`, with `payment_method = cash`, `payment_status = due` and `ride_status = requested`. Retain the original quote and route data.
- [x] Preserve legacy rows. Do not relabel previous cents as dinars. Show “Previous fare unavailable” for unconverted history and exclude it from DZD totals. Test migration twice on a copy before using real data.
- [x] Replace checkout with **Confirm ride** and “Pay the driver 330 DZD in cash at drop-off” using the quoted amount. Submit the quote ID, selected driver and a unique booking request ID. Validate ownership, expiry and driver availability on the server. Prevent duplicate bookings on retry. Ignore client claims about price or payment status.
- [x] Use one DZD formatter in driver cards, booking, history and later receipts. Remove dollar icons, symbols, USD labels and cents conversions. Check the bundled images and onboarding copy too.
- [x] Remove StripeProvider, PaymentSheet, both Stripe routes, both Stripe packages, unused imports, environment examples and obsolete setup instructions/screenshots. Update the lockfile. Leave actual account and hosted credential deletion outside this code change.
- [x] Put new interface strings in an English dictionary ready for Phase 2.

- [x] Add repeatable local seed data. Run `npm run db:seed` for three additional drivers and three sample trips under a separate fictional rider.

**Checked** — TypeScript, both Expo Go bundles, signed test sessions, simulated directions and isolated PostgreSQL integration tests passed. Repeated migrations preserved legacy data and simultaneous submissions created one cash-due ride.

**Device check pending** — Use an authenticated phone and live directions to confirm the complete flow.

**Pass when** the same example trip shows 330 DZD for every driver, on confirmation and after reloading history. Two taps create one ride, still due. An expired quote requires a new confirmation. Missing routes cannot be booked. Both native builds work without Stripe configuration.

### 2. Localize the rider experience

- [x] Add English, Français and العربية. Default to English on first launch and fall back to English for missing translations. Keep language and night mode independent.
- [x] Translate onboarding, sign-in, Profile, search, rides, booking, alerts, errors and empty states. Include every later feature in all three languages when it ships.
- [x] Support Arabic right-to-left layout, directional icons and readable mixed-script addresses, phone numbers and fares. Keep geographic map orientation unchanged. Test whether a reload is required when switching direction.
- [x] Request place results in the selected language and restrict destinations to Algeria. Validate supported pickup and drop-off areas on the server. Support +213 phone display and local date, time and DZD formatting.
- [x] Add new and returning passenger demos for local testing. Both use the same Algiers trip and keep rides in memory.

**Web verification** — A production-mode preview with simulated passengers reached cash confirmation at 375 and 1280 pixels in Arabic, French and English. Each showed 330 DZD. Switching from Arabic to French in night mode updated direction immediately. Both preferences survived a reload. The server returned the saved language and direction. Exiting the new-rider demo and opening the returning rider restored the correct history and kept Arabic selected.

**Tests** — TypeScript, `npm run test:locale`, `npm run test:rides` and `npm run test:cash` passed. The database test used local PostgreSQL and mocked Places and directions responses.

**Device check pending** — Verify native text input, map labels, preferences after a cold start and live Places results on an authenticated phone. The [service boundary](algeria-boundary.md) is approximate near borders and the coast.

**Pass when** the same ride can be booked in all three languages with identical pricing. Restarting preserves language and appearance. Arabic layouts and longer French labels fit small screens.

### 3. Track ride status and cancellation

- [x] Implement server-controlled transitions from requested → accepted → arriving → arrived → in progress → completed. Allow cancellation before pickup and show the reason. Handle no driver available and request timeouts.
- [x] Keep ride status separate from cash collection. Cancelled rides have no cash due. Completion alone does not mark cash collected.
- [x] Add a development-only driver simulator to advance a ride. Resume the active trip on restart or reconnect. Prevent a second active booking.

**Implementation** — Home shows the active ride and its locked fare. The local simulator advances one stage per tap. Unanswered requests expire after two minutes. PostgreSQL applies timeouts and driver unavailability on the next ride API call. The app refreshes every six seconds during an active ride and after a failed refresh. Cancellation is allowed through arrival, up to the point where the trip starts.

**Checked** — The production-mode web preview covered the Arabic, French and English flows at 375 and 1280 pixels. A returning rider booked, restored an accepted ride after reload, cancelled, booked again and completed a trip with cash still due. Local PostgreSQL tests covered concurrent attempts, retries, timeouts, an offline driver, ownership, skipped stages, production restrictions and cancellation after pickup.

**Device check pending** — Verify a cold start and reconnect on the iPhone. Driver movement belongs to Phase 4. Phase 6 adds the driver integration.

**Pass when** a simulated ride can finish or cancel, survives an app restart and rejects invalid transitions or changes by another rider.

### 4. Show the approaching driver and trip progress

- [x] Animate the simulated driver along the road route. Show the vehicle, plate, pickup countdown, arrival and trip progress. Clearly identify simulated data.
- [x] Handle stale positions, offline periods and location permission denial. Keep a manual pickup option. Stop location updates after completion or cancellation.

**Implementation** — The simulator follows the selected driver's route to pickup and then the passenger route to drop-off. A 12× clock drives the vehicle marker, countdown and trip percentage. It pauses for the rider to start the trip. A missing route, a failed refresh or a sample over 18 seconds old hides the car. [Local test steps and route attribution](repository-setup.md#follow-a-simulated-driver).

**Checked** — The production-mode preview covered marker movement, offline recovery, reload and completion at 375 and 1280 pixels in Arabic, French and English. The full Arabic demo ran through timed arrival and drop-off. PostgreSQL integration tests verified selection of pickup and passenger routes and removal of tracking data from the completed ride response.

**Device check pending** — Test native map rendering, permission denial, manual pickup and reconnect on a physical iPhone with live service credentials.

**Pass when** the rider can follow one driver from acceptance to drop-off, reconnect without duplicate markers and see an honest unavailable state when tracking stops.

### 5. Finish cash collection, receipts and ratings

- [x] At drop-off show the locked DZD total. Record collection once, with the confirming driver and timestamp. Use the simulated driver for development only. Keep uncollected trips visibly due.
- [x] Refresh Home and ride history automatically. Add a receipt with route, date, driver, fare and cash status. Allow one rider rating per completed trip.

**Implementation** — A completed ride shows the locked DZD total and remains due until confirmation. The local simulator records the assigned driver and first collection time. A rider can submit one rating from one to five stars before or after collection. Each demo stores up to five recent receipts locally. See [testing instructions](repository-setup.md#confirm-cash-and-rate-a-ride).

**Checked** — TypeScript, ride API, localization and Docker PostgreSQL tests passed. Tests covered simultaneous confirmations and ratings, rejected changes by other riders, cancelled rides and disabled production simulation. The production-mode web preview restored a paid receipt and its rating in Arabic, French and English at 375 and 1280 pixels and in Arabic night mode at 360 pixels. iOS, Android and web release exports passed.

**Device check pending** — Verify the receipt on a physical iPhone. Production cash confirmation requires the authenticated driver flow in Phase 6.

**Pass when** a completed ride stays due until cash is confirmed, repeated confirmation is harmless and a cancelled ride never shows a paid receipt.

### 6. Prepare a real driver pilot in Tlemcen

[Driver onboarding, sample routes and field checks](tlemcen-pilot.md)

- [x] Replace simulated actions with authenticated driver accounts, availability, assignment, location updates and driver-only cash confirmation. Prevent two drivers from accepting the same request.
- [x] Add trip-specific messaging and foreground arrival notifications. Limit access to the matched rider and driver. Remove simulator controls from release builds.
- [ ] Validate pricing with local drivers on short, medium and long routes in the chosen city. Test on physical iOS and Android devices in both themes, all three languages and poor connectivity.

**Checked** — TypeScript, ride and localization tests, Docker PostgreSQL integration and production exports for iOS, Android and web passed. A production-mode web fixture showed the driver dashboard, chat and cash history at 375 and 1280 pixels in Arabic, French and English. GPS sharing and arrival alerts run in the foreground. Real-device testing and fare comparisons remain open.

**Pass when** two separate devices can complete a cash ride with matching fares and history, without simulated data or card services.

## Pilot decisions

Tlemcen is the first test city. Keep sample rates pending local checks. Lock the price at booking. Only the assigned driver can confirm cash collection.

For each phase, run TypeScript, `npm run test:rides`, the new phase-specific tests and both native bundle checks. Report what passed, what still needs a device test and any decision needed before advancing.
