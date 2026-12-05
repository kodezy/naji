# PRODUCT.md

Naji is a ledger for people who trade items, characters, and currencies in MMORPGs. It is the only product document; behavior not yet built is described as the promise.

## Problem

People who buy and sell items, characters, and currencies in MMORPGs need to know how much they hold in each account, how much they paid for the stock, and how much they earned from sales. Purchases and sales made on different dates must stay linked through acquisition cost, even when the stock comes from several purchases.

## Goal

Centralize the record of trades already made, so the user can follow stock, average acquisition cost, and realized profit in one place.

The MVP works when a user can create a login, register a purchase, sell part of the lot, and see the remaining balance and the realized profit on the dashboard.

The first audience is resellers who trade mainly MMORPG items in BRL and need to track stock and profit by game, account, and world.

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

A solo reseller trading in BRL who records trades right after making them. Desktop is the main setting, but logging and checking stock from a phone is a real use, so the web app must work well on small screens.

## Positioning

Naji speaks the vocabulary of MMORPG trading: games, accounts, worlds, items, characters, and in-game currencies are first-class concepts, not generic transaction categories. A spreadsheet or general finance app does not model stock per game, account, and world.

## Operating Context

Trades happen in the games and in chats with customers; Naji only records them afterwards. All values are in BRL, the interface is in English, and a single user owns each ledger.

## Product Principles

- The ledger is the truth: stock, average cost, and realized profit always follow from the recorded transactions.
- Speak the trader's vocabulary: game, account, world, and category, never generic finance jargon.
- Fast to record, easy to scan: logging a trade is the most frequent task and must stay short on desktop and phone.
- Money is exact and legible: `R$ 1.234,56` everywhere, with precise values kept internally.

## MVP scope

| Feature              | Description                                                                                          |
| -------------------- | ---------------------------------------------------------------------------------------------------- |
| **Sign Up / Log In** | Create a login, access your own data, and end the session.                                           |
| **Transactions**     | Register, view, search, filter, edit, and delete purchases and sales.                                |
| **Dashboard**        | Follow financial indicators, activity by period, and current stock.                                  |
| **Settings**         | Register games, accounts, worlds, and categories, set each game's currency, and change the password. |
| **Customers**        | Register the people you trade with and see a summary per customer.                                   |

The interface is in English. All financial values are in BRL. Naji records trades already made; it does not buy or sell inside the games.

Out of scope: initial stock entry, transfers between accounts, swaps between assets, fees on operations, and email confirmation at sign-up.

## Money format

Money is shown as `R$ 1.234,56`: Brazilian format, 2 decimal places, rounded half up for display. Money inputs accept and show the same format. Internally, totals keep 2 decimals and cost, cost of sale, and profit keep 10; indicator sums use the precise values and are rounded only for display.

## Concepts

| Concept       | Definition                                                                                                    |
| ------------- | ------------------------------------------------------------------------------------------------------------- |
| `User`        | A person who signs in and owns their data.                                                                    |
| `Game`        | An MMORPG registered by the user.                                                                             |
| `Account`     | An MMORPG account linked to a game. Organizes entries and identifies the balance available per account.       |
| `World`       | The game world a non-currency asset belongs to in a transaction.                                              |
| `Category`    | A classification of assets, such as `Item` or `Character`. New users get `Item`, `Character`, and `Currency`. |
| `Asset`       | A traded asset: an item, a character, or a currency.                                                          |
| `Currency`    | The `Asset` set in `Settings` as the game's currency. Its quantity is tracked per `Account`, with no `World`. |
| `Customer`    | Optional counterpart of a transaction: a person you buy from or sell to.                                      |
| `Transaction` | The record of a purchase (`Buy`) or sale (`Sell`) already made.                                               |
| `Inventory`   | Quantity and acquisition cost of the assets that remain in stock.                                             |

## Functional requirements

### Sign Up / Log In

- Create a login with email and password, with immediate access after sign-up.
- Sign in and sign out.
- Restrict access to the data of the authenticated user.

### Transactions

- List the history of purchases and sales with search, filters, and pagination.
- Create, edit, and delete transactions.
- When opening a new entry, suggest the `Game` and `Account` of the user's last successfully registered entry. If the selected asset requires a `World`, also suggest that entry's world when it belongs to the selected game.
- Suggested fields stay editable; incompatible selections are cleared when the user changes game or asset.
- Offer autocomplete to pick registered assets.
- Allow registering a new asset by name and category during its first purchase.
- Show the available stock balance when registering a `Sell`.
- Show updated results after a successful create, edit, or delete.

