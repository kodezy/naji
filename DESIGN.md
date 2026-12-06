# DESIGN.md

The visual reference for Naji's web app: identity, tokens, components, layout patterns, charts, and motion. UI code follows this file. When the code and this file disagree, fix one of them in the same change.

## Direction and references

Naji is a tool for inventory, transactions, and profit. The interface is **dark, minimal, and compact**, built for reading data.

- **Hierarchy (Linear):** quiet chrome, strong content. One accent, few weights (400, 500, 600), borders and surface steps instead of shadows. The page title and the primary action are the only loud elements on a screen.
- **Density (Retool):** compact controls and table rows, many rows visible without scrolling, filters always at hand.
- **Patterns (VoltAgent/awesome-design-md):** used to spot patterns and to shape this file, never as a template to copy.
- **Identity:** the dragon monogram (`docs/assets/logo.png`) is the brand mark. Derived copies live in `apps/web/public/`: `favicon-32.png` (transparent), `apple-touch-icon.png` (180px on `#09090B`), `icon-512.png` (on `#09090B`), and `logo.png` (256px, transparent, trimmed) for the sidebar header (24–28px) and the auth screens. The first-tab splash uses a still inline SVG trace of `public/logo.png`.

## Accent rules

Lime `#A3E635` is the only accent. It is used **only** for:

