# dsh-md-studio — DSH 0.3.0-rc.4 Compatibility Design

- **Status**: APPROVED
- **Date**: 2026-12-24
- **Author**: lead (AI) for the fork owner
- **Spec path**: `docs/superpowers/specs/2026-12-24-dsh-0-3-0-rc-4-compatibility-design.md`
- **Related plan**: TBD, see `## 8. Plans (Execution Plan Reference)`

## 1. Background and Problem

`dsh-md-studio` is an MIT-licensed DeepSeek Harness (DSH) plugin that enhances
right-sidebar Markdown previews and renders Mermaid, hand-written SVG, and math
in chat. Its upstream author has not kept pace with DSH 0.3. The upstream `main`
branch (commit `e629202`, version `1.3.17-dev.1`) already widened
`engines.dsh` to include `>=0.3.0-rc.2 <0.4.0-0`, but the code was not ported:
it still targets the 0.2.x document slot override and a DOM-only chat
integration. On the running DSH `0.3.0-rc.4`, the engine range accepts the
plugin while the actual UI integration is obsolete.

This fork exists so the owner can keep using and maintaining the plugin against
current DSH releases. The work is a compatibility port first, not a feature
release.

## 2. Goals / Non-Goals

### Goals (verifiable)

1. The repository is a real git fork of `BioAIEvolu/dsh-md-studio`: upstream is
   kept as a separate remote, compatibility work is committed on a branch, and
   the fork is pushed to the owner's GitHub repository when authorization
   permits.
2. Package version becomes `1.4.0`, `engines.dsh` is
   `>=0.3.0-rc.4 <0.4.0-0`, and React peer/dev dependencies target React 19.3
   (the client runtime shipped by DSH 0.3.0-rc.4).
3. On DSH 0.3.0-rc.4, opening a `.md` / `.markdown` file in the right sidebar
   selects Markdown Studio as the document renderer through the new
   `ctx.documentPreviews` registry and renders its bundled Markdown pipeline,
   Mermaid diagrams, SVG widgets, KaTeX, GFM tables, task lists, footnotes,
   code highlighting, source toggle, fullscreen, and SVG download.
4. In chat, language-tagged fences render through the official
   `conversation.chat.markdown.fence` hoc slot: Mermaid (`mermaid`, `mmd`,
   `mermaidjs`) and the plugin's `latex`/`tex` math aliases get Markdown
   Studio cards, and any language-tagged fence whose body is an SVG document
   (`mds-diagram`, `mds-widget`, `mds-svg`, `svg`, or other languages) gets an
   SVG widget card. Plain code, `diff`, `patch`, and DSH's built-in `math`
   layer pass through to `children`. Every layer renders the default code
   block while streaming, then swaps to the Markdown Studio card once
   settled. Fences without a language are rendered the same way as today
   (Mermaid by content sniffing, bare SVG as a widget, math delimiters as
   KaTeX) via the retained observer.
5. Theme changes follow DSH's `useTheme` standard prop for React components.
6. Existing host functionality keeps working on DSH 0.3.0-rc.4: runtime asset
   route, diagram system-prompt section, and bundled `mds-diagram-design`
   skill provider.
7. The build produces the same self-contained `lib/client.js` module-loader
   bundle plus `lib/index.js`, and the project's offline test suite plus a
   disposable-profile DSH 0.3.0-rc.4 integration check pass.

### Non-Goals

- No new user-facing features (PNG export, TOC sidebar, settings page), no
  translation, no package publication to npm, and no upstream pull request.
- No continued support for DSH 0.2.x. The fork uses 0.3-only extension points
  (`documentPreviews`, chat fence hoc slot), so the old range is removed rather
  than advertised falsely.
- No replacement of the bundled markdown-it/Mermaid/KaTeX/DOMPurify/highlight.js
  pipeline with DSH primitives; offline rendering is the plugin's reason to
  exist.
- No changes to the user's existing desktop profile unless explicitly
  requested; integration testing uses a disposable profile/DSH home.

