# DESIGN.md: Finrest v3 — Hybrid Bento x Neo-Bank (Ocean Blue)

## 1. Visual Direction (Option C: Hybrid)

Finrest v3 combines two complementary fintech surface modes on a single **Ocean Blue** (`#023E8A`, `#0096C7`, `#90E0EF`) design language:

- **Bento Showcase Mode (`Dashboard`, `Analytics`)**
  Asymmetric Bento grid cards, interactive virtual ATM card hero, oversized tabular numbers, center-KPI donut charts, and live segmented proportion bars. Zero nested card-in-card clutter.
- **Neo-Bank Minimalist Mode (`Cashflow`, `Accounts`, `Budgets`, `Debts`, `Savings`, `Payday`, `Recurring`, `Reports`, `Settings`)**
  Data-first canvas with hairline 1px borders, clean total balance headers directly on the canvas (no repetitive full-width blue hero banners), single-row compact filter toolbars, unified daily ledgers with daily subtotals, and grouped iOS/Linear-style settings rows.

### Core Modernization Rules
1. **No Blue Banner Repetition:** Full-width `.hero-navy-card` banners are retired from secondary pages (`Accounts`, `Budgets`, `Debts`, `Savings`, `Analytics`). Rich Ocean Blue gradients are reserved for `AtmBankCard`, the primary `+` FAB, and focused brand moments.
2. **No Card-in-Card Nesting:** Every metric group sits directly on one clean surface separated by whitespace or 1px hairline dividers, never white cards inside a tinted card inside another glow card.
3. **Crisp Geometry over Pill-Everything:** Standard cards use `20px` radius, hero ATM cards and sheets use `24px`, buttons and inputs use `12px`. Full pills (`9999px`) are reserved strictly for status chips, segmented switchers, filter pills, avatars, and the mobile `+` CTA.
4. **Effect Restraint:** Keep `GlareHover` strictly on physical-style `AtmBankCard`, `AnimatedIDR` on primary balances, and `GsapHealthRing` / `GsapProgressBar` / `MotionTabPill` for meaningful data feedback. Retire `SpotlightCard` and `BorderGlow` from everyday content cards.
5. **Dual-Theme Parity:** Every surface, hairline border, text tone, and focus indicator is verified for WCAG AA (>= 4.5:1 normal text, >= 3:1 non-text UI) in both Light and Dark themes.

---

## 2. Color System (WCAG AA Verified)

### Light Mode — Crisp Neo-Bank Porcelain
| Token | Value | Role & Contrast Note |
|---|---|---|
| `--bg-canvas` | `#F6F9FC` | Cool neutral app canvas |
| `--bg-surface` | `#FFFFFF` | Primary cards, sidebar, topbar, modals |
| `--bg-surface-strong` | `#FFFFFF` | Popovers, sheets, elevated drawers |
| `--bg-subtle` | `#EEF4F9` | Secondary controls, subtle group surfaces, progress tracks |
| `--bg-subtle-hover` | `#E3EDF5` | Subtle hover state |
| `--bg-overview-tint` | `#EAF5FB` | Soft aqua-tinted accent cell (flat, no nested border cards) |
| `--border-subtle` | `#E2ECF4` | Crisp 1px hairline card and row dividers |
| `--border-control` | `#CDDCE9` | Inputs and interactive control edges |
| `--text-primary` | `#041B36` | Primary text & KPI numerals (17.56:1 on `#FFFFFF`) |
| `--text-secondary` | `#41566E` | Labels, metadata, timestamps (7.55:1 on `#FFFFFF`, 7.15:1 on `#F6F9FC`, 6.81:1 on `#EEF4F9`) |
| `--text-tertiary` | `#435970` | Secondary muted details (7.24:1 on `#FFFFFF`, 6.85:1 on `#F6F9FC`) |
| `--text-placeholder` | `#465C73` | Input placeholders (6.91:1 on `#FFFFFF`) |
| `--brand-primary` | `#023E8A` | Deep Ocean Blue: primary CTAs, active tabs (10.20:1 with `#FFFFFF`) |
| `--brand-hover` | `#005A9C` | Primary CTA hover |
| `--brand-accent` | `#006BA6` | Cerulean AA text accent, links, active nav (5.75:1 on `#FFFFFF`) |
| `--brand-sky` | `#90E0EF` | Aqua Sky: card glare, chart highlights, micro-accents |
| `--brand-tint` | `#E5F5FC` | Selected state tint |
| `--status-success` | `#006BA6` | Positive cashflow / income / on-track (5.75:1 on `#FFFFFF`) |
| `--status-danger` | `#BE123C` | Modern Rose 700: expense KPIs, overbudget, overdue (6.91:1 on `#FFFFFF`, 6.37:1 on `#FFF1F2`) |
| `--expense-solid` | `#E11D48` | Modern Rose 600: Expense buttons, active Expense tab (4.70:1 with `#FFFFFF`) |
| `--status-warning` | `#B45309` | Near limit / caution (4.84:1 on `#FFFBEB`) |
| `--chart-income` / `--chart-expense` | `#099F6D` / `#BE123C` | Income and expense bars (3.39:1 and 6.29:1 on `#FFFFFF`). One light, one dark, so colour-blind readers can tell them apart |
| `--cat-food` … `--cat-others` | 18 colours, in `globals.css` | One for each main category, the same in a chart as behind its icon and the same in every month (`categoryColor`). Subcategories share it, and a category people add gets one from its name. The ten most common ones are checked for colour-blind readers; always next to the category name |
| `--cat-tint` | `10%` | How much of that colour is behind an icon |
| `--series-rest` | `#94A3B8` | The small categories together in a chart |