1. the primary action (one per screen region: the page header action, a panel's Save, a dialog's confirm);
2. the focus ring (`ring`, 2px, on every interactive element);
3. active navigation (the active sidebar item's icon).

It is never used for data meaning: not for profit, not for Buy/Sell, not for chart series, not for selected dates, not for links, not for badges. Text on lime is always `primary-foreground` (`#09090B`).

Selections that are not navigation (selected day in the calendar, the "on" item of a toggle group, the active tab) use neutral steps: `foreground` on `background` for a selected date, `accent` surface for toggles and tabs.

## Financial colors and signs

Values carry their meaning without color; color only reinforces it.

| Case                             | Render                     | Color              |
| -------------------------------- | -------------------------- | ------------------ |
| Profit                           | `+R$ 60,00`                | `profit`           |
| Loss                             | `−R$ 20,00` (U+2212 minus) | `loss`             |
| Zero                             | `R$ 0,00`                  | `muted-foreground` |
| Not applicable (profit on a Buy) | `—`                        | `muted-foreground` |

- A grayscale screen reads correctly: the sign carries profit and loss, the label carries Buy and Sell.
- **Buy/Sell** is a neutral `Badge` (default variant: `muted` surface, `foreground` text) with a direction icon: `ArrowDownLeft` for Buy, `ArrowUpRight` for Sell. It never depends on color.
- Lime is never used for profit. `destructive` is for delete actions and errors only, never for losses.

## Tokens

Defined as hex in `apps/web/src/styles/tokens.css` (`:root`) and exposed to Tailwind through `@theme inline` as `--color-*`. Components use tokens (`bg-card`, `text-muted-foreground`), never raw colors. `apps/web/src/styles/tokens.test.ts` guards the names, the accent, and the contrast floors below.

The app has one theme, dark (`<html class="dark">`, `color-scheme: dark`). shadcn's `secondary` and `accent` tokens are **neutral hover and selection surfaces**, not the brand accent.

| Token                                       | Value                     | Scale           | Use                                                               | Contrast                                   |
| ------------------------------------------- | ------------------------- | --------------- | ----------------------------------------------------------------- | ------------------------------------------ |
| `background`                                | `#09090B`                 | zinc-950        | App canvas                                                        |                                            |
| `foreground`                                | `#F4F4F5`                 | zinc-100        | Body text                                                         | 18.10:1 on `background`                    |
| `card`, `popover`                           | `#18181B`                 | zinc-900        | Cards, panels, dialogs, menus, chart surface                      |                                            |
| `card-foreground`, `popover-foreground`     | `#F4F4F5`                 | zinc-100        | Text on those surfaces                                            |                                            |
| `muted`                                     | `#27272A`                 | zinc-800        | Subtle fills, skeletons, Buy/Sell badge                           |                                            |
| `muted-foreground`                          | `#A1A1AA`                 | zinc-400        | Secondary text (account, world, captions, table headers)          | 7.76:1 on `background`, 6.91:1 on `card`   |
| `secondary`, `accent`                       | `#27272A`                 | zinc-800        | Secondary button, hover and selected surfaces                     |                                            |
| `secondary-foreground`, `accent-foreground` | `#F4F4F5`                 | zinc-100        | Text on those surfaces                                            |                                            |
| `border`                                    | `#27272A`                 | zinc-800        | Separators, card and table borders                                |                                            |
| `input`                                     | `#3F3F46`                 | zinc-700        | Control borders                                                   |                                            |
| `primary`                                   | `#A3E635`                 | lime-400        | Primary action                                                    | 13.19:1 on `background`                    |
| `primary-foreground`                        | `#09090B`                 | zinc-950        | Text on `primary`                                                 | 13.19:1 on `primary`                       |
| `ring`                                      | `#A3E635`                 | lime-400        | Focus ring                                                        | 13.19:1 on `background`, 11.75:1 on `card` |
| `destructive`                               | `#EF4444`                 | red-500         | Delete actions, errors, invalid fields                            | 5.29:1 on `background`                     |
| `destructive-foreground`                    | `#09090B`                 | zinc-950        | Text on a solid destructive button                                | 5.29:1 on `destructive`                    |
| `profit`                                    | `#34D399`                 | emerald-400     | Profit values (text)                                              | 10.35:1 on `background`                    |
| `loss`                                      | `#F87171`                 | red-400         | Loss values (text)                                                | 7.19:1 on `background`                     |
| `chart-purchases`                           | `#0EA5E9`                 | sky-500         | Purchases line                                                    | 6.39:1 on `card`                           |
| `chart-sales`                               | `#D97706`                 | amber-600       | Sales line                                                        | 5.56:1 on `card`                           |
| `chart-cumulative`                          | `#E4E4E7`                 | zinc-200        | Cumulative profit line                                            | 13.96:1 on `card`                          |
| `chart-profit`                              | `#10B981`                 | emerald-500     | Profit bars (above zero)                                          | 6.98:1 on `card`                           |
| `chart-loss`                                | `#EF4444`                 | red-500         | Loss bars (below zero)                                            | 4.71:1 on `card`                           |
| `sidebar`                                   | `#09090B`                 | zinc-950        | Sidebar surface                                                   |                                            |
| `sidebar-foreground`                        | `#D4D4D8`                 | zinc-300        | Nav items                                                         | 13.46:1 on `sidebar`                       |
| `sidebar-primary`                           | `#A3E635`                 | lime-400        | Active nav icon                                                   |                                            |
| `sidebar-primary-foreground`                | `#09090B`                 | zinc-950        | Text on `sidebar-primary`                                         |                                            |
| `sidebar-accent`                            | `#18181B`                 | zinc-900        | Hover and active item surface                                     |                                            |
| `sidebar-accent-foreground`                 | `#F4F4F5`                 | zinc-100        | Hover and active item text                                        |                                            |
| `sidebar-border`                            | `#27272A`                 | zinc-800        | Sidebar edge                                                      |                                            |
| `sidebar-ring`                              | `#A3E635`                 | lime-400        | Focus ring in the sidebar                                         |                                            |
| `spotlight`                                 | `rgb(244 244 245 / 0.06)` | zinc-100 at 6%  | Skeleton shimmer, auth glow                                       |                                            |
| `glow`                                      | `rgb(244 244 245 / 0.32)` | zinc-100 at 32% | Card border glow near the pointer                                 |                                            |
| `radius`                                    | `6px`                     |                 | `rounded-md`, `rounded-lg`; `rounded-sm` is 4px, `rounded-xl` 8px |                                            |

Decisions within the spec's ranges:

- `input` is zinc-700, one step above the spec's zinc-800, so control borders stay visible on the canvas.
- `destructive-foreground` is dark (`#09090B`): white on red-500 is 3.76:1 and fails 4.5:1.
- Chart hues were stepped from the starting values (sky-400 / amber-400) to sky-500 / amber-600, and polarity bars use their own `chart-profit` / `chart-loss` (emerald-500 / red-500), because the 400 steps fail the validator's dark lightness band. Text keeps the softer `profit` / `loss` 400 steps.

## Typography

- **Font:** Inter Variable (`@fontsource-variable/inter`, self-hosted). Weights 400, 500, 600.
- **Sizes:** body 14px (`text-sm` on `body`); tables 13px (`text-table`, 18px line height); captions and badges 12px (`text-xs`); page title 18px semibold (`text-lg`); panel and dialog titles 16px semibold.
- **Numbers:** every number uses the `.tabular` utility (`font-variant-numeric: tabular-nums`). Money and quantity columns are right-aligned.
- **Controls:** 32px (`h-8`) on desktop, 40px (`h-10`) below 768px. Inputs and select triggers use 16px text below 768px (no zoom on focus) and 14px on desktop. `size="sm"` buttons and toggles are 28px on desktop (dense toolbars, pagination, row actions) and 36px on mobile.
- **Table rows:** 36px (`h-9`) for header and body cells; secondary text (account · world) sits inline after the asset name so rows stay one line.
- **Spacing:** page padding 16px mobile / 24px desktop; section gap 40px in long pages, 16px between related cards; form fields stack with 16px gaps, label to control 6px.

## Components

shadcn/ui (style `new-york`, `radix-ui` umbrella, `lucide-react` icons) is the only component base. Generic components live in `apps/web/src/components/ui` and know nothing about Naji's domain; Naji composites live in their area folder (`components/values`, `components/charts`, `components/transactions`, …).

**The `components/ui` rule:** add components with the shadcn CLI (`pnpm dlx shadcn@latest add <name>` in `apps/web`), then, before committing:

1. make the `cn` import `@/shared/cn` and remove any npm dependency the CLI added by mistake (`cn`, `next-themes`);
2. pin added dependencies to exact versions;
3. remove comments and `"use client"`;
4. restyle to this file: tokens only, `ring-2 ring-ring` focus, no `shadow-xs`/`shadow-sm` on in-flow elements, 32/40px heights, no lime outside the accent rules;
5. run `pnpm exec biome check --write .` and fix lint findings in the component itself.

Installed: `alert-dialog`, `badge`, `button`, `calendar`, `card`, `chart`, `command`, `dialog`, `dropdown-menu`, `input`, `label`, `popover`, `select`, `separator`, `sheet`, `sidebar`, `skeleton`, `sonner`, `table`, `tabs`, `toggle`, `toggle-group`, `tooltip`. Combobox is `Popover` + `Command`; date picker is `Popover` + `Calendar`.

Component notes:

- **Button:** `default` (lime, primary action only), `secondary`, `outline`, `ghost`, `destructive` (solid red, dark text), `link` (foreground with underline, not lime). Icon-only buttons need an `aria-label` and, where useful, a `Tooltip`.
- **Badge:** `default` (neutral, for Buy/Sell and counts), `outline` (quiet counts like "3 filters"), `destructive` (blocking state like "In use"). 20px tall, 4px radius.
- **Focus:** every interactive element shows `ring-2 ring-ring` on `:focus-visible`. Items inside menus and listboxes show a 1px inset ring plus the `accent` surface; the combobox search shows an inset ring on its row; tab panels and chart surfaces (keyboard focusable) show the 2px ring.
- **Invalid fields:** `aria-invalid` turns the border `destructive`; the message below uses `text-xs text-destructive` and is linked with `aria-describedby`. The focus ring stays lime.
- **Overlays:** `card` surface, 1px `border`, `shadow-md`/`shadow-lg` (the only place shadows are used: floating layers). Overlay backdrop is black at 60% for sheets, 50% for dialogs.
- **Sidebar:** 240px expanded, 48px collapsed to icons; below 768px it is an off-canvas `Sheet` opened from the page header. The active item uses the `sidebar-accent` surface, medium weight, and a lime icon. Tooltips with item names render only when the sidebar is collapsed.
- **Icons:** Lucide icons mark every nav item and its page title (muted), each stat card label, Buy/Sell in the form toggle, auth fields (user, mail, lock, show/hide password), and Save buttons (check, spinner while submitting). Icons are `muted-foreground` unless they sit in a button.
- **Toasts:** `Toaster` (Sonner) is mounted once in `apps/web/src/app/providers.tsx`, dark theme, `popover` surface. `TooltipProvider` is mounted there too.
- **Calendar:** weeks start on Monday, matching the dashboard's weekly buckets. Selected days use `foreground` on `background`, range middles use `accent`.

## Layout patterns

- **App shell:** shadcn sidebar block. Brand mark (28px) and name at the top, navigation (Dashboard, Transactions, Customers, Games, Categories), user menu at the bottom. The trigger shows the profile photo when set, otherwise a circle with the initials of first and last name, plus the full name. The menu has Account (name, photo, password in a dialog) and Sign out. The page header (56px, bottom border) holds the mobile nav trigger, the page title, and the primary action on the right.
- **Toolbar:** one row above the content: period (`DateRangePicker`), search, a "Filters" button, active-filter chips, and "Clear filters". On desktop the button opens a `Popover` with the six selects (Game, Account, World, Category, Asset, Customer) in two columns; on mobile it opens a `Sheet`. The button shows the active count, and the chips wrap only when many filters are active.
- **Table:** `table-layout: fixed` with a `colgroup` of set widths; header in `muted-foreground` 13px medium; rows 36px with a `border` separator and `muted/40` hover; numbers right-aligned and tabular; row actions in a trailing 48px column (`ghost` `icon-sm` button with a menu). On mobile the table scrolls inside its bordered container (`min-width` on the table); the page never scrolls horizontally. The pagination footer ("1–25 of 312", previous/next, page size) is always rendered.
- **Form defaults:** the New transaction form starts on today, the last used game, account, and world (suggestion), and picks the only game, account, or world when just one exists. Quantity shows a `1` placeholder, never a silent value.
- **Panel (New/Edit transaction):** right `Sheet`, 480px on desktop over a dimmed overlay, full-screen below 640px. Header (title and description, bottom border), a scrolling body with the form, and a footer with Cancel / Save pinned at the bottom (top border; on mobile Save stacks above Cancel). Focus starts in the first empty required field, is trapped while open, `Esc` closes, and focus returns to the trigger.
- **States**, rendered inside the table body at the same height so the layout never jumps:
  - **Loading:** `pageSize` skeleton rows at the 36px row height. Later loads keep the previous rows (dimmed) with a thin progress bar above the table.
  - **Empty:** an icon, a one-line title, one sentence of explanation, and one action ("New transaction", or "Create your first game" when there are no games).
  - **No results:** the same frame with "Clear filters".
  - **Error:** the same frame with what failed and "Try again" (`outline`). Mutations report errors with an error toast; field errors stay next to the field.

## Charts

Built on the shadcn `Chart` (Recharts). Series colors come from tokens through `ChartConfig` (`color: "var(--chart-purchases)"`), read in marks as `var(--color-<key>)`.

- **Palette** (validated with the dataviz `validate_palette.js`, `--mode dark --surface "#18181B"`, the `card` surface):

  | Pair               | Values                | Result                                                                                       |
  | ------------------ | --------------------- | -------------------------------------------------------------------------------------------- |
  | Purchases / Sales  | `#0EA5E9` / `#D97706` | All checks pass: L band, chroma, CVD ΔE 26.3 (protan), normal-vision ΔE 30.6, contrast ≥ 3:1 |
  | Profit / Loss bars | `#10B981` / `#EF4444` | All checks pass: CVD ΔE 8.1 (deutan), normal-vision ΔE 33.8, contrast ≥ 3:1                  |
  | Cumulative profit  | `#E4E4E7`             | Single neutral series by design (no categorical check); 13.96:1 on `card`                    |

  Ranking bars (`RankedBarList`) use one neutral step, `muted-foreground`. Status colors and the accent never appear as series colors.
- **One axis.** Purchases vs Sales shares one BRL y-axis. Profit lives in its own charts (bars per interval with a zero baseline, and a cumulative line with a zero baseline). No dual-axis chart anywhere.
- **Legend and labels:** two or more series always have a legend; on desktop the line ends also carry direct labels (series name, `muted-foreground`). Below 768px direct labels are dropped to avoid collisions and the legend plus tooltip carry identity.
- **Marks:** 2px lines without dots, bars capped at 28px with 4px rounded data ends, a horizontal grid only, no axis lines, tick labels in `muted-foreground` 12px, axis money as `R$ 1.234` (no decimals).
- **Tooltip:** crosshair on line charts, per-bar on bar charts; `popover` surface; values formatted with the money rules and an explicit sign for profit.
- **"View as table":** every `ChartCard` has a toggle that swaps the plot for a table of exactly the plotted values, formatted with `Money` / `SignedAmount`.
- **Draw:** on entrance, lines reveal along the stroke and bars grow from the zero baseline, 700ms, with the same arrival curve as `Reveal` (`cubic-bezier(0.22, 1, 0.36, 1)`). The sales line begins 100ms after purchases. A later series moves the existing marks to the new points. `isAnimationActive` stays at Recharts' `auto`, so `prefers-reduced-motion: reduce` shows the marks in place.

## Motion and reduced motion

Motion is quiet and neutral: it confirms and orients, and never carries data meaning. It does not use the accent as an effect color.

- CSS transitions (150ms) on color, background, border, opacity, and transform for hover, focus, and pressed states. Buttons scale to 0.98 while pressed. Popovers, menus, selects, and tooltips keep shadcn's fade/zoom enter and exit.
- **Page enter:** `PageTransition` fades and lifts each routed page in (220ms, 6px). `Reveal` staggers the dashboard stat cards and the main chart on first paint (280ms, 8px, 40ms steps). Enter only: nothing animates out, and table rows stay still. Charts draw in as described in Charts.
- **Logo splash:** on the first load of a tab, a `bg-background` overlay centers the still dragon mark for 1000ms (hold, then fade), then unmounts. `sessionStorage` (`naji.logo-splash.seen`) holds the visit so reload and in-app navigation do not replay it. Under `prefers-reduced-motion: reduce`, the overlay fades out in 400ms.
- **Skeletons** shimmer (`skeleton-shimmer`, neutral gradient) instead of pulsing.
- **Card glow:** every `Card` lights its 1px border near a mouse pointer (`card-glow`, `--glow`, tracked by `CardGlow` in `providers.tsx`). Neutral, border only, so content is never covered. Off for touch, coarse pointers, and reduced motion.
- **Auth screens** sit on a faded grid with a slow neutral glow (`auth-glow`).
- **Cursor trail:** `CursorTrail` (mounted in `providers.tsx`, so it runs across the whole app) draws a short comet of `foreground` behind a mouse pointer: 380ms, at most 2px, 22% opacity at the head, on a fixed, `pointer-events-none`, `aria-hidden` canvas. It is faint enough to read through and never intercepts input. Off for touch, coarse pointers, and reduced motion.
- `Sheet`: slide from its side, enter 200ms ease-out, exit 150ms ease-in, overlay fades. The New Transaction panel moves to Motion for React (`forceMount` + `AnimatePresence`, enter about 200ms ease-out, exit about 160ms ease-in, from the right on desktop and from the bottom on mobile) when it is built.
- Table rows stay still. Chart marks draw in (see Charts). Under `prefers-reduced-motion: reduce`, Recharts treats `isAnimationActive: "auto"` as off, so the marks appear in place. The global CSS duration cut does not reach this JavaScript animation.
- **Reduced motion:** `<MotionConfig reducedMotion="user">` wraps the app. Under `prefers-reduced-motion: reduce`, a global rule in `apps/web/src/styles/index.css` (unlayered, so it wins over utilities) cuts every CSS animation and transition to 0.01ms; Motion-driven elements use opacity only, and the cursor trail is not mounted.

## Money format

- Money is shown as `R$ 1.234,56`: pt-BR, BRL, 2 decimals, rounded half up for display, always tabular.
- Signed results use an explicit `+` or `−` before the currency: `+R$ 60,00`, `−R$ 20,00`; zero has no sign.
- Quantities use pt-BR grouping without decimals: `3.000`.
- Dates in tables and pickers use `DD/MM/YYYY`; chart ticks use `DD/MM`.
- Money inputs accept and show the same format.
- Numbers reach the screen only through the `Money`, `SignedAmount`, and `Quantity` components (`components/values`).

## Definition of done (UI acceptance criteria)

Viewports: desktop 1440×900 and mobile 390×844. "Auto" is covered by a web test; "Manual" is checked in the browser at both viewports before a screen counts as done.

| #     | Scenario                                                     | Expected result                                                                                                                                                                                                                        | Check                                                |
| ----- | ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| UI-1  | Desktop: open New Transaction from Transactions              | A 480px panel slides in from the right over a dimmed overlay. The table is still visible behind it. Cancel/Save stay visible while the form scrolls.                                                                                   | Manual                                               |
| UI-2  | Mobile: open New Transaction                                 | The panel is full-screen with a sticky footer. There is no horizontal scroll. Controls are at least 40px tall, and inputs use a font of at least 16px (no zoom on focus).                                                              | Manual                                               |
| UI-3  | User with no transactions                                    | The toolbar, table header, and footer render. The body shows the "no transactions yet" state with "New transaction".                                                                                                                   | Auto                                                 |
| UI-4  | Filters with no match                                        | The body shows the "no results" state with "Clear filters". Table structure and height are unchanged.                                                                                                                                  | Auto                                                 |
| UI-5  | First load, then search, filter, and paginate                | The first load shows `pageSize` skeleton rows at the same row height. Later, the previous rows stay until new data arrives. Column widths never change. CLS ≤ 0.1 in the DevTools Performance panel.                                   | Auto (skeleton count, fixed layout) + Manual (CLS)   |
| UI-6  | Keyboard only                                                | Every action is reachable with Tab in visual order. A visible accent focus ring appears on every interactive element. Comboboxes work with arrows/Enter/Esc. The panel traps focus, `Esc` closes it, and focus returns to its trigger. | Auto                                                 |
| UI-7  | `prefers-reduced-motion: reduce`                             | The panel opens and closes without movement (opacity only, ≤ 100ms). No other transform animation runs.                                                                                                                                | Auto (matchMedia mock) + Manual (DevTools emulation) |
| UI-8  | Grayscale (DevTools achromatopsia emulation)                 | Buy/Sell are distinguished by label, and profit/loss by sign. The active nav item is still identifiable.                                                                                                                               | Manual                                               |
| UI-9  | Money and quantities in the table                            | Values are right-aligned, use `tabular-nums`, and digits line up across rows.                                                                                                                                                          | Manual                                               |
| UI-10 | Contrast                                                     | Body text ≥ 4.5:1. Focus ring and accent against the background ≥ 3:1. `primary-foreground` on lime ≥ 4.5:1.                                                                                                                           | Manual (contrast checker)                            |
| UI-11 | Mobile Transactions                                          | Filters sit behind a "Filters" sheet with an active count. The table scrolls inside its container, and the page does not scroll horizontally.                                                                                          | Manual                                               |
| UI-12 | Change period or filters, then reload                        | The URL holds every filter, the period, `granularity`, and `metric`. A reload or a shared link restores the same view, and the back button restores the previous one.                                                                  | Auto                                                 |
| UI-13 | Dashboard period that excludes an earlier buy still in stock | Cards, series, and rankings follow the period. Inventory still shows the current balance.                                                                                                                                              | Auto                                                 |
| UI-14 | Click a top customer                                         | Transactions opens filtered by that customer, with the same period and filters in the URL.                                                                                                                                             | Auto                                                 |
| UI-15 | "View as table" on any chart                                 | The table shows exactly the plotted values, formatted with `Money`/`SignedAmount`.                                                                                                                                                     | Auto                                                 |
| UI-16 | Charts on desktop and mobile                                 | Purchases vs Sales has one y-axis, a legend, and a crosshair tooltip. Profit bars are colored by sign, with the sign in the tooltip. No label collisions at 390px width.                                                               | Manual                                               |
| UI-17 | First load of a tab                                          | The overlay plays, then the app is usable. Reload in that tab does not show the overlay again.                                                                                                                                         | Auto (tests) + Manual (browser)                      |