## 3. Current State and Constraints

- Running desktop installation: DSH `0.3.0-rc.4` (verified with
  `Runtime.getVersion` and the installed CLI manifest).
- Workspace: `D:\2Code\dsh-md-studio-forked`, cloned from
  `https://github.com/BioAIEvolu/dsh-md-studio.git` at `e629202`.
- Work branch: `compat/dsh-0.3.0-rc.4`.
- Plugin surface today:
  - `src/client.js` injects only `slots`, sets a `<style>` tag, starts a
    `watchMermaid(document.body)` MutationObserver, and registers
    `MarkdownBody` in `sidebar.right.tab.document` under the builtin Markdown
    key `@deepseek-ai/dsh-client-ui-sidebar-documentpreview/markdown` with
    `priority: -100`.
  - `src/renderer.js` owns markdown-it, Mermaid, KaTeX, highlight.js,
    DOMPurify, the document mount, SVG widget cards, and the chat DOM
    observer (`watchMermaid`).
  - `src/host.js` registers the `/dsh-md-studio/runtime` route, a system
    prompt section, and a `ctx.skills.registerProvider` bundled skill.
  - `src/style.css` holds plugin styles using `--dsw-alias-*` tokens.
  - `scripts/build.mjs` bundles `src/client.js` with esbuild, externalizing
    only `react`, into the `window.__ModuleLoader__.load(...)` factory and
    copies `src/host.js` to `lib/index.js`.
- DSH 0.3.0-rc.4 facts (verified in installed package sources):
  - Document previews are selected by the `ctx.documentPreviews` registry.
    `priority: 'extension'` ranks above `'builtin'`; a body registers in the
    keyed `sidebar.right.tab.document` slot under the **same id** as its
    registry definition. The builtin Markdown registration uses its own id
    and `extensions: ['md', 'markdown']`, `loading: 'text-pages'`.
  - `DocumentPreviewProps` still provides `content` (`{kind:'text', text,
    pages, eof}`), `resourceAddress`, and the standard `useResource` hook.
  - Chat renders every non-empty fence with a language through the
    `conversation.chat.markdown.fence` hoc slot. `entryKey` is the lowercased
    fence language; owner props are `{lang, code, streaming, meta}`; the
    default code block is `children`. Builtin layers use `math`, `diff`, and
    `patch`. A layer must render `children` while content is streaming.
    Fences without a language bypass `renderCode` and still render directly
    as `FenceCodeBlock`, so they cannot be reached through this slot.
  - DSH code blocks are now wrapped in `.md-code-block` with a banner and
    `[data-code-block-content]` around the `pre`.
  - Every slot component receives the global `useTheme(selector)` standard
    prop; selecting `s => s.active.colorScheme` gives the resolved light/dark
    mode. DSH still sets `body[data-ds-dark-theme]`.
  - Client runtime is React 19.3. `dsh.client.external` may name only
    non-baseline imports; `react` remains external.
  - Host APIs used by `src/host.js` still exist with compatible shapes:
    `ctx.webServer.register({kind:'prefix', path, handler})`,
    `ctx.systemPrompt.section({name, order, text})`, and
    `ctx.skills.registerProvider(create)` with providers shaped
    `{name, list, get}`.
- Tooling: Node `v22.17.0`, pnpm `11.28.6`, Edge/Chrome available for
  Playwright-core. The local Node is older than DSH's own runtime
  requirement, but project scripts only need Node 22+ and esbuild; build and
  test results must be observed, not assumed.
- Git identity: global `user.name=fadesinc`; GitHub SSH authentication works
  as `oliverkim5017`. The HTTPS credential in the local store is not valid
  for the GitHub API, so repository creation may need another authorized
  path.

### 3.1 Decisions vs claims

- **Decisions** (binding once this document is approved): target DSH version
  and engine range, package version `1.4.0`, React 19 baseline, new document
  implementation id, chat hoc-slot keys and streaming fallback, retention of
  the observer only for unlabeled fences, `useTheme` adoption, fork repository
  target, and the verification suite.
