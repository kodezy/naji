# PRODUCT.md

Naji is operations management for virtual economies. It keeps the trades and services of people who make money in games, with the stock, customers, and communities behind them, and shows acquisition cost and profit in one place. It is the only product document; behavior not yet built is described as the promise.

## Problem

People who buy and sell items, characters, and currencies in games, or sell their time as a service, need to know how much they hold in each account, how much they paid for the stock, and how much they earned. Purchases and sales made on different dates must stay linked through acquisition cost, even when the stock comes from several purchases.

## Goal

Keep a person's operations in one place, from what was bought and sold to the services still in progress, so the user can see how much they earned in a period, how much is tied up in stock, and which game, asset, customer, or community returns the most.

The core flow works when a user can create a login, register a purchase, sell part of the lot, follow a service to completion, and see the remaining balance and the realized profit in Performance.

The first audience is people who resell items, characters, and currencies, or sell services in games, mainly MMORPGs, and need to track stock and profit by game, account, and server.

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

A solo reseller or service seller who records trades right after making them and follows each service until it is done. Desktop is the main setting, but logging and checking stock from a phone is a real use, so the web app must work well on small screens.

## Positioning

Naji speaks the vocabulary of game trading: games, accounts, servers, items, characters, and in-game currencies are first-class concepts, not generic transaction categories. A spreadsheet or general finance app does not model stock per game, account, and server.

Naji is a specialized tool, not a general finance app. Profit is the realized profit from the amounts the user records; fees and other costs are not modeled. Naji shows the numbers; it does not recommend or predict.

## Operating Context

Trades happen in the games and in chats with customers, outside Naji. A person records a trade after it happens and follows a service from start to completion. Values are plain amounts with no currency attached, the interface is in Portuguese (Brazil) or English (United States), and a single user owns each ledger.

## Product Principles

- The ledger is the truth: stock, average cost, and realized profit always follow from the recorded transactions.
- Speak the trader's vocabulary: game, account, server, and category, never generic finance jargon.
- Fast to record, easy to scan: logging a trade is the most frequent task and must stay short on desktop and phone.
- Money is exact and legible: `R$ 1.234,56` or `$1,234.56` following the language, with precise values kept internally.

## Scope

| Feature              | Description                                                                                                        |
| -------------------- | ------------------------------------------------------------------------------------------------------------------ |
| **Sign Up / Log In** | Create a login, or use Google or Discord, access your own data, recover a forgotten password, and end the session. |
| **Transactions**     | Register, view, search, filter, edit, and delete purchases, sales, and services.                                   |
| **Services**         | Track the work you do for others, from in progress to completed, and see it count in sales and profit.             |
| **Performance**      | Follow financial indicators and activity by period.                                                                |
| **Inventory**        | See the current stock of each asset, and where it sits, with its average cost.                                     |
| **Game catalog**     | Each game has its own accounts and servers, plus assets and services, each with a category and an icon.            |
| **Customers**        | Register the people you trade with and see a summary per customer.                                                 |
| **Communities**      | Register where you trade, link customers to those places, and see figures per community.                           |
| **Assistant access** | Connect an AI app such as Claude or ChatGPT with one URL, choose what it may do, and disconnect it at any time.    |
| **Data export**      | Download one file with everything you recorded and its attachments.                                                |
| **Account deletion** | Erase your account and everything you recorded, at once and for good.                                              |

The interface is in Portuguese (Brazil) and English (United States). Financial values are plain amounts with no currency attached. Naji records trades and tracks services; it does not buy or sell inside the games.

Out of scope: initial stock entry, transfers between accounts, swaps between assets, fees on operations, changing the email of an account, magic links, other social providers, two-factor, and marketing or notification emails.

## Money format

Money display follows the selected language: `R$ 1.234,56` in Portuguese (Brazil) and `$1,234.56` in English (United States). The symbol is only formatting over the same number; there is no currency field and no exchange rate. Money inputs accept and show the active format. Internally, totals keep 2 decimals and cost, cost of sale, and profit keep 10; indicator sums use the precise values and are rounded only for display.

