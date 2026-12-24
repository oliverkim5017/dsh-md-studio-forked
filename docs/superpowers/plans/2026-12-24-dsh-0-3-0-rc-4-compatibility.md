# dsh-md-studio DSH 0.3.0-rc.4 Compatibility Implementation Plan

> **Status**: APPROVED
> **Spec**: `docs/superpowers/specs/2026-12-24-dsh-0-3-0-rc-4-compatibility-design.md`
> **Approved by**: user at 2026-12-24, exact words: "approve for your plan"
> **Plan SHA-256**: 2C42EA3E75977A9FD0F5C2B1276005CFA0D6AB41C7F76F7721F6514F3C61CE2E
> **Immutability**: After approval, no byte of this file may change. Challenges go to `docs/superpowers/plans/2026-12-24-dsh-0-3-0-rc-4-compatibility.md.amendments.md`; after user approval, save a revision as `<plan>-v2.md` and keep the original. Immutability protects the audit trail, not the truth of every line: a claim about existing code or schema that the repo or database contradicts is ruled on evidence and registered in amendments.
> **Amendments**: `docs/superpowers/plans/2026-12-24-dsh-0-3-0-rc-4-compatibility.md.amendments.md`
> **Current version**: v1

> **For agentic workers:** REQUIRED SUB-SKILL: Use `subagent-driven-development` (recommended) or `executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Port the forked `dsh-md-studio` plugin to DSH 0.3.0-rc.4 using the new document-preview registry, official chat fence hoc slot, React 19 `useTheme`, and a scoped observer for unlabeled fences, then publish the fork.

**Architecture:** Keep the bundled markdown-it/Mermaid/KaTeX/DOMPurify/highlight.js renderer. Register its document body as an `extension`-priority `documentPreviews` renderer; route language-tagged chat fences through `conversation.chat.markdown.fence` React layers; keep the existing DOM observer only for unlabeled fences and adapt it to DSH's new `.md-code-block` wrapper. Update the test harness to the same 0.3 contract and verify with Chromium plus a disposable DSH profile.

**Tech Stack:** JavaScript (ESM source, esbuild browser bundle), React 19.3, pnpm 11, Playwright-core/Chromium, DSH 0.3.0-rc.4 Cordis client slots, git.

**Spec:** `docs/superpowers/specs/2026-12-24-dsh-0-3-0-rc-4-compatibility-design.md`

## Global Constraints

- Package version `1.4.0`; `engines.dsh` is exactly `>=0.3.0-rc.4 <0.4.0-0`; DSH 0.2.x support is removed from the declaration.
- React peer `^19.3.1`; devDependencies `react` and `react-dom` exactly `19.3.1`; keep `react` external in the browser bundle; no new runtime dependencies.
- Document definition: id `dsh-md-studio/markdown`, `extensions: ['md', 'markdown']`, `priority: 'extension'`, `title: () => 'Markdown Studio'`, `loading: 'text-pages'`, `wrap: false`; body registered in `sidebar.right.tab.document` under the same key.
- Client `inject`: `['slots', 'documentPreviews', 'theme']`; package `dsh.client.inject` includes `@deepseek-ai/dsh-client-ui-sidebar-documentpreview` and `@deepseek-ai/dsh-client-ui-theme`; `dsh.client.external` stays `['react']`.
- Chat fence layers: hoc id `dsh-md-studio/fence`; exact keys `mermaid`, `mmd`, `mermaidjs`, `latex`, `tex`, plus one wildcard; streaming always returns `children`; DSH's built-in `math`, `diff`, and `patch` layers are passed through, not replaced.
- Observer only handles fences without a language; it must exclude `[data-slot="conversation.chat.markdown.fence"]` and move the whole `.md-code-block` wrapper when present.
- Use `useTheme(selector)` (select `s => s?.active?.colorScheme === 'dark'`) in slot components; no private theme source in React components.
- Do not change the user's desktop profile; integration uses a disposable `DSH_HOME`. No npm publish.
- All changes stay on branch `compat/dsh-0.3.0-rc.4`; upstream remains a separate remote.

## Review Focus

- A language-tagged SVG widget (`mds-diagram`, `svg`, `xml`, or a `js` fence whose body is an SVG document) must render as a widget card in chat, not fall back to code; exact-key and wildcard hoc behavior must agree.
- A streaming Mermaid/SVG/math fence must show DSH's default code block without the observer converting it early; only the settled fence becomes a Markdown Studio card.
- An unlabeled fence in DSH 0.3's `.md-code-block` wrapper must hide the whole block, preserve its source toggle, and restore the original React-owned block on unmount/stream rewrite.
- A theme switch through `useTheme` must redraw document and chat cards even when `body[data-ds-dark-theme]` is absent or unchanged in the test setup.
- A plugin cleanup (`ctx.effect`/slot disposer) must remove the style tag, observers, registered document definition, and all chat layers; a second activation must not duplicate registrations.

---

### Task 1: Pin the 0.3.0-rc.4 manifest and React 19 baseline

**Files:**
- Modify: `package.json`
- Modify: `pnpm-lock.yaml` (via `pnpm install --ignore-scripts`)
- Test: command-line manifest assertions below

**Interfaces:**
- Produces: package version `1.4.0`; `engines.dsh = '>=0.3.0-rc.4 <0.4.0-0'`; `peerDependencies.react = '^19.3.1'`; `devDependencies.react = '19.3.1'`, `devDependencies['react-dom'] = '19.3.1'`; fork URLs `https://github.com/oliverkim5017/dsh-md-studio`; `dsh.client.inject` includes `@deepseek-ai/dsh-client-ui-theme`.
- Keep: package name `dsh-md-studio`, `type: module`, `main`, exports, `files`, `dsh.bundle.patch`, `dsh.client.platform: web`, `dsh.client.external: ['react']`, `engines.node: '>=22.19.0'` and all existing scripts/dependencies except the React version pins.

