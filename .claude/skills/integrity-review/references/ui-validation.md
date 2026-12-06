# UI validation in the browser

Read this when the question is how an implemented interface looks or behaves: a route, a component, a state, an interaction, or a viewport. That alone is enough scope. No diff, mobile board, or general code review is required.

## Tools

Prefer Playwright when it is available: the session's browser tools, or a Playwright install the project or environment already has. Otherwise use another browser tool in the session, or a check the project already runs (component test, screenshot script, visual regression suite).

A one-off check runs in the session. It does not add a dependency, commit screenshots, or start a new suite.

## Choose the evidence from the question

### Visual fidelity

1. Get the reference: a board export, or the design tool's render. Penpot exports go through `$penpot-design` when it is installed.
2. Open the app at a comparable route, viewport, theme, state, and data. Wait for fonts, images, and layout when they affect the shot. Pause animation or live data that would make it unreproducible.
3. Compare the images. A design export that only reached the session (not a local file) supports a side-by-side visual comparison, not an automated pixel diff; say which one ran. Investigate a material difference with DOM, bounding boxes, or computed styles.

A gap, type size, color, asset, or component mismatch is material. Subpixel, antialias, or font-raster noise is not, once tokens and layout values match. DOM readings support a comparison; without a reference image they are not one.

### Use

Perform the action as the user would and observe its effect. Include keyboard, focus, touch, navigation, errors, and loading states when they are part of the affected flow.

Observe each expected effect separately. "Edit opens the editor and selects the row" is two checks: the editor opened, and the row is selected.

Check behavior the request, Issue, spec, or design documents. Do not invent a business rule from the pixels.

### Responsiveness

Exercise the relevant widths. Look for concrete consequences: a button out of reach, clipped text, horizontal overflow, overlapping controls, a target too small to tap.

Without a mobile reference, usability at that width can still be checked. Claim visual fidelity only where a comparable reference exists, and say which widths had one.

### Regression

Extend the existing suite when the case deserves permanent protection. A screenshot just captured from the app becomes a regression baseline only after it was reviewed against the design or by the user. A one-off check can end in the session.

## Intent

- **Review** ("revise esta tela", "confira o modal"): deliver findings with evidence. Do not edit.
- **Implement and validate**: fix verified differences inside the scope, then repeat the affected path.

Reuse evidence already gathered in the same flow when it covers the same version and the same scenario. Repeat the checks a later change can affect.

## Evidence

For each check, name the tool, route, viewport, state, and what was observed. Separate what was executed from what was inferred. Do not report a screenshot, test, or comparison that did not run. A green build is not a UI check.
