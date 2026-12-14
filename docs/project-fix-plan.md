# 🛠️ Ryde (Uber Clone) — Complete Bug Audit & Fix Plan

> **Goal:** Fix all existing bugs, broken logic, and missing implementations so the codebase is solid and ready for the 10 AI features described in `docs/ai-ideas.md`.
> 
> **Stack:** React Native + Expo Router + Clerk Auth + Neon (PostgreSQL) + Stripe + Zustand + NativeWind  
> **Total bugs found:** 55+ across 30+ files

---

## 📊 Project State Summary

```
Core Screens:           ✅ Exist but have bugs
Auth Flow:              🔴 BROKEN — duplicate function declaration + errors swallowed
API Calls (native):     🔴 ALL LIKELY FAILING — EXPO_PUBLIC_SERVER_URL never prepended
Ride History Endpoint:  🔴 ALWAYS returns 400 — wrong route param destructuring + SQL error
Chat Tab:               ❌ Complete stub — nothing implemented
Payment Flow:           🔴 Stripe callback never called on failure — payment sheet hangs
Driver Rating:          ❌ Hardcoded "4" — live rating never used
Fare Pricing:           ❌ Hardcoded flat rate (time × $0.50)
Driver Matching:        ❌ 100% random placement
sortRides Utility:      🔴 Invalid date math — produces NaN on every comparison
CustomButton:           🔴 textVariant danger/success applies bg-* not text-* (color bug)
GoogleTextInput:        🔴 Profane placeholder text visible to users in production
Security:               🚨 All API keys + DB credentials committed to .env
```

---

## 🔴 CRITICAL BUGS (App-Breaking — Nothing Works Without These)