- [ ] **Step 1: Write the failing manifest check**

Run:

```powershell
node -e "const p=require('./package.json'); const a=require('node:assert/strict'); a.equal(p.version,'1.4.0'); a.equal(p.engines.dsh,'>=0.3.0-rc.4 <0.4.0-0'); a.equal(p.peerDependencies.react,'^19.3.1'); a.equal(p.devDependencies.react,'19.3.1'); a.equal(p.devDependencies['react-dom'],'19.3.1'); a.equal(p.repository.url,'git+https://github.com/oliverkim5017/dsh-md-studio.git'); a.equal(p.homepage,'https://github.com/oliverkim5017/dsh-md-studio#readme'); a.equal(p.bugs.url,'https://github.com/oliverkim5017/dsh-md-studio/issues'); a.ok(p.dsh.client.inject.includes('@deepseek-ai/dsh-client-ui-sidebar-documentpreview')); a.ok(p.dsh.client.inject.includes('@deepseek-ai/dsh-client-ui-theme')); a.deepEqual(p.dsh.client.external,['react']); console.log('manifest ok')"
```

Expected: FAIL on `version` (currently `1.3.17-dev.1`).

- [ ] **Step 2: Update `package.json`**

Apply the exact values from Interfaces. Keep `author: BioAIEvolu`, `license: MIT`, `description`, keywords, scripts, and `files` unchanged. Ensure `engines.dsh` has no old 0.2.x alternative. Confirm `pnpm view react@19.3.1 version` and `pnpm view react-dom@19.3.1 version` both print `19.3.1` before installing.

- [ ] **Step 3: Update the lockfile**

Run: `pnpm install --ignore-scripts`
Expected: exit 0; lockfile records `react@19.3.1` and `react-dom@19.3.1`; no new runtime dependency appears under `dsh`/`dependencies`. If pnpm warns about the local Node version, record the warning and continue; do not change `engines.node` just to silence it.

Run: `pnpm install --ignore-scripts --frozen-lockfile`
Expected: exit 0.

- [ ] **Step 4: Re-run the manifest check**

Run the Step 1 command. Expected: `manifest ok`, exit 0.

- [ ] **Step 5: Commit**

