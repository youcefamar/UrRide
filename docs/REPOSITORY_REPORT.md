# UrRide repository report

**Start with [Does UrRide solve a real problem?](problem-statement.md)** Then read the [prioritized engineering review](roadmap.md) and [first AI feature proposal](ai-assistant.md). This report traces the current code. The linked design documents also describe proposed changes and how to test them.

| Topic | Reading guide |
|---|---|
| Product and users | [Requirements](requirements.md) · [Use cases](use-cases.md) · [Clients and roles](clients.md) · [Business rules](business-rules.md) |
| System design | [Architecture](architecture.md) · [API design](api-design.md) · [Database schema](database-schema.md) · [Repository setup](repository-setup.md) |
| The ride journey | [Drivers and offers](restaurants-and-menus.md) · [Bookings and payments](orders.md) · [Ride lifecycle](order-lifecycle.md) · [Dispatch and pickup](deliveries.md) |

UrRide is a rider-facing mobile app. A rider can create an account, choose a pickup and destination, compare driver quotes, and open Stripe checkout. The intended result is a paid booking in PostgreSQL that appears in ride history. **The implemented workflow ends at booking.** The repository contains no driver app, dispatch service, driver acceptance step, or pickup-to-drop-off tracking. A booking confirmation means the app recorded a reservation. It does not establish that a driver received it.

This report describes commit `04f3904` on `main`. It traces the checked-in source and installed router runtime. TypeScript passed with `--noEmit`. Jest discovered zero tests. A device booking, hosted API, live database, and payment were outside the verification performed here.

## 1. How the system fits together

The project puts two runtimes in one Expo Router tree. Screens and components execute on the rider’s device. Files ending in `+api.ts` execute on an API server. Sharing the repository makes the flow easy to trace, but a mobile build still needs a reachable server for SQL and payment operations. The app also calls Clerk, Google, Geoapify, and Stripe’s native SDK directly for their respective parts of the experience.

```mermaid
flowchart LR
    R[Rider] --> A[Expo / React Native app]
    A <--> Z[Zustand booking state]
    A <--> C[Clerk identity and sessions]
    A --> L[Device location and geocoding]
    A --> G[Google Places and Directions]
    A --> M[Geoapify history thumbnails]
    A --> S[Stripe PaymentSheet]
    A -->|Relative HTTP requests| API[Expo Router API handlers]
    API -->|Parameterized SQL| DB[(Neon PostgreSQL)]
    API -->|Customer and PaymentIntent operations| P[Stripe]
    S --> P
```

| Who owns the data? | What lives there | How another part uses it |
|---|---|---|
| Clerk | Account, verified email, session, profile | Home and Profile read the Clerk user. Checkout and history use the Clerk user ID. Expo SecureStore backs the session token cache. |
| Zustand on the device | Pickup, destination, quoted drivers, selected driver ID | Successive booking screens read the same in-memory draft. A fresh process loses it. |
| Neon PostgreSQL | Application user records, driver profiles, ride records | API handlers insert and query rows. History joins rides to driver profiles in SQL. |
| Stripe | Customer, payment method, PaymentIntent and its status | PaymentSheet collects payment details. Server routes create and confirm the intent. The ride insert contains no Stripe intent ID. |
| Google and Geoapify | Place details, route durations, route drawing, static map imagery | The client uses these services while searching, quoting, or displaying ride history. |

## 2. A ride from launch to history

