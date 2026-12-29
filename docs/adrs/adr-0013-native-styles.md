# ADR-0013: Native Node rendering and browser CSS Modules

Proposed for Task #105 under Story 2732, Feature 2731 and Epic 2730.

## Context

The root of version 1.5.3 imports the context menu stylesheet before a Node
consumer can use even an unrelated component. The CommonJS package boundary
in ADR 0004 resolves JavaScript format but cannot load a CSS file. ADR 0009
requires the original stylesheets in both outputs.

## Decision

Use private `#styles/*.module.css` imports in the root and the nested CommonJS
package. Browser and module conditions take precedence over Node so CSS-aware
bundlers can transform the original stylesheets. The default also selects CSS.
Plain Node selects a frozen CommonJS object of local class names that both
loaders can consume without global hooks.

After TypeScript emission the build uses its dependency scanner to locate the
single matching import or require in each component. It accepts the original
or already routed specifier for incremental builds and rejects ambiguous or
missing matches. Only the specifier changes. JavaScript source maps are off.
Revisit this step before enabling them. Declarations and their maps are untouched.

The existing Vite build dependency extracts the CSS Module keys from the copied
stylesheets. Rebuilds regenerate the native maps even on CSS-only edits.
Keep the required asset list current when adding components. Each required
stylesheet must have a sibling component with the same base name. Package
validation checks both private condition sets, stylesheet and map inclusion,
and routed JavaScript. Tests compare the maps with Vite's source keys.

## Consequences

Native rendering supplies markup only. Hydrating hosts must bundle both sides
with matching transforms. Bundlers need package imports and CSS Modules support.
The public exports, theme, component behavior and dependency set are unchanged.

The host evaluates `ops.cross-repo-review-remediation.enabled` for reviewed
adoption. Disabled or unavailable pauses adoption at the previous verified pin.
Restore that pin to roll back. Package loading is unconditional. No capability,
entitlement or runtime flag check is added.
