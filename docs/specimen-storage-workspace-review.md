# Specimen Storage workflow review

## Purpose and scope

This change reduces searching, repeated selection and page switching in the
existing storage workflow. It does not automate physical placement or determine
whether a specimen fits. Curators remain responsible for handling conditions
and physical suitability.

Included:

- Specimen Storage naming, specimen/accession search and full storage paths.
- Parent-aware unit-type options and a five-level hierarchy guide. Levels may
  be skipped; containers can nest according to the existing backend policy.
- A fixed parent/path when using **Add unit inside**, rather than asking the
  curator to choose the same parent again.
- Five-row default lists and one contents table for the selected unit.
- An in-place transfer dialog with source/destination paths, partial quantity,
  **Use all**, remaining-quantity preview and a confirmed receipt.
- Existing backend lot movements, merges, quantity accounting and history.

Bulk cabinet/drawer generation was trialed and rejected as insufficiently
useful. It is not part of this change. Neither AI commands nor destination
recommendations are included; no approved preservation-to-storage mapping has
been supplied.

## Size and capacity

The revised Storage workspace removes size/capacity inputs and count-based
fullness indicators. Recorded quantities are not physical-space measurements.
Existing database values are preserved when editing other metadata.

This is not a system-wide retirement of capacity: the database fields and
backend advisory behavior remain. If a transfer returns an existing quantity
threshold warning, its confirmed receipt explains that it does not measure
physical space. No schema or backend change is required for this frontend PR.

## Transfer outcomes

The dialog reuses the existing authenticated lot-movement API. The backend
continues to enforce permissions, active records, assignable destinations,
quantities, merging and transaction/history consistency.

The lot page and Storage dialog call the same internal transfer helper for form
validation, the bounded API request, receipt verification, error mapping and
cache invalidation. Their success presentation differs: the lot page redirects
to the destination lot, while Storage keeps its receipt visible in the dialog.
Both require outcome review after an uncertain response or conflict.

A successful response must describe the submitted movement, source specimen,
source lot, target unit and quantity before the UI reports completion. The
receipt stays visible until closed; Storage then refreshes without a redirect
to another page.

Definitive rejections retain editable values. A conflict, invalid receipt,
server/transport failure or timeout instead requires refreshed contents and
history review before another transfer. Requests are not automatically retried.
The backend request has a 20-second deadline and the client stops waiting after
25 seconds. A timeout does not prove that the server rolled back.

The client retry guard is not server-side idempotency. Reloading or another
client does not share that state, so a curator must check the actual outcome
before resubmitting an uncertain movement.

Archived specimens/units retain a read-only lot link. The transfer form excludes
the source, archived units, units under archived ancestors and units that do
not accept specimen lots. Backend validation remains authoritative.

Cancel, the close button and Escape retain the dialog's destination, quantity
and reason when reopened on the same mounted page; no transfer is submitted.
This is temporary component state, not durable draft storage across navigation
or reload. Required destination/quantity fields have a red asterisk and a subtle
blank-field tint. Five-row defaults are intentional.

The review's suggestion to make size/capacity mandatory remains a separate team
decision. This follow-up does not introduce unapproved physical-size categories
or claim that a configured specimen-count limit establishes physical fit.

## Repeatable checks

From the frontend repository:

```powershell
node node_modules/vitest/vitest.mjs run src/features/storage-locations src/features/specimen-lots
node node_modules/typescript/bin/tsc --noEmit
npm run test:storage-transfer:browser
```

The optional browser diagnostic uses the separately installed pinned tooling
under `tools/browser`; Windows uses installed Edge. It builds the actual dialog
and request helper, replaces only the remote action and navigation boundary,
uses a fresh browser profile and blocks all network requests. It accepts no
application target or credentials and loads no application environment files.

Checks cover destination eligibility, quantity bounds, retained edits,
Tab/Shift+Tab containment, Escape/return focus, pending dismissal protection,
success/merge feedback, interrupted responses, definitive rejection, no
available destination and mobile overflow. Request/response tests separately
exercise the real API client and Server Action with synthetic HTTP/session
adapters, including authorization errors, mismatched receipts and timeouts.

The existing backend storage/lot service tests were also run with isolated
persistence adapters. They do not establish live database concurrency.

## Reviewer acceptance

Use synthetic data for writes. Confirm that:

1. The hierarchy guide and Add unit inside action make the containing path
   clear; cabinet and drawer types follow existing arrangement rules.
2. Specimen search finds the expected paths and distinguishes unavailable
   search data from no results.
3. Transfer opens within Storage, permits a reviewed partial quantity and
   preserves the specimen total through the existing lot transaction.
4. The receipt explains the result; closing refreshes source contents and
   activity. A destination lot can be reviewed through the hierarchy.
5. An uncertain result never appears as success or silently retries.
6. Quantity labels do not claim physical fit or free space.

Code/test readiness is separate from deployment and curator acceptance.
Integration review, deployed smoke checks and recorded curator feedback are
still needed before describing this workflow as accepted by the museum or
as satisfying the panel's recommendation. No shared records, migrations or
production configuration were changed by the verification work.