1. **Launch and sign in.** Expo Router enters through `app/_layout.tsx`, which loads Jakarta fonts, manages the splash screen and mounts Clerk. The index sends an existing session to Home and a signed-out rider to Welcome. Onboarding leads to sign-up. Email registration creates a Clerk account, verifies an emailed code, posts the name, email and Clerk ID to the user API, then activates the session. Password sign-in activates a Clerk session directly. Google OAuth activates its session and also posts the application user when Clerk reports a new sign-up. The two systems can therefore get out of sync if user creation fails partway through. [Entry point](../app/index.tsx) · [Email verification](../app/(auth)/sign-up.tsx) · [OAuth and token cache](../lib/auth.ts)
2. **Get a pickup and destination.** Home requests foreground location permission, reads the device position once, reverse-geocodes it and stores the coordinates and display address. Selecting a Google Places result saves the destination and opens Find Ride. The rider can replace either endpoint there. “Find Now” requires both addresses. [Home](../app/(root)/(tabs)/home.tsx) · [Place selection](../components/GoogleTextInput.tsx) · [Find Ride](../app/(root)/find-ride.tsx)
3. **Build the driver list.** The map requests all driver profiles from Neon. For each profile, the client generates a random latitude and longitude offset within roughly ±0.005 degrees of the pickup. Driver names, seats, images and ratings come from database records. Marker positions are simulated and can change when maps remount. A shared ride layout mounts a map above the booking controls. [Driver query](../app/(api)/driver+api.ts) · [Map component](../components/Map.tsx) · [Ride layout](../components/RideLayout.tsx)
4. **Calculate quotes and choose a driver.** With both endpoints available, the client requests Google Directions for each driver-to-pickup leg and pickup-to-destination leg. It adds their durations, converts seconds to minutes, then multiplies by **$0.50 per minute**. The resulting records go into the driver store. Confirm Ride lists them and saves the ID the rider selects. Book Ride looks up that ID and shows the quote, seats, rating and addresses. Its “Pickup Time” label displays the combined duration of both legs. [Quote calculation](../lib/map.ts) · [Driver selection](../app/(root)/confirm-ride.tsx) · [Booking summary](../app/(root)/book-ride.tsx)
5. **Pay and record the booking.** “Confirm Ride” opens the native Stripe PaymentSheet. Its confirmation callback calls the create endpoint, which finds or creates a Stripe customer by email and creates a USD PaymentIntent and ephemeral key. The callback then calls the pay endpoint to attach the selected method and confirm the intent. On receiving a client secret in the result, the client posts the ride with payment status `paid`, then returns the secret to PaymentSheet. Once the sheet returns without an error, the success modal appears. “Back Home” clears the destination and driver selection. [Payment orchestration](../components/Payment.tsx) · [Create intent](../app/(api)/(stripe)/create+api.ts) · [Confirm intent](../app/(api)/(stripe)/pay+api.ts)
6. **Read the booking back.** Home and Rides both request history using the Clerk ID. The intended SQL response contains trips ordered newest first, with nested driver details. Home takes the first five after downloading the list. Rides renders the full list. Both offer pull-to-refresh. Each card formats the stored fare as dollars and requests a Geoapify thumbnail centered on the destination. The route parameter issue in section 5 affects both screens. [Rides tab](../app/(root)/(tabs)/rides.tsx) · [Ride card](../components/RideCard.tsx)

**Worked example.** A four-minute drive to the rider plus a 16½-minute trip gives 20½ minutes and a displayed quote of $10.25. The checkout code calculates `parseInt("10.25") * 100`, yielding 1,000 cents. The server uses the same conversion and the ride insert stores 1,000. History would show $10.00. The same trip illustrates two distinct issues: the rider sees the full journey labeled as pickup time, and the displayed quote differs from the payment amount.

## 3. API and database reference

These are the literal request paths used by the client. Parenthesized names are Expo Router groups. A deployed base URL and route resolution are separate concerns from the handler filenames. [Fetch helper](../lib/fetch.ts) · [Router configuration](../app.json)

| Client request | Inputs | Server operation and result |
|---|---|---|
| `POST /(api)/user` | Name, email, Clerk ID | Looks up the Clerk ID, returns the existing user (200) or inserts and returns a user (201). |
| `GET /(api)/driver` | None | Returns all rows from `drivers` under `data`. There is no location or availability filter. |
| `POST /(api)/(stripe)/create` | Name, email, quoted amount | Looks up or creates the customer, then returns the customer ID, ephemeral key and PaymentIntent. |
| `POST /(api)/(stripe)/pay` | Method ID, intent ID, customer ID | Attaches the method and confirms the intent. Returns the Stripe result. |
| `POST /(api)/ride/create` | Both addresses and coordinate pairs, time, fare, payment status, driver ID, user ID | Checks that required values are present, inserts one ride and returns it (201). |
| `GET /(api)/ride/<id>` | Clerk user ID in the path | Intended to return a rider’s joined history. Here `id` identifies the rider, not a single ride. |