```powershell
git add package.json pnpm-lock.yaml
git commit -m "chore: target DSH 0.3.0-rc.4 and React 19"
```

Expected: commit created on `compat/dsh-0.3.0-rc.4`.

---

### Task 2: Register the document preview through `documentPreviews` and `useTheme`

**Files:**
- Modify: `src/client.js`
- Test: `test/browser.mjs` (fake client context and document assertions)

**Interfaces:**
- Produces from `src/client.js`:
  - `export const MD_STUDIO_MARKDOWN_ID = 'dsh-md-studio/markdown'`
  - `export const inject = ['slots', 'documentPreviews', 'theme']`
  - `export function MarkdownBody({ content, resourceAddress, useResource, useTheme })`
- Consumes: DSH 0.3 `ctx.documentPreviews.register(definition): () => void`, `ctx.slots.inject(slot, factory)`, `ctx.slots.register(options, component)`, `useTheme(selector)`.

- [ ] **Step 1: Extend the browser harness and write failing document assertions**

In `test/browser.mjs`, replace the fake `ctx` with one that records:

```js
window.__docDefinitions = [];
window.__slotRegs = [];
window.__docDisposers = [];
const ctx = {
  effect(fn) { const d = fn(); if (typeof d === 'function') window.__effects.push(d); return d; },
  documentPreviews: {
    register(definition) {
      window.__docDefinitions.push(definition);
      const dispose = () => { const i = window.__docDefinitions.indexOf(definition); if (i >= 0) window.__docDefinitions.splice(i, 1); };
      window.__docDisposers.push(dispose);
      return dispose;
    },
  },
  slots: {
    inject(name, fn) { if (typeof name !== 'string') throw new Error('Bad slot ' + name); const d = fn(); window.__effects.push(d); return d; },
    register(options, component) { window.__slotRegs.push({ options, component }); return () => { const i = window.__slotRegs.indexOf(window.__slotRegs.find(s => s.options === options)); if (i >= 0) window.__slotRegs.splice(i, 1); }; },
  },
};
```

Keep capture of the document body from `window.__slotRegs.find(r => r.options.name === 'sidebar.right.tab.document')`. Pass `useTheme` in the render helper:

```js
window.__render = (text) => window.__root.render(window.__testReact.createElement(window.__slot.component, {
  content: { kind: 'text', text, pages: [], eof: true },
  resourceAddress: 'dsh-resource://file/session/test-session/demo.md',
  useResource: () => ({ value: { absolutePath: 'D:/demo.md' } }),
  useTheme: selector => selector({ active: { colorScheme: window.__colorScheme || 'light' } }),
}));
```

Asserts after `mod.apply(ctx)`:

```js
const def = await page.evaluate(() => window.__docDefinitions.map(({ title, ...rest }) => ({ ...rest, title: title() })));
assert.deepEqual(def, [{ id: 'dsh-md-studio/markdown', extensions: ['md', 'markdown'], priority: 'extension', title: 'Markdown Studio', loading: 'text-pages', wrap: false }]);
assert.equal(registration.options.name, 'sidebar.right.tab.document');
assert.equal(registration.options.key, 'dsh-md-studio/markdown');
assert.ok(!window.__slotRegs.some(r => r.options.key === '@deepseek-ai/dsh-client-ui-sidebar-documentpreview/markdown'));
```

Replace the old `registration.options.key === '@deepseek-ai/dsh-client-ui-sidebar-documentpreview/markdown'` assertion. For theme, after the first document renders, set `window.__colorScheme = 'dark'`, call `window.__render(sample)` again, and assert the diagram SVG still reaches `data-state="ok"` and `window.__dshMdStudio.diagrams` increased (the rerender must come from the `useTheme` prop change, with no `data-ds-dark-theme` mutation). Keep the existing light/dark screenshot checks.

At the existing final cleanup (reversing `window.__effects`), also assert `window.__docDefinitions.length === 0` and that no `sidebar.right.tab.document` registration remains, proving the document adapter is disposed and re-activatable without duplicates.

Run: `node test/browser.mjs`
Expected: FAIL because no document definition is registered (the old code only registers the builtin slot key).