### Dark Mode — Deep Ocean Obsidian
| Token | Value | Role & Contrast Note |
|---|---|---|
| `--bg-canvas` | `#060D19` | Deep ocean slate canvas |
| `--bg-surface` | `#0C1628` | Primary Bento tiles and cards |
| `--bg-surface-strong` | `#101E36` | Popovers, sheets, modals |
| `--bg-subtle` | `#13223D` | Tonal buttons, input surfaces, progress tracks |
| `--bg-subtle-hover` | `#1A2E50` | Subtle hover state |
| `--bg-overview-tint` | `#0E1F3A` | Soft dark ocean accent tile |
| `--border-subtle` | `rgba(144, 224, 239, 0.12)` | Hairline borders visible without harsh glare |
| `--border-control` | `rgba(144, 224, 239, 0.20)` | Interactive control borders |
| `--text-primary` | `#F0F8FF` | Primary text & KPI numerals (16.53:1 on `#0C1628`) |
| `--text-secondary` | `#8DB0CE` | Secondary labels (7.95:1 on `#0C1628`, 6.97:1 on `#13223D`) |
| `--text-tertiary` | `#8DB0CE` | Muted details (7.95:1 on `#0C1628`, 6.97:1 on `#13223D`) |
| `--text-placeholder` | `#88A9C6` | Input placeholders (7.54:1 on `#091326`) |
| `--brand-primary` | `#0077B6` | Primary CTA surface (4.87:1 with `#FFFFFF`) |
| `--brand-accent` | `#90E0EF` | Aqua Sky links, active nav, positive status (12.04:1 on `#0C1628`) |
| `--status-danger` | `#FB7185` | Modern Rose 400: expense KPIs, alerts (6.72:1 on `#0C1628`) |
| `--status-warning` | `#FBBF24` | Near limit / caution (10.75:1 on `#0C1628`) |
| `--chart-income` / `--chart-expense` | `#10B981` / `#E11D48` | Income and expense bars (7.13:1 and 3.85:1 on `#0C1628`), checked for colour-blind readers |
| `--cat-food` … `--cat-others` | 18 colours, in `globals.css` | One for each main category, chosen for the dark surfaces |
| `--cat-tint` | `18%` | How much of that colour is behind an icon |
| `--series-rest` | `#64748B` | The small categories together in a chart |

---

## 3. Typography & Scale (Practical Fintech Strict System)

- **UI & Display:** `Plus Jakarta Sans` — **Two Weights Only (`400` Regular, `700` Bold)**
- **Account Numbers & Codes:** `IBM Plex Mono` — **Two Weights Only (`400` Regular, `700` Bold)**
- **All Currency Values:** `font-variant-numeric: tabular-nums` (`.tabular-nums-idr`)
- **Line Height:** Text (`14px`, `16px`) = **`1.5`** (`--leading-text`), Title (`20px`, `28px`) = **`1.2`** (`--leading-title`)
- **Grey Details Contrast:** **`>= 6.7 : 1`** across Light & Dark surfaces (`--text-secondary`, `--text-tertiary`, `--text-placeholder`)