### BUG-001 — `fetch.ts`: HTTP Error Not Thrown — ALL API Errors Are Silent
**File:** [`lib/fetch.ts`](file:///D:/Projects/uber-clone/lib/fetch.ts#L7)

```ts
// L7 — Error created but NEVER thrown. Every 4xx/5xx silently "succeeds"
new Error(`HTTP error! status: ${response.status}`);
```
**Fix:**
```ts
throw new Error(`HTTP error! status: ${response.status}`);
```

---

### BUG-002 — `.env` + `fetch.ts`: EXPO_PUBLIC_SERVER_URL Never Used — All API Calls Fail in Native
**File:** [`lib/fetch.ts`](file:///D:/Projects/uber-clone/lib/fetch.ts#L5), [`.env`](file:///D:/Projects/uber-clone/.env#L3)

`fetchAPI` and `useFetch` are called with relative paths like `/(api)/driver`. In React Native there is **no base URL** — `fetch("/(api)/driver")` is not a valid URL. The `.env` defines `EXPO_PUBLIC_SERVER_URL=https://uber.com/` but it is **never referenced anywhere in the codebase**. Every single API call from the native app is likely throwing a network error.

**Fix:** Prepend the server URL in `fetchAPI`:
```ts
export const fetchAPI = async (url: string, options?: RequestInit) => {
  const baseUrl = process.env.EXPO_PUBLIC_SERVER_URL ?? "";
  const fullUrl = url.startsWith("http") ? url : `${baseUrl}${url}`;
  const response = await fetch(fullUrl, options);
  if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
  return await response.json();
};
```
> **Note:** `EXPO_PUBLIC_SERVER_URL` must be changed to the actual Expo dev server URL (e.g. `http://192.168.x.x:8081`) or the deployed URL.

---

### BUG-003 — `ride/[id]+api.ts`: Route Param Always `undefined` — Endpoint ALWAYS Returns 400
**File:** [`app/(api)/ride/[id]+api.ts`](file:///D:/Projects/uber-clone/app/(api)/ride/%5Bid%5D+api.ts#L3)

```ts
// L3 — Expo Router passes params as { params: { id } }, NOT { id }
export async function GET(request: Request, { id }: { id: string }) {
  if (!id) return Response.json({ error: "Missing required fields" }, { status: 400 });
  // ↑ id is ALWAYS undefined here → ALWAYS returns 400
```

**Fix:**
```ts
export async function GET(request: Request, { params }: { params: { id: string } }) {
  const { id } = params;
  if (!id) return Response.json({ error: "Missing required fields" }, { status: 400 });
```

---

### BUG-004 — `ride/[id]+api.ts`: SQL Syntax Error — Stray String Literal
**File:** [`app/(api)/ride/[id]+api.ts`](file:///D:/Projects/uber-clone/app/(api)/ride/%5Bid%5D+api.ts#L22)

```sql
-- L22: 'driver', before json_build_object is invalid SQL — DB parse error
'driver', json_build_object(
    'driver_id', drivers.id,
    ...
) AS driver
```

**Fix:** Remove the stray `'driver',` literal — it's not valid SQL:
```sql
json_build_object(
    'driver_id', drivers.id,
    'first_name', drivers.first_name,
    'last_name', drivers.last_name,
    'profile_image_url', drivers.profile_image_url,
    'car_image_url', drivers.car_image_url,
    'car_seats', drivers.car_seats,
    'rating', drivers.rating
) AS driver
```

---

### BUG-005 — `sign-up.tsx`: Duplicate `setVerification` Declaration — OTP Always Crashes
**File:** [`app/(auth)/sign-up.tsx`](file:///D:/Projects/uber-clone/app/(auth)/sign-up.tsx#L201-L203)

```ts
// L201-203 — Module-level stub shadows the useState setter
function setVerification(arg0: any) {
  throw new Error("Function not implemented.");
}
```
**Fix:** Delete lines 201–203 entirely.

---

### BUG-006 — `Payment.tsx`: `intentCreationCallback` Never Called on Failures — Payment Sheet Hangs Forever
**File:** [`components/Payment.tsx`](file:///D:/Projects/uber-clone/components/Payment.tsx#L54-L113)

Stripe requires `intentCreationCallback` to be called in ALL code paths — success AND failure. Currently, if `paymentIntent.client_secret` is falsy, if the pay API fails, or if `result.client_secret` is missing, the callback is **never called**. The Stripe payment sheet hangs with a spinner indefinitely.

**Fix:** Wrap in try/catch and always call `intentCreationCallback`:
```ts
confirmHandler: async (paymentMethod, _, intentCreationCallback) => {
  try {
    const { paymentIntent, customer } = await fetchAPI("/(api)/(stripe)/create", { ... });
    if (!paymentIntent?.client_secret) throw new Error("No client secret");
    
    const { result } = await fetchAPI("/(api)/(stripe)/pay", { ... });
    if (!result?.client_secret) throw new Error("Payment confirmation failed");
    
    intentCreationCallback({ clientSecret: result.client_secret });
  } catch (err) {
    intentCreationCallback({ error: { code: "Failed", message: (err as Error).message } });
  }
}
```

---

### BUG-007 — `GoogleTextInput.tsx`: Profane Placeholder Visible to Users
**File:** [`components/GoogleTextInput.tsx`](file:///D:/Projects/uber-clone/components/GoogleTextInput.tsx#L77)

```ts
// L77 — Shown when initialLocation is not provided (e.g., home screen search bar)
placeholder="Where the f*** you wanna go?"
```
**Fix:** Change to `"Search for a destination"` or `"Where to?"`.

---

### BUG-008 — `CustomButton.tsx`: textVariant danger/success Sets Background Not Text Color
**File:** [`components/CustomButton.tsx`](file:///D:/Projects/uber-clone/components/CustomButton.tsx#L25-L27)

```ts
// L25 — Returns bg-red-100 instead of text-red-100
case "danger": return "bg-red-100";
// L27 — Returns bg-green-100 instead of text-green-100
case "success": return "bg-green-100";
```
Also: `"bg-grey-500"` / `"text-grey-100"` use invalid Tailwind color `grey` — should be `gray`.

**Fix:**
```ts
case "danger": return "text-red-500";
case "success": return "text-green-500";
// Also fix typos:
case "secondary": return "text-gray-100"; // was "text-grey-100"
```

---

### BUG-009 — `lib/utils.ts`: `sortRides` — Invalid Date Construction, All Comparisons Return NaN
**File:** [`lib/utils.ts`](file:///D:/Projects/uber-clone/lib/utils.ts#L5-L11)

```ts
// L5-6 — ride_time is a number (minutes), not a time string. This creates "2024-01-15T45" — INVALID ISO 8601
const dateA = new Date(`${a.created_at}T${a.ride_time}`);
// dateA = Invalid Date → dateB - dateA = NaN → sort order is undefined
```
Also, the function sorts descending (newest first) then immediately `.reverse()`s to ascending — almost certainly unintentional.

**Fix:**
```ts
export const sortRides = (rides: Ride[]): Ride[] => {
  return rides.slice().sort((a, b) =>
    new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
};
```

---

### BUG-010 — `(stripe)/create+api.ts`: No try/catch — Unhandled Rejection on Any Stripe Error
**File:** [`app/(api)/(stripe)/create+api.ts`](file:///D:/Projects/uber-clone/app/(api)/(stripe)/create+api.ts)

The entire function body has no try/catch. Any Stripe SDK error (bad card, network issue) causes an unhandled promise rejection with no HTTP response. The client hangs.

**Fix:** Wrap entire body in `try { ... } catch (error) { return new Response(JSON.stringify({ error: "Payment setup failed" }), { status: 500 }); }`

---

## 🟠 HIGH BUGS (Broken Features)

### BUG-011 — `DriverCard.tsx`: Rating Hardcoded to `"4"`
**File:** [`components/DriverCard.tsx`](file:///D:/Projects/uber-clone/components/DriverCard.tsx#L27)
```tsx
<Text>4</Text>  {/* Should be {item.rating} */}
```

---

### BUG-012 — `types/type.d.ts`: `Driver.driver_id` vs `MarkerData.id` — Driver Selection Always Broken
**File:** [`types/type.d.ts`](file:///D:/Projects/uber-clone/types/type.d.ts#L4-L26)

`Driver` declares `driver_id: number` but `MarkerData` requires `id: number`. In `generateMarkersFromData`, the driver is spread into the marker via `{ ...driver }` — so `id` is never set (only `driver_id` exists). Every `selectedDriver === marker.id` comparison fails — no driver ever appears visually selected.

**Fix:** In `generateMarkersFromData`, map `driver_id → id`:
```ts
return { ...driver, id: driver.driver_id, latitude: ..., longitude: ..., title: ... };
```

---

### BUG-013 — `OAuth.tsx`: Double Alert Shown on `session_exists`
**File:** [`components/OAuth.tsx`](file:///D:/Projects/uber-clone/components/OAuth.tsx#L20)

Alert fires on L16-18, then unconditional second `Alert.alert` fires on L20. User sees two consecutive alerts. L20 should be in an `else` block.

---

### BUG-014 — `book-ride.tsx`: Crash When No Driver Selected — Unsafe Property Access
**File:** [`app/(root)/book-ride.tsx`](file:///D:/Projects/uber-clone/app/(root)/book-ride.tsx#L67)
```tsx
// driverDetails is undefined if selectedDriver is null → TypeError crash
{formatTime(parseInt(`${driverDetails.time}`) || 5)}
```
**Fix:** `{formatTime(parseInt(`${driverDetails?.time ?? 5}`) || 5)}`

---

### BUG-015 — `book-ride.tsx`: Hardcoded Apple Pay Merchant ID + URL Scheme
**File:** [`app/(root)/book-ride.tsx`](file:///D:/Projects/uber-clone/app/(root)/book-ride.tsx#L22-L24)
```tsx
merchantIdentifier="merchant.com.uber"  // Wrong — Apple Pay will fail
urlScheme="myapp"  // Must match app.json's scheme
```

---

### BUG-016 — `Payment.tsx`: Ride Created in DB Before Payment Confirmed (Race Condition)
**File:** [`components/Payment.tsx`](file:///D:/Projects/uber-clone/components/Payment.tsx#L89-L113)

Ride is inserted into DB inside `confirmHandler` (before Stripe finalises), with `payment_status: "paid"`. If Stripe fails after this point, the DB has a fraudulent "paid" ride record.

**Fix:** Move `fetchAPI("/(api)/ride/create")` to run after `presentPaymentSheet()` succeeds (`setSuccess(true)` block).

---

### BUG-017 — `home.tsx`: `address[0]` Crash + `null` Region in Address String
**File:** [`app/(root)/(tabs)/home.tsx`](file:///D:/Projects/uber-clone/app/(root)/(tabs)/home.tsx#L61)
```ts
address: `${address[0].name}, ${address[0].region}`
// If geocoding returns [], address[0] crashes
// If region is null → "Street, null" displayed to user
```
**Fix:**
```ts
const loc = address[0];
const label = [loc?.name, loc?.region, loc?.city].filter(Boolean).join(", ");
setUserLocation({ ..., address: label || "Unknown location" });
```

---

### BUG-018 — `home.tsx`: `user?.id` Undefined — Fires `/(api)/ride/undefined` API Call
**File:** [`app/(root)/(tabs)/home.tsx`](file:///D:/Projects/uber-clone/app/(root)/(tabs)/home.tsx#L41)
```ts
useFetch<Ride[]>(`/(api)/ride/${user?.id}`)
// Before Clerk loads, user is undefined → fetches /(api)/ride/undefined
```
**Fix:** Add a guard: `useFetch<Ride[]>(user?.id ? `/(api)/ride/${user.id}` : null)`

---

### BUG-019 — `map.ts`: No Null-Check on Google Directions Routes — Crash Risk
**File:** [`lib/map.ts`](file:///D:/Projects/uber-clone/lib/map.ts#L102)
```ts
const timeToUser = dataToUser.routes[0].legs[0].duration.value;
// routes can be [] if quota exceeded or no route found → TypeError crash
```
**Fix:** Add guard before access: `if (!dataToUser.routes?.length) throw new Error("No route found");`

---

### BUG-020 — `sign-up.tsx`: Name Not Passed to Clerk — `user.firstName` Always Null
**File:** [`app/(auth)/sign-up.tsx`](file:///D:/Projects/uber-clone/app/(auth)/sign-up.tsx#L35-L38)
```ts
await signUp.create({ emailAddress: form.email, password: form.password });
// firstName/lastName omitted → home screen shows "Welcome 👋" with no name
```
**Fix:** Add `firstName: form.name.split(" ")[0], lastName: form.name.split(" ").slice(1).join(" ")`

---

### BUG-021 — `confirm-ride.tsx`: "Select Ride" Works With No Driver Selected
**File:** [`app/(root)/confirm-ride.tsx`](file:///D:/Projects/uber-clone/app/(root)/confirm-ride.tsx#L73)

Button navigates to `book-ride` even when `selectedDriver` is `null`, causing downstream crashes.

**Fix:** `disabled={!selectedDriver}` on the CustomButton.

---

### BUG-022 — `sign-in.tsx`: All Errors Silently Swallowed
**File:** [`app/(auth)/sign-in.tsx`](file:///D:/Projects/uber-clone/app/(auth)/sign-in.tsx#L37-L41)

Wrong password → `console.error` only. User sees nothing. Fix: Add `Alert.alert()` in both error paths.

---

## 🟡 MEDIUM BUGS (UX / Quality)

### BUG-023 — `(tabs)/_layout.tsx`: `initialRouteName="index"` Points to Non-Existent Tab
**File:** [`app/(root)/(tabs)/_layout.tsx`](file:///D:/Projects/uber-clone/app/(root)/(tabs)/_layout.tsx#L32)

Tabs are `home`, `rides`, `chat`, `profile`. No `index` tab exists — default tab fallback is broken.  
**Fix:** Change to `initialRouteName="home"`.

---

### BUG-024 — `useFetch` Hook: Infinite Re-Render Loop When `options` Is Inline Object
**File:** [`lib/fetch.ts`](file:///D:/Projects/uber-clone/lib/fetch.ts#L33)

`options` in `useCallback` deps creates a new reference every render → `fetchData` recreated → `useEffect` fires → infinite API loop.

**Fix:** Remove `options` from `useCallback` deps array.

---

### BUG-025 — `useFetch`: `result.data` Assumed Present — Silent `undefined` on Error Responses
**File:** [`lib/fetch.ts`](file:///D:/Projects/uber-clone/lib/fetch.ts#L27)
```ts
setData(result.data); // If API returns { error: "..." }, result.data is undefined → silently sets null
```
**Fix:** Check `if (result.error) throw new Error(result.error); setData(result.data);`

---

### BUG-026 — `driver+api.ts`: Raw Error Object Leaked to Client + Wrong Status
**File:** [`app/(api)/driver+api.ts`](file:///D:/Projects/uber-clone/app/(api)/driver+api.ts#L12)
```ts
return Response.json({ error: error }); // Raw DB error + no status 500 → defaults to 200
```
**Fix:** `return Response.json({ error: "Internal Server Error" }, { status: 500 });`

---

### BUG-027 — `user+api.ts`: No Duplicate User Protection
**File:** [`app/(api)/user+api.ts`](file:///D:/Projects/uber-clone/app/(api)/user+api.ts)

Same user can be inserted multiple times (e.g., Google OAuth + email). No `ON CONFLICT` handling.  
**Fix:** `INSERT INTO users (...) VALUES (...) ON CONFLICT (clerk_id) DO NOTHING`

---

### BUG-028 — `map.ts`: Destination Route Fetched N Times in Loop (Performance)
**File:** [`lib/map.ts`](file:///D:/Projects/uber-clone/lib/map.ts#L104-L109)

The `user→destination` route is identical for all drivers but fetched once per marker. 4 drivers = 8 API calls, 8 drivers = 16. **Fix:** Fetch `userToDestination` once outside the `markers.map()` loop.

---

### BUG-029 — `profile.tsx`: User Data Shown via `placeholder` Not `value`
**File:** [`app/(root)/(tabs)/profile.tsx`](file:///D:/Projects/uber-clone/app/(root)/(tabs)/profile.tsx#L30-L62)

All fields use `placeholder={user?.firstName}` — placeholder text is gray and disappears on focus. Should be `value={user?.firstName || ""}`.

---

### BUG-030 — `home.tsx`: `handleSignOut` Not Awaited — Route Changes Before Clerk Signs Out
**File:** [`app/(root)/(tabs)/home.tsx`](file:///D:/Projects/uber-clone/app/(root)/(tabs)/home.tsx#L30-L33)
```ts
const handleSignOut = () => {
  signOut();             // async, not awaited
  router.replace(...);  // fires immediately before signOut resolves
```
**Fix:** `const handleSignOut = async () => { await signOut(); router.replace(...); };`

---

### BUG-031 — `auth.ts`: `signUp.lastName` Can Be Null — Produces "John null" in DB
**File:** [`lib/auth.ts`](file:///D:/Projects/uber-clone/lib/auth.ts#L45-L46)
```ts
name: `${signUp.firstName} ${signUp.lastName}`, // → "John null" for Google users with no last name
```
**Fix:** `name: [signUp.firstName, signUp.lastName].filter(Boolean).join(" ")`

---

### BUG-032 — `auth.ts`: Missing `Content-Type` Header on User API POST
**File:** [`lib/fetch.ts`](file:///D:/Projects/uber-clone/lib/auth.ts#L42-L49)

`fetchAPI("/(api)/user", { method: "POST", body: JSON.stringify({...}) })` — no `Content-Type: application/json` header. Server may fail to parse the body.

---

### BUG-033 — `Map.tsx`: `calculateDriverTimes` Result Not Null-Guarded Before Cast
**File:** [`components/Map.tsx`](file:///D:/Projects/uber-clone/components/Map.tsx#L54-L56)
```ts
setDrivers(driver as MarkerData[]); // calculateDriverTimes can return undefined
```
**Fix:** `if (driver) setDrivers(driver as MarkerData[]);`

---

### BUG-034 — `Map.tsx`: `userLatitude`/`userLongitude` Missing from `useEffect` Deps
**File:** [`components/Map.tsx`](file:///D:/Projects/uber-clone/components/Map.tsx#L58)

Driver times don't recalculate when user's location changes. Missing deps: `userLatitude`, `userLongitude`.

---

### BUG-035 — `welcome.tsx`: Typo in ClassName `"fonr-JakartaSemiBold"`
**File:** [`app/(auth)/welcome.tsx`](file:///D:/Projects/uber-clone/app/(auth)/welcome.tsx#L40)
```
fonr-JakartaSemiBold  ← should be font-JakartaSemiBold
```
NativeWind silently ignores invalid classes. Text renders with default system font.

---

### BUG-036 — `home.tsx`/`rides.tsx`: `error` State Never Rendered — Silent API Failures
Both screens destructure `error` from `useFetch` but never render it. API failures show an empty list with no explanation.

---

### BUG-037 — `GoogleTextInput.tsx`: Null Details Crash on Place Selection
**File:** [`components/GoogleTextInput.tsx`](file:///D:/Projects/uber-clone/components/GoogleTextInput.tsx#L57-L58)
```ts
details?.geometry.location.lat!  // If details is null, ! doesn't rescue — handlePress gets undefined coords
```

---

### BUG-038 — `RideCard.tsx`: `ride.driver` Accessed Without Null Guard
**File:** [`components/RideCard.tsx`](file:///D:/Projects/uber-clone/components/RideCard.tsx#L51)
```ts
{ride.driver.first_name} // Crashes if driver record was deleted (orphaned ride)
```
**Fix:** `{ride.driver?.first_name}`

---

### BUG-039 — `ride/create+api.ts`: Falsy Check Fails for Coordinate `0`
**File:** [`app/(api)/ride/create+api.ts`](file:///D:/Projects/uber-clone/app/(api)/ride/create+api.ts#L20-L37)
```ts
if (!origin_latitude || ...) // 0 (equator/prime meridian) is falsy → valid coordinates rejected
```
**Fix:** Use `=== undefined || === null` checks instead of falsy checks on numeric fields.

---

## 🔵 LOW / POLISH ISSUES

### BUG-040 — `.env`: Real Credentials Committed to Repo
All API keys and DB password are in `.env`. Add `.env` to `.gitignore`, rotate all keys, add `.env.example` with placeholders.

### BUG-041 — `confirm-ride.tsx`: Hardcoded Driver Array (Dead Code)
Lines 8–53: a hardcoded `const drivers` array is declared but shadowed by `useDriverStore`. Dead code, confusing.

### BUG-042 — `RideLayout.tsx`: `h-screen` (Web-Only CSS) Used in React Native
`h-screen` = `100vh`. In React Native this does nothing. Use `flex-1`.

### BUG-043 — `store/index.ts`: No State Persistence or Reset After Ride
No Zustand `persist` middleware. Killing app loses all location state. No `clearLocation` after a completed ride — stale destination pre-fills next search.

### BUG-044 — `sign-in.tsx`: `router.replace('/')` Causes Unnecessary Redirect Hop
Should go directly to `'/(root)/(tabs)/home'`.

### BUG-045 — `find-ride.tsx`: Both Inputs Use `icons.target` — Visually Identical
Fix: "From" = `icons.target`, "To" = `icons.pin`.

### BUG-046 — `find-ride.tsx`: No Validation Before Navigate — Empty Origin/Destination Allowed
"Find Now" can navigate with no locations set.

### BUG-047 — `RideCard.tsx`: `fare_price` Exists in DB + Type But Never Displayed
Add fare price row to the ride card.

### BUG-048 — `auth.ts`: Console Logs Token Key Access (PII)
Remove `console.log` in `getToken`.

### BUG-049 — `sign-up.tsx`: Import Typo `OAut` → `OAuth`
Line 2: `import OAut from "@/components/OAuth"` — typo.

### BUG-050 — `home.tsx` / `rides.tsx`: `keyExtractor` Uses Array Index (Unstable Keys)
Use `item.ride_id` for stable React list keys.

### BUG-051 — `home.tsx`/`rides.tsx`: Duplicate Fetch of Same Ride History
Both screens independently call `/(api)/ride/:userId`. Move to Zustand store or cache.

### BUG-052 — `tailwind.config.js`: Font `JakartaRegular` Not Defined — Silently Falls Back
`font-JakartaRegular` used everywhere but config only defines `Jakarta`. All `*Regular` variant classes silently do nothing.

### BUG-053 — `map.ts` / `Map.tsx`: Google Directions API Key Exposed in Client Network Requests
API key visible in every Directions API call from client. Should be proxied server-side.

### BUG-054 — `index.tsx`: `Home` Component Name Conflicts With Home Tab Component
Root index screen is named `Home` — clashes conceptually with `(tabs)/home.tsx`. Rename to `RootIndex`.

### BUG-055 — `home.tsx`: Dead State `hasPermission` Never Read
`setHasPermission(false)` called but value never used. Remove or wire to a permission denial UI.

---

## 📋 Ordered Fix Task List

### Phase 0 — Critical (Nothing Works Without These) — ~45 min

| # | Task | File |
|---|---|---|
| T-001 | Add `throw` before `new Error()` in `fetchAPI` | `lib/fetch.ts` L7 |
| T-002 | Prepend `EXPO_PUBLIC_SERVER_URL` in `fetchAPI` for native URL resolution | `lib/fetch.ts` |
| T-003 | Fix route param destructuring: `{ params: { id } }` | `ride/[id]+api.ts` L3 |
| T-004 | Fix SQL: remove stray `'driver',` literal | `ride/[id]+api.ts` L22 |
| T-005 | Delete rogue `setVerification` stub (lines 201-203) | `sign-up.tsx` |
| T-006 | Wrap Payment `confirmHandler` in try/catch, always call `intentCreationCallback` | `Payment.tsx` |
| T-007 | Replace profane placeholder text in GoogleTextInput | `GoogleTextInput.tsx` L77 |
| T-008 | Fix `textVariant` danger/success to use `text-*` not `bg-*` | `CustomButton.tsx` L25-27 |
| T-009 | Fix `sortRides` invalid date math | `lib/utils.ts` L5-11 |
| T-010 | Add try/catch to `(stripe)/create+api.ts` | `create+api.ts` |

### Phase 1 — High Priority (Core Features) — ~90 min

| # | Task | File |
|---|---|---|
| T-011 | Fix driver ID mismatch: map `driver_id → id` in `generateMarkersFromData` | `lib/map.ts` |
| T-012 | Fix rating hardcoded `4` → `{item.rating}` | `DriverCard.tsx` L27 |
| T-013 | Fix double Alert in OAuth button | `OAuth.tsx` L20 |
| T-014 | Fix crash on undefined `driverDetails.time` | `book-ride.tsx` L67 |
| T-015 | Fix payment race condition — move ride creation after payment success | `Payment.tsx` |
| T-016 | Fix `address[0]` crash + null region in geocoding | `home.tsx` L61 |
| T-017 | Guard `useFetch` when `user?.id` is undefined | `home.tsx` + `rides.tsx` L41/17 |
| T-018 | Add null-check on Google Directions `routes[0]` | `lib/map.ts` L102 |
| T-019 | Fix `sign-in` errors — show `Alert.alert()` to user | `sign-in.tsx` |
| T-020 | Pass `firstName`/`lastName` to Clerk on sign-up | `sign-up.tsx` L35 |
| T-021 | Disable "Select Ride" until driver selected | `confirm-ride.tsx` L73 |
| T-022 | Fix `initialRouteName` from `"index"` to `"home"` in tab layout | `(tabs)/_layout.tsx` |
| T-023 | Guard `calculateDriverTimes` result before cast | `Map.tsx` L54 |
| T-024 | Add `userLatitude`/`userLongitude` to `useEffect` deps | `Map.tsx` L58 |

### Phase 2 — Medium Priority — ~90 min

| # | Task | File |
|---|---|---|
| T-025 | Fix useFetch infinite loop — remove `options` from `useCallback` deps | `lib/fetch.ts` L33 |
| T-026 | Handle `result.data` undefined (error response shape) in useFetch | `lib/fetch.ts` L27 |
| T-027 | Fix raw error leak + missing 500 status in driver API | `driver+api.ts` L12 |
| T-028 | Add `ON CONFLICT (clerk_id) DO NOTHING` to user insert | `user+api.ts` |
| T-029 | Deduplicate `userToDestination` Directions API call (fetch once outside loop) | `lib/map.ts` |
| T-030 | Use `value` not `placeholder` for profile field data | `profile.tsx` |
| T-031 | Await `signOut()` before routing | `home.tsx` L30 |
| T-032 | Fix `auth.ts` null last name — filter falsy parts | `lib/auth.ts` L45 |
| T-033 | Add `Content-Type` header to user API call in `googleOAuth` | `lib/auth.ts` L42 |
| T-034 | Fix `GoogleTextInput.tsx` null-details crash | `GoogleTextInput.tsx` L57 |
| T-035 | Add null guard on `ride.driver` in RideCard | `RideCard.tsx` L51 |
| T-036 | Fix falsy check on numeric coordinates in ride create API | `ride/create+api.ts` L20 |
| T-037 | Fix `fonr-JakartaSemiBold` typo in welcome.tsx | `welcome.tsx` L40 |
| T-038 | Render `error` state in home + rides screens | `home.tsx` + `rides.tsx` |

### Phase 3 — Low / Polish — ~45 min

| # | Task | File |
|---|---|---|
| T-039 | Rotate all API keys + add `.env` to `.gitignore` + create `.env.example` | `.env` |
| T-040 | Delete hardcoded drivers array (dead code) | `confirm-ride.tsx` L8-53 |
| T-041 | Replace `h-screen` with `flex-1` | `RideLayout.tsx` |
| T-042 | Add Zustand `persist` + `clearLocation` after ride completion | `store/index.ts` |
| T-043 | Change `router.replace('/')` to `'/(root)/(tabs)/home'` | `sign-in.tsx` |
| T-044 | Fix find-ride icons (target → from, pin → to) | `find-ride.tsx` |
| T-045 | Add origin/destination validation before "Find Now" navigates | `find-ride.tsx` |
| T-046 | Show `fare_price` in RideCard | `RideCard.tsx` |
| T-047 | Remove token console.log from auth.ts | `lib/auth.ts` |
| T-048 | Fix import typo `OAut` → `OAuth` | `sign-up.tsx` L2 |
| T-049 | Fix `keyExtractor` to use `ride_id` | `home.tsx` + `rides.tsx` |
| T-050 | Move ride history to Zustand to avoid double-fetch | `store/index.ts` |
| T-051 | Fix tailwind.config.js: add `JakartaRegular`, `JakartaMedium` etc. font classes | `tailwind.config.js` |
| T-052 | Rename root `Home` component to `RootIndex` | `app/index.tsx` |
| T-053 | Remove dead `hasPermission` state | `home.tsx` L35 |
| T-054 | Add pull-to-refresh to rides screen | `rides.tsx` |

### Phase 4 — DB Schema Migrations (Required for AI Features)

```sql
-- Feature 6: Driver rating feedback loop
ALTER TABLE rides ADD COLUMN user_rating_for_driver INTEGER 
  CHECK (user_rating_for_driver BETWEEN 1 AND 5);
ALTER TABLE rides ADD COLUMN user_rating_for_app INTEGER
  CHECK (user_rating_for_app BETWEEN 1 AND 5);

-- Feature 7: Cancellation tracking (training data for classification model)
ALTER TABLE rides ADD COLUMN cancelled_by TEXT 
  CHECK (cancelled_by IN ('driver', 'rider'));
ALTER TABLE rides ADD COLUMN cancellation_reason TEXT;

-- Feature 8: ETA correction training data
ALTER TABLE rides ADD COLUMN google_eta_seconds INTEGER;
ALTER TABLE rides ADD COLUMN actual_pickup_at TIMESTAMP;

-- Feature 10: Fraud scoring
ALTER TABLE rides ADD COLUMN fraud_score NUMERIC(4,3);
ALTER TABLE rides ADD COLUMN fraud_flags TEXT[];
ALTER TABLE rides ADD COLUMN flagged_for_review BOOLEAN DEFAULT FALSE;

-- Feature 4: Demand forecast cache (optional)
CREATE TABLE IF NOT EXISTS demand_forecasts (
  zone_id          TEXT NOT NULL,
  forecast_hour    TIMESTAMP NOT NULL,
  demand_score     NUMERIC NOT NULL,
  surge_multiplier NUMERIC NOT NULL,
  created_at       TIMESTAMP DEFAULT NOW(),
  PRIMARY KEY (zone_id, forecast_hour)
);
```

---

## 🤖 AI Feature Implementation Plan

> All bug fix phases (0–3) must be complete before starting AI work.

| Phase | Feature | From `ai-ideas.md` | Effort | Why Now |
|---|---|---|---|---|
| AI-1 | Smart Destination Suggestions | Feature 3 | Low | Quick win — uses existing ride data, no model needed |
| AI-2 | Fare Prediction Engine | Feature 1 | Medium | Replaces hardcoded `time × $0.50` — core product logic |
| AI-3 | Conversational Ride Copilot | Feature 2 | Medium | Fills completely empty `chat.tsx` — most visible demo |
| AI-4 | Cancellation Prediction | Feature 7 | Medium | Buildable ML, high CV impact — needs Phase 4 schema first |
| AI-5 | ETA Correction Model | Feature 8 | Medium | 2 columns away from training data |
| AI-6+ | Surge, Safety, Driver Matching, Demand, Fraud | Features 4,5,6,9,10 | High | Later — needs data accumulation + infrastructure |

---

## ⏱️ Time Estimate

| Phase | Tasks | Est. |
|---|---|---|
| Phase 0 — Critical | T-001 → T-010 | ~45 min |
| Phase 1 — High | T-011 → T-024 | ~90 min |
| Phase 2 — Medium | T-025 → T-038 | ~90 min |
| Phase 3 — Low/Polish | T-039 → T-054 | ~45 min |
| Phase 4 — Schema | DB migrations | ~30 min |
| **Total Bug Fixes** | **54 tasks** | **~5 hours** |
| AI Phases 1–6 | AI features | ~80 hours+ |

---

## 📁 Files Affected Summary

| File | Bug IDs | Worst Severity |
|---|---|---|
| `lib/fetch.ts` | 001, 002, 024, 025 | 🔴 Critical |
| `app/(api)/ride/[id]+api.ts` | 003, 004 | 🔴 Critical |
| `app/(auth)/sign-up.tsx` | 005, 020, 049 | 🔴 Critical |
| `components/Payment.tsx` | 006, 016 | 🔴 Critical |
| `components/GoogleTextInput.tsx` | 007, 037 | 🔴 Critical |
| `components/CustomButton.tsx` | 008 | 🔴 Critical |
| `lib/utils.ts` | 009 | 🔴 Critical |
| `app/(api)/(stripe)/create+api.ts` | 010 | 🔴 Critical |
| `lib/map.ts` | 019, 028, 053 | 🟠 High |
| `types/type.d.ts` | 012 | 🟠 High |
| `components/OAuth.tsx` | 013 | 🟠 High |
| `app/(root)/book-ride.tsx` | 014, 015 | 🟠 High |
| `app/(root)/(tabs)/home.tsx` | 017, 018, 030, 036, 050, 051, 055 | 🟠 High |
| `app/(auth)/sign-in.tsx` | 022, 044 | 🟠 High |
| `app/(root)/confirm-ride.tsx` | 021, 041 | 🟠 High |
| `app/(root)/(tabs)/_layout.tsx` | 023 | 🟡 Medium |
| `app/(api)/driver+api.ts` | 026 | 🟡 Medium |
| `app/(api)/user+api.ts` | 027 | 🟡 Medium |
| `app/(root)/(tabs)/profile.tsx` | 029 | 🟡 Medium |
| `lib/auth.ts` | 031, 032, 048 | 🟡 Medium |
| `components/Map.tsx` | 033, 034 | 🟡 Medium |
| `app/(api)/ride/create+api.ts` | 039 | 🟡 Medium |
| `app/(auth)/welcome.tsx` | 035 | 🟡 Medium |
| `app/(root)/(tabs)/rides.tsx` | 036, 050, 051 | 🟡 Medium |
| `store/index.ts` | 043 | 🟡 Medium |
| `.env` | 040 | 🔵🔒 Security |
| `components/RideLayout.tsx` | 042 | 🔵 Low |
| `app/(root)/find-ride.tsx` | 045, 046 | 🔵 Low |
| `components/RideCard.tsx` | 047 | 🔵 Low |
| `tailwind.config.js` | 052 | 🔵 Low |
| `app/index.tsx` | 054 | 🔵 Low |

---

*Generated: October 2026 — Full audit combining manual review + automated subagent analysis*