## Concepts

| Concept            | Definition                                                                                                                                                                          |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `User`             | A person who signs in and owns their data.                                                                                                                                          |
| `Game`             | A game registered by the user.                                                                                                                                                      |
| `Account`          | The user's account in a game. Organizes entries and identifies the balance available per account.                                                                                   |
| `Server`           | The server on which a trade takes place. Omitted server is a separate stock pile.                                                                                                   |
| `Category`         | A classification of a game's assets, such as `Item`, `Character`, or `Currency`. A new game starts with those three.                                                                |
| `Asset`            | A traded asset in a game: an item, a character, or a currency. A currency is an asset in the `Currency` category.                                                                   |
| `Customer`         | Optional counterpart of a transaction: a person you buy from or sell to.                                                                                                            |
| `Community`        | A place where trades are negotiated, such as a WhatsApp group or a Discord server. Customers can belong to several.                                                                 |
| `Service`          | Work the player performs in a game, such as a Fire Cape. Doing it is a transaction of kind Service.                                                                                 |
| `Service category` | A classification of a game's services, each with an icon. A game created by typing its name starts with `Level`, `Quest`, `Skill`, and `Intermediary`; a known game brings its own. |
| `Transaction`      | The record of a purchase (`Buy`) or sale (`Sell`) already made, or of a service. It may include up to five private attachments.                                                     |
| `Inventory`        | Quantity and acquisition cost of the assets that remain in stock.                                                                                                                   |
| `Stock`            | Quantity and acquisition cost of one asset in one game, account, and server combination, also called a stock pile.                                                                  |

The interface calls the traded entity **Asset** in en-US and **Ativo** in pt-BR.

## Functional requirements

### Public page

- A visitor at the root address sees what Naji does: the Performance screen, the inventory, services, and customers screens, the average cost example, how to connect an AI app over MCP in three steps (with the address to copy), common questions, and links to sign up or log in. Theme and language can be changed there. A signed-in person goes straight to Performance.
- It states only what this document promises: no prices, testimonials, or usage figures.

### Sign Up / Log In

- Create a login with first name, last name, email, and password. Sign-up sends a confirmation link and does not sign in; sign-in stays blocked until the email is confirmed, and opening the link confirms it and signs in.
- Resend the confirmation link, after 60 seconds on screen. A sign-in with the right password and an unconfirmed email sends nothing: the sign-in screen says the email is not confirmed and asks whether to send the link, then shows the "check your email" screen once the person agrees.
- Sign up with an email that already has an account looks like any other sign-up. The owner of that account gets an email with a link to sign in and one to reset the password.
- "Forgot password?" on sign-in asks for an email and always answers "if an account exists, we sent a link". The link works once for 1 hour, sets a new password, signs out every session of the account, and disconnects every connected app; the screen says so before the person confirms. Resetting does not confirm the email.
- Log in and log out.
- Sign in or sign up with Google or Discord from the sign-in and sign-up screens. A new person gets an account with the provider's name and photo. When the provider reports the email as verified, the new account's email counts as confirmed, and a person who already has an account with that email, confirmed, is signed in to it. When it does not, a new person gets no session: every attempt sends the confirmation link to that email, in the language of the interface, and the sign-in screen says the email is not confirmed. An existing account is never linked while its own email is unconfirmed or the provider's is unverified; the sign-in screen asks for the password instead. When the provider fails, is cancelled, or the attempt expires, the sign-in screen says so.
- Restrict access to the data of the authenticated user.
- Open Account from the user menu to change the name, profile photo, and password. The last name is optional there, because a provider may not give one. A password change invalidates the other sessions. Connected apps keep their access: the form names them and offers to disconnect them too. A person who only signs in with a provider has no password to change: Security offers to email the link that creates one.

### Transactions

