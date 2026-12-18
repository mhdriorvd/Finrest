# App Settings: tidy page, Rp and K display choices

Date: 2026-12-18. Status: approved by the owner on 2026-12-18.

## Intent

App Settings is the last PWA page to be tidied. The owner wants two new display choices,
hiding `Rp` and shortening thousands to `K`, and a page with only what is still used.
Finrest is for Indonesian users who keep their money in rupiah. Rupiah stays the only
currency.

## Goals

- Two switches, each on or off by choice:
  - **Show Rp**, on by default. Off removes `Rp` wherever it appears today, which is
    totals and balances. Rows already go without it.
  - **Shorten thousands to K**, off by default. On writes every amount from 1.000 up in
    thousands, exactly, with no rounding: 1.500.000 becomes `1.500 K`, 64.500 becomes
    `64,5 K`, 1.500.250 becomes `1.500,25 K`. Below 1.000 an amount stays as it is
    (`750`). Negative amounts keep their sign (`-64,5 K`). Both choices together give
    `Rp 1.500 K`.
- **Reset all data**: empties every money record so the owner can start again, while
  the sign-in stays. It removes accounts, transactions, budgets, debts, savings goals,
  recurring bills and payday checklists, and puts the categories back to the starter list
  a new sign-up gets. The sign-in, name, photo and emergency fund settings stay.
- The page shrinks from about two phone screens (1.787 px at 390 px wide) to about one,
  with no filled button on its face. Forms move into sheets, as on the other pages.

## Non-goals and anti-goals

- No other currency (the plan for a main currency was dropped on 2026-12-18).
- No language choice in this round. English and Bahasa Indonesia, following the device
  language by default, is the next project: today only this page has Indonesian text, so
  a choice would need the whole app translated first. Its row will join the Display card.
- No pay periods. Reports stay per calendar month; a pay period from 25 to 24 can still
  be chosen in Cashflow.
- No database change.
- Anti-goal: an amount that reads differently from what was recorded. `K` never rounds,
  so rows always add up to their total.

## Where the choices apply

- They apply on every page, in every amount written by `formatIDR`, `formatSignedIDR`
  and `formatAmount`.
- They do not apply in:
  - amount fields, which keep showing and taking full rupiah;
  - the PDF, Excel and CSV files, which keep full numbers so they can be added up;
  - chart axes, which already use short units (`500K`, `1,5M`).
- Privacy mode shows `••••••`, with `Rp` in front only while Show Rp is on.
- Both choices are stored per device in `localStorage`, like the theme:
  `finrest_show_rp` and `finrest_thousands_k`.

## The page

```
App Settings
┌ Display ─────────────────────────────┐
│ Show Rp                          (●) │
│ Rp 1.500.000                         │
│ Shorten thousands to K           ( ) │
│ 64.500                               │
└──────────────────────────────────────┘
┌ Money ───────────────────────────────┐
│ Categories                         › │
│ Emergency fund                     › │
│ Single, no dependents · 6 months     │
└──────────────────────────────────────┘
┌ Account ─────────────────────────────┐
│ (photo) Name                       › │
│         email                        │
│ Change password                    › │
│ Install Finrest            [Install] │
│ Sign out everywhere (red)            │
│ Reset all data (red)                 │
└──────────────────────────────────────┘
```

- The small line under each switch is a live example in the current format, so the effect
  is seen before leaving the page.
- **Emergency fund** opens a sheet with the household profile and the months target.
  This is what Savings Goals uses for the emergency fund.
- **Profile row** (photo, name, email as plain text) opens a sheet with the photo (change,
  remove) and the name.
- **Change password** opens a sheet with the current and new password. A small line in it
  says that an account signed in with Google needs no password. Such accounts cannot be
  told apart without a database change, so the row stays for everyone.
- **Install Finrest** only shows while Finrest is not installed. The button shows where
  the browser offers it; on an iPhone a small line says how to add it.
- **Sign out everywhere** asks with the app's own confirm dialog instead of a hold button.
- **Reset all data** asks with the app's confirm dialog, which also offers
  **Download backup first** (the same file as in Exports & Backup). After the reset a
  message at the top shows **Undo**, which puts everything back the way Undo after a restore
  already does: the page takes a backup just before the reset and restores it on Undo.
  Undo lasts while the message and the page are open; the dialog says so in one line.
- From `lg` the three cards stand in two columns, Display and Money beside Account. On
  phones and tablets they stand under each other.
- The page uses the signed-in user it already has, so there is no loading panel.

## Removed

- `Default payday`: no feature reads it, and Payday Split uses the salary recorded in the
  month. The value stays in the database.
- `Dark Mode` and `Start with Privacy Mode on`: the theme button and the eye icon are
  already in the app, and the eye icon is remembered per device. The stored defaults stay
  in the database and keep working on a new device.
- The long descriptions, the photo format text and the email shown as a locked field.
- The hidden Indonesian texts and the language and currency selects.
- The hold button. Nothing else uses `HoldButton` after this, so the builder may delete it.

## Approaches

- **Chosen: the formatting functions read the two choices**, the same way they already
  read the active currency, and `AppProviders` sets them from `localStorage`. Every page
  changes at once without being touched.
- **Reset reuses the restore's delete list.** The restore in
  `src/modules/portability/service.ts` already deletes the same tables in a safe order.
  That list moves into one shared function used by both, and the reset then adds the
  starter categories with the function sign-up uses (`seedDefaultCategories` in
  `src/modules/auth/service.ts`). A new route, `POST /api/portability/reset`, runs it for
  the signed-in user only. A plain `DELETE` of the user row was rejected: it would also end
  the sign-in.
- Rejected: an option passed into each call. That is 119 calls to change, and a missed
  one would show the old format.

## Left to the builder

- The exact wording of the confirm dialog and the messages, in the app's usual voice.
- Whether the profile sheet saves with one button for photo and name together.
- Tests:
  - unit tests for the K format: 1.000, 999, 64.500, 1.500.250, negative, zero, privacy;
  - an integration test that a reset leaves no records, gives the starter categories,
    keeps the profile, touches no other user, and that Undo (restore of the earlier
    backup) brings every record back;
  - checks at 320, 390, 834 and 1440 px in light and dark mode.