Transaction fields:

| Field         | Requirement                                                                                                                |
| ------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `Game`        | Required. Determines the options for `Account`, `World`, and `Currency`.                                                   |
| `Account`     | Required on every operation. Must belong to the selected game.                                                             |
| `Asset`       | The traded asset. After its first registration, it is picked from existing assets.                                         |
| `World`       | Required for any asset other than `Currency`. For `Currency`, it is neither shown nor filled.                              |
| `Type`        | `Buy` or `Sell`.                                                                                                           |
| `Quantity`    | Positive integer. Default 1.                                                                                               |
| `Total`       | Total paid on a purchase or received on a sale, in BRL. Must be positive. The unit value is `Total` divided by `Quantity`. |
| `Date`        | The date the trade took place.                                                                                             |
| `Customer`    | Optional. Can be created inline in the form.                                                                               |
| `Description` | Optional text.                                                                                                             |

### Dashboard

For the selected period and filters:

| Indicator         | Definition                                       |
| ----------------- | ------------------------------------------------ |
| `Total Purchases` | Sum of the totals of purchases.                  |
| `Total Sales`     | Sum of the totals of sales.                      |
| `Realized Profit` | Sum of the realized profits and losses on sales. |
| `Transactions`    | Number of purchases and sales registered.        |

Each indicator also shows its value for the previous period of equal length, for comparison.

The dashboard shows a chart of operations by period, top customers, top assets by realized profit, and an `Inventory` section with available quantity, average unit cost, and total stock cost of the selected assets.

`Inventory` is the current balance, regardless of the period chosen for the indicators and the chart. When the dashboard consolidates the same asset across accounts or worlds, the average unit cost is the sum of stock costs divided by the sum of quantities. Each sale uses the average cost of its source stock.

### Settings

- Register games, accounts, worlds, and categories.
- Set a `Currency` for each game.
- Change the password by providing the current one. The change invalidates the other sessions.

### Customers

- Register customers with a name and an optional phone.
- The customer list shows, per customer: total bought from them, total sold to them, number of transactions, realized profit on sales to them, and the date of the last transaction, optionally for a period.
- A customer detail shows the same summary over all time and their recent transactions.
- A customer is optional on a transaction. Transactions without a customer are left out of customer rankings.

### Filters

`Transactions` and `Dashboard` filter by `Game`, `Account`, `World`, `Category`, and `Asset`.

- A specific `World` includes the operations of that world.
- The `All worlds` view also includes `Currency` operations.
- On the dashboard, the period limits the indicators and the chart, not the current `Inventory` balance.

## Business rules

### Data ownership and relations

- Each user owns their registries, transactions, and stock.
- Registries selected in a transaction must belong to the user and respect the links to the selected game.
- Each game has its own `Currency`.
- Every transaction requires an `Account`, including `Currency` transactions.
- Transactions of assets other than `Currency` require a `World`; `Currency` transactions do not allow one.

### Stock identity

Stock starts at zero and is built only from registered transactions.

| Asset type                  | Stock identity                                  |
| --------------------------- | ----------------------------------------------- |
| Asset other than `Currency` | `User` + `Game` + `Account` + `Asset` + `World` |
| `Currency`                  | `User` + `Game` + `Account` + `Asset`           |

The balance in one account or world cannot support a sale from another stock. Negative stock is not allowed.

### Weighted average cost

Stock is valued at weighted average acquisition cost. For a stock with positive quantity:

`Average unit cost = Total stock cost / Stock quantity`

**Buy**

- Adds the purchased quantity to stock.
- Adds the total paid to the stock cost.
- Recalculates the average unit cost.

**Sell**

- Requires enough balance in the selected stock.
- Deducts the quantity sold and its acquisition cost, calculated at the average cost in force right before the sale. Selling the whole stock zeroes the cost exactly.
- Computes the realized result:

`Cost of sale = Quantity sold x Average unit cost in force`

`Realized Profit = Sale total - Cost of sale`

The value of a sale does not change the acquisition cost of the remaining units.

### History and retroactive changes

