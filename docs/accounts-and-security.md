# Accounts and security

[Back to project overview](../README.md)

## Account and data behavior

- Firebase's auth observer is the sole identity source. The app waits for initial auth and redirect handling before mounting a budget session.
- Each identity change remounts budget, navigation, forms, and toast/undo state. A session never changes its UID, and callbacks and writes verify their originating session.
- Guest storage uses `budgetit.v3.guest`. Account caches use `budgetit.v3.user.<encoded UID>`. Cache envelopes contain an owner, validated data, pending-save state, and the last acknowledged cloud JSON.
- Local caches are ordinary browser storage, not encrypted vaults. Sign-out hides account records in the app; it does not erase recoverable browser copies.
- The legacy `budgetit.v2` value has no owner metadata and is never automatically displayed, assigned, uploaded, or deleted. In settings, **Recover previous device budget** previews counts and requires ownership confirmation. Signed-in users can also recover/import from their profile.
- **Import device budget** previews record counts and the destination account. It is available only after account loading and saving finish. Editing is paused during the import transaction. Account settings remain unchanged; identical IDs are skipped; differing records with the same ID abort the whole transaction. Both source copies are retained.
- Cloud documents retain `/users/{uid}` and `{ json, updatedAt }`. A successful write acknowledgement is required for “Saved to your account.” Errors and pending writes retain their own status. Failed local storage writes retain the latest in-memory data and offer a download.
- Restoring an account budget waits for a server-confirmed snapshot. Reopening while offline can remain on the loading screen until connectivity returns; pending device copies are retained. Guest budgets work locally.
- Malformed data is not replaced silently. Download a recovery copy before choosing **Keep backup and reload**, which verifies a local archive before clearing the active cache. Legacy and cloud records are untouched by that action.
- If cloud data changed while this device had unsent edits, the app blocks automatic replacement and keeps both versions. General simultaneous multi-device conflict resolution remains a later phase; ordinary saves still use whole-document snapshots.

## Firestore rules and release checks

`firestore.rules` allows authenticated owners to get/create/update/delete only their own `/users/{uid}` document. Listing users, reading another owner's records, subcollections, and unrelated paths are denied. Writes require exactly a nonempty string `json` and a nonnegative integer `updatedAt`. The application validates individual budget records; the rules cannot validate fields inside the opaque JSON string. A later structured-data migration is needed for comprehensive server-side field validation.

**These local files do not change deployed rules. No deployment is part of this phase.** Before a future authorized release, save the deployed rules for rollback, review whether the Firebase project serves any other applications/collections, run the complete checks above, and review this deny-by-default ruleset against those applications. The hosting configuration and live project alias are retained.

## Hosted Google OAuth verification

Emulator success does not prove hosted OAuth behavior. Before signing off a release, use designated test accounts and verify:

1. Enable the Google provider and configure the support email in Firebase Authentication.
2. Register the actual hosting domain under Authentication's authorized domains, including localhost only for an intentional local OAuth test.
3. Verify popup success, cancellation, blocked-popup feedback, sign-out failure feedback, and session restoration after reload.
4. On real Android and iOS browsers, verify redirect success and failure, including browsers that restrict third-party storage. The app consumes `getRedirectResult` and displays errors after return.
5. Firebase Hosting addresses use the current hosting domain as `authDomain`. For a custom hosting arrangement, configure its auth helper routes/domain as described in [Firebase's redirect guidance](https://firebase.google.com/docs/auth/web/redirect-best-practices).
6. With two designated accounts, verify sign-out/account switching during a pending edit, no old-account flash or undo, explicit import, and successful reload of each account's own records.

Administrator features, comprehensive server-side budget validation, and general cross-device merge resolution are outside this phase. Passing these checks establishes the tested account-isolation foundation, not final capstone approval.