- [ ] **Step 2: Implement the document adapter**

In `src/client.js`:

1. Export `MD_STUDIO_MARKDOWN_ID = 'dsh-md-studio/markdown'` and `inject = ['slots', 'documentPreviews', 'theme']`.
2. In `MarkdownBody`, derive `const dark = useTheme((snapshot) => snapshot?.active?.colorScheme === 'dark');` and remove the local `darkMode` state/MutationObserver from this component. Keep `data-md-studio` and all render logic.
3. In `apply(ctx)`, inside `ctx.effect`, register the definition with the exact fields above. Register the slot through `ctx.slots.inject('sidebar.right.tab.document', () => ctx.slots.register({ name: 'sidebar.right.tab.document', key: MD_STUDIO_MARKDOWN_ID }, MarkdownBody))`.
4. Keep the style effect and chat watcher effect; only change the document registration and theme handling in this task.

Run: `node test/browser.mjs`
Expected: exit 0; `documents`/diagram assertions pass; no page errors and zero network requests.

- [ ] **Step 3: Commit**

```powershell
git add src/client.js test/browser.mjs
git commit -m "feat: register Markdown Studio as a 0.3 document previewer"
```

---

### Task 3: Add source-string card factories and the official chat fence layers

**Files:**
- Modify: `src/renderer.js`
- Modify: `src/client.js`
- Modify: `src/style.css`
- Test: `test/browser.mjs`

**Interfaces:**
- Produces from `src/renderer.js`:
  - `export function createMermaidCard(source, dark, ownerSignal, sourceNode)` → `{ card, done, dispose }`
  - `export function createSvgWidgetCard(source, { title = '', ownerSignal } = {})` → `HTMLElement | null`
  - `export function createMathCard(source, ownerSignal)` → `HTMLElement`
- Produces from `src/client.js`:
  - `export function MarkdownFenceLayer({ lang, code, streaming, meta, children, useTheme })` → React node
  - internal `registerFenceLayers(ctx)` registering hoc id `dsh-md-studio/fence` with exact keys `mermaid`, `mmd`, `mermaidjs`, `latex`, `tex` plus one wildcard (no `key`).

- [ ] **Step 1: Add failing hoc-layer assertions to `test/browser.mjs`**

After `mod.apply(ctx)`, capture fence registrations:

```js
const fences = await page.evaluate(() => window.__slotRegs
  .filter(r => r.options.name === 'conversation.chat.markdown.fence')
  .map(r => ({ ...r.options })));
assert.equal(fences.length, 6);
assert.deepEqual(fences.map(f => f.id), Array(6).fill('dsh-md-studio/fence'));
assert.deepEqual(new Set(fences.filter(f => f.key !== undefined).map(f => f.key)), new Set(['mermaid','mmd','mermaidjs','latex','tex']));
assert.equal(fences.filter(f => f.key === undefined).length, 1);
```

Add a React test helper that mounts `MarkdownFenceLayer` in a dedicated `#chat-fence-test` root with props:

```js
{ lang, code, streaming, meta, children: window.__testReact.createElement('span', { id: 'fence-fallback' }, 'fallback'), useTheme: selector => selector({ active: { colorScheme: window.__colorScheme || 'light' } }) }
```

Assertions (run sequentially with `await` on selectors):