- List the history of purchases, sales, and services with search, filters, and pagination. Each row shows the date, type, game, asset or service, account, and server. A `Type` filter (All, Assets, Services) narrows the kinds; the `Asset` and `Category` filters match assets only.
- `New transaction` opens with Asset selected, and a selector switches the form to Service in place. Each mode keeps its own fields while the dialog is open; only the active one is validated and saved. The saved kind cannot change when editing.
- Create, edit, and delete transactions.
- When the current scope resolves to one game, a new entry starts in that game. Otherwise, suggest the `Game` of the user's last successfully registered entry, with the only registered game as a fallback. `Account`, `Server`, and `Asset` start empty (No account / No server, no asset).
- Suggested and defaulted fields stay editable; incompatible selections are cleared when the user changes game or asset.
- Clicking a transaction row expands it in place with a read-only detail of that purchase, sale, or service, including its attachments. Edit stays on the pencil.
- Offer autocomplete to pick registered assets.
- Allow registering a new asset by name and category when recording a purchase or sale. Within each game, trim surrounding whitespace and reject a name that differs from an existing asset only in letter case. Keep the spelling of the saved name.
- The transaction form offers only what the user has registered in the game, never a known name. An asset or a service can be created there by typing its name and choosing a category; a server is registered on the game page.
- Show each asset’s current total stock in the new transaction asset picker. When registering a `Sell`, show the units available in the selected Account and Server at the sale timestamp. If the quantity exceeds that balance, show how many units will be recorded at zero cost and keep saving available. A stock picker lists other locations by current stock, highest first, and picking a location sets both Account and Server. Before a manual location selection, fill the sole pile that currently holds the asset when the default location has no stock.
- Show updated results after a successful create, edit, or delete.

Transaction fields, in form order:

