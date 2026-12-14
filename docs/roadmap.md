# Engineering review and release priorities

**First make one booking trustworthy.** The app already has a useful screen flow and a small number of server handlers. A rewrite would leave the hardest questions unresolved. Who owns the booking? What did the rider agree to pay? Can the system recover after a disconnect? Who accepted the ride?

The priorities below reflect user impact and dependencies. They are proposed work, not completed fixes.

## P0 · Before taking real payments or exposing rider history

| Weakness and evidence | Change | Proof it works |
|---|---|---|
| The router origin points to an unrelated host. The fetch helper ignores the server URL in the template. [Config](../app.json) · [Fetch](../lib/fetch.ts) | Define one intended API origin per environment and verify native resolution. | A device sends test requests only to the intended host. A missing production configuration fails clearly. |
| Handlers accept identity and payment fields from the phone. [Ride write](../app/(api)/ride/create+api.ts) | Verify Clerk sessions on the server. Derive the owner, restrict results to that account and associate payment customers with verified identities. For email sign-up, activate the session before calling a protected profile endpoint. | A signed-out request is rejected. Two test accounts can access only their own records. Repeated signup sync creates one profile. |
| History expects nested params. [History handler](../app/(api)/ride/%5Bid%5D+api.ts) | Match the installed runtime’s flat parameter object and enforce ownership. Prefer a session-scoped history endpoint. | Both Home and Rides return the current rider’s records. Verify the empty list and network-error states separately. |
| The price is recalculated on the device and truncated by `parseInt`. [Payment](../components/Payment.tsx) · [Intent creation](../app/(api)/(stripe)/create+api.ts) | Issue a server-owned quote in integer cents. Pass the same amount through the sheet, provider and receipt. | $10.25 stays 1,025 cents. An expired quote requires a new review. |
| Ride creation follows an independently confirmed payment. The client supplies `paid`. | Create a pending booking, save a unique intent reference and process verified events once. Reconcile interrupted attempts. | Interrupt each step and replay the result. One successful charge maps to one booking. [Recovery design](orders.md) |
| Simulated drivers appear bookable. [Map logic](../lib/map.ts) | Label the demo and use test payments. Require operational dispatch before promising a real pickup. | A rider can distinguish a sample car, a paid booking and an accepted trip. |

**Reproduced locally.** Calling the history handler with the installed Expo server’s flat `{id}` shape returned HTTP 400 with zero mock database queries. The nested `{params: {id}}` shape returned 200 and issued one mock query. This isolates the handler mismatch. It does not verify network routing or the deployed database.

## P1 · Before relying on recommendations

1. **Stabilize estimates.** Move quote generation out of map rendering. Split pickup and trip seconds, drop incomplete estimates, reuse the shared trip leg and ignore stale responses. Verify a route change during a slow request. [Offer logic](restaurants-and-menus.md)
2. **Make failures recoverable.** Give denied GPS a manual pickup path, accept valid zero coordinates, handle PaymentSheet initialization errors, guard direct navigation to checkout and clear account-scoped stores on logout. Test app restart and account switching.
3. **Make the database reproducible.** Add a baseline migration, deterministic seed records and upgrade tests. Align the Ride type with the SQL response. It currently omits `ride_id` while requiring fields such as `user_email` that history does not select. Add a bounded history query. [Types](../types/type.d.ts) · [Schema](database-schema.md)
4. **Automate the critical journey.** Start with quote arithmetic, eligibility boundaries, the router contract, account isolation, duplicate payment events and restart recovery. Add privacy-conscious logs using booking IDs, status transitions and failure categories. Track unmatched payments and quote discrepancies.

## P2 · Run the smallest useful AI experiment

Build seat, price and wait filters first. Use the same function for a natural-language request. Start with fixed offers so the comparison can be evaluated independently of dispatch. The experiment can be prototyped immediately with synthetic data. Use live rider data only after the P0 and P1 boundaries are in place. [Assistant design and evaluation](ai-assistant.md)

## Before a live transport pilot

Choose a supply partner or build a driver client. Implement acceptance, cancellation, timeout and recovery. Establish responsibility for support and unfulfilled payments. Measure completed rides per request and pickup error from real events. These are requirements for operating a transport service regardless of whether the AI experiment succeeds. [Dispatch plan](deliveries.md)

**Defer predictive pricing, ETA correction and surge models.** The repository currently generates positions randomly and computes the fare from a fixed formula. The migration includes fields for observed outcomes, but the booking path does not collect them. Training on these records would teach the model the demo’s assumptions.