1. `lang:'mermaid', streaming:true, code:'flowchart LR\n A[Streaming] --> B'` → `#fence-fallback` visible and no `.mds-diagram` in `#chat-fence-test`.
2. Rerender same code `streaming:false` → `.mds-chat-fence .mds-diagram[data-state="ok"] svg` contains `Streaming`.
3. Rerender `lang:'latex', code:'$$e^{i\\pi}+1=0$$', streaming:false` → `.mds-chat-fence .mds-math .katex` visible.
4. Rerender `lang:'mds-diagram', meta:'HOC 标题', code:'<svg viewBox="0 0 120 40" width="100%"><title>inner</title><rect x="1" y="1" width="118" height="38" fill="#3B82F6"/><text x="60" y="25" text-anchor="middle" fill="#fff">HOC</text></svg>', streaming:false` → `.mds-chat-fence .mds-widget-title` contains `HOC 标题` and `.mds-widget-body svg` exists; no `script`/`foreignObject` survives. Repeat with `lang:'svg'` (title falls back to `<title>`) and with `lang:'js'` whose code is the same `<svg ...>` document (wildcard content sniffing must still produce a widget); these prove the wildcard covers language-tagged SVG, not just the `mds-diagram` alias.
5. Rerender `lang:'js', code:'const x = 1;', streaming:false` → `#fence-fallback` visible and no `.mds-chat-fence`.
6. Rerender `lang:'math', code:'x^2', streaming:false` → `#fence-fallback` visible and no `.mds-chat-fence` (DSH owns the `math` layer).
7. Rerender `lang:'diff', code:'--- a\n+++ b', streaming:false` → `#fence-fallback` visible and no `.mds-chat-fence`.
8. Theme: rerender the Mermaid case with `window.__colorScheme = 'dark'` and back to `'light'`; each time wait for `.mds-diagram[data-state="ok"] svg` and assert the card is present.

Run: `node test/browser.mjs`
Expected: FAIL because `MarkdownFenceLayer` is not exported/registered and no `.mds-chat-fence` card exists.

- [ ] **Step 2: Refactor the renderer factories**

In `src/renderer.js`:

1. Extract the body of `diagramCard(pre, dark, ownerSignal)` into `createMermaidCard(source, dark, ownerSignal, sourceNode)`. When `sourceNode` is omitted, create `const pre = document.createElement('pre'); pre.className = 'mds-diagram-source'; pre.textContent = source;` and use it as the hidden source view. Keep `pre.before(card)` only when `sourceNode` is provided (document path); for the detached path append the source `<pre>` into the card. Return `{ card, done, dispose }`.
2. Keep `diagramCard(pre, dark, ownerSignal)` as `createMermaidCard(pre.textContent, dark, ownerSignal, pre)`.
3. Add `createSvgWidgetCard(source, { title = '', ownerSignal } = {})`: sanitize with the existing SVG profile + forbidden tags, return `null` when no `<svg>` survives; otherwise build `section.mds-widget` with `.mds-widget-title` (text `title || <title> || '图表'`), `.mds-widget-body` containing the sanitized SVG, then `prepareSvg`, `ensureSvgTextContrast`, `addWidgetControls`, and `ownerSignal`-scoped cleanup. Do not change the current sanitization list or controls.
4. Add `createMathCard(source, ownerSignal)`: build `section.mds-math` with the existing `mds-toolbar` label/toggle, `mds-math-pane`, `mds-math-error`, KaTeX with `throwOnError: true`, source fallback, and toggle behavior. It must accept `unlabeled` math source as the current `mathCardFromCode` does.
5. Make the existing document hydration and chat helper functions call these factories; do not duplicate Mermaid/math/SVG logic.

- [ ] **Step 3: Implement the React fence layer and registrations**

In `src/client.js`:

1. Import `createMermaidCard`, `createSvgWidgetCard`, `createMathCard` from `./renderer.js`.
2. Implement `MarkdownFenceLayer({ lang, code, streaming, meta, children, useTheme })`:
   - call `useTheme((snapshot) => snapshot?.active?.colorScheme === 'dark')` unconditionally;
   - compute `kind` only for non-streaming, non-empty content: `'mermaid'` for `mermaid`/`mmd`/`mermaidjs`; `'math'` for `latex`/`tex`; `'widget'` when trimmed code matches `/^\s*<svg[\s>]/i`; otherwise `null`;
   - if `streaming` or `kind === null`, return `children`;
   - render `<div className="mds-chat-fence" ref={hostRef} />`; in `useEffect` create an `AbortController`, call the matching factory (`createMermaidCard(code, dark, controller.signal)` → `{card, dispose}`, `createSvgWidgetCard(code, { title: meta || '', ownerSignal: controller.signal })`, or `createMathCard(code, controller.signal)`), replace the host children with the card, and on cleanup abort, dispose, and clear the host. Dependencies: `[kind, code, dark, meta]` (plus stable refs).
