# PRODUCT.md

Naji is a ledger for people who trade items, characters, and currencies in MMORPGs. It is the only product document; behavior not yet built is described as the promise.

## Problem

People who buy and sell items, characters, and currencies in MMORPGs need to know how much they hold in each account, how much they paid for the stock, and how much they earned from sales. Purchases and sales made on different dates must stay linked through acquisition cost, even when the stock comes from several purchases.

## Goal

Centralize the record of trades already made, so the user can follow stock, average acquisition cost, and realized profit in one place.

The MVP works when a user can create a login, register a purchase, sell part of the lot, and see the remaining balance and the realized profit on the dashboard.

The first audience is resellers who trade mainly MMORPG items in BRL and need to track stock and profit by game, account, and server.

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

A solo reseller trading in BRL who records trades right after making them. Desktop is the main setting, but logging and checking stock from a phone is a real use, so the web app must work well on small screens.

## Positioning

Naji speaks the vocabulary of MMORPG trading: games, accounts, servers, items, characters, and in-game currencies are first-class concepts, not generic transaction categories. A spreadsheet or general finance app does not model stock per game, account, and server.

## Operating Context

Trades happen in the games and in chats with customers; Naji only records them afterwards. All values are in BRL, the interface is in Portuguese (Brazil) or English (United States), and a single user owns each ledger.

## Product Principles

- The ledger is the truth: stock, average cost, and realized profit always follow from the recorded transactions.
- Speak the trader's vocabulary: game, account, server, and category, never generic finance jargon.
- Fast to record, easy to scan: logging a trade is the most frequent task and must stay short on desktop and phone.
- Money is exact and legible: `R$ 1.234,56` or `$1,234.56` following the language, with precise BRL values kept internally.

## MVP scope

| Feature              | Description                                                                                               |
| -------------------- | --------------------------------------------------------------------------------------------------------- |
| **Sign Up / Log In** | Create a login, access your own data, and end the session.                                                |
| **Transactions**     | Register, view, search, filter, edit, and delete purchases and sales.                                     |
| **Dashboard**        | Follow financial indicators and activity by period.                                                       |
| **Inventory**        | See the current stock of each asset, and where it sits, with its average cost.                            |
| **Categories**       | Each game has its own categories, each with an icon. Accounts, servers, and assets live on that game too. |
| **Customers**        | Register the people you trade with and see a summary per customer.                                        |

The interface is in Portuguese (Brazil) and English (United States). All financial values are in BRL. Naji records trades already made; it does not buy or sell inside the games.

Out of scope: initial stock entry, transfers between accounts, swaps between assets, fees on operations, and email confirmation at sign-up.

## Money format

Money display follows the selected language: `R$ 1.234,56` in Portuguese (Brazil) and `$1,234.56` in English (United States). The dollar sign is a display symbol over the same BRL number; there is no exchange rate. Money inputs accept and show the active format. Internally, totals keep 2 decimals and cost, cost of sale, and profit keep 10; indicator sums use the precise values and are rounded only for display.

## Concepts

| Concept       | Definition                                                                                                            |
| ------------- | --------------------------------------------------------------------------------------------------------------------- |
| `User`        | A person who signs in and owns their data.                                                                            |
| `Game`        | An MMORPG registered by the user.                                                                                     |
| `Account`     | An MMORPG account linked to a game. Organizes entries and identifies the balance available per account.               |
| `Server`      | The server on which a trade takes place. Omitted server is a separate stock pile.                                     |
| `Category`    | A classification of a game's assets, such as `Item`, `Character`, or `Currency`. A new game starts with those three.  |
| `Asset`       | A traded asset in a game: an item, a character, or a currency. A currency is an asset in the `Currency` category.     |
| `Customer`    | Optional counterpart of a transaction: a person you buy from or sell to.                                              |
| `Transaction` | The record of a purchase (`Buy`) or sale (`Sell`) already made. A transaction may include up to three private photos. |
| `Inventory`   | Quantity and acquisition cost of the assets that remain in stock.                                                     |

The interface calls the traded entity **Asset** in en-US and **Ativo** in pt-BR.

## Functional requirements

### Sign Up / Log In

- Create a login with first name, last name, email, and password, with immediate access after sign-up.
- Sign in and sign out.
- Restrict access to the data of the authenticated user.
- Open Account from the user menu to change the name, profile photo, and password. A password change invalidates the other sessions.

