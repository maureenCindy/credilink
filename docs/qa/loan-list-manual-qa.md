# Loan List — Manual QA Plan

Run this checklist:
- before any release that touches the loan list,
- after permission-system changes (new entity, new action, role-editor changes),
- after schema or filter-spec changes (new filter facet, new loan field),
- when migrating loans from legacy → product engine.

Backend tests cover wire-level filter contracts and permission gating elsewhere; this plan
covers list-page UX, deep-link persistence, click-throughs, and visual states across roles.

---

## Prerequisites — test users

| ID | Role | Permissions |
|----|------|-------------|
| **A** | Owner | (default — full access) |
| **B** | STAFF | `loans:View List` + `loans:View Detail` only — read-only |
| **C** | STAFF | no `loans` permission |
| **D** | STAFF | `loans:View List` + `loans:Delete` (no Create) |
| **E** | STAFF | `loans:View List` only (no `lenders` permission — tests lender-link gating) |

## Prerequisites — test data

Set up at least one portfolio with the following loan mix so filter coverage is real:

- ≥ 1 **legacy** loan (created before product engine; `interest_model` column populated, `interest_model_snapshot` is null)
- ≥ 1 **product-engine** loan (created via product wizard; `interest_model_snapshot` has `interestMethod = SIMPLE`, `interest_model` is null)
- ≥ 1 **product-engine compound** loan (`interestMethod = COMPOUND`)
- ≥ 2 different lenders
- ≥ 1 loan with `paymentFrequency = WEEKLY` and ≥ 1 with `MONTHLY`
- ≥ 2 currencies if multi-currency portfolios are in use
- A spread of principal amounts (e.g. $1k, $10k, $50k, $250k)
- ≥ 1 loan maturing within 7 days, ≥ 1 within 30, ≥ 1 within 90, ≥ 1 beyond

A second portfolio with at least one loan, used to verify portfolio-scoped status counts.

---

## 1. Page-level

- [ ] `/loans` loads with header "Loans" + count subtitle
- [ ] Subtitle reads "{N} loans in this portfolio" (count comes from portfolio-scoped status counts — see §2)
- [ ] Browser back / forward preserves filter state via URL params
- [ ] Refresh preserves all filter state (search, status pill, sort, facets, page)
- [ ] No console errors on load

## 2. Status pills — portfolio-scoped counts

- [ ] As User A on **Portfolio 1**, pill counts match the actual rows visible after filtering by each status
- [ ] Switch to **Portfolio 2** via PortfolioSwitcher — pill counts update to that portfolio's data only
- [ ] Switch back — counts revert
- [ ] Click "All" pill — list shows all statuses combined
- [ ] Each pill has `aria-pressed` state announced by screen reader
- [ ] Pills with `count = 0` don't render (unless currently selected)

**Bug regression check**: in the past, "All ({total})" was tenant-wide while the list was portfolio-scoped, so counts and rows disagreed. Verify they now match exactly.

## 3. Search + Sort + Clear

- [ ] Type a partial loan code (e.g. "CR-") — list filters as you type (debounced via deferred value)
- [ ] Type a partial lender first/last name — list filters
- [ ] Search clear button (X) appears when text is entered, clears on click
- [ ] URL updates to include `?q=...` reflecting the search
- [ ] Sort dropdown changes order: Newest, Oldest, Highest amount, Maturing soon
- [ ] URL updates `?sort=...` accordingly
- [ ] Sort default is "Newest" (`createdAt,desc`)

## 4. Filter panel

- [ ] Filters button visible; click toggles the panel
- [ ] Active-filter count badge appears on the button when ≥1 facet filter set
- [ ] Each facet field is keyboard-focusable (Tab) and has a visible label
- [ ] Selecting a value writes to URL params with the matching key
- [ ] Closing the panel preserves the filter values (URL persists)
- [ ] "Clear all filters" link appears in panel only when ≥1 filter is active

### Per-facet checks

#### Interest method
- [ ] "Simple" matches both legacy `NON_COMPOUND_MONTHLY`/`NON_COMPOUND_BULLET` loans AND product-engine `interestMethod=SIMPLE` loans
- [ ] "Compound" matches both legacy `COMPOUNDED_BULLET` loans AND product-engine `interestMethod=COMPOUND` loans
- [ ] **Regression check**: previously `?interestMethod=SIMPLE` returned empty for product-engine loans because the filter only checked the legacy column. Verify both shapes match now.

#### Payment frequency
- [ ] Selecting "Weekly" returns only loans where `paymentFrequency = WEEKLY`
- [ ] "Monthly", "Bi-weekly", etc. each filter correctly
- [ ] "Bullet" returns one-shot loans