- **Claims** (hypotheses verified at execution): exact DSH 0.3.0-rc.4 slot
  behavior, DOM shape of the new `CodeBlock`, availability of React 19.3
  packages from the registry, disposable-profile launch behavior, and GitHub
  authentication/creation path. Any contradiction is recorded and ruled on
  with evidence rather than silently worked around.

## 4. Approach

### 4.1 Chosen Approach — adapt to the 0.3 extension points, keep the renderer

#### 4.1.1 Right-sidebar document preview

In `src/client.js`:

```js
export const MD_STUDIO_MARKDOWN_ID = 'dsh-md-studio/markdown';
export const inject = ['slots', 'documentPreviews', 'theme'];
```

Register a new implementation rather than shadowing the builtin key:

```js
ctx.effect(() => ctx.documentPreviews.register({
  id: MD_STUDIO_MARKDOWN_ID,
  extensions: ['md', 'markdown'],
  priority: 'extension',        // extension band outranks builtin Markdown
  title: () => 'Markdown Studio',
  loading: 'text-pages',
  wrap: false,
}), 'Markdown Studio: markdown preview definition');

ctx.slots.inject('sidebar.right.tab.document', () => ctx.slots.register({
  name: 'sidebar.right.tab.document',
  key: MD_STUDIO_MARKDOWN_ID,
}, MarkdownBody));
```

The definition and slot registration are owned by effects so unloading the
plugin restores DSH's builtin Markdown renderer. `MarkdownBody` keeps its own
toolbar/source toggle and calls `mountMarkdown` exactly as today. It receives
`useTheme` from slot props and derives `dark` from
`s => s?.active?.colorScheme === 'dark'`; the local theme MutationObserver is
removed because `useTheme` triggers the rerender and the existing effect
already depends on `dark`.

#### 4.1.2 Chat language-tagged fences (official hoc slot)

All non-empty fences with a language flow through
`conversation.chat.markdown.fence`. Preserve the existing chat parity for
every language the observer used to handle by registering one React
component, `MarkdownFenceLayer`, under one stable hoc id
`dsh-md-studio/fence`:

```js
const FENCE_KEYS = ['mermaid', 'mmd', 'mermaidjs', 'latex', 'tex'];
// One inject per layer, the same pattern DSH's own chat fence layers use.
const registerFenceLayer = (key) => ctx.slots.inject('conversation.chat.markdown.fence', () =>
  ctx.slots.register({
    name: 'conversation.chat.markdown.fence',
    id: 'dsh-md-studio/fence',
    ...(key === undefined ? {} : { key }),
  }, MarkdownFenceLayer));
// Exact-key layers handle the plugin's named languages. Sharing the same id
// makes an exact-key layer replace the wildcard layer for that key.
for (const key of FENCE_KEYS) registerFenceLayer(key);
// Wildcard layer handles language-tagged SVG documents (mds-diagram, mds-svg,
// svg, xml, html, ...) and passes everything else through.
registerFenceLayer(undefined);
```

`MarkdownFenceLayer` is a React component exported for tests. It calls
`useTheme` unconditionally, and:

- returns `children` when `streaming === true` or the trimmed code is empty
  (DSH docs require this and it avoids rendering half a diagram);
- when settled, decides the card kind from its own props:
  - `lang` in `mermaid`/`mmd`/`mermaidjs` -> `createMermaidCard`;
  - `lang` in `latex`/`tex` -> `createMathCard` (label as current chat math
    card);
  - otherwise, if the trimmed body starts with `<svg` (case-insensitive) ->
    `createSvgWidgetCard`, with title from `meta` (the info string after the
    language, matching document fences) falling back to `<title>` then
    `图表`;
  - otherwise return `children` unchanged. This includes DSH's built-in
    `math` layer (key `math`): DSH renders it with its own KaTeX layer, which
    is functionally the same settled display math; the plugin no longer
    competes with that layer. It also passes through `diff`, `patch`, and
    all ordinary code languages.
