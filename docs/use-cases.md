# Rider use cases

The first two columns describe intended behavior. The last column identifies where the present implementation ends.

| Situation | Expected interaction and outcome | Implementation today |
|---|---|---|
| First visit | A new rider verifies an email or continues with Google. An interrupted profile write can resume without creating a second account. | Clerk and a separate user insert exist. Email creates the database row before session activation. Google activates first. Recovery differs. |
| Location permission denied | The rider enters the station entrance and destination manually, reviews both and gets an estimate. | Find Ride accepts manual selections. Home can keep showing a spinner while GPS is missing. |
| Change destination | A rider changes the airport terminal after selecting a driver. The old selection expires and the rider reviews a new quote. | Locations and selected driver are independent store fields. There is no route version linking them. |
| Four passengers on a budget | The rider asks for four seats under $12. The app filters by capacity and price, then compares wait times. The rider chooses. | Cards show seats and price. Filtering, separate wait times and an assistant are proposed. |
| No suitable car | Show which constraint failed and offer an edit. Keep the original budget and party size until the rider changes them. | There is no constraint-aware empty state. |
| Network lost during checkout | Show “Checking payment” and recover the existing booking by ID. Offer a retry only when the prior attempt is resolved. | The phone coordinates separate requests. It can lose the response between confirmation and ride creation. |
| Return to a past booking | Show driver details, date, fare and payment state. A historical booking can be opened even if the driver leaves. | History uses an inner join and has a route parameter mismatch. |
| Request pickup | A driver accepts or the request expires. The rider sees the outcome and what happened to any payment. | The demo ends at the booking modal. |

## One end-to-end test for the first release

Use two test accounts and a fixed set of driver offers. Sign in as the first rider, deny GPS and enter both points. Choose a $10.25 option. Reopen the summary, confirm the fare is stable, then interrupt the network after the test payment. Reconnect and verify one ride and a $10.25 receipt. Sign out and open the second account. Its draft, history and assistant should be empty. This scenario combines R1–R6 and exercises the places where data crosses system boundaries.

[Requirements](requirements.md) · [Booking states](order-lifecycle.md)