3. Implement/register the six hoc layers as the snippet in the spec's §4.1.2 using one `ctx.slots.inject` per layer. Use `id: 'dsh-md-studio/fence'` on all six.
4. `src/style.css`: add `.mds-chat-fence { min-width: 0; }` and the scoped hidden rule for `.mds-diagram`, `.mds-widget`, `.mds-math` descendants.

Run: `node test/browser.mjs`
Expected: exit 0; the hoc assertions and existing tests pass; page errors and network requests remain 0.

- [ ] **Step 4: Commit**

```powershell
git add src/renderer.js src/client.js src/style.css test/browser.mjs
git commit -m "feat: render labeled chat fences through the 0.3 hoc slot"
```

---

### Task 4: Adapt the observer for unlabeled DSH 0.3 code blocks

**Files:**
- Modify: `src/renderer.js`
- Modify: `src/style.css` (only if the hidden rule needs a `.mds-chat-fence` scope)
- Test: `test/browser.mjs`

**Interfaces:**
- `watchMermaid(target, { getDark })` keeps `{ dispose, rebuildAll }`.
- `isInsideExcluded(el)` additionally returns true for `el.closest('[data-slot="conversation.chat.markdown.fence"]')`.
- Entry records gain `sourceBlock: HTMLElement`; `disposeChat(code)` restores `sourceBlock` before `wrapper` and removes `wrapper`.

- [ ] **Step 1: Write failing observer tests**

In `test/browser.mjs`, add a helper for new-DOM unattached fences:

```js
function appendChatBlock(parent, source, lang) {
  const block = document.createElement('div');
  block.className = 'md-code-block';
  block.innerHTML = '<div data-code-block-content><pre><code>' + escapeHtml(source) + '</code></pre></div>';
  if (lang) block.querySelector('code').className = 'language-' + lang;
  parent.appendChild(block);
  return block;
}
```

Update the existing `#chat-simulator` fixtures (mermaid, streaming, bare SVG, math, plain code) to use this helper so the observer is exercised against `.md-code-block` rather than only a bare `<pre>`. Add:

1. Unlabeled bare-SVG block: after it becomes `.mds-widget .mds-widget-body svg`, assert the original `.md-code-block` is hidden (`hidden === true`) and is inside the card; remove the block from its parent, wait for the watcher GC, and assert the card is removed too.
2. Unlabeled streaming mermaid block: mutate `code.textContent` (and keep the `.md-code-block` wrapper) through the same rapid updates; assert exactly one settled `.mds-diagram[data-state="ok"]` card with the final label and no stale wrapper left behind.
3. Labeled exclusion: append `<div data-slot="conversation.chat.markdown.fence"><div class="md-code-block"><div data-code-block-content><pre><code class="language-mermaid">flowchart LR\n X[Slot] --> Y</code></pre></div></div></div>`; wait 900 ms; assert no `.mds-diagram` exists inside that slot wrapper (the observer must not touch it).
4. Plain unlabeled code (`const x = 1;`) still stays a visible code block.

Run: `node test/browser.mjs`
Expected: FAIL on the `.md-code-block` wrapper assertions (current watcher moves only `pre`, leaves the banner visible, and does not exclude the slot).

- [ ] **Step 2: Implement the scoped wrapper-aware observer**

In `src/renderer.js`:

1. Add `const fenceSlot = el.closest?.('[data-slot="conversation.chat.markdown.fence"]');` to `isInsideExcluded` (or OR it into the existing return).
2. Add `function sourceBlockOf(code) { return code.closest?.('.md-code-block') || code.closest?.('pre') || null; }`.
3. In `schedule`, before building a card, set `entry.sourceBlock = sourceBlockOf(code)`; pass the source block to `diagramCard`/the widget and math builders. For widgets/math, insert the card before the block, hide the block, and append the block to the card so source toggles reveal DSH's styled block. Store `entry.sourceBlock`.
4. In `disposeChat`, restore `entry.sourceBlock` with `wrapper.before(sourceBlock)` (if both are connected), then remove the wrapper; clear timers, abort controllers, and delete the entry. Never rely on `wrapper.querySelector(':scope > pre')` for the moved block.
5. In the GC loop, dispose when `entry.wrapper && (!entry.wrapper.isConnected || !entry.sourceBlock?.isConnected)`.
6. Keep the existing `isSvgSource`, `looksLikeMath`, `isMathCodeBlock`, `isMermaidCodeBlock`, `repairMermaid`, and theme rebuild behavior; only the block selection, exclusion, and lifecycle change.

