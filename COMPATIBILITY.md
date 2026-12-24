# dsh-md-studio v1.4.0 — DSH 0.3.0-rc.4 Compatibility Verification

- **Date**: 2026-12-24
- **Plugin version**: 1.4.0
- **Fork**: `https://github.com/oliverkim5017/dsh-md-studio-forked`
- **Upstream**: `https://github.com/BioAIEvolu/dsh-md-studio` (MIT, original author BioAIEvolu)
- **DSH kernel verified**: `0.3.0-rc.4` (installed Desktop runtime and disposable Web profile)
- **Declared support**: `>=0.3.0-rc.4 <0.4.0-0`

## Version range policy

The fork only declares the kernel line it was actually ported to and tested
against. It uses DSH 0.3-only extension points (`ctx.documentPreviews` and the
`conversation.chat.markdown.fence` hoc slot), so the old DSH 0.2.x range was
removed instead of being advertised falsely.

| DSH version | dsh-md-studio 1.4.0 | Notes |
|---|---|---|
| 0.2.2-rc.5 and earlier 0.2.x | Not supported | Pre-0.3 document/chat APIs; use upstream 1.3.17 |
| 0.3.0-rc.4 | Verified | Installed-source review, offline browser suite, and disposable-profile Web UI check |
| Other 0.3.x releases | Not advertised | Re-validate when a new 0.3 pre-release changes client slots |

## Breaking changes adapted

- **Right-sidebar document previews.** DSH 0.3 selects document renderers via
  `ctx.documentPreviews.register`. Markdown Studio now registers its own
  implementation (`dsh-md-studio/markdown`, `extensions: ['md', 'markdown']`,
  `priority: 'extension'`, `loading: 'text-pages'`, `wrap: false`) and
  registers `MarkdownBody` in `sidebar.right.tab.document` under the same id.
  It no longer shadows the builtin Markdown key.
- **Chat fences.** Language-tagged fences are handled through the official
  `conversation.chat.markdown.fence` hoc slot. One component is registered
  under hoc id `dsh-md-studio/fence` for exact keys `mermaid`, `mmd`,
  `mermaidjs`, `latex`, `tex`, plus one wildcard for language-tagged SVG
  documents (`mds-diagram`, `svg`, `xml`, and any other language whose body is
  an SVG document). Streaming fences return DSH's default `children`; settled
  fences become Markdown Studio cards. DSH's builtin `math`, `diff`, and
  `patch` layers are passed through.
- **Unlabeled fences.** Fences without a language do not reach `renderCode`;
  the retained MutationObserver is narrowed to them, excludes
  `[data-slot="conversation.chat.markdown.fence"]`, and now moves the whole
  DSH 0.3 `.md-code-block` wrapper (banner + content) into the card and
  restores it on disposal.
- **React 19 and theme.** The client peer/dev baseline is React `19.3.1`
  (`react` remains external). Slot components read `useTheme(snapshot =>
  snapshot.active.colorScheme === 'dark')`; the private document theme
  observer was removed.
- **Host half.** The runtime asset route, diagram system-prompt section, and
  `ctx.skills.registerProvider` bundled skill continue to use unchanged DSH
  0.3 APIs.

## Verification results

Commands were run on Windows with Node `v22.17.0`, pnpm `11.28.6`, and
Playwright-core driving Microsoft Edge `159.0.4402.78`:

| Check | Result |
|---|---|
| `pnpm install --ignore-scripts --frozen-lockfile` | exit 0 (local Node below the package engine floor produces a warning; build/tests use Node 22.17) |
| `node scripts/build.mjs` | exit 0 |
| `node test/browser.mjs` | exit 0; `passed: true`, `pageErrors: 0`, `externalRequests: 0`; 39 diagrams and 15 widgets rendered in the offline Chromium run |
| `node test/runtime-route.mjs` | exit 0; 7/7 route-security checks |
| `node test/host-skills.mjs` | exit 0; `HOST SKILLS 8/8 passed` |
| `node skills/mds-diagram-design/scripts/check-svg-contrast.mjs --self-test` | exit 0; bad examples rejected, good palette accepted |
| Disposable-profile DSH Web UI check | `dsh plugin --profile web add <workspace>` linked `dsh-md-studio 1.4.0` into a fresh temp `DSH_HOME`; `window.__DSH_BOOT__.entries` served `dsh-md-studio` with `inject` including `@deepseek-ai/dsh-client-ui-sidebar-documentpreview` + `@deepseek-ai/dsh-client-ui-theme`; opened a temp workspace `smoke.md` (copy of `docs/demo.md`), observed `.mds-native` = 1, `[data-mds-root]` = 1, and 4 Mermaid diagrams `data-state="ok"` with SVG; zero page/console errors |

The browser suite covers the document registry contract (`id`, `extensions`,
`priority`, `loading`, `wrap`, matching slot key, disposal), `useTheme`
light/dark rerender, chat hoc registration and streaming/settled behavior for
Mermaid, `latex`/`tex`, language-tagged SVG widgets and pass-through (plain
code, `math`, `diff`), the new `.md-code-block` unlabeled observer path and
slot exclusion, plus existing GFM/Mermaid/KaTeX/highlighting/XSS/no-network/
download/disposal checks.

### Unverified or limited

- The disposable Web profile was not driven into a live chat turn because a
  chat turn needs a model account/API key. Chat hoc layers are verified by the
  React 19 browser test and against the installed DSH 0.3.0-rc.4 source
  contract; a real chat message in the Desktop GUI remains a manual check.
- Later 0.3.x pre-releases are not claimed. Re-run the suite and update this
  report when DSH changes client slot APIs again.
- The user's existing desktop profile was not modified by verification; only
  a disposable temp `DSH_HOME` was used and removed.

## Upgrade path

Install the fork into a DSH `0.3.0-rc.4` profile:

```sh
dsh plugin --profile desktop add github:oliverkim5017/dsh-md-studio-forked
```

Restart DSH Desktop completely after installation. The fork has not been
published to npm or a plugin market index by this work.

---

**Next review**: when DSH 0.4.0 or another 0.3 pre-release changes client
slots/document previews.
