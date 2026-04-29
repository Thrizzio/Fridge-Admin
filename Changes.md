# Changes.md

## What the app does
FridgePolice is a roommate food tracking app. Roommates can log food items, request portions, approve usage, consume approved portions, and correct inventory when reality does not match the app.

## Scenario 1 — Concurrency Collision
The app reserves quantity on approval and re-checks availablePercent at approval time, preventing two roommates from getting the same final portion. When approving a request, it verifies if the requested percent is still available (remainingPercent - reservedPercent). If not, the request is rejected/cancelled.

## Scenario 2 — Spoilage Ghost
Approved but unconsumed portions expire after 24 hours. When an item is marked spoiled, all pending/approved unconsumed requests become cancelled, and reserved quantity is cleared. Expired approvals release reserved quantity back to available.

## Scenario 3 — Identical Item Bug
Items have unique IDs even if names are identical. All actions (request, approve, consume) target the unique item ID, not the name. UI displays item ID and owner clearly. Seed data includes two "Heinz Ketchup" items from different owners.

## Scenario 4 — Phantom Eater
Manual inventory correction allows setting actual remaining percentage. When corrected to 0%, item status becomes 'empty', pending/approved requests are cancelled, reserved quantity cleared. An audit log entry records the correction with a note.

## Engineering Decisions
- In-memory state with localStorage persistence for simplicity.
- No auth/payment/database as not required for the challenge.
- Simple deterministic demo buttons to set up scenarios.
- Audit log for traceability of all actions.