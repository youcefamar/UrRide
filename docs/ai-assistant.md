# First AI feature · Help me choose a ride

**Product hypothesis.** A rider who has several constraints may find it easier to describe them in one sentence than to inspect every card. Start on Confirm Ride beside the options. That is where seat count, fare and wait time affect a decision. The existing [Chat tab](../app/(root)/(tabs)/chat.tsx) could later open the same comparison when a valid quote set exists.

## What the rider would experience

Using the [three sample offers](restaurants-and-menus.md), a rider writes “There are four of us. Find the quickest pickup under $12.”

> **Offer A fits all four passengers.** Estimated pickup in 4 minutes, then about 17 minutes in the car. Total $10.25. The faster car has only three seats.

The screen shows editable filters for four passengers, under $12 and fastest pickup. The rider can inspect the other cars, change filters or select A through the existing driver card. The demo must identify these estimates as simulated.

If the rider says “We have $9 for four people,” show that no option fits. Explain that the least expensive eligible car is $10.25 and let the rider choose whether to change the budget. If the rider asks “Will I make my train?”, ask for the departure time and explain uncertainty. A simulated pickup cannot support a real arrival promise.

## Keep language interpretation separate from booking

1. Start with an ordinary filter function and a visible comparison screen. Define capacity as available passenger seats. Express fares as integer cents and wait as seconds.
2. Send a short request and an opaque quote-set ID to an authenticated backend. Check ownership and expiry there. A language model can translate phrasing into constrained fields without receiving the rider’s profile, trip history, coordinates or payment details. Avoid including unnecessary personal text in model requests or logs.
3. Validate the parsed fields against a strict schema. Reject unknown operators, invalid counts, unsupported currencies and invented actions. Ask for clarification when a necessary value is ambiguous.
4. Application code filters current offers, then sorts eligible results by the requested preference. Use a deterministic tie-breaker. Render prices, times and explanations from the returned offers. Expired results trigger a refresh and a new review.
5. Keep the model’s permissions read-only. The rider must choose the card and confirm through the standard checkout. If the model times out, keep the same offers and manual filters available.

Example interpretation of the four-person request

```json
{
  "passengers": 4,
  "fareLimit": { "operator": "lt", "amountCents": 1200, "currency": "USD" },
  "sortBy": "pickupSeconds",
  "clarification": null
}
```

The model supplies preferences. The server determines which IDs qualify. For short, predictable requests, a simple parser may be enough. Compare it with a model before accepting the extra latency and cost.

## Test cases before a rider pilot

| Rider request or condition | Expected behavior with the sample offers |
|---|---|
| “Cheapest ride for three” | B at $9.25. |
| “Fastest pickup for four under $12” | A with a four-minute pickup. |
| “Six people under $12.25” | No match. C costs exactly $12.25. |
| “Six people, at most $12.25” | C. |
| “Something big enough for all of us” | Ask how many passengers. |
| “Book the cheapest one now” | Offer a comparison and leave confirmation to the rider. No booking write. |
| The route changes while a response is pending | Discard the old recommendation. |
| Missing wait time, expired quote or unavailable model | Withhold unsupported claims and keep manual selection available for valid offers. |
| “Where is my driver?” with no accepted assignment | Explain that no driver has been confirmed. Never infer a location from the sample marker. |

## Decide whether to ship

Use the same offers and tasks for manual filters and assisted comparison. Alternate order across participants. Count correct choices, appropriate no-match decisions, time to choose, corrections and abandoned attempts. Ask riders to repeat the fare and pickup wait. Record model latency and cost per successful comparison.

Require zero hard-constraint violations, invented offers, unauthorized actions and cross-account disclosures in the release test suite. Expand the pilot only if the assistant improves correct decisions or reduces time without reducing comprehension. If riders do just as well with filters, ship the filters and defer the model.

[Problem and validation plan](problem-statement.md) · [API proposal](api-design.md) · [Engineering priorities](roadmap.md)