- **Sizes:** only the steps `--type-display` (`30px`), `--type-title` (`28px`), `--type-subtitle` (`20px`, `text-xl`), `--type-body` (`16px`, `text-base`) and `--type-caption` (`14px`, `text-sm`), the sign-in pages and the bank card included. One extra, `12px` (`text-xs`), is kept for the bottom bar labels, badges and the small lines on the bank card. The amount in `TransactionSheet` shrinks on its own as it grows longer, to stay on one line.

On phones (below `640px`) the steps shrink to `26px` / `24px` / `17px` / `15px` / `13px`. Form inputs stay at `16px`, so iOS does not zoom. In lists, a name takes at most `55%` of the card width and ends in `…`.

| Role | Size | Weight | Line Height | Notes |
|---|---|---|---|---|
| Page Title / Hero Balance (`H1`) | `28px` (`1.75rem`, `.type-title`) | `700` | `1.2` | Page titles, hero ATM card balance |
| Section Title / KPI (`H2`, `H3`) | `20px` (`1.25rem`, `.type-subtitle`) | `700` | `1.2` | Card headers, modal titles, compact card balances, secondary KPIs |
| Body / Inputs / Primary Row | `16px` (`1rem`, `.type-body`) | `400` / `700` | `1.5` | Body copy, form inputs (prevents iOS zoom), transaction titles, CTA labels |
| Caption / Metadata / Labels | `14px` (`0.875rem`, `.type-caption`) | `400` / `700` | `1.5` | Field labels, timestamps, categories, badges, sidebar navigation, secondary buttons |
| **Exception 1 (Compact Micro)** | `12px` (`0.75rem`) | `400` / `700` | `1.2` / `1.5` | Strictly reserved for Mobile Bottom Nav labels & micro-badges inside ATM cards |
| **Exception 2 (Hero Input)** | `40px - 48px` (responsive) | `700` | `1.2` | Strictly reserved for the `TransactionSheet` hero amount input |

---

## 4. Layout, Geometry & Interaction Tokens

- **Spacing Rhythm:** Strict 4px/8px grid (`gap-2`, `gap-3`, `gap-4`, `gap-5`, `p-4`, `p-5`, `p-6`, `space-y-5`, `space-y-6`).
- **Radius System:**
  - `--radius-card`: `20px` (standard Bento tile / Neo-bank panel)
  - `--radius-hero`: `24px` (ATM virtual card / modal sheet)
  - `--radius-control`: `12px` (buttons, text inputs, selects, date pickers)
  - `--radius-pill`: `9999px` (status chips, segmented controls, filter pills, avatars, mobile `+` FAB)
- **Shadow Hierarchy:**
  - Cards: ultra-subtle hairline lift (`0 1px 2px rgba(4, 27, 54, 0.04)`) — structure comes from contrast and border, not foggy drop shadows.
  - Popovers / Modals / Mobile Dock: clean elevated shadow (`--shadow-popover`, `--shadow-modal`, `--shadow-dock`).
- **Touch & Keyboard Standards:**
  - Minimum interactive hit target: `44px` height on primary/mobile controls (`min-h-[44px]`).
  - Every interactive element shows `cursor: pointer` when enabled, `cursor: not-allowed` when disabled, and a high-contrast `2px solid var(--brand-focus)` `:focus-visible` outline.
  - All dialogs, sheets, drawers, and dropdowns close via `Escape`.
  - Dropdowns and calendars open upward when there is too little room below, and scroll when they are taller than the room they have. They never run off the screen.
  - Respect `@media (prefers-reduced-motion: reduce)`.