**How the records link.** The mobile app writes Clerk’s ID into `users.clerk_id` during registration and independently into `rides.user_id` at checkout. History filters directly on `rides.user_id` without querying `users`. It joins `rides.driver_id = drivers.id`, so a ride needs a matching driver row to appear in that result. Driver names and seats come from the current driver row. Addresses, coordinates, estimated minutes, fare in cents and payment status come from the booking row. These relationships follow the queries. The repository does not supply baseline DDL to establish which constraints the deployed database enforces. [User write](../app/(api)/user+api.ts) · [Ride write](../app/(api)/ride/create+api.ts) · [History query](../app/(api)/ride/%5Bid%5D+api.ts)

**What the migration does.** `npm run migrate` alters an existing `rides` table with columns for ratings, cancellation, Google ETA, actual pickup time and fraud review. It also creates `demand_forecasts`, keyed by zone and forecast hour. The repository contains no bootstrap migration or driver seed for the three core tables. An empty database therefore cannot support the booking flow using this command alone. The app’s booking insert leaves the research columns unused. [Migration](../scripts/migrate.js)

## 4. Where to look when changing the app

| Area | Responsibility |
|---|---|
| `app/(auth)/` | Welcome, sign-up, email-code verification and sign-in. |
| `app/(root)/(tabs)/` | Home, ride history, read-only Clerk profile, and a Chat placeholder. Home also handles sign-out. |
| `app/(root)/` | The three booking screens. Their stack sits alongside the tabs. |
| `app/(api)/` | All six server endpoints. SQL and Stripe operations live directly in their handlers. |
| `components/` | Map and bottom-sheet layout, Places input, driver and ride cards, payment and OAuth controls, shared buttons and fields. |
| `store/index.ts` | Two Zustand stores. One holds locations. The other holds quoted drivers and the selected ID. |
| `lib/` and `types/` | Network requests, authentication helpers, map and fare calculations, formatting, and TypeScript data shapes. `useFetch` handles loading, errors, response unwrapping and manual refetch. |
| `assets/`, `constants/`, styling config | Local fonts, icons, illustrations, screenshots, onboarding content, and NativeWind/Tailwind styles. Screenshots document UI appearance at the time they were captured. |
| `scripts/`, `docs/` | Schema extension, Expo starter reset utility, feature notes, historical bug list and AI research plans. The reset command moves the application aside and creates a starter app. |

For a first code walkthrough, follow **Home → Find Ride → Map → Confirm Ride → Book Ride → Payment → ride/create**. Keep the [two stores](../store/index.ts) open alongside those files. They explain how one screen’s selection becomes the next screen’s input even though the router passes no booking object.

## 5. Findings that affect real use