Run: `node test/browser.mjs`
Expected: exit 0; all observer, streaming, widget, math, exclusion, GC, and no-double-render assertions pass.

- [ ] **Step 3: Commit**

```powershell
git add src/renderer.js src/style.css test/browser.mjs
git commit -m "fix: adapt unlabeled chat rendering to DSH 0.3 code blocks"
```

---

### Task 5: Run the full suite and the disposable DSH 0.3.0-rc.4 integration probe

**Files:**
- Test: `test/browser.mjs`, `test/runtime-route.mjs`, `test/host-skills.mjs`, `skills/mds-diagram-design/scripts/check-svg-contrast.mjs`
- Create only if needed for the probe: `test/dsh-smoke.mjs` (do not add heavyweight fixtures)

**Interfaces:**
- Consumes the built `lib/client.js` + `lib/index.js` and the installed DSH CLI at `$env:DSH_INSTALL_DIR\lib\bin.js` via `$env:DSH_NODE_EXECUTABLE` with `ELECTRON_RUN_AS_NODE=1`.
- Produces: evidence for design acceptance criteria 3–6; any real-DSH compatibility fix is committed in this task (or recorded as an amendment if it contradicts the approved plan).

- [ ] **Step 1: Build and run every offline check**

Run:

```powershell
node scripts/build.mjs
node test/browser.mjs
node test/runtime-route.mjs
node test/host-skills.mjs
node skills/mds-diagram-design/scripts/check-svg-contrast.mjs --self-test
```

Expected: each exits 0; browser result JSON reports `passed: true`, `pageErrors: 0`, `externalRequests: 0`; host skills report all checks passed; contrast self-test passes. Also confirm `lib/client.js` mentions only the `react` external by inspecting the generated registration/factory and `dsh.client.external`.

- [ ] **Step 2: Probe the real DSH 0.3.0-rc.4 in a disposable home**

Use a fresh temp directory, never the desktop profile:

```powershell
$testHome = Join-Path $env:TEMP ("dsh-mdstudio-test-" + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $testHome | Out-Null
$env:DSH_HOME = $testHome
# Run the installed CLI through Electron-as-Node, same pattern as `dsh --help`:
#   <DSH_NODE_EXECUTABLE> with ELECTRON_RUN_AS_NODE=1 and args:
#   <DSH_INSTALL_DIR>\lib\bin.js plugin --profile web add <absolute workspace path>
# Then boot the disposable web profile on a free localhost port with the web app's
# --help-discovered flags and probe the page with Playwright-core.
```

Assert: the profile initializes without touching `C:\Users\Administrator\.dsh`; the plugin row reports active; the served page loads without plugin activation errors; `window.__dshMdStudio` is active; the document definition/slot and chat hoc layers are present; opening `docs/demo.md` (or a small Markdown file placed in the disposable workspace) shows `.mds-native` / `[data-mds-root]` and renders diagrams. If the server needs a model/API key before opening the page, stop at the boot/registration probe and record exactly which UI behavior remains unverified. Capture the CLI/browser outputs. Remove the temp `DSH_HOME` only after evidence is saved.

- [ ] **Step 3: Fix observed compatibility defects, if any**

If the probe finds a real DSH 0.3.0-rc.4 defect, add the smallest fix in the relevant source/test file, rerun Steps 1–2, and commit it with a message naming the observed failure. If the fix changes an approved interface or constraint, do not edit this plan; append an amendment to `docs/superpowers/plans/2026-12-24-dsh-0-3-0-rc-4-compatibility.md.amendments.md` and follow the protocol's approval rule.