### The same on every page
- **Page header (`PageHeader`):** title, one line of description from `sm`, then the controls. The controls are `44px` high and stay together: they move below the title as one group. From `lg` the title is for screen readers only, because the topbar already shows it. A page that is opened from another one and is not in the menu gets `back`, a chevron before the title.
- **One filled button per page:** the main action in the header. Every other button is `btn-secondary` or plain text.
- **Space at the end:** below `lg` the page keeps enough room under its last row for the bottom bar and the `+` button.
- **Messages (`useFeedback().notify`):** saved, failed and info messages appear at the top of the screen, never at the top of a page that is scrolled away. Errors stay longer and go at the next try. Something done with one tap carries an `Undo` in its message (`action`).
- **Deleting (`useFeedback().confirm`):** our own dialog names what will be deleted and what happens to the rest. It starts on Cancel. No `window.confirm`.
- **Empty amounts:** an optional amount starts empty with a light `0`. Nothing that looks filled in may be an example.
- **Due dates:** overdue, soon and later have one colour each, from `urgencyColor()`.
- **Names:** `Savings Goals` and `Exports & Backup` in the menu, the title and links.
- **Language and currency:** the app is in English and in rupiah, server messages included. Rupiah stays the only currency. Bahasa Indonesia, following the device language by default, is the next project; its choice will join the Display card in App Settings once the whole app is translated (`AVAILABLE_LANGUAGES`).
- **Amounts (`formatIDR`, `formatSignedIDR`, `formatAmount`):** totals and balances carry `Rp`, rows do not. Two choices in App Settings, kept per device (`finrest_show_rp`, `finrest_thousands_k`), change every amount at once: `Show Rp` (on) and `Shorten thousands to K` (off). K is exact and never rounds: `1.500 K`, `64,5 K`, `1.500,25 K`; below 1.000 an amount stays as it is. Amount fields, the PDF, Excel and CSV files and the chart axes keep their own format.

---

## 5. Section Architecture Blueprint

### Shell Navigation (`AppShell`, `MobileBottomNav`)
- **Desktop Sidebar (`244px`):** Clean brand mark, crisp `rounded-[12px]` primary `+ Add Transaction` CTA, grouped navigation without noisy hover backgrounds (color + crisp left indicator bar on active item), and compact single-line user card + icon-only Dark Mode toggle docked at the bottom.
- **Topbar (`60px`):** Flush-right layout; desktop shows current section title on the left (no static `"Shift + P privacy"` badge — shortcut lives in the privacy button tooltip); mobile shows hamburger + compact `F` emblem; right side holds Privacy Mode icon button + clean profile trigger (`Display Name | Avatar ▾`).
- **Profile Popover (Modernized):** Compact neo-bank card (`256px`), clean header with avatar + name + email on subtle tinted surface (retiring the legacy corporate skyline banner), hairline divider, and clean action rows (`Settings`, `Log out`).
- **Mobile Bottom Dock:** Sleek frosted translucent floating bar (`backdrop-blur-xl`), 4 crisp tabs (`Home`, `Cashflow`, `Payday`, `Cards`) with color-only active highlight, and a signature elevated Ocean Blue `+` button in the center.

### Auth (`Login`, `Register`, `Reset Password`, `AuthScenePanel`)
- **Full-Bleed Split Layout (Desktop):** Clean 50/50 split (`min-h-dvh`) with the Day/Night atmospheric showcase panel on the left and a focused, frameless form workspace on the right (no double-card boxing or floating outer header/footer clutter).
- **Modernized Day/Night Showcase (`AuthScenePanel`):** Retains the beloved interactive Day/Night theme switch (`SquishSwitch`), replacing the 2020 landscape hills/trees with a sleek modern fintech atmospheric visual: Ocean Blue aurora/sky horizon glow, layered glass virtual Finrest debit card + live Payday Split 1:1 mini widget, and bold display typography.

### Dashboard (`Home`)
Few figures outside the card: debt is in Debt Payoff, net worth and runway only in the PDF report. One column in this order on phones and tablets:
1. **Greeting** with the name, nothing beside it.
2. **Account row:** the bank logos and `View cards`, without a heading. It opens a small menu (220px, logo and name only, scrolls after five) over the page, so nothing below moves; `Finrest Card` (everything together, with the Finrest sign) comes first. Choosing one shows it on the card below. There is no second picker.
3. **`AtmBankCard` hero (`Finrest Card`):** `Total balance`, debt load, savings rate with the six-month trend, and the privacy button. It keeps its size for every account.
4. **`Left this month`** (or `Overspent this month`): the same words, figure and colour as Cashflow, over an income and expense bar with `In` and `Out`.
5. **`Upcoming Bills`** and, only when a budget is close to its limit, **`Budgets Near Limit`:** up to four rows each. A bill shows its name, its amount and how soon, without the date. A row opens its page.
6. **`Recent Cashflow`:** four rows.
7. **`Savings Goals`**.
8. **`Financial Health`:** the grade, `81 of 100`, and the one thing to fix first (`describeWeakestPillar`). The card opens Analytics, where the four parts are.

