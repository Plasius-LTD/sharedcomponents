# @plasius/sharedcomponents

[![npm version](https://img.shields.io/npm/v/@plasius/sharedcomponents.svg)](https://www.npmjs.com/package/@plasius/sharedcomponents)
[![Build Status](https://img.shields.io/github/actions/workflow/status/Plasius-LTD/sharedcomponents/ci.yml?branch=main&label=build&style=flat)](https://github.com/Plasius-LTD/sharedcomponents/actions/workflows/ci.yml)
[![coverage](https://img.shields.io/codecov/c/github/Plasius-LTD/sharedcomponents)](https://codecov.io/gh/Plasius-LTD/sharedcomponents)
[![License](https://img.shields.io/github/license/Plasius-LTD/sharedcomponents)](./LICENSE)
[![Code of Conduct](https://img.shields.io/badge/code%20of%20conduct-yes-blue.svg)](./CODE_OF_CONDUCT.md)
[![Security Policy](https://img.shields.io/badge/security%20policy-yes-orange.svg)](./SECURITY.md)
[![Changelog](https://img.shields.io/badge/changelog-md-blue.svg)](./CHANGELOG.md)

Base React UI package for cross-application navigation and shared legal/contact UI.

## Scope

This package is intentionally a **base component layer**:

- No auth coupling
- No profile store coupling
- No environment/service coupling
- No router coupling in core components

If a product needs auth/profile behavior, wire it via callbacks/props from the host app.

## Included Components

- `Header`: configurable nav with optional profile slot and mobile context menu
- `Footer`: configurable legal/footer links with mobile context menu
- `StarRating`: controlled, touch-sized one-to-five native radiogroup
- `ConstrainedRichTextEditor`: lazy, allowlisted transient rich-text editor
- `ContactDetails`: reusable legal contact block with configurable details
- `ContextMenu`: generic context menu surface
- `PersistentWorkspace`: persistent central content with independently collapsible navigation and option panels
- `ActionMenu`: controlled touch-first overflow menu with an anchored popover and phone-sheet presentation
- `ReviewSheet`: controlled modal review surface with responsive side-sheet and phone presentations
- `UserProfile`: optional generic avatar/menu shell driven by callbacks
- `ConfirmationDialog`: reusable confirmation dialog with optional typed challenge flow for destructive actions.
  Focus starts on Cancel for each step. Tab and Shift+Tab cycle within the dialog.
  During submission, focus moves to the dialog and Escape is ignored. Closing
  restores focus to the opener. If it may be removed, give its containing region
  `tabIndex={-1}` so the dialog can return focus there.
- `StatusPanel`: reusable status/alert surface for loading, empty, warning, and retryable error states
- `CollectionViewport`: native scroll region with continuous append, pull-down refresh and accessible button alternatives
- `useProgressiveItems`: reveal an already sorted/filtered collection in batches while keeping a selected row mounted
- Built-in interaction analytics forwarding through `@plasius/analytics`
- Package-owned default display text resolved through `@plasius/translations`

## Install

```bash
npm install @plasius/sharedcomponents
```

## Optional themes

Import `@plasius/sharedcomponents/theme.css` and add `plasius-theme` to a host
container for shared typography, light/dark palettes, controls and focus styles.
The default is neutral; `plasius-theme--chronicle` adds an editorial variant.
Hosts own identity assets, font loading and semantic token overrides. JavaScript
imports do not load the theme or fonts. See the [theme reference](docs/theme.md)
for classes, properties, accessibility requirements and migration examples.

## Module formats

Node 24 can load the package root with either `import` or `require` without a
CSS loader. Server rendering in plain Node uses local class names for markup
only. For example, this script prints a status panel without loading a stylesheet.

```js
const { createElement } = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { StatusPanel } = require("@plasius/sharedcomponents");

console.log(renderToStaticMarkup(createElement(StatusPanel, { title: "Ready", description: "All checks passed." })));
```

Browser builds need CSS Modules and package `imports` support. For hydration,
apply the same CSS Modules transform to the server and client bundles so
their class names agree. In Vite, set
`ssr.noExternal: ["@plasius/sharedcomponents"]` to include the package in the
server build. Plain Node class names can differ from scoped browser names.
The optional theme remains a separate import. See [ADR 0013](docs/adrs/adr-0013-native-styles.md).

## Persistent workspaces

`PersistentWorkspace` reuses the model viewer's three-pane interaction model.
Provide `items` (`id`, `label`, optional `icon`/`href`, `onSelect`), `active`,
`title`, `options` (`id`, `label`, optional `icon`, `content`) and the central
content as children. Optional `description`, `actions`, `navigation` and
`className` slots keep application concerns in the host. Import the component
and `WorkspaceLabels` type from `@plasius/sharedcomponents`.

Supply translated `labels`: `navigation`, `selection`, `options`, `viewport`,
`expandNavigation`, `collapseNavigation`, `expandOptions`, `collapseOptions`,
`closeContext` and `openItem(label)`. The package embeds no application routes,
game names, feature flags or account decisions.

Desktop panels collapse independently to icon rails. Navigation icons open a
context menu before selection; option icons open a nonmodal form with Escape
and close focus restoration. At widths up to 1100 CSS pixels, independent
disclosures replace the rails. Central children and hidden forms stay mounted
across these interactions. Keep child keys stable and give the host container
a bounded height for independent desktop scrolling. The host owns game pause,
navigation confirmation and rendering lifecycle. Empty `options` omits the
right panel. CSS is included in both package module formats.

See the [workspace design](docs/design/persistent-workspace.md) and
[architecture decision](docs/adrs/adr-0010-persistent-workspace.md).

## Continuous collections

Wrap a stable table/list in `CollectionViewport`, provide a region `label`, and
pass localized `labels` for refresh/load-more/loading/refreshing/pull/release/end/
failed/refreshBlocked. `onLoadMore(signal)` appends the next available page when
the user reaches or scrolls further at the bottom; `hasMore=false` ends loading.
`onRefresh(signal)` handles pull-and-release at the top and the Refresh button.
Both callbacks may return promises. The component serializes gestures and
buttons, reports rejected operations without exposing their error contents,
and aborts its signal on unmount or `resetKey` changes. Hosts must honour the
signal or use query-generation checks, and own request timeouts and data state.

Use `disabled` during commits, and `refreshDisabled` while a refresh could discard
an unsaved draft. Refresh should retain the old rows on failure. The component
does not mutate data, fetch endpoints, or evaluate authority/rollout policy.
Its native scrollbar measures the actual loaded content, including expanding
editors. The viewport opts out of layout-driven scroll anchoring; a native scroll
event following a completed wheel/touch append cannot load the same extent twice.
Further deliberate wheel/touch input, button activation or returning to the bottom
can still request another page. Native scrolling, keyboard controls and inline
editors remain available. Scrollbar visibility follows browser/OS preferences. Viewport height is
bounded to 65% of the dynamic viewport (maximum 48rem); a host class can override
layout styles. No synthetic unknown-total scroll range or automatic background
page-draining loop is used.

For complete-array endpoints, call `useProgressiveItems(sortedFilteredItems,
{ resetKey, batchSize: 50, keepVisibleIndex })` and render its `items`. Pass its
`hasMore` and `loadMore` to the viewport. Query changes reset the visible batch;
`keepVisibleIndex` ensures an existing selected editor remains mounted.


## Usage

```tsx
import { useState } from "react";
import {
  ContactDetails,
  Footer,
  Header,
  SharedComponentsBrandingProvider,
  UserProfile,
  type SharedComponentsMetadataInput,
} from "@plasius/sharedcomponents";

const navHeaderItems = [
  { name: "Hexagons", url: "/hexagons" },
  { name: "About", url: "/about" },
];

const navFooterItems = [
  { name: "Privacy", url: "/privacy" },
  { name: "Terms", url: "/terms-of-service" },
];

const sharedMetadata: SharedComponentsMetadataInput = {
  organizationName: "Example Organization",
  website: "https://example.com",
  websiteLabel: "example.com",
  contactEmail: "legal@example.com",
  contactTeamName: "Legal Team",
  contactAddressLines: ["123 Example Street", "Sample City", "Sample Region", "00000"],
  analytics: {
    endpoint: "https://analytics.example.com/collect",
    source: "@plasius/sharedcomponents",
    context: {
      tenant: "example-tenant",
      environment: "production",
    },
  },
};

<SharedComponentsBrandingProvider metadata={sharedMetadata}>
  <Header
    items={navHeaderItems}
    brand={<img src="/brand-logo.svg" alt="Example Organization Logo" />}
    profileSlot={
      <UserProfile
        user={{ firstName: "Ada", lastName: "Lovelace" }}
        onOpenSettings={() => console.info("settings")}
        onLogout={() => console.info("logout")}
        onLogin={(provider) => console.info("login", provider)}
      />
    }
  />

  <Footer items={navFooterItems} />

  <ContactDetails />
</SharedComponentsBrandingProvider>;
```

`Header`, `Footer`, and `ContactDetails` require a branding metadata reference.
Provide it once with `SharedComponentsBrandingProvider` (recommended), or per component using the `metadata` prop.

## Header and Footer appearance

Both components use the default appearance when `appearance` is omitted.
Set `appearance="polishedMetal"` to opt into the metal finish. The host app
decides when to enable it and can pass `"default"` when its rollout is disabled
or unavailable.

Pass the current navigation href as `activeHref` to mark matching links with
`aria-current="page"`. This works with either appearance. The components
compare the string to each resolved link href exactly (including a configured
folder prefix). Normalize the value in the host if its router includes a query,
hash, or trailing slash that the link does not have. Omitting `activeHref`
leaves all links unmarked. Mobile menus continue to provide navigation
commands.

```tsx
const appearance = chromeMetalEnabled ? "polishedMetal" : "default";

<>
  <Header items={navHeaderItems} appearance={appearance} activeHref={currentHref} />
  <Footer items={navFooterItems} appearance={appearance} activeHref={currentHref} />
</>;
```

## Touch-first action and review surfaces

`ActionMenu` and `ReviewSheet` are controlled presentation components. The host
owns open state, authorization, draft state, validation, and persistence. At
widths above `40rem`, `ActionMenu` is anchored to its trigger and `ReviewSheet`
is a modal right-side overlay. At `40rem` and below, both adapt to full-width
touch sheets. The review surface contains keyboard focus, blocks background
interaction, and identifies itself as modal at every presentation width.

```tsx
import {
  ActionMenu,
  ReviewSheet,
  type ReviewSheetCloseReason,
} from "@plasius/sharedcomponents";

const [actionsOpen, setActionsOpen] = useState(false);
const [reviewOpen, setReviewOpen] = useState(false);

function closeReview(_reason: ReviewSheetCloseReason) {
  setReviewOpen(false);
}

<ActionMenu
  open={actionsOpen}
  label="User actions"
  triggerLabel="Open user actions"
  trigger={<span aria-hidden="true">•••</span>}
  items={[
    {
      id: "review",
      label: "Review change",
      onSelect: () => setReviewOpen(true),
    },
    {
      id: "remove",
      label: "Remove avatar",
      tone: "danger",
      onSelect: () => setReviewOpen(true),
    },
  ]}
  onOpenChange={setActionsOpen}
/>;

<ReviewSheet
  open={reviewOpen}
  title="Review user change"
  description="Check the before and after values before committing."
  closeLabel="Close review"
  onClose={closeReview}
  footer={<button type="button">Commit change</button>}
>
  <dl>{/* caller-owned review details */}</dl>
</ReviewSheet>;
```

Both components provide 44×44 CSS-pixel minimum touch targets, Escape and
outside-pointer dismissal, safe-area padding, reduced-motion handling,
high-contrast focus indicators, and caller-translatable accessible labels.
`ActionMenu` implements wrapping arrow, Home, and End navigation and returns
focus to its trigger. `ReviewSheet` reports why close was requested and returns
focus for explicit close, Escape, and outside dismissal.

See [Touch-first action surfaces](./docs/touch-first-action-surfaces.md) for the
complete API and host responsibilities. The coordinate-based `ContextMenu`
accepts either `label` or `labelledBy` so callers can name the menu. Its Tab
dismissal runs after the browser's native focus action, avoiding focus loss
when the popup is removed. It preserves the active enabled command across
structurally equivalent rerenders and moves to the next enabled command, then
the preceding command, when the active command becomes unavailable. Header,
Footer, and UserProfile menus expose their popup relationship and return focus
to their opener on Escape. The Footer trigger also treats one real pointer
activation as one close operation instead of an outside dismissal followed by
an immediate reopen.

The `Header` home link includes its brand text or logo alternative text before
the translated Home action. Give custom logos meaningful alternative text,
or use an empty alternative for a decorative image. The `UserProfile` button
includes visible initials before the translated action (for example, “AL Open
user menu”). With an avatar image the button uses the action alone. The menu
itself retains its translated name.

## Privacy-safe feedback controls

`Footer` accepts explicit links and host-owned actions. Actions render as
44×44 native buttons on desktop and as disabled-aware mobile menu commands:

```tsx
import { FOOTER_FEEDBACK_ACTION_ID } from "@plasius/sharedcomponents";

const feedbackItems = [
  {
    kind: "link" as const,
    id: "privacy",
    name: "Privacy",
    url: "/privacy",
  },
  {
    kind: "action" as const,
    id: FOOTER_FEEDBACK_ACTION_ID,
    name: "Rate us or report a bug",
    icon: <span aria-hidden="true">★</span>,
    onSelect: () => setFeedbackOpen(true),
  },
];

<Footer items={feedbackItems} />;
```

Import `FOOTER_FEEDBACK_ACTION_ID` from `@plasius/sharedcomponents` rather than
repeating the identifier in host code. The identifier is only a stable
host/component contract: feedback actions emit no package-owned analytics,
create no analytics session, and use no browser analytics queue. Hosts must
also keep feedback form state and content out of any telemetry they add around
`onSelect`. This exclusion covers the complete mobile path: when an enabled
item has the reserved feedback identity, opening or closing the shared footer
menu also emits no package telemetry. The exact reserved identity remains
private if a host accidentally supplies it on a link, while unrelated footer
links and menus—including menus where feedback is disabled—retain their
existing analytics behavior. Feedback eligibility is captured for each mobile
menu open. If an enabled feedback item appears while an ordinary tracked menu
is already open, the package keeps that command non-invokable, closes the menu,
restores trigger focus, and requires a fresh telemetry-free open.
A menu opened with feedback available remains telemetry-free through dismissal
even if the host revokes feedback before it closes.

`StarRating` exposes exactly five caller-translated native radio options with
Arrow/Home/End keyboard behavior and visible shape, border, and text state.
`ConstrainedRichTextEditor` is dynamically loaded and emits only the transient
feedback AST: paragraphs or bullet items, depths 0–4, and bold/italic/underline
text leaves. Its exact 4,000-Unicode-code-point budget includes inter-block
newlines and is bounded again at 8,000 UTF-16 code units.

```tsx
import {
  ConstrainedRichTextEditor,
  StarRating,
  type FeedbackRichTextDocument,
  type StarRatingValue,
} from "@plasius/sharedcomponents";

const [rating, setRating] = useState<StarRatingValue | null>(null);
const [narrative, setNarrative] =
  useState<FeedbackRichTextDocument | null>(null);

<StarRating
  label="Overall satisfaction"
  labels={["Very poor", "Poor", "Fair", "Good", "Excellent"]}
  value={rating}
  onChange={setRating}
  required
/>;

<ConstrainedRichTextEditor
  labels={{
    editor: "Tell us more",
    toolbar: "Text formatting",
    bold: "Bold",
    italic: "Italic",
    underline: "Underline",
    bullets: "Bulleted list",
    indent: "Increase indent",
    outdent: "Decrease indent",
    loading: "Loading editor",
  }}
  placeholder="Optional details"
  value={narrative}
  onChange={setNarrative}
/>;
```

The editor uses no `innerHTML`, `dangerouslySetInnerHTML`, or `execCommand`.
Paste is plain text only; links, images, attachments, code, mentions, embedded
metadata, HTML/link syntax, arbitrary formatting, and drops are not
represented. The AST and
`extractFeedbackRichText` output remain sensitive live-browser data: hosts must
redact, validate, and encrypt before sending, and must never log, persist,
cache, or attach them to analytics.

Cancelable edits are admitted through a native `beforeinput` listener. Any
unintercepted `input` outside an active validated composition is rolled back to
the canonical model without emitting `onChange`. Mutation commands require a
freshly mapped browser selection; cached ranges are never used as a fallback.
Canonical recovery keeps the textbox element mounted, does not report an
internal blur, and restores focus only when focus has not genuinely left.

Caret-only empty paragraphs/list items remain private to the mounted editor.
They count toward the limits but are never emitted; `onChange` receives only a
canonical AST whose blocks and text leaves are non-empty.

Runtime model helpers are intentionally isolated from the root entry so the
editor model, editing state, and full stylesheet do not join the application
shell. Import model helpers only inside the lazy feedback flow:

```tsx
import {
  extractFeedbackRichText,
  normaliseFeedbackRichTextDocument,
} from "@plasius/sharedcomponents/feedback-rich-text-model";
```

See [Privacy-safe feedback primitives](./docs/privacy-safe-feedback-primitives.md)
and [ADR-0005](./docs/adrs/adr-0005-privacy-constrained-feedback-primitives.md)
for the complete host boundary and schema-compatibility contract.

Release gate: the feedback editor now consumes the
`@plasius/schema ^1.4.0` Unicode-profile helper through its lazy model path.
Schema 1.4.0 is published through its protected workflow, and the candidate
lock and package gates have been reproduced from a clean registry-only install.
This package is released only through protected `cd.yml`; release-metadata
checkout does not persist the workflow `GITHUB_TOKEN`, leaving the narrowly
scoped release-preparation GitHub App token as the sole branch-mutation
credential. A successful merge command is only an accepted request: preparation
continues only after GitHub reports `MERGED`, and fails on closed, unreadable,
invalid, or timed-out PR state. Workflow policy tests also compile the embedded version/pre-release
parser and require archive-member checks to drain their input, so malformed
release hand-offs fail closed without false negatives from shell `pipefail`.
Downloaded tarballs are published as explicit local package specs; if a failed
attempt has already sealed an immutable tag to an older commit, preparation
advances to a fresh version rather than moving that tag.

## Translations

Package-owned labels, default action names, accessibility labels, and fallback helper text are exposed as `en-GB` dictionaries and resolved through `@plasius/translations`.
Components keep English fallback defaults when a host has not loaded the package dictionary, while host applications can load or override the same keys through the shared translator.

```tsx
import { getTranslator } from "@plasius/translations";
import { sharedComponentsTranslations } from "@plasius/sharedcomponents";

const i18n = getTranslator();

for (const [language, dictionary] of Object.entries(sharedComponentsTranslations)) {
  i18n.loadTranslations(language, dictionary);
}
```

## Interaction Analytics

For hosts using the delegated semantic journey observer in `@plasius/analytics`,
opt in at the branding provider after the host resolves rollout and consent:

```tsx
<SharedComponentsBrandingProvider
  metadata={{
    ...sharedMetadata,
    analytics: { ...sharedMetadata.analytics, enabled: false },
  }}
  semanticInteractionMarkers={captureAllowed}
>
  <App />
</SharedComponentsBrandingProvider>
```

The provider adds fixed `data-plasius-event` codes to built-in controls when
enabled. Register `ui.navigation.select`, `ui.control.activate`, `ui.menu.open`,
`ui.menu.close`, `ui.dialog.close` and `ui.action.cancel` in the host catalogue.
No labels, link destinations, IDs, account fields, challenge values, or host
children become event payloads. Buttons and links keep their normal activation
behavior. A context-menu command can select the fixed navigation class with
`semanticActivation: "navigation"` or exclude a sensitive command with
`"exclude"`. Footer feedback actions and their feedback-enabled menu toggle,
feedback primitives, and input fields are outside this package instrumentation.

The package does not install the observer or create a semantic queue. Its
legacy tracker is suppressed under an enabled marker provider. Keep legacy
analytics disabled from the start in a semantic host, including after
withdrawal or rollback; turning markers off does not dispose a previously
started legacy session. Hosts still own consent, any other annotations, and
collector disposal. See [ADR-0012](docs/adrs/adr-0012-passive-semantic-interaction-markers.md).

### Legacy interaction forwarding

When `metadata.analytics.endpoint` is configured, sharedcomponents automatically tracks user interactions for:

- Header nav, brand click, and mobile menu flows
- Footer contact/nav clicks and mobile menu flows
- Contact details email/website clicks
- User profile avatar/menu command interactions (when branding metadata is available)

This keeps analytics endpoint configuration in one white-label metadata object.

## Suitability Checklist

Use `@plasius/sharedcomponents` as your base package when your component:

- is reusable across products
- can be configured only through props/callbacks
- does not import product/domain stores
- does not require backend/service SDKs directly

Do not add components here if they need app-specific business logic or service wiring.

## Development

```bash
npm install
npm run typecheck
npm run build
npm test
npm run test:coverage
```

`npm run typecheck` checks component source and the build/release tooling tests;
the latter use dev-only Node.js typings.

`npm run build` compiles ESM and CommonJS and copies every source CSS module
into both output trees using Node.js. Missing required component stylesheets,
nonregular source files, source symlinks, and copy errors fail the build;
`rsync` is no longer required. The helper's required asset list preserves the
eleven current component stylesheets even when stale output exists. Update that
list and the regression fixtures when adding or deliberately removing a component.

Run `npm run pack:check` after building. It checks the actual npm dry-run file
manifest for every source CSS module under both `dist/` and `dist-cjs/`, as well
as CommonJS metadata and the existing private-path/reference rules. Files merely
existing on disk do not satisfy this check. CI runs it after build, and CD runs
it in read-only validation before sealing the publication tarball. See
[ADR-0009](docs/adrs/adr-0009-required-css-build-assets.md).

## Governance & ADRs

- Security policy: [SECURITY.md](./SECURITY.md)
- Code of conduct: [CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md)
- ADRs: [docs/adrs](./docs/adrs)
- Base package review: [docs/base-package-review.md](./docs/base-package-review.md)
- Legal docs: [legal](./legal)

## License

MIT

<!-- BEGIN PLASIUS RELEASE INTEGRITY -->
## Release integrity

CI keeps the administrative contributor registry outside Git and npm package
artifacts using exact, case-normalised path checks. External fork heads are
excluded from CI triggers. Every CI job runs only for repository-owned pushes
on explicit `[self-hosted, Linux, X64]` labels in `Public CI - Quarantined`;
there is no hosted CI fallback or configurable runner selector. The monthly
audit uses the same group and is restricted to `main`. Release preparation and
publication use a two-run exact-main protocol on GitHub-hosted Node.js 24.18.0
LTS. A read-only job seals the package tarball and SBOM before a dependency-free
production job publishes that exact artifact through npm OIDC with provenance;
there is no npm write-token fallback. Before enabling CD, independently verify
the npm trusted publisher binding and protected-branch-only production
environment. Disable `cd.yml` to stop release promotion; never restore the
administrative path or token publication.

Protect and freeze each reviewed implementation or release-metadata branch
before temporarily admitting its exact workflow/ref to the quarantined group.
Required push checks remain mandatory on the PR. Remove temporary admissions
after merge; retain only approved main CI and main-only audit refs. See
[ADR-0008](docs/adrs/adr-0008-trusted-push-ci-and-confirmed-release-merges.md)
for trust boundaries and verification.
<!-- END PLASIUS RELEASE INTEGRITY -->

## Tokenless publication

Releases use this repository’s main `cd.yml` workflow and protected production environment with npm Trusted Publishing. The publishing job pins the reviewed npm client, rechecks current main immediately before publication, and isolates empty npm configuration. See the [release guard design](docs/design/tokenless-release-guards.md).