- when it handles a fence, renders a
  `<div className="mds-chat-fence" ref={hostRef}>` and in an effect builds the
  card through the relevant source-string factory, appends the returned
  `card` to the host, and aborts/disposes on cleanup or dependency change
  (`code`, `dark`, `lang`, `meta`, `streaming`);
- does not import DSH client primitives or `FenceCodeBlock`; it only passes
  through the `children` React node it receives.

`src/renderer.js` refactors the existing DOM card builders into source-string
factories shared by documents, the React fence layer, and the observer:

- `diagramCard(pre, dark, ownerSignal)` keeps its behavior but delegates to
  `createMermaidCard(source, dark, ownerSignal, sourceNode?)`;
- `createMermaidCard` returns `{card, done, dispose}` and creates its own
  hidden source `<pre>` when `sourceNode` is omitted;
- `createSvgWidgetCard(source, {title, ownerSignal})` returns the same
  `.mds-widget` card structure the chat observer used (title bar, body with
  `prepareSvg`/`ensureSvgTextContrast`, widget controls, sanitized SVG; no
  unsanitized source injection);
- `createMathCard(source, ownerSignal)` returns the same `.mds-math` card
  structure (KaTeX or source fallback + source toggle).

Documents keep moving the original `<pre>` into their cards; the React fence
layer and observer use the detached factories and append the resulting card
to their host. All paths share the existing Mermaid queue, cache, syntax
repair, sanitization, controls, and diagnostics. A scoped CSS rule
`.mds-diagram [hidden], .mds-widget [hidden], .mds-math [hidden] { display:none !important; }`
replaces the old dependence on `.mds-native [hidden]`, which did not cover
chat cards.

#### 4.1.3 Unlabeled fences — retained observer, scoped and wrapper-aware

DSH's fence slot only sees fences with a language, so the existing observer
stays for:

- bare `<svg>` fences with no language (widget cards);
- Mermaid blocks with no language, detected by content type;
- math-delimiter code blocks with no language.

Every labeled fence is covered by the hoc layer above (which returns
`children` for non-matching content), so the observer never needs to inspect
a labeled fence. That removes the previous duplicate-path ambiguity.

The observer is narrowed and adapted to the new DOM:

- `isInsideExcluded` adds `[data-slot="conversation.chat.markdown.fence"]` so
  every labeled fence — handled by this plugin's layers or passed through to
  DSH's own layers — is never touched by the DOM observer, including its
  streaming fallback children.
- For an unlabeled block, `sourceBlockOf(code)` returns
  `code.closest('.md-code-block') || code.closest('pre')`. Cards move and hide
  this whole block (so DSH's banner/copy chrome does not remain above the
  card) instead of only the inner `pre`; source toggles reveal the DSH
  CodeBlock itself.
- Each chat entry stores `sourceBlock` and restores it before its wrapper on
  `disposeChat`, mirroring the existing React-owned-DOM restoration. GC
  disposes when either the wrapper or the source block is disconnected.
- `widgetCardFromCode` and `mathCardFromCode` take the source block and read
  text from `code`; they delegate to `createSvgWidgetCard` and
  `createMathCard`, so all paths behave the same.
- The watcher's MutationObserver logic for added `pre > code` and
  `characterData` stays; it must keep ignoring anything inside its own cards
  via the existing `.mds-diagram, .mds-widget, .mds-math` exclusions.

The observer is still initialized in `apply` with `ctx.effect` cleanup and
theme rebuild. React hoc cards subscribe through `useTheme` and do not depend
on the observer's `rebuildAll`.

#### 4.1.4 Build, dependencies, and manifest

- `package.json`: version `1.4.0`; `engines.dsh` becomes
  `>=0.3.0-rc.4 <0.4.0-0`; `engines.node` set to the Node baseline actually
  used to build (re-evaluate if needed, but keep DSH's documented Node 22.19+
  floor); `peerDependencies.react` becomes `^19.3.1`; devDependencies
  `react` and `react-dom` become `19.3.1`; repository/homepage/bugs point to
  the fork; keep package name `dsh-md-studio`, `type`, exports, `files`,
  `dsh.bundle`, `dsh.client.platform`, `dsh.client.external: ['react']`, and
  `main`.