From `lg`: accounts and card (7 columns) beside `Left this month` and `Financial Health` (5), bills and budgets below, then `Recent Cashflow` (7) beside `Savings Goals` (5). Balances carry `Rp`; the other rows do not.

### Phase 2 — Operational Neo-Bank Core
- **Cashflow (`/transactions`):** Few numbers, one answer first. **Top, in this order:** a card with `Left this month` (or `Overspent`) over one `--type-display` number in green or red; a card with four framed controls, the period (`PeriodPicker`: at most 270px wide, a step arrow at each end) and the account, sort and search icons; then Expenses and Income as `.tone-button`s. Those two totals are framed like the filter controls, with only the arrow and the amount in the money colour, because tapping one filters the list. They take a soft tint, a coloured frame and an × while on, and stay whole while the list is filtered by type. The period opens one small panel, no calendar: step arrows for the year, a field for the day of the month, the twelve months, then a thin `Custom range` button (the field becomes `From – To`; a last day before the first is in the next month, so 25 to 24 is one pay period) and `Done`. Until Done it is a draft: the page does not change, and closing the panel another way drops it. As soon as there is a day in the field, or `Custom range` is on, a `Today` button comes in beside `Custom range` and goes straight to today. Sort offers the largest or smallest expense or income (one flat list, the date on each row; it turns the Expenses or Income button on with it) and the most or fewest entries per day (the count beside the date). The chosen order carries an ×: picking it again goes back to newest first. Search opens inside its card together with the categories used most, up to four for expenses and four for income in one scrolling row (only those of the type that is on). Tapping one filters the list and the totals to it, subcategories included, and gives it an ×. Transfers, savings and debt payments are found by typing those words. That card layout is for small screens only: from `lg` there are no cards, the period, account, sort and search controls form the first row, framed alike, and the number shares the second with the two buttons. There the controls carry text (sort from `xl`), the search field is always open, the same category suggestions drop down under it while it has the focus and no text, and the chosen category sits inside the field with its ×. **Daily ledger (`LedgerRow`, also used by Recent Cashflow on Home):** one panel for the whole list, the account under the name on narrow rows and in the middle on wide ones, bold date headings one step larger than the rows, without the current year, the daily result beside the date, one step smaller and bold, with its sign (`+516.000`, in minus out, green for a surplus, red for a deficit), only on days with two or more incomes or expenses, so the right column holds entries alone, no currency symbol on rows, no dividers, neutral icon circles. Income is green (no `+`), expenses are red and transfers are grey. The account name is dropped while one account is chosen. Keep `TransactionSheet` (Amount-First Sheet) as the gold standard.
- **Cards & Accounts (`/accounts`):** It answers "how much do I have, and where". `Total balance` (`ProgressSummary` without a bar) with the number of accounts under it, then one panel of rows in two columns from `md` under two quiet headings, `Everyday` and `Savings`, the fullest first. A row has the bank logo, the name, the goal it is saved for and the balance, red below zero. A row opens its sheet with the full ATM card, whose number can be copied, and `Transfer`, `See in Cashflow`, `Edit` and `Archive`; an account nothing refers to yet has `Delete` instead of `Archive`. Archived accounts wait in a closed list at the very bottom, only when there are any. The form asks for the bank, the name, the number and the balance, with the use and the holder under `More options`; cash needs no number. Editing the balance corrects it without an entry in Cashflow. A transfer starts without a destination, never offers the source as one, is recorded once and can be undone, with fee, date and note under `More options`. Archiving can be undone, and is refused while a bill or a savings goal uses the account.
- **Monthly Budgets (`/budgets`):** It answers "how much may I still spend". A card with `Left to spend` (`Left unspent` for a past month, `Over budget` in red) over one `--type-display` number and one bar, with what is spent of the total limit and the amount per day under it; from `lg` the bar sits beside the number. Below, one panel of rows (two columns from `md`), most used first: icon, name, the figure that matters (`35.500 left`, `12.000 over`) in bold, a bar, and under its left end what is spent of the limit in small grey text (`64.500 of 100.000`), as in the card above and on Home. Blue while there is room, amber from 80%, red only once the limit is passed: a limit used to the last rupiah is `0 left`. A row opens its sheet with the amount spent, the limit and `Remove limit`, so rows carry no buttons. `Copy Last Month` is a button only while the month is empty; otherwise it is in the `Set Limit` sheet. Essential or not is shown in Categories.