| Field         | Requirement                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Type`        | `Buy` or `Sell`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `Game`        | Required. Determines the options for `Account`, `Server`, `Category`, and `Asset`.                                                                                                                                                                                                                                                                                                                                                                                                                |
| `Date`        | The date and time the trade took place, to the minute.                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `Asset`       | The traded asset. After its first registration, it is picked from existing assets.                                                                                                                                                                                                                                                                                                                                                                                                                |
| `Quantity`    | Positive integer. New entries start at `1`. Clearing it is invalid on Save.                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `Total`       | Total paid on a purchase or received on a sale. Must be positive. The unit value is `Total` divided by `Quantity`. Money inputs mask as `R$ 1.234,56` or `$1,234.56` while typing; the stored value is a decimal string.                                                                                                                                                                                                                                                                          |
| `Customer`    | Optional. Can be created inline in the form.                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `Account`     | Optional, including on `Sell`. When set, must belong to the selected game. Omitted account is a separate stock pile, not a sale from any named account.                                                                                                                                                                                                                                                                                                                                           |
| `Server`      | Optional for every asset, including currencies. Omitted server is a separate stock pile.                                                                                                                                                                                                                                                                                                                                                                                                          |
| `Note`        | Optional text.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `Attachments` | Optional, up to five private files of 5 MiB each: `.txt`, `.yaml`, `.yml`, `.json`, `.jpg`, `.jpeg`, `.png`, `.webp`. Images go up to 50 megapixels. Validated by extension and content, stored as sent, and served only to the owner. Images preview; text always downloads. Photos saved before keep their previews and count toward the five. Each user has a storage limit, 1 GiB unless the installation sets another; a file that would pass it is refused and the transaction stays saved. |

### Services

A service is a transaction of kind Service. Fields, in form order:

| Field                                                  | Requirement                                                                                                                                            |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `Game`                                                 | Required. Determines the options for `Account`, `Server`, and `Service category`.                                                                      |
| `Service`                                              | Required, a known service of the selected game, or a new one registered right there with its `Service category`.                                       |
| `Status`                                               | A selector: `In progress`, `Completed`, or `Canceled`. Defaults to `In progress`. Edit moves it in either direction.                                   |
| `Started at`                                           | Required, date and time to the minute in one control. Defaults to now.                                                                                 |
| `Completed at`                                         | Completed only, date and time, at or after `Started at`. Cleared when the service leaves Completed.                                                    |
| `Pricing`                                              | `Fixed` or `Hourly`, with a positive `Price` or hourly rate.                                                                                           |
| `Hours`                                                | Hourly only, a positive number with up to two decimals (`1.5`), stored as whole minutes. Optional while In progress or Canceled; required to complete. |
| `Account`, `Server`, `Customer`, `Note`, `Attachments` | Optional, as on an asset.                                                                                                                              |

- The total of a fixed service is its price. The total of an hourly service is rate × minutes ÷ 60, rounded once to cents (half-even), and must be positive when completing. While In progress or Canceled it is only an estimate, and an hourly service without hours has none yet.
- A service's history date is its completion time when Completed and its start time otherwise. A canceled or in-progress service stays in the history with its agreed price.
- Below the search and filters and above the tabs, a summary shows three counts: services in progress, completed, and canceled. The in-progress count ignores the period; the other two follow it, by history date, and every figure follows the same filters and text search as the list.
- A Completed service adds its total to `Sales` and `Profit` on its completion date and has zero cost. In progress and Canceled services contribute nothing. Services never touch inventory, stock, or the cost of asset sales.
- A service has no asset or category: Asset and Category filters, and the asset and category rankings, use assets only. The `Service category` filter, the service rankings, and asset ROI work the other way: the filter and the rankings use services only, and ROI uses assets only.
- `Services` lists only services, with the views In progress (default), Completed, Canceled, and All, kept in the URL with search, filters, and pagination. An in-progress row offers `Complete`, which opens a small dialog with `Completed at` (now) and, for an hourly service, `Hours worked`, required and filled with the booked hours when there are any; nothing is saved until the person confirms. `New service` opens the dialog in Service mode.

### Performance

Performance is the signed-in landing page at `/performance` and is called Resultados in Brazilian Portuguese.

For the selected period and filters:

| Indicator   | Definition                                                                |
| ----------- | ------------------------------------------------------------------------- |
| `Purchases` | Sum of the totals of purchases.                                           |
| `Sales`     | Sum of the totals of sales and of completed services.                     |
| `Profit`    | Sum of the realized profits and losses on sales, plus completed services. |
| `Balance`   | `Sales` minus `Purchases`: the cash the period left over, or consumed.    |

`Sales` and `Profit` each show how much of them came from completed services, so trading and service work read apart. `Balance` is cash flow and is not profit: a purchase still in stock lowers it.

Each indicator shows its change against the previous period, with the dates compared and the same filters. A calendar month compares with the month before; any other period compares with the same number of days right before it. A period in progress counts only the days elapsed, so a month on its 24th day compares with the first 24 days of the month before. Purchases, Sales, and Profit change in percent; Balance changes in money, and so does Profit when the previous one was not positive. With no activity in the previous period, or none for that indicator, the change is `—`; a period that has not started shows no comparison.

Performance shows, in this order: the four indicators; a chart of purchases and sales; a chart of profit split into assets and services next to a trend chart; and four rankings for assets (or categories), services (or service categories), games, and customers (or communities). The trend chart follows a selector: `Cumulative` profit, `Margin`, or `ROI`, always by the same buckets (day, week, or month), and its title names the selected indicator.

Each quantity has one name on every chart and card: profit is `Profit`, never a variant of it, and the sales ranking metric is `Sales`. The games, customers, and assets rankings offer `Profit` and `Sales`, and the assets ranking also offers `ROI`: the realized profit on the sales of the period divided by their cost of sale, with the profit beside it so a small sale with a high return reads as small. Assets and categories sold without cost have no ROI and stay out of that ranking. The services ranking has no metric: it ranks by the total of completed services. Top games and Top categories rank up to five groups with sales. Top customers ranks by sales to the customer only: purchases from a customer do not count. Assets in separate games rank separately even when their names match. With multiple games in scope, each ranked asset shows its game. The assets ranking switches between assets and categories, and the services ranking between services and service categories. A ranking link opens Transactions with the effective dates, compatible filters, and the selected row's narrower filter. Top categories groups categories with the same name across games into one row. Opening that row filters transactions by every category with that name that had activity in the selected scope.

`Margin` is the realized profit on asset sales divided by those sales, as a percentage, accumulated from the start of the period through each bucket, so it carries across buckets without sales and the line stays continuous; it has no value until the first asset sale. `ROI` is the realized profit on asset sales divided by their cost of sale, accumulated the same way, and has no value while that cost is not positive. Where there is no value, the chart draws the line at zero, like `Cumulative`, and the tooltip says why: no asset sales yet, or, for `ROI`, sales without cost. Services have no cost, so they stay out of both: their profit would always read as 100% and hide the trading margin.

Top services ranks up to five services completed in the period by their total, with the service category, the number completed, and the game when several games are in scope. Top service categories groups service categories with the same name across games into one row. A service ranking link opens Transactions with the service kind, the effective dates, compatible filters, and the row's service category (and the service name as the search for a service).

### Inventory

The `Inventory` page includes each asset with at least one matching stock with units available. Quantity is the sum of the available units across those stocks. The table groups assets by game when several games are in scope and shows each visible group's total stock cost. Expanding an asset shows the stock per account and server. Each asset shows the days since its last sale, or since its first purchase when it never sold, and a summary below the filters shows the total cost and the hold time (the mean of those days across the assets listed; the days of an asset idle for more than 30 are in the red). Both follow the filters and the asset search. The page filters by `Game`, `Account`, `Server`, `Category`, and `Asset`, and searches by asset name.

`Inventory` is the current balance, with no period. When it consolidates the same asset across accounts or servers, the average unit cost is the sum of matching stock costs divided by the total quantity on hand. Available units with zero cost count toward that denominator. Each sale uses the average cost of its source stock.

### Categories

- Each game owns its categories. Creating a game also creates `Item`, `Character`, and `Currency`, or the known game's own categories, and further categories are added on that game. Pick an icon for each from a curated Lucide set. The icon marks the category's assets wherever they are listed.
- Each game also owns service categories, each with its own icon. A game created by typing its name starts with `Level`, `Quest`, `Skill`, and `Intermediary`; a known game brings its own. Service categories can be renamed, are unique within their game, and take an icon from the same set as asset categories.
- Each game owns its services, each with a name and a service category. A service name is unique within its game regardless of letter case, can be renamed, can move to another service category of its game, and cannot be deleted while a transaction uses it. A rename or a category change shows on the service's past transactions. A new service can also be registered while recording a service, by name and category, and cannot be created from an edit.
- A game's page has four tabs: Accounts, Servers, Assets, and Services. Assets holds the assets and the asset categories; Services holds the services and the service categories.
- Naji keeps the names of known games: Tibia, Old School RuneScape, RuneScape 3, Counter-Strike 2, and Albion Online. Creating one of them takes a choice and a confirmation, and brings only its categories and service categories. The user registers its servers, assets (currencies included), and services on the game page. Any other game is created by typing its name, and has no known names. Known names are in English in both languages of the interface.
- In a game created from a known one, the New asset, New server, and New service dialogs of the game page list the real names the user has not registered, A to Z, and narrow them as the user types. Choosing one fills its category, which stays editable. If the suggestions fail, creating by name keeps working. Creating a typed name that is already registered shows that it exists. Known names appear only in those dialogs: the transaction form and the game's tabs, lists, counts, and filters show only what the user has. The user's record is created when a known name is picked there and saved, and it is theirs from then on: updating the known names never changes it.
- Accounts, servers, categories, assets, and services are managed on the game. A user cannot have two games whose names differ only by letter case. Account names are unique within their game. Server, category, and asset names are unique within their game regardless of letter case.

### Customers

- Register customers with a name and an optional phone in E.164, entered with a country calling-code selector (Brazil by default).
- Select a saved phone number in the customer list to open a WhatsApp chat in a new tab.
- The customer list shows, per customer: total bought from them, total sold to them, number of transactions, realized profit on sales to them, and the date and time of the last transaction, optionally for a period.
- Below the search and period filter, a summary counts the customers active in the period (with a recognized transaction). Beside it, the profit per customer (`Profit/customer`) is the realized profit of the listed customers divided by the active ones. The summary follows the name search.
- A customer is optional on a transaction. Transactions without a customer are left out of customer rankings.
- A customer can belong to communities, set in the customer form or in the community form. The customer list shows their icons after the phone.

### Communities

- Register communities with a name, an icon, an optional link, and an optional note. The default icon shows a group of people. Choose from WhatsApp, Discord, and Telegram logos and a curated set of Lucide icons. The link opens in a new tab and must start with `http://` or `https://`.
- A community name is unique per user regardless of letter case. Communities are global, like customers: they do not belong to a game and do not follow the Game filter.
- A customer belongs to zero or more communities. Members are chosen in the customer form or in the community form, which lists the customers to pick from.
- Deleting a community is always allowed. It leaves its customers in place and never touches transactions.
- The community list shows, per community: members, total bought, total sold, number of transactions, realized profit, and the date and time of the last transaction, optionally for a period.
- A transaction counts for a community through its customer's **current** memberships. Adding or removing a customer from a community changes its past figures. A customer in two communities counts in both, so community figures can add up to more than the Performance totals. Transactions without a customer never count.
- Communities rank in the Customers card of Performance, which switches between customers and communities. They rank by realized profit or by sales and open Transactions filtered by that community and the period.

