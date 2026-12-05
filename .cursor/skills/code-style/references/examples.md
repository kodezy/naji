# Grouping examples

They illustrate spacing by step. They are not a model for domain, money, or architecture. `float` for a money amount is a didactic shortcut: do not copy it into production without the type the project uses.

Style comparison: the behavior is the same. The hard-to-read version is valid syntax. If the project formatter rebreaks the result, keep the formatter.

## Python

Complete. The input is a list of dictionaries.

Before:

```python
def calculate_order(items, discount, shipping):
    if not 0 <= discount <= 1: raise ValueError("Discount must be between 0 and 1.")
    if shipping < 0: raise ValueError("Shipping cannot be negative.")
    subtotal = 0; total_quantity = 0
    for item in items:
        subtotal += item["price"] * item["quantity"]; total_quantity += item["quantity"]
    discount_amount = subtotal * discount; total = subtotal - discount_amount + shipping
    return {"subtotal": subtotal, "discount": discount_amount, "shipping": shipping, "total": total, "quantity": total_quantity}
```

After:

```python
def calculate_order(items, discount, shipping):
    if not 0 <= discount <= 1:
        raise ValueError("Discount must be between 0 and 1.")

    if shipping < 0:
        raise ValueError("Shipping cannot be negative.")

    subtotal = 0
    total_quantity = 0

    for item in items:
        subtotal += item["price"] * item["quantity"]
        total_quantity += item["quantity"]

    discount_amount = subtotal * discount
    total = subtotal - discount_amount + shipping

    return {
        "subtotal": subtotal,
        "discount": discount_amount,
        "shipping": shipping,
        "total": total,
        "quantity": total_quantity,
    }
```

The two validations are separate steps. The accumulators form one step. The discount and the total form the final transformation. The return delivers the result.

Partial. Too many blank lines, also valid and harder to read:

```python
def calculate_order(items, discount, shipping):
    if not 0 <= discount <= 1:

        raise ValueError("Discount must be between 0 and 1.")

    subtotal = 0

    total_quantity = 0
```

The condition sits far from the error. Accumulators from the same step were split apart.

## TypeScript

Complete. Names and types follow the language; the function structure does not copy the Python.

Before:

```typescript
type Item = { price: number; quantity: number };
type Order = { subtotal: number; discount: number; shipping: number; total: number; quantity: number };

function calculateOrder(items: Item[], discount: number, shipping: number): Order {
  if (discount < 0 || discount > 1) throw new Error("Discount must be between 0 and 1.");
  if (shipping < 0) throw new Error("Shipping cannot be negative.");
  let subtotal = 0, totalQuantity = 0;
  for (const item of items) { subtotal += item.price * item.quantity; totalQuantity += item.quantity; }
  const discountAmount = subtotal * discount; const total = subtotal - discountAmount + shipping;
  return { subtotal, discount: discountAmount, shipping, total, quantity: totalQuantity };
}
```

After:

```typescript
type Item = { price: number; quantity: number };

type Order = {
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
  quantity: number;
};

function calculateOrder(items: Item[], discount: number, shipping: number): Order {
  if (discount < 0 || discount > 1) {
    throw new Error("Discount must be between 0 and 1.");
  }

  if (shipping < 0) {
    throw new Error("Shipping cannot be negative.");
  }

  let subtotal = 0;
  let totalQuantity = 0;

  for (const item of items) {
    subtotal += item.price * item.quantity;
    totalQuantity += item.quantity;
  }

  const discountAmount = subtotal * discount;
  const total = subtotal - discountAmount + shipping;

  return {
    subtotal,
    discount: discountAmount,
    shipping,
    total,
    quantity: totalQuantity,
  };
}
```

## Rust

Complete. A simple example error; in production use the project's error type. Grouping is the subject, not the error strategy.

Before:

```rust
struct Item { price: f64, quantity: u32 }
struct Order { subtotal: f64, discount: f64, shipping: f64, total: f64, quantity: u32 }

fn calculate_order(items: &[Item], discount: f64, shipping: f64) -> Result<Order, String> {
    if !(0.0..=1.0).contains(&discount) { return Err("Discount must be between 0 and 1.".into()); }
    if shipping < 0.0 { return Err("Shipping cannot be negative.".into()); }
    let mut subtotal = 0.0; let mut total_quantity = 0;
    for item in items { subtotal += item.price * f64::from(item.quantity); total_quantity += item.quantity; }
    let discount_amount = subtotal * discount; let total = subtotal - discount_amount + shipping;
    Ok(Order { subtotal, discount: discount_amount, shipping, total, quantity: total_quantity })
}
```

After:

```rust
struct Item {
    price: f64,
    quantity: u32,
}

struct Order {
    subtotal: f64,
    discount: f64,
    shipping: f64,
    total: f64,
    quantity: u32,
}

fn calculate_order(items: &[Item], discount: f64, shipping: f64) -> Result<Order, String> {
    if !(0.0..=1.0).contains(&discount) {
        return Err("Discount must be between 0 and 1.".into());
    }

    if shipping < 0.0 {
        return Err("Shipping cannot be negative.".into());
    }

    let mut subtotal = 0.0;
    let mut total_quantity = 0;

    for item in items {
        subtotal += item.price * f64::from(item.quantity);
        total_quantity += item.quantity;
    }

    let discount_amount = subtotal * discount;
    let total = subtotal - discount_amount + shipping;

    Ok(Order {
        subtotal,
        discount: discount_amount,
        shipping,
        total,
        quantity: total_quantity,
    })
}
```

`rustfmt` may rebreak structs and calls. Keep the blank lines between steps when it preserves them.