### Phase 3 — Analytics Bento & Utility Pages
- **Analytics & Score (`/analytics`):** It answers "am I doing well, and where does the money go", with a donut, bars and a line, all drawn without a chart library. **Score:** the ring, the grade, the one thing to fix first, then the four parts, each with a mark (a check, an exclamation mark, a dash while it is not set up) and one figure. A row opens the page where that part can be changed. Savings rate and debt payments are averages of the last three full months, from the first with income on, and a small line names those months. The running month only counts while there is no income before it, so the score does not fall at the start of a month. **`Spending`:** the total in the middle of the donut and the list beside it (under it on phones): the five largest categories, each in the colour that is also behind its icon, then one grey `N more categories` row that opens (up to six are all shown); transfer fees count as `Transfer Fees`, so the total equals Cashflow. Choosing a slice or a row puts its name, amount and share in the middle, fades the others and offers `See in Cashflow`, which opens that category in that month; a mouse only has to point. The month picker is in this card and changes nothing else. The old month stays faintly in view while the new one loads, and the month is in the address, so Back returns to it. **`Income and expenses`:** two bars per month under the amounts of one month, the running one until another is chosen. `6M` and `12M` appear once there are entries older than six months. **`Spending pace`:** what is spent this month as a solid line up to today, against the same days of last month in dashed grey, with the difference as the one large figure (`Rp 900.000 less` `than by this day in November`). Pointing at a day shows both amounts. The last two share `ChartFrame`: a finger taps or slides sideways, up and down still scrolls the page, and the arrow keys work. Amounts beside a chart are short (`5M`), and long amounts shrink instead of being cut off. Everything is under each other on phones, in this order. On tablets the score stands beside its parts and the two charts over time beside each other. From `xl`: score (5 columns) beside the donut (7), bars (7) beside the line (5). Net worth, burn rate and runway are only in the PDF report.
- **Debt Payoff (`/debts`):** What is owed, then the debts, then when they can be gone. `Remaining debt` is the same card as on Monthly Budgets (`ProgressSummary`), and the debts are the same rows (`ProgressRow`): name, what is left, a bar, and the next payment (`450.000 due on the 20th`). A row opens its sheet with the details, the VA number to copy, `Record Payment`, `Edit` and `Delete`. One plan card answers `Debt-free by` with one month and how much sooner that is than the minimum payments; `Extra a month` starts empty, `Pay off first` is one choice (`Highest interest`, `Smallest debt`, `My own order`, the same words in Payday Split) and the cheaper order is named only when there is one. The choice also orders the rows and is kept on the device. The schedule opens in a sheet with three columns and every month. The form asks seven things; the rest is under `More details`. From `lg` the plan (5 columns) stands beside the debts (7).
- **Savings Goals (`/savings`):** How much is put aside, then the goals. `Total saved` is the same card as on Monthly Budgets and Debt Payoff (`ProgressSummary`), and the goals are the same rows (`ProgressRow`, two columns from `md`): the logo of the bank, the name, what is saved, a bar, and under it the target and, only with a monthly deposit, the month it is reached (`Nov 2028`), or `Reached` in green. A row opens its sheet with the details, the account number to copy, `Add Money`, `Edit` and `Delete`; the account and its money stay when a goal is deleted. `Add Money` asks for the amount and the account, which starts on the fullest one that is not a goal itself, and can be undone from its message. The form asks for a name, a target and the account it is saved in; the monthly deposit, target date, priority and `Emergency fund` are under `More options`. The emergency fund has no calculator: its sheet tells how many months of essentials it covers and what the months from App Settings take, with `Use as target`. Without one, the list ends with `Start an emergency fund`.
- **Payday Split (`/planner`):** It answers "where does this paycheck go". Three fields (the paycheck, the essentials, the account it arrives in), the rest under `More options`. Only known amounts are filled in: the salary recorded this month and the average of essential spending. The result stands beside the form from `lg`, changes while typing and has no preview button: one figure, one bar in the colours of its rows, one row for each place the money goes. Money without a place is `Not assigned`, in striped grey, with a link that creates the missing savings goal. `Create Checklist` can always be pressed and goes to the field that is missing. A month has one checklist, and while it is there the form is hidden: `Left to send` (`ProgressSummary`), then the transfers. A transfer opens its sheet with the account number to copy and `Mark as Sent`, which records the transaction; it can be undone from the message and from the sheet. Deleting that transaction in Cashflow makes the transfer not sent again. Other months are in one closed list below.
- **Categories (`/categories`, opened from App Settings):** One panel of rows under quiet group headings (`Daily needs`), two columns from `md`. A row is one tap: icon, name, a star only when it is a favorite, and the number of subcategories in small grey text (the number alone on narrow phones). Everything else is in its sheet: icon and name, `Favorite`, `Essential`, the subcategories as chips, `Move to another place` and `Delete`. A subcategory opens on top of its parent and returns to it. Subcategories follow the `Essential` mark and the group of their parent. Search lists every match by itself, with `Part of …`. Choosing a category for a transaction is a separate sheet (`CategoryPicker`) and manages nothing.
- **Recurring Bills (`/recurring`):** It answers "what do I still have to pay". `Left to pay in December` (`ProgressSummary`) counts every bill and debt payment due until the end of the month, missed ones included, with `1 of 3 paid` under the bar. Below, one panel of rows in two columns from `md`, each bill once, under quiet headings: `This month`, `Later` and `Income`. A row has an icon, the name, the amount, and a small line that tells how long until it is due in the last week (`Overdue by 12 days`, `In 3 days`) and the date before that; `Weekly`, `Yearly` or `3 to pay` stands at its right end. Income is green and never warns. A row opens its sheet with the amount to correct, `Record Payment` (or `Record Income`), `Edit` and `Delete`. The entry is dated today, a due date is recorded once, and it can be undone from its message; deleting the entry in Cashflow makes the bill due again. A debt shows its VA number to copy, and its `Record Payment` opens the payment form on Debt Payoff. The form starts empty apart from `Every month` and an only account; the category can wait.
- **Exports & Backup (`/reports`):** Take data out, or bring it back, in two cards of three rows that fit one phone screen (beside each other from `md`). **`Download`** holds the month picker and a button for each file, and one tap downloads it: the monthly report as `PDF`, the transactions of that month and those of its whole year (`All of 2026`) as `Excel` or `CSV`. A month without entries gives a message, never an empty file. The PDF is one quiet page in most months: four figures, spending per category, budgets, net worth with average spending and runway, savings goals and debts. Balances and debts are those at the end of the month, and account numbers are always masked. **`Backup & import`** has the only filled button, `Back Up`, with the day of the last backup on this device under the name; `Restore a backup` and `Import a bank statement` open the file picker and then a sheet. `Restore this backup?` shows transactions, last entry and accounts now and after, downloads a copy of what is there first, and can be undone from its message. On the narrowest phones the row icons make room for the names.
- **App Settings (`/settings`):** Three short cards that fit about one phone screen, beside each other from `lg` (`Display` and `Money` | `Account`), no filled button on the page. **`Display`:** `Show Rp` and `Shorten thousands to K` as switches, each with an example in the current format under it. **`Money`:** `Categories` and `Emergency fund` (the household and the months, `Single, no dependents · 6 months`), which opens a sheet. **`Account`:** the profile row (photo, name, email) opens a sheet for the photo and the name, saved together; `Change password` opens a sheet that also tells Google accounts they have none; `Install Finrest` only while it is not installed and the browser can (on iPhone, how to add it); `Sign out everywhere` and `Reset all data` in red. Sign out asks with the app's dialog. Reset opens a sheet that says what goes and what stays, offers `Download Backup First`, and is undone from its message while the page is open. The theme and the eye icon live in the app's bars, not here.

---

## 6. Phased Implementation Roadmap

- **Phase 1 (Current):** `DESIGN.md` v3 + `app/globals.css` v3 tokens + `AppShell` & `MobileBottomNav` + Modernized Auth (`AuthScenePanel`, `login`, `register`, `reset-password`) + **Dashboard Bento Redesign**.
- **Phase 2:** `Cashflow` (`/transactions`), `Cards & Accounts` (`/accounts`), `Monthly Budgets` (`/budgets`).
- **Phase 3:** `Analytics` (`/analytics`), `Debt Payoff` (`/debts`), `Savings` (`/savings`), `Payday Split` (`/planner`), `Recurring` (`/recurring`), `Reports` (`/reports`), `Settings` (`/settings`).