- Add `@deepseek-ai/dsh-client-ui-theme` to `dsh.client.inject` alongside
  `@deepseek-ai/dsh-client-ui-sidebar-documentpreview` so activation order
  matches the services used. The plugin `inject` array is
  `['slots', 'documentPreviews', 'theme']`.
- `scripts/build.mjs` stays the bundler. `test/react-runtime.js` is generated
  from the updated React 19 dev dependencies; if a committed or stale copy
  exists it must be regenerated. `pnpm-lock.yaml` is updated for the React
  bump with `pnpm install --ignore-scripts`.
- `src/host.js` needs no behavior change; its APIs were verified compatible.
  Keep its tests and route-security behavior.

#### 4.1.5 Tests and integration verification

- Update `test/browser.mjs` for the new contract:
  - fake client context provides `documentPreviews.register`, `slots.inject`,
    `slots.register`, `effect`, and captures the document definition, document
    body, and chat hoc layers;
  - assert definition id, `extensions: ['md','markdown']`,
    `priority: 'extension'`, `loading: 'text-pages'`, and that the document
    body is registered under the same key;
  - render the document body with a `useTheme` prop and switch light/dark
    through React props, not only DOM attributes;
  - for chat: assert exact-key registrations for `mermaid`, `mmd`,
    `mermaidjs`, `latex`, `tex` plus one wildcard, all sharing the hoc id;
    render `MarkdownFenceLayer` with `streaming: true` and assert it shows
    `children`; rerender with `streaming: false` and assert the settled
    `mds-diagram` card renders; repeat for `mmd`/`mermaidjs`, for `latex`/`tex`
    math cards, for a language-tagged SVG widget (`mds-diagram` with meta
    title and `svg`/`xml` content), and for pass-through (`js`, `math`,
    `diff`) returning the provided `children`;
  - simulate the new `.md-code-block > [data-code-block-content] > pre > code`
    DOM for unlabeled fences, and verify the watcher renders and restores
    them; verify a labeled fence inside
    `[data-slot="conversation.chat.markdown.fence"]` is ignored;
  - keep GFM, Mermaid, math, syntax highlight, XSS, isolation, source toggle,
    fullscreen, download, no-network, theme, rapid file switch, and disposal
    assertions passing under React 19.
- Update `test/screenshots.mjs` for the same fake-context contract (or keep
  it as an optional script if images do not need regeneration); do not let a
  stale harness block CI.
- `test/host-skills.mjs`, `test/runtime-route.mjs`, and the diagram contrast
  self-test stay as-is and must pass.
- Real-DSH integration: create a disposable `DSH_HOME` under the workspace
  (or temp) with a fresh web profile, install the built local package into
  that profile using DSH's own plugin command, launch the web profile on a
  free local port, and probe with Playwright that the plugin row is active
  and that a Markdown document in the right sidebar is rendered by Markdown
  Studio. If a disposable profile cannot be launched without touching the
  user's desktop state, stop at the browser test suite and report the exact
  unverified gap; do not modify the desktop profile silently.

#### 4.1.6 Repository, docs, and release metadata

- Keep `upstream` = `https://github.com/BioAIEvolu/dsh-md-studio.git`; set
  `origin` to the fork `git@github.com:oliverkim5017/dsh-md-studio.git`.
  Create the repository if authorized; otherwise leave the remote configured
  and report the exact push command.
- Add a short fork notice at the top of `README.md` and `README.en.md`
  (fork maintained for DSH 0.3.x; upstream credit and MIT license retained).
- Update `COMPATIBILITY.md` to the 0.3.0-rc.4 baseline and remove stale
  0.2.2 claims from the compatibility docs/badges; update `CHANGELOG.md` with
  `[1.4.0]` changes; update version strings in `src/client.js`,
  `src/renderer.js`, `package.json`, and the release/market metadata only if
  it is part of this package's own published files. Do not edit npm/market
  index files with fake timestamps; if they cannot be regenerated honestly,
  leave them untouched and note it.
