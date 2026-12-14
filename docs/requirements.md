# Product requirements

The first release proposed here is a reliable rider demo. A real service adds the operational requirements below. These are acceptance criteria for future work. The [problem statement](problem-statement.md) describes current capability.

| ID | Rider need | Acceptance check | Current gap |
|---|---|---|---|
| R1 | Access my own account and trips | Sign in, restore a session and sign out. A second account on the same device sees none of the first rider’s draft, history or assistant context. | Clerk handles login. The server needs ownership checks and the stores need a reset on account change. |
| R2 | Choose an accurate route | Deny GPS, select both endpoints manually and verify their labels. Change one while an old search is pending. Only the latest route can supply prices. | Permission denial has no explicit recovery message. Late updates can replace fresh results. |
| R3 | Compare suitable rides | Show party capacity, pickup wait, in-car time, currency and total separately. Unknown duration prevents that quote. Mark simulated offers visibly. | Combined time, random coordinates and zero fallbacks make offers ambiguous. |
| R4 | Pay the amount I reviewed | A $10.25 test quote produces 1,025 cents in checkout and the receipt. Price changes require a new review. | Fractional dollars disappear and quotes can change when maps remount. |
| R5 | Recover after an interruption | Close the app after payment confirmation, reopen and resume the same booking. Duplicate requests and notifications produce one payment effect. | No durable link between the ride and intent. |
| R6 | Understand my history | A successful payment appears once in both lists. Empty history, failed request and pending confirmation have distinct messages. | The installed router and the history handler disagree on parameter shape. |
| R7 | Ask for help choosing | Ask for four seats under $12. Show qualifying offers, ask when ambiguous and explain an empty result. Manual controls always remain available. | Chat currently shows an empty state. |
| R8 | Know whether someone is coming | An authenticated driver accepts a single assignment. The rider sees acceptance, arrival, pickup, completion, cancellation or timeout, including after reconnecting. | Requires a driver client or partner and dispatch backend. |

## Release checks

- **Demo** requires R1–R6 with synthetic drivers and test payments. Exercise empty, delayed and failed responses on a native build. Verify that amounts, IDs and units match across the UI, API and database.
- **Assistant pilot** adds R7 after the regular comparison screen works. Reject any release that invents an option, violates a hard constraint or changes a booking without rider action.
- **Live service** additionally requires R8, real supply, an agreed cancellation and refund policy, and support staff able to resolve an interrupted payment or assignment.

[Use cases](use-cases.md) · [Rules](business-rules.md) · [Release sequence](roadmap.md)
