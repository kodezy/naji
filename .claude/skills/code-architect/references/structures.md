# Structure illustrations

Do not copy these trees. They show why to separate, and how the same responsibility changes shape across ecosystems. Folder names are an example, not a requirement.

## Script

One operation: read paths, rename, print what it did.

```text
rename.py
```

It stays one file in any language (`rename.ts`, `src/main.rs`, `cmd/rename/main.go` if the ecosystem requires an entry point). There is no second reason to change that asks for a module.

## Small application

Three reasons to change: flags and output, the total rule, the format of the file that is written.

Python, a shallow package:

```text
order/
  cli.py       # entry: arguments, composition, output
  total.py     # rule
  store.py     # persistence
```

`cli` imports `total` and `store`. `store` does not import `cli`. The rule does not know argv.

The same application in Go uses the idiomatic place for the binary and the internal package:

```text
cmd/order/main.go
internal/total/total.go
internal/store/store.go
```

Same responsibilities. The tree changes because Go separates `cmd` and `internal`, not because the application grew.

In a Rust binary that is still small, modules in the same crate are enough:

```text
src/
  main.rs      # entry
  total.rs
  store.rs
```

A single screen does not become a backend. Composition and client at the same level:

```text
src/
  main.tsx     # composition
  order.tsx    # feature
  api.ts       # HTTP client, if the screen calls a server
```

Do not add `features/`, `shared/`, `domain/`, or `use-cases/` here.

## Larger application

Two capabilities that change for different reasons, plus the persistence both use, plus an entry process.

```text
cmd/server/          # receives the request, composes, coordinates
internal/billing/    # capability
internal/shipping/   # capability
internal/storage/    # persistence and integration used by both
```

`server` imports the capabilities and storage. `billing` and `shipping` import `storage` and do not import each other. `storage` does not import `server` or the handlers. `storage` includes persistence on purpose; it is not domain isolated from infrastructure.

If `billing` and `shipping` only make sense together and change together, leave one module. Do not create the second capability for symmetry.

Tests follow the layout the ecosystem and the repository already use: a test file next to the Go package, a test colocated with the frontend module, or the test tree the Python project already mirrors. Do not invent a second convention.

## Interface with several features

When independent features exist and a resource is truly shared:

```text
src/
  app/                 # routes, providers, composition
  features/orders/
  features/billing/
  shared/api/          # client used by both features
```

`app`, `features`, and `shared` are an example of names. If the project uses `pages/` and `components/`, keep that. `shared` only receives what both features use for the same reason. Code that belongs only to orders stays in `features/orders`.

Do not translate `cmd/` and `internal/` into this interface, or this tree into a library.

## What not to add

For any of the scales above, do not create these in advance:

```text
domain/
application/
infrastructure/
entities/
use-cases/
```

Also do not open an empty folder, extract an interface for every type, or split a process or deploy because the modules were separated.

## Names in the path

The path gives the context:

```text
network/nodes          # not network/worker_network_nodes
planning/reference     # not planning/market_reference
market/activity        # not market/market_activity
```

A compound name when one word lies, or when the extra folder exists only to shorten:

```text
orders/late_fee        # fee alone is ambiguous
```

Do not make `orders/fees/late` if `fees/` has no other responsibility.