- Transactions are ordered chronologically by the date they took place; ties are broken by registration order.
- A retroactive insert, edit, or delete recalculates the later operations of the affected stocks, including balances, average costs, and realized results.
- If a change would make a later sale invalid for lack of balance, the change is refused and the affected sale is identified.
- A refused change preserves the previous history and stock.

## Security and consistency

- Users can view and change only their own data; other users' resources answer as not found.
- Passwords are stored securely and never exposed.
- Sessions expire. Signing out invalidates the ended session so it cannot be reused.
- Data changes are protected against unauthorized and forged requests.
- A create, edit, or delete updates history, stock, and results consistently, with no partial changes.
- Concurrent operations on the same stock cannot produce a negative balance or sales above the available quantity.
- Resubmitting the same purchase or sale request with the same data returns the original result and changes stock and history once. If the submission key is reused with different data, the request is refused.
- Monetary values and acquisition costs keep enough precision to avoid distortions in balances and realized profit.

## Acceptance criteria

| Scenario                                                                                                                                | Expected result                                                                                                                                                                                |
| --------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Create a login with email and password.                                                                                                 | The user gets immediate access to their own data.                                                                                                                                              |
| Open a new entry after registering a purchase, then pick another asset that requires a `World`.                                         | The form suggests the game, account, and world of the last purchase. All can be changed. Switching to a game incompatible with the suggested account and world clears them.                    |
| Buy 2 units for R$ 200,00, buy 1 more for R$ 160,00, and sell 1 for R$ 180,00.                                                          | 2 units remain, average cost R$ 120,00, total cost R$ 240,00. Realized profit is R$ 60,00. For the period, the dashboard shows R$ 360,00 in purchases, R$ 180,00 in sales, and 3 transactions. |
| Buy 3.000 units of `Currency` for R$ 100,00.                                                                                            | The account stock rises by 3.000 units, the entry keeps the total of R$ 100,00, and the form offers no `World`.                                                                                |
| Register an item without `World`, or a `Currency` with `World`.                                                                         | The entry is refused and stock is unchanged.                                                                                                                                                   |
| Sell from an account without enough balance, although another account holds the same asset.                                             | The sale is refused.                                                                                                                                                                           |
| Delete a purchase that supports a later sale.                                                                                           | The change is refused, the affected sale is identified, and the previous history and stock are preserved.                                                                                      |
| Resubmit a purchase after losing the response.                                                                                          | The original result is returned, a single purchase is registered, and the quantity is added to stock once.                                                                                     |
| Resubmit a sale after losing the response, even with balance for another sale.                                                          | The original result is returned, a single sale is registered, the quantity is deducted once, and the realized result counts once.                                                              |
| Consolidate on the dashboard the same asset from two accounts, one with 2 units at R$ 100,00 each and another with 1 unit at R$ 160,00. | Consolidated stock is 3 units, total cost R$ 360,00, average unit cost R$ 120,00. A sale from the second account uses the unit cost of R$ 160,00.                                              |
| Access another user's transaction or use an ended session.                                                                              | Access is refused.                                                                                                                                                                             |
| Select a period that excludes an earlier purchase still in stock.                                                                       | Indicators and chart respect the period; `Inventory` still shows the current balance.                                                                                                          |

## Resolved open points

The original PRD left three behaviors open. These are the decisions.

**Registry edit and delete policy**

- Renaming is always allowed.
- Deleting is rejected when transactions, stocks, or child records are linked.
- The game of an account, world, or asset cannot change.
- Changing an asset's category is allowed and does not affect inventory.
- Setting or changing a game's currency is allowed only if neither the current nor the new asset has transactions; the new asset must belong to the same game.
- Deleting a customer with transactions is rejected; editing name and phone is free.

**Precision and rounding**

- Totals have 2 decimals; cost, cost of sale, and profit have 10 (half-even).
- Display uses 2 decimals, rounded half up, as `R$ 1.234,56`.
- Indicator sums use the 10-decimal values and are rounded only for display.

**Dashboard chart**

- One bucket per interval with purchases, sales, profit, and cumulative profit (running sum of profit from the start of the period).
- Granularity is day, week, or month. When not chosen: day up to 31 days, week up to 26 weeks, month beyond. Weeks start on Monday.
- Every bucket in the period is shown, with zeros where there was no activity.