#### Lender
- [ ] Lender dropdown populated from `useLenders({ size: 200 })`
- [ ] Selecting a lender returns only their loans
- [ ] Lender list is alphabetically reasonable (whatever the API returns; the UI doesn't sort)

#### Maturing within
- [ ] "Next 7 days" returns only loans with `maturityDate` in today..today+7
- [ ] "Next 30 days" / "Next 90 days" similar
- [ ] Loans already past maturity (overdue) are NOT returned (forward-looking only)

#### Min/Max principal
- [ ] Setting Min = 50000 excludes anything below
- [ ] Setting Max = 25000 excludes anything above
- [ ] Both together = bounded range
- [ ] Empty fields = no constraint

### Combination check
- [ ] Filter: status=ACTIVE + interestMethod=COMPOUND + lender=Sarah → returns the AND-combined intersection only

## 5. URL parameter deep-linking

- [ ] Open `/loans?status=ACTIVE&interestMethod=SIMPLE&page=2` directly — page lands with all filters applied and on page 3 (zero-indexed)
- [ ] Copy current URL with active filters → paste into new tab → same filtered view loads
- [ ] Click "Clear all filters" — URL resets to plain `/loans` (no params)
- [ ] Changing a filter resets `page` to 0 (so you don't end up on a page that no longer exists)

## 6. List rows — a11y + interactions

### Keyboard
- [ ] Tab from page top reaches every row in order
- [ ] Each row has a visible focus ring when focused
- [ ] Pressing **Enter / Space** on a focused row navigates to `/loans/{id}` (loan detail)
- [ ] Tab continues to the inner Lender link, then the row's action buttons (Delete, View)
- [ ] Action buttons (Delete, View) become visible on focus-within (not just hover)
- [ ] Pressing Enter on Delete opens the confirm-delete modal
- [ ] Pressing Enter on Eye-icon View navigates to detail

### Mouse
- [ ] Hovering a row reveals action buttons (existing behavior preserved)
- [ ] Clicking the row body (avatar, info area) navigates to detail
- [ ] Clicking the lender code does NOT navigate to loan detail; goes to lender profile
- [ ] Clicking action buttons does NOT navigate to detail (stopPropagation works)

## 7. Permission gating

### Delete button
- [ ] As User A (Owner) — Delete button shows for DRAFT loans and CLOSED-CANCELLED loans
- [ ] As User D (`loans:Delete`) — same as Owner above
- [ ] As User B (no Delete permission) — Delete button never shows, even on DRAFT loans
- [ ] As User C (no `loans` access) — `/loans` page should 403 / redirect entirely (gated upstream by route guard)

### Lender link
- [ ] As User A — lender code is a clickable button → `/lenders/{id}`
- [ ] As User E (`loans:View List` but no `lenders` access) — lender code renders as plain text, not clickable

### Create button
- [ ] As User A — "New Loan" button visible
- [ ] As User B (no `loans:Create`) — button absent
- [ ] At plan-limit — button visible but disabled with amber warning banner above the list

## 8. Loading / error / empty states

### Loading
- [ ] On first load, list shows 5 skeleton row placeholders
- [ ] On filter change, list does NOT flash to skeleton (`placeholderData: keepPreviousData` keeps previous results visible while refetching)
- [ ] On page change, same — previous page stays visible until new page arrives

### Error
- [ ] Block `/loans` request in DevTools → list shows red error panel with "Try again" button
- [ ] Click "Try again" → refetch fires
- [ ] Error state is distinct from empty state (not just "No loans yet")

### Empty
- [ ] Brand-new portfolio with no loans → "No loans yet" + Create CTA
- [ ] Filter to a no-match state → "No loans match your filters" + Clear filters CTA
- [ ] Empty state copy adapts based on whether any filter is set

## 9. Pagination

- [ ] With > 20 loans, Page 1/N indicator shows
- [ ] Previous disabled on page 0; Next disabled on last page
- [ ] Page change updates `?page=N` in URL
- [ ] Filter change resets to page 0 (does not preserve previous page)

## 10. Days-until label (timezone correctness)

- [ ] For an ACTIVE loan with `maturityDate = today + 5` in the **portfolio's** timezone, label reads "5d left"
- [ ] For an ACTIVE loan with `maturityDate = today - 3`, label reads "3d overdue" in red
- [ ] No ACTIVE loan label appears for DRAFT or CLOSED loans
- [ ] Setting portfolio TZ to `Pacific/Auckland` (or any TZ ahead of browser): a loan due "tomorrow in Auckland" reads "Xd left" matching the portfolio's calendar, not the browser's

**Regression check**: previously `daysUntil` used the browser clock, so users near midnight could see off-by-one labels. Verify the portfolio-TZ-anchored math is in effect.

## 11. Currency display

- [ ] Each row's principal/maturity formatted using **the loan's** currency, not the portfolio default (loans can be foreign-currency outliers)
- [ ] No silent currency mixing in display

---

## Smoke test (5-min path)

For quick re-verification after small changes:

1. Load `/loans` as Owner — list renders, status pills match, no console errors.
2. Type a partial loan code in search — list filters; URL updates with `?q=...`.
3. Open Filters panel; pick a lender + interest method (Simple) — list filters; URL has both params; counts update.
4. Click a row — navigates to `/loans/{id}`.
5. Use keyboard: Tab to row → Enter → loads detail.
6. Switch portfolio in PortfolioSwitcher → status pill counts re-scope; list updates without flashing.

---

## When to run this

- Before any loan-list release
- After adding a new filter facet
- After permission registry changes affecting `loans` or `lenders`
- After loan schema changes (new column, JSONB shape change)
- After timezone or i18n changes
- After major loan-creation wizard changes (which can introduce new data shapes)

---

## Notes on coverage

- **Wire contracts** for permission gating on the dashboard are pinned by backend tests. The
  loan list relies on the same `@RequiresPermission(resource = "loans", action = "read")` pattern,
  but no list-specific test exists yet — manual QA is the gate.
- **Filter spec correctness** (especially the JSONB-OR-legacy interest method) has no automated
  test. If this becomes a hot surface or breaks again, add a `LoanSearchSpecificationTest` that
  pins the SIMPLE/COMPOUND matching contract for both data shapes.
- **A11y rendering** — all interactions covered by manual checks here. Worth running an axe or
  similar tool periodically against `/loans` for the row+filter panel surface.