- [ ] **Step 4: Commit any integration-only fix**

Only if Step 3 changed files:

```powershell
git add <changed files>
git commit -m "fix: <observed DSH 0.3.0-rc.4 compatibility defect>"
```

---

### Task 6: Update release docs, fork metadata, and push the fork

**Files:**
- Modify: `src/client.js`, `src/renderer.js` (version strings `1.4.0`)
- Modify: `README.md`, `README.en.md`, `COMPATIBILITY.md`, `CHANGELOG.md`
- Modify: `package.json` only if Task 1 missed a fork/version field
- Test: version/metadata check, `pnpm pack --dry-run`, `git remote -v`, push check

**Interfaces:**
- Produces: `data-md-studio="1.4.0"` and `diagnostics.version === '1.4.0'`; docs state the DSH `0.3.0-rc.4` baseline; fork remote `origin` = `git@github.com:oliverkim5017/dsh-md-studio.git`, `upstream` = `https://github.com/BioAIEvolu/dsh-md-studio.git`.

- [ ] **Step 1: Update version strings and docs**

Change both source version constants to `1.4.0`. Add a short fork notice at the top of both READMEs: maintained fork for DSH 0.3.x, baseline `0.3.0-rc.4`, upstream credit to BioAIEvolu and MIT license preserved. Update `COMPATIBILITY.md` to the 0.3.0-rc.4 verification baseline and remove the stale 0.2.2-only matrix/claims (do not claim npm/market publication). Add a `## [1.4.0] - 2026-12-24` entry to `CHANGELOG.md` describing the registry/slot/React 19/observer changes and the dropped 0.2.x range. Do not edit `market-index.json` unless its release metadata can be regenerated honestly; leave author-only release skills untouched unless they contradict this fork's baseline.

Run:

```powershell
node -e "const fs=require('node:fs'); const a=require('node:assert/strict'); const p=require('./package.json'); a.equal(p.version,'1.4.0'); a.ok(fs.readFileSync('src/client.js','utf8').includes(\"data-md-studio': '1.4.0'\")); a.ok(fs.readFileSync('src/renderer.js','utf8').includes(\"version: '1.4.0'\")); console.log('version strings ok')"
```

Expected: `version strings ok`, exit 0 (adjust the exact string checks if formatting differs, but the values must be proven).

- [ ] **Step 2: Verify the packed file list**

Run: `pnpm pack --dry-run` (or `pnpm pack` into a temp dir and inspect the tarball listing; do not commit the tarball).
Expected: includes `lib/client.js`, `lib/client.js.LEGAL.txt`, `lib/index.js`, `skills/mds-diagram-design/SKILL.md`, `cordis.patch.yml`, `docs/images/*`, `docs/demo.md`, `README.md`, `LICENSE`, `THIRD_PARTY_NOTICES.md`, `package.json`. Confirm `test/`, `.tmp/`, and `lib` build leftovers not listed unexpectedly are absent.

- [ ] **Step 3: Commit docs and verify clean status**

```powershell
git add src/client.js src/renderer.js README.md README.en.md COMPATIBILITY.md CHANGELOG.md package.json
git commit -m "docs: document DSH 0.3.0-rc.4 fork compatibility"
git status --short --branch
```

Expected: commit created; working tree clean (except ignored/generated artifacts).

- [ ] **Step 4: Set the fork remotes and create/push the repository**

Run:

```powershell
git remote rename origin upstream   # if origin is still the upstream URL
git remote add origin git@github.com:oliverkim5017/dsh-md-studio.git
git remote -v
```

Try to create `oliverkim5017/dsh-md-studio` only with an authorized GitHub path (API token or browser session); SSH authentication alone cannot create a repository. If creation succeeds, push all commits on both branches: `git push -u origin main` and `git push -u origin compat/dsh-0.3.0-rc.4`. If repository creation is blocked, leave `origin` configured, do not claim a push, and report the exact remaining command/step to the user. Final expected state: working tree clean and every committed change either pushed or reported as local-only with the reason.