### Transactions

- List the history of purchases and sales with search, filters, and pagination. Each row shows the date, type, game, asset, account, and server.
- Create, edit, and delete transactions.
- When the current scope resolves to one game, a new entry starts in that game. Otherwise, suggest the `Game` of the user's last successfully registered entry, with the only registered game as a fallback. `Account`, `Server`, and `Asset` start empty (No account / No server, no asset).
- Suggested and defaulted fields stay editable; incompatible selections are cleared when the user changes game or asset.
- Clicking a transaction row opens a read-only detail of that purchase or sale, including its photos. Edit stays on the pencil (and on Edit in the dialog). Recent transactions on a customer open the same detail.
- Offer autocomplete to pick registered assets.
- Allow registering a new asset by name and category during its first purchase. Within each game, trim surrounding whitespace and reject a name that differs from an existing asset only in letter case. Keep the spelling of the saved name.
- Show the available stock for the selected Account and Server when registering a `Sell`. If that pile is empty and the asset has stock in exactly one other pile, fill that location. Other piles with stock are listed next to the selected balance.
- Show updated results after a successful create, edit, or delete.

Transaction fields, in form order:

| Field      | Requirement                                                                                                                                                                                                                      |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Type`     | `Buy` or `Sell`.                                                                                                                                                                                                                 |
| `Game`     | Required. Determines the options for `Account`, `Server`, `Category`, and `Asset`.                                                                                                                                               |
| `Date`     | The date and time the trade took place, to the minute.                                                                                                                                                                           |
| `Asset`    | The traded asset. After its first registration, it is picked from existing assets.                                                                                                                                               |
| `Quantity` | Positive integer. New entries start at `1`. Clearing it is invalid on Save.                                                                                                                                                      |
| `Total`    | Total paid on a purchase or received on a sale, in BRL. Must be positive. The unit value is `Total` divided by `Quantity`. Money inputs mask as `R$ 1.234,56` or `$1,234.56` while typing; the stored value is a decimal string. |
| `Customer` | Optional. Can be created inline in the form.                                                                                                                                                                                     |
| `Account`  | Optional, including on `Sell`. When set, must belong to the selected game. Omitted account is a separate stock pile, not a sale from any named account.                                                                          |
| `Server`   | Optional for every asset, including currencies. Omitted server is a separate stock pile.                                                                                                                                         |
| `Note`     | Optional text.                                                                                                                                                                                                                   |
| `Photos`   | Optional, 0–3 private images. Stored as JPEG and served only to the owner.                                                                                                                                                       |

### Dashboard

For the selected period and filters:

| Indicator      | Definition                                       |
| -------------- | ------------------------------------------------ |
| `Purchases`    | Sum of the totals of purchases.                  |
| `Sales`        | Sum of the totals of sales.                      |
| `Profit`       | Sum of the realized profits and losses on sales. |
| `Transactions` | Number of purchases and sales registered.        |

The dashboard shows operations by period, realized and cumulative profit, margin and ROI by the same buckets (day, week, or month), realized profit by game and by category, top customers, and top assets by realized profit or sales volume (sale totals). Assets in separate games rank separately even when their names match. With multiple games in scope, each ranked asset shows its game. A ranking link opens Transactions with the effective dates, compatible filters, and the selected row's narrower filter. Profit by category is one row per name: the same name on several games (Item, Currency, a custom category) is one total. Opening that row filters transactions by every matching category.

`Margin` is realized profit divided by sales for that bucket, as a percentage, and is absent when the bucket has no sales. `ROI` is realized profit divided by the cost of those sales (sales minus profit), as a percentage, and is absent when that cost is not positive.

### Inventory

The `Inventory` page includes each asset with at least one matching position whose quantity is nonzero, even when its positions cancel out. Quantity is the signed sum of those positions. The table groups assets by game when several games are in scope and shows each visible group's total stock cost. Expanding an asset shows the stock per account and server. The page filters by `Game`, `Account`, `Server`, `Category`, and `Asset`, and searches by asset name.

`Inventory` is the current balance, with no period. When it consolidates the same asset across accounts or servers, the average unit cost is the sum of matching stock costs divided by the sum of positive quantities. Positive positions with zero cost count toward that denominator. If all matching positions are negative, the average is unavailable. For example, positions of +1,000 at a total cost of R$ 250,00 and −1,000 have zero net units, average cost R$ 0,25, and total cost R$ 250,00. Each sale uses the average cost of its source stock.

### Categories

- Each game owns its categories. Creating a game also creates `Item`, `Character`, and `Currency`, and further categories are added on that game. Pick an icon for each from a curated Lucide set. The icon marks the category's assets wherever they are listed.
- Accounts, servers, categories, and assets are managed on the game. A user cannot have two games whose names differ only by letter case. Account, server, and category names are unique within their game. Asset names are unique within their game regardless of letter case.

### Customers

- Register customers with a name and an optional phone in E.164, entered with a country calling-code selector (Brazil by default).
- Select a saved phone number in the customer list to open a WhatsApp chat in a new tab.
- The customer list shows, per customer: total bought from them, total sold to them, number of transactions, realized profit on sales to them, and the date and time of the last transaction, optionally for a period.
- A customer detail shows the same summary over all time and their recent transactions with game names. A recent transaction link opens its exact row in that game's history for the selected period. View all opens the same period across all games.
- A customer is optional on a transaction. Transactions without a customer are left out of customer rankings.

### Filters

`Transactions` and `Dashboard` filter by `Game`, `Account`, `Server`, `Category`, `Asset`, and `Customer`; `Inventory` filters by the same, without `Customer` and without a period.

- A specific `Account` or `Server` includes only operations with that id, not transactions with no account or server.
- The `All servers` view also includes transactions with no server.
- On the dashboard, the period limits the indicators and the chart. `Inventory` has no period.
- The Game selector sets the operating scope shared by Dashboard, Transactions, and Inventory. With no game specified in the URL, the view includes all games, including future registrations. An explicit list includes the games named by those IDs. Sidebar navigation between those three screens carries game scope. Customers and Games are global.
- Account, Server, Category, and Asset options follow the selected games. With multiple games in scope, options show their game. Narrowing drops selections known to belong to excluded games. Clearing Game keeps other selections. Unavailable linked IDs stay restrictive and can be cleared.
- Clear filters clears secondary filters and period. Game has its own clear action.

## Business rules

### Data ownership and relations

- Each user owns their registries, transactions, and stock.
- Registries selected in a transaction must belong to the user and respect the links to the selected game.
- Each game has its own categories. An asset's category belongs to the same game.
- `Account` is optional on every transaction, including `Sell`. A sale without an account draws only from the no-account pile of that asset.
- `Server` is optional for every asset. A currency is not a special stock: it can have a server, and omitting it is the no-server pile.

### Stock identity

Stock starts at zero and is built only from registered transactions.

| Asset       | Stock identity                                                       |
| ----------- | -------------------------------------------------------------------- |
| Every asset | `User` + `Game` + `Account` (or none) + `Asset` + `Server` (or none) |

Null `Account` or `Server` is a distinct identity, not a wildcard. `Inventory` includes those piles, including a negative quantity. The balance in one account, server, or null pile cannot support a sale from another stock. A sale may exceed the quantity on hand, and that pile's quantity may go negative.

### Weighted average cost

Stock is valued at weighted average acquisition cost. For a stock with positive quantity:

`Average unit cost = Total stock cost / Stock quantity`

**Buy**

- Adds the purchased quantity to stock.
- Adds the total paid to the stock cost.
- Recalculates the average unit cost.

**Sell**

- Does not require stock. The selected pile's quantity may go negative. A sale never draws from another pile.
- Deducts the quantity sold. Units that were on hand take the average cost in force right before the sale. Units beyond that quantity have no acquisition cost. Selling every valued unit, or selling from an empty or negative pile, leaves the stock cost at zero.
- Computes the realized result:

`Cost of sale = Acquisition cost of the units that were on hand`

`Realized Profit = Sale total - Cost of sale`

The value of a sale does not change the acquisition cost of the remaining units. A purchase made while the quantity is negative keeps cost only for the units that remain after it; filling the short does not change the earlier sale. A purchase dated before the sale does, because history is replayed in order.

### History and retroactive changes

- Transactions are ordered chronologically by the minute they took place; ties are broken by registration order.
- A retroactive insert, edit, or delete recalculates the later operations of the affected stocks, including balances, average costs, and realized results.
- Deleting a purchase that a later sale drew from keeps the sale and reprices it from the stock that remains before it.

## Security and consistency

- Users can view and change only their own data; other users' resources answer as not found.
- Passwords are stored securely and never exposed.
- Sessions expire. Signing out invalidates the ended session so it cannot be reused.
- Data changes are protected against unauthorized and forged requests.
- Excess requests from one IP are refused with HTTP 429.
- A create, edit, or delete updates history, stock, and results consistently, with no partial changes.
- Concurrent operations on the same stock apply in one write, so two sales cannot each observe a stale balance.
- Resubmitting the same purchase or sale request with the same data returns the original result and changes stock and history once. If the submission key is reused with different data, the request is refused.
- Monetary values and acquisition costs keep enough precision to avoid distortions in balances and realized profit.

## Acceptance criteria

| Scenario                                                                                                                              | Expected result                                                                                                                                                                                                 |
| ------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Create a login with first name, last name, email, and password.                                                                       | The user gets immediate access to their own data. The sidebar shows their initials from that name.                                                                                                              |
| Open a new entry after registering a purchase.                                                                                        | The form starts in the sole game in scope, or suggests the game of the last purchase when several games are in scope. Account, server, and asset start empty. Switching game clears account, server, and asset. |
| Buy 2 units for R$ 200,00, buy 1 more for R$ 160,00, and sell 1 for R$ 180,00.                                                        | 2 units remain, average cost R$ 120,00, total cost R$ 240,00. Realized profit is R$ 60,00. For the period, the dashboard shows R$ 360,00 in purchases, R$ 180,00 in sales, and 3 transactions.                  |
| Buy 3.000 units of an asset in the `Currency` category for R$ 100,00, with or without a `Server`.                                     | The chosen stock pile rises by 3.000 units and the entry keeps the total of R$ 100,00.                                                                                                                          |
| Register an asset without `Server`.                                                                                                   | The entry is accepted. Stock uses the no-server pile for that asset (and account, if any).                                                                                                                      |
| Sell an asset that has no purchase.                                                                                                   | The sale is saved. The pile's quantity is negative by the quantity sold, its cost is zero, and realized profit equals the sale total. A purchase dated before that sale recalculates the profit.                |
| Sell without an account while a named account holds the same asset.                                                                   | The sale draws only from the no-account pile. If that pile has no stock, its quantity goes negative and the named account is unchanged.                                                                         |
| Sell from an account without enough balance, although another account holds the same asset.                                           | The sale is recorded on the selected account. Quantity there can go negative. The other account is unchanged.                                                                                                   |
| Delete a purchase that supports a later sale.                                                                                         | The purchase is deleted. The sale stays, and its cost of sale is recalculated from the stock that remains before it.                                                                                            |
| Resubmit a purchase after losing the response.                                                                                        | The original result is returned, a single purchase is registered, and the quantity is added to stock once.                                                                                                      |
| Resubmit a sale after losing the response, even with balance for another sale.                                                        | The original result is returned, a single sale is registered, the quantity is deducted once, and the realized result counts once.                                                                               |
| Consolidate on `Inventory` the same asset from two accounts, one with 2 units at R$ 100,00 each and another with 1 unit at R$ 160,00. | Consolidated stock is 3 units, total cost R$ 360,00, average unit cost R$ 120,00. A sale from the second account uses the unit cost of R$ 160,00.                                                               |
| Access another user's transaction or use an ended session.                                                                            | Access is refused.                                                                                                                                                                                              |
| Select a period that excludes an earlier purchase still in stock.                                                                     | Indicators and chart respect the period; `Inventory` shows the current balance.                                                                                                                                 |

## Resolved open points

The original PRD left three behaviors open. These are the decisions.

**Registry edit and delete policy**

- Renaming is always allowed.
- Deleting is rejected when transactions, stocks, or child records are linked.
- The game of an account, server, or asset cannot change.
- Changing an asset's category is allowed when the category belongs to the same game, and does not affect inventory.
- Deleting a customer with transactions is rejected; editing name and phone is free.

**Precision and rounding**

- Totals have 2 decimals; cost, cost of sale, and profit have 10 (half-even).
- Display uses 2 decimals, rounded half up, as `R$ 1.234,56` or `$1,234.56` following the language.
- Indicator sums use the 10-decimal values and are rounded only for display.

**Dashboard chart**

- One bucket per interval with purchases, sales, profit, and cumulative profit (running sum of profit from the start of the period).
- Granularity is day, week, or month. When not chosen: day up to 31 days, week up to 26 weeks, month beyond. Weeks start on Monday.
- Every bucket in the period is shown, with zeros where there was no activity.
