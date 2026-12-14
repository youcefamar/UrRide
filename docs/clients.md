# Clients and responsibilities

UrRide currently ships one rider experience. A “client” here means an interface that calls the backend. A driver record in PostgreSQL represents a profile, with no associated driver application in this checkout.

| Interface | Current role | What it should be allowed to do |
|---|---|---|
| Rider app | Clerk login, Home, Find Ride, Confirm Ride, Book Ride, history, read-only profile and placeholder Chat | Read its own records, request quotes, choose one and confirm a payment through the normal sheet. |
| Proposed comparison assistant | Would appear beside the offers, where the question arises | Read a limited view of current offers and suggest a filter. Leave checkout and final selection to the rider. |
| Future driver app or partner | Required to supply locations and acknowledge trips | Update availability, respond to an assignment and report progress for its assigned trip. |
| Future support console | Needed for unresolved payments and cancellations | Inspect the relevant booking and payment trail under a staff role. Record sensitive actions in an audit log. |

## What persists across screens

Clerk provides identity. SecureStore caches session tokens. The two [Zustand stores](../store/index.ts) hold route endpoints, driver quotes and selection in process memory. The route screens read this state directly. Opening Book Ride through a deep link after a restart can therefore leave the screen without a valid selection. Redirect to route review when required data is missing.

[Home](../app/(root)/(tabs)/home.tsx) signs out through Clerk and navigates to sign-in. The stores have no full account reset. Clear draft state, pending results, conversation and cached history whenever the account changes. Ignore responses that belong to the previous session.

[Architecture](architecture.md) · [API boundaries](api-design.md)