| Area | What the code shows | Practical effect |
|---|---|---|
| History routing | The installed Expo server builds a flat parameter object and calls `routeHandler(request, params)`. The history handler destructures `{ params }` from its second argument, then checks `params?.id`. | With this runtime the handler returns 400 before the SQL query. Home and Rides can show a load error even when a paid row exists. |
| Server authorization | Clerk controls the client session and landing redirect. The handlers contain no caller verification or ownership check. User identity, fare and payment status are accepted as request data. | The server cannot establish that the caller owns a history request or that a submitted paid booking represents a verified charge. |
| Payment consistency | Stripe confirmation and ride insertion are separate operations coordinated by the device. The callback checks for a client secret rather than a final succeeded status. The insert has no intent reference or idempotency key, and the repo has no webhook reconciliation. | A network failure between steps can leave a charge without a booking. Retrying can create duplicate work. A stored “paid” label is insufficient for reconciliation. |
| Quote consistency | Checkout drops fractional dollars. Each map mount can generate new driver positions and recalculate prices. | The driver ID can stay selected while the estimate changes between screens, and the amount charged can differ from the displayed amount. |
| Maps and scaling | For N drivers, a quote pass issues 2N duration requests, repeating the common pickup-to-destination leg N times. The visible route is drawn separately. Missing route durations default to zero. | Ten drivers trigger twenty duration lookups per pass. Quota usage grows with the whole driver table, and missing directions can produce an artificially low quote. |
| Location handling | Permission denial leaves Home without a GPS pickup. Several map checks treat valid zero coordinates as missing. | The map can stay on its loading indicator. Manual pickup selection in Find Ride provides another input path. |
| History size | Both screens request an unpaginated list. Home limits only what it displays. | Home downloads the rider’s entire history to show five cards. |
| Product scope | Driver selection is manual, Chat is a placeholder, Profile fields are read-only, and the source contains no offline booking queue or active-trip state transitions. | A driver rating on a card is existing profile data. The app has no rider workflow to rate a completed trip, send a message, or follow a moving driver. |

The highest-value checks before using this with real riders are whether a signed-in user can read only their own bookings, whether a verified Stripe payment produces exactly one ride at the displayed price, and whether a native build reaches the intended API host. A successful type check cannot establish any of those properties.

## 6. Running and deploying this checkout

The manifest specifies Expo SDK 51, React Native 0.74.5, React 18.2, Expo Router 3.5, TypeScript, Zustand and NativeWind. The lockfile records the dependency resolution. [Package scripts and versions](../package.json)

1. Install the locked dependencies with `npm ci`. For a fresh checkout, create a local `.env` based on `.env.example`.
2. Configure the external services below. For ride discovery, the target PostgreSQL database needs the core tables and driver rows. Run the additive migration only against the intended database if the research schema is needed.
3. Start Metro with `npm start`. The repository also defines `npm run android`, `npm run ios` and `npm run web`. Use a compatible device or emulator for the native map and Stripe flow.
4. For deployment, provide an API server reachable from the device. Expo web output is set to `server`, and EAS defines development, preview and production build profiles. The configured router origin is `https://uber.com/`. The fetch helper passes relative paths straight to `fetch`, and the example’s `EXPO_PUBLIC_SERVER_URL` is never read by the application. Setting that variable alone does not direct native requests to your backend. [Expo config](../app.json) · [EAS profiles](../eas.json)

| Configuration name | Where it is used |
|---|---|
| `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY` | Root Clerk provider. Launch explicitly fails if this is missing. |
| `EXPO_PUBLIC_GOOGLE_API_KEY` | Client Places search, Directions duration calls and route drawing. |
| `EXPO_PUBLIC_GEOAPIFY_API_KEY` | Destination thumbnails on history cards. |
| `EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Native Stripe provider on the booking screen. |
| `STRIPE_SECRET_KEY` | Server-side Stripe handlers. |
| `DATABASE_URL` | Neon SQL handlers and migration script. |
| `EXPO_PUBLIC_SERVER_URL` | Listed in the template, currently unused. |

## 7. How to interpret the existing documentation

The README and screenshots introduce the experience. For implementation details, use the route handlers and components as the reference. For example, database access uses PostgreSQL through Neon, the visible social sign-in flow uses Google, and the fare formula uses time. The historical fix plan includes issues already addressed, such as non-success HTTP responses now throwing in `fetchAPI`.

The AI documents propose fare prediction, conversational booking, destination suggestions, surge forecasting, anomaly detection, matching, cancellation prediction, ETA correction, driver positioning and fraud detection. The migration prepares storage for some of these ideas. The checkout contains no running model, training pipeline, prediction endpoint or scheduled forecasting worker. Current pricing and driver selection follow the ordinary application code described above. [Feature guide](URRIDE_FEATURES.md) · [AI proposals](ai-ideas.md) · [Research guide](AI_RESEARCH_GUIDE.md) · [Historical fix plan](project-fix-plan.md)