### Assistant access

- From Account, Connections, copy the Naji address and add it to an AI app. The app asks to connect; Naji shows who is asking, where the approval returns to, and the account, and the person chooses an access level: Read, Read and write, or Full access. Only the levels the app asked for are offered, Read and write is preselected, and Full access never is.
- The app then works on all of that person's data at the approved level, with the same rules as the web: stock, average cost, and profit stay consistent, another user's data stays out of reach, and a retried create does not duplicate.
- Read covers the catalog, transactions, inventory, performance, customers, and communities. Read and write adds creating and editing. Full access adds deleting. Attachments stay in the web.
- Connected apps are listed with their level and date. Disconnecting asks for confirmation and removes the app's access; it can ask to connect again. Otherwise an app stays connected when the person signs out or their session expires.
- Open screens refresh by themselves after any change, whether it came from another tab or an assistant.

### Data export

- From Account, Data, the person asks for a copy of their data, and the browser downloads it as soon as it is prepared. The copy holds the data of that moment; Naji keeps no copy of it, and no email is sent.
- The copy is one ZIP with an XLSX workbook and every transaction attachment. The workbook has a sheet each for transactions, services, stock in hand, customers, communities, games, accounts, servers, assets, registered services, and both kinds of category. There are no filters.
- Records are numbered from 1 by date, purchases, sales, and services together. That number names the folder of a record's attachments.
- An attachment that can no longer be found is left out and listed in the file.
- Each person has one export at a time: asking while one is being prepared or downloaded is refused.
- Sheet names, headers, and fixed values follow the interface language at the time of the request. What the person typed is never translated.
- The copy is for reading and safekeeping: Naji cannot import it back. It leaves out the profile, photo, password, sessions, and connected apps. Assistants cannot request or download it.