- `skills/dsh-plugin-release-checklist` and other author-specific release
  guidance are preserved unless they contradict this port; do not bundle
  unrelated maintenance.

### 4.2 Alternatives and Trade-offs

1. **Manifest-only widening** (keep current code, just claim rc.4 support):
   smallest diff, but the right sidebar would silently keep using DSH's
   builtin renderer and chat Mermaid would rely on fragile DOM mutation of the
   new CodeBlock. Rejected.
2. **Adapter to official 0.3 APIs + scoped observer** (chosen): uses the
   intended document registry and chat fence slot for labeled content, keeps
   the proven bundled renderer and observer only where DSH offers no hook
   (unlabeled fences). Moderate test/harness work, best compatibility and
   future maintainability without adding runtime dependencies.
3. **Full rewrite on DSH Markdown primitives / replace the observer entirely**:
   would couple to unstable pre-release client primitives, lose bundled
   offline Mermaid/SVG/math parity, and cannot handle unlabeled fences anyway.
   Rejected.
4. **Dual 0.2.x/0.3.x runtime support**: requires two document registries and
   two chat architectures; doubles the compatibility matrix and is not needed
   for the owner's latest-DSH goal. Rejected; engine range states the truth.

## 5. Interfaces / Data / Error Handling

- New exported client constants/helpers (for tests and internal reuse):
  - `MD_STUDIO_MARKDOWN_ID = 'dsh-md-studio/markdown'`
  - `MarkdownFenceLayer` React component
  - `createMermaidCard(source, dark, ownerSignal, sourceNode?)` returning
    `{ card, done, dispose }`
  - `createSvgWidgetCard(source, {title, ownerSignal})` and
    `createMathCard(source, ownerSignal)` returning detached card nodes
  - `inject = ['slots', 'documentPreviews', 'theme']`
- New document implementation id must be unique and stable; it is not the
  builtin id. Extensions are `md` and `markdown`, matching the builtin
  renderer; priority is `extension`.
- Chat hoc registration uses the shared id `dsh-md-studio/fence` for exact
  keys `mermaid`, `mmd`, `mermaidjs`, `latex`, `tex` and for one wildcard
  layer, all with the same component; exact-key layers replace the wildcard
  within that id. The component receives owner props
  `{ lang, code, streaming, meta }`, `children`, and standard slot props
  including `useTheme`. DSH's built-in `math` layer is not overridden.
- Error handling stays as today: Mermaid failures fall back to the source
  block with an accessible error message; documents over 2,000,000 chars
  throw; invalid diagrams are isolated; SVG is sanitized through DOMPurify;
  all observers and queued work abort on cleanup. `createMermaidCard` uses the
  same queue/cache/repair path as documents so behavior does not diverge.
- No persistent data/schema changes. No new runtime dependencies. No changes
  to session data or host auth behavior.

## 6. Acceptance Criteria (Executable)

1. `git remote -v` shows `upstream` at
   `https://github.com/BioAIEvolu/dsh-md-studio.git` and `origin` at the fork
   URL; the compatibility branch has commits and is pushed if authorization
   permits.
2. `pnpm install --ignore-scripts --frozen-lockfile` exits 0 after the
   lockfile update (or `pnpm install --ignore-scripts` followed by a clean
   `--frozen-lockfile` check); no new runtime dependency is added.
3. `node scripts/build.mjs` exits 0 and writes `lib/client.js` and
   `lib/index.js`; `lib/client.js` is the module-loader factory and only
   requires `react` at runtime.
