# Ride bookings and payments

In UrRide, the equivalent of an order is a booking. A quote describes a possible ride. A booking records the rider’s choice. A payment describes movement of money. An assignment records a driver’s commitment. The current implementation stores only a subset of these facts together in `rides`.

## Where checkout can break

1. [Book Ride](../app/(root)/book-ride.tsx) looks up a driver by ID in the current list and passes its price and time to [Payment](../components/Payment.tsx).
2. PaymentSheet opens. The callback asks the server to create a Stripe intent, then asks another endpoint to attach and confirm the payment method.
3. When the result includes a client secret, the phone asks the ride API to insert a row marked `paid`. It then returns the secret to the sheet.
4. The modal reports success when the sheet returns without an error. “Back Home” clears destination and selection. Dismissing the modal via its backdrop only hides it.

**Failure example.** The payment provider confirms the transaction while the phone loses connectivity. The ride insert may never run. With no intent ID on the ride, a later retry cannot reliably identify that payment. Asking the rider to simply pay again risks a second charge.

## Proposed recoverable checkout

- Save a pending booking from a valid server quote before payment. Reuse its ID on retries and keep the selected amount in cents.
- Associate the payment attempt with the booking and use a stable provider retry key. Let one integration path own confirmation.
- Verify provider events on the server. Within a database transaction, deduplicate the event, match its amount, currency and intent, and update payment state. Reconcile stale attempts with the provider after interruptions.
- Reopen an interrupted booking by ID. Show “Checking payment” while the outcome is unknown. Show “Payment received” for a verified success and display driver acceptance separately.
- For a live service, decide when funds are authorized and captured. Define cancellation, failed assignment and refund outcomes before enabling real payments.

**Regression check.** Retry one $10.25 booking after a lost response and deliver its success event twice. Expect a single booking, one successful payment of 1,025 cents and one history entry. Repeat with an unresolved payment and verify the UI keeps the booking pending.

[State transitions](order-lifecycle.md) · [Data model](database-schema.md)