### Delete account

- From Account, Data, the person asks to delete their account and Naji emails them a link. The link lives 1 hour, works once, and only for that person while logged in; a new request replaces the previous link.
- The link opens a page that says what is lost. Opening it deletes nothing; a second, explicit confirmation does.
- The deletion is immediate and permanent: the account, everything recorded in it, and the attachments. Every session ends and connected apps lose access. There is no grace period and no undo.
- The same email can sign up again and starts empty.
- Assistants cannot ask for it or confirm it.

### Filters

`Transactions` and `Performance` filter by `Game`, `Account`, `Server`, `Category`, `Asset`, `Customer`, `Community`, and `Service category` (`Transactions` also by `Type`); `Services` filters by `Game`, `Account`, `Server`, `Customer`, and `Service category`; `Inventory` filters by `Game`, `Account`, `Server`, `Category`, and `Asset`, without a period.

- A specific `Account` or `Server` includes only operations with that id, not transactions with no account or server.
- The `All servers` view also includes transactions with no server.
- In Performance, the period limits the indicators and the chart. `Inventory` has no period.
- The Game selector sets the operating scope shared by Performance, Transactions, Services, and Inventory. With no game specified in the URL, the view includes all games, including future registrations. An explicit list includes the games named by those IDs. Sidebar navigation between those four screens carries game scope. Customers, Communities, and Games are global.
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