4. `node test/browser.mjs` exits 0 with new assertions covering:
   `documentPreviews` registration id/extensions/priority/loading mode, slot
   key identity, `useTheme` light/dark rerender, chat hoc registrations
   (Mermaid aliases, `latex`/`tex`, wildcard SVG widget, pass-through for
   `js`/`math`/`diff`), streaming `children` fallback and settled card
   renders for Mermaid/SVG/math, new `.md-code-block` unlabeled watcher path,
   labeled-slot exclusion, plus all existing
   rendering/security/disposal/no-network checks; reported page errors and
   network requests are 0.
5. `node test/runtime-route.mjs`, `node test/host-skills.mjs`, and
   `node skills/mds-diagram-design/scripts/check-svg-contrast.mjs --self-test`
   exit 0.
6. A disposable-profile DSH 0.3.0-rc.4 launch (if executable in this
   environment) shows the fork's plugin active with the new definition and
   renderer, with no plugin activation error in the Host/browser console; if
   not executable, the final report states the exact gap and evidence already
   obtained. The desktop profile is left unchanged unless separately
   approved.
7. `package.json` has version `1.4.0`, `engines.dsh`
   `>=0.3.0-rc.4 <0.4.0-0`, React 19.3 peer/dev dependencies, fork
   repository/homepage/bugs URLs; docs/changelog describe the compatibility
   baseline accurately; `pnpm pack --dry-run` (or packed tarball listing)
   includes `lib/client.js`, `lib/client.js.LEGAL.txt`, `lib/index.js`, the
   bundled skill, patch, docs assets, and README/license files.

## 7. Risks and Rollback

- **Risk: DSH 0.3.0-rc.4 client APIs are pre-stable.** Mitigation: pin
  verification to installed sources, keep adapter glue small, test lifecycle
  cleanup, and capture exact behavior in tests.
- **Risk: React 19/hoc slot harness assumptions.** Mitigation: regenerate the
  test React runtime from the new devDependencies and exercise a real React
  19 createRoot in the browser test; use no removed APIs.
- **Risk: observer regression on new CodeBlock DOM.** Mitigation: narrow the
  observer to unlabeled fences only, move the whole `.md-code-block`, add
  wrapper-specific tests, and keep source restoration.
- **Risk: GitHub repository creation/auth unavailable.** Mitigation: preserve
  SSH-authenticated fork remote and deliver local commits; report exact
  remaining push/create step rather than claiming a push that did not happen.
- **Risk: running desktop profile side effects.** Mitigation: use disposable
  DSH_HOME/profile for integration checks and leave the existing profile
  untouched unless asked.
- **Rollback**: all work is committed on
  `compat/dsh-0.3.0-rc.4`; `main` and `upstream/main` remain the original
  upstream tree. Reverting the branch or checking out `main` restores the
  pre-fork state. The user's desktop profile and any existing plugin install
  are not modified by this plan.

## 8. Plans (Execution Plan Reference)

- Plan file: `docs/superpowers/plans/2026-12-24-dsh-0-3-0-rc-4-compatibility.md`
- Status: APPROVED (G2, 2026-12-24)
- Note: This plan is a preliminary plan only: later agents may challenge it
  and propose revisions, but must not modify the original plan file;
  revisions require user approval and a new version, and the original stays
  archived for rollback.
- Amendment record: `docs/superpowers/plans/2026-12-24-dsh-0-3-0-rc-4-compatibility.md.amendments.md`

## 9. Approval Record

G1 passes only when all of the following hold: the status is changed to
APPROVED; this section records the user's approval words written **after
reading this file** (pointing to this file or version); it is not the request
text, not "just finish it", and not a parent agent's relay.

- **Date**: 2026-12-24
- **Approval target**: `docs/superpowers/specs/2026-12-24-dsh-0-3-0-rc-4-compatibility-design.md`, DRAFT version reviewed as commit `36c9a08`
- **User's exact words**: "approve."
- **Approval scope**: G1 approval of the design to port `dsh-md-studio` to DSH 0.3.0-rc.4 as specified; the execution plan still requires separate G2 approval
- **Plan SHA-256**: 2C42EA3E75977A9FD0F5C2B1276005CFA0D6AB41C7F76F7721F6514F3C61CE2E