Null `Account` or `Server` is a distinct identity, not a wildcard. `Inventory` includes those piles when they have units available. Each sale uses only its selected pile, even when the quantity sold exceeds the available stock.

### Weighted average cost

Stock is valued at weighted average acquisition cost. For a stock with positive quantity:

`Average unit cost = Total stock cost / Stock quantity`

**Buy**

- Adds the purchased quantity to stock.
- Adds the total paid to the stock cost.
- Recalculates the average unit cost.

**Sell**

- Records the full quantity sold even when the selected pile is empty.
- Deducts only the units on hand, down to zero. Those units take the average cost in force right before the sale. Excess units have zero acquisition cost and contribute their full revenue to profit. Empty stock has zero cost.
- Computes the realized result:

`Cost of sale = Acquisition cost of the units that were on hand`

`Realized Profit = Sale total - Cost of sale`

The value of a sale does not change the acquisition cost of the remaining units. A later purchase adds its full quantity and cost to stock. A purchase dated before the sale can change its cost and profit because history is replayed in order.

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
- Attachments have a storage limit per user, and Account shows how much is used. Reading, exporting, and deleting them never depend on the limit.
- An app never gets more access than the person approved or than it requested, and a disconnected app can no longer renew its access.
- A create, edit, or delete updates history, stock, and results consistently, with no partial changes.
- Concurrent operations on the same stock apply in one write, so two sales cannot each observe a stale balance.
- Resubmitting the same purchase or sale request with the same data returns the original result and changes stock and history once. If the submission key is reused with different data, the request is refused.
- Monetary values and acquisition costs keep enough precision to avoid distortions in balances and realized profit.

## Acceptance criteria

| Scenario                                                                                                                              | Expected result                                                                                                                                                                                                 |
| ------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Create a login with first name, last name, email, and password.                                                                       | The user sees "check your email" and gets no session. After opening the link they are signed in, with their own data. The sidebar shows their initials from that name.                                          |
| Open a new entry after registering a purchase.                                                                                        | The form starts in the sole game in scope, or suggests the game of the last purchase when several games are in scope. Account, server, and asset start empty. Switching game clears account, server, and asset. |
| Register a known asset and a known server on the game page, then sell the asset.                                                      | Registering saves the asset, its category if missing, and the server, under the known spelling. The sale uses those records, and registering the same name again reuses them.                                   |
| Buy 2 units for R$ 200,00, buy 1 more for R$ 160,00, and sell 1 for R$ 180,00.                                                        | 2 units remain, average cost R$ 120,00, total cost R$ 240,00. Realized profit is R$ 60,00. For the period, Performance shows R$ 360,00 in purchases, R$ 180,00 in sales, and a balance of -R$ 180,00.           |
| Buy 3.000 units of an asset in the `Currency` category for R$ 100,00, with or without a `Server`.                                     | The chosen stock pile rises by 3.000 units and the entry keeps the total of R$ 100,00.                                                                                                                          |
| Register an asset without `Server`.                                                                                                   | The entry is accepted. Stock uses the no-server pile for that asset (and account, if any).                                                                                                                      |
| Register a sale for a new asset.                                                                                                      | The asset and sale are registered together. The pile stays at zero quantity and cost, and realized profit equals the sale total. A purchase dated before that sale recalculates the profit.                     |
| Sell without an account while a named account holds the same asset.                                                                   | The sale draws only from the no-account pile. If that pile is empty, it stays at zero and the named account is unchanged.                                                                                       |
| Sell from an account without enough balance, although another account holds the same asset.                                           | The sale is recorded on the selected account, which ends with zero stock. The other account is unchanged.                                                                                                       |
| Delete a purchase that supports a later sale.                                                                                         | The purchase is deleted. The sale stays, and its cost of sale is recalculated from the stock that remains before it.                                                                                            |
| Resubmit a purchase after losing the response.                                                                                        | The original result is returned, a single purchase is registered, and the quantity is added to stock once.                                                                                                      |
| Resubmit a sale after losing the response, even with balance for another sale.                                                        | The original result is returned, a single sale is registered, the quantity is deducted once, and the realized result counts once.                                                                               |
| Consolidate on `Inventory` the same asset from two accounts, one with 2 units at R$ 100,00 each and another with 1 unit at R$ 160,00. | Consolidated stock is 3 units, total cost R$ 360,00, average unit cost R$ 120,00. A sale from the second account uses the unit cost of R$ 160,00.                                                               |
| Access another user's transaction or use an ended session.                                                                            | Access is refused.                                                                                                                                                                                              |
| Export the data of an account with records and attachments.                                                                           | The file holds every record of that person with the same values as the screens, the attachments as they were sent, and nothing from another user.                                                               |
| Attach a file that would take the user's attachments past the limit.                                                                  | The file is refused, the transaction stays saved, and deleting attachments frees the space.                                                                                                                     |
| Confirm the deletion of an account from the emailed link.                                                                             | Nothing of that person is left, every session and connected app stops working, and other users' data is unchanged. The link does not work again.                                                                |
| Select a period that excludes an earlier purchase still in stock.                                                                     | Indicators and chart respect the period; `Inventory` shows the current balance.                                                                                                                                 |

## Resolved open points

The original PRD left three behaviors open. These are the decisions.

**Registry edit and delete policy**

- Renaming is always allowed.
- Deleting an account, server, asset, or service is rejected when transactions are linked. A stock left empty by deleted or moved transactions does not count; deleting its account, server, or asset removes it.
- Deleting a category or service category in use asks for another category of the same game, moves its assets or services there, and deletes it, with no partial changes. Without a destination the delete is rejected. Stock, costs, and profit do not change.
- The game of an account, server, or asset cannot change.
- Changing an asset's category is allowed when the category belongs to the same game, and does not affect inventory.
- Deleting a customer, individually or in bulk, keeps their transactions in the history without a customer. Editing name and phone is free.
- Deleting a game also deletes its accounts, servers, assets, services, and transactions with their attachments. Other games and customers are untouched. The confirmation lists what will be deleted and, when the game has records, requires the game's name. The delete is refused if the game or its records changed since the confirmation opened.
- When deleting an individual customer, the owner can also delete their transactions and attachments across all games. The confirmation shows the full history count, requires the customer's name, and warns that stock, costs, and profit are recalculated for the affected stocks.

**Precision and rounding**

- Totals have 2 decimals; cost, cost of sale, and profit have 10 (half-even).
- Display uses 2 decimals, rounded half up, as `R$ 1.234,56` or `$1,234.56` following the language.
- Indicator sums use the 10-decimal values and are rounded only for display.

**Performance chart**

- One bucket per interval with purchases, sales, profit, and cumulative profit (running sum of profit from the start of the period).
- Performance offers hour, day, week, and month, with day selected by default. API requests that omit granularity use day up to 31 days, week up to 26 weeks, and month beyond. Weeks start on Monday.
- Hourly buckets follow the recorded trade time. Each selected date includes the hours from `00:00` through `23:00`. The series uses `YYYY-MM-DDTHH:00` for hourly bucket starts and `YYYY-MM-DD` for longer intervals.
- The series includes every bucket in the period, with zeros where there was no activity. Charts display buckets through the current calendar date.
