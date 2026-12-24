import React, { useEffect, useRef, useState } from 'react';
import {
  mountMarkdown, diagnostics, watchMermaid,
  createMermaidCard, createSvgWidgetCard, createMathCard, ensureSvgTextContrast,
} from './renderer.js';
import css from './style.css';
import katexCss from 'katex/dist/katex.min.css';
import highlightCss from 'highlight.js/styles/github-dark.css';

export const name = 'dsh-md-studio';
export const inject = ['slots', 'documentPreviews', 'theme'];
export const MD_STUDIO_MARKDOWN_ID = 'dsh-md-studio/markdown';
const FENCE_HOC_ID = 'dsh-md-studio/fence';
const FENCE_KEYS = ['mermaid', 'mmd', 'mermaidjs', 'latex', 'tex'];

function darkMode() { return document.body.hasAttribute('data-ds-dark-theme') || document.documentElement.dataset.theme === 'dark'; }

export function MarkdownBody({ content, resourceAddress, useResource, useTheme }) {
  const resource = useResource(resourceAddress);
  const absolutePath = resource.value?.absolutePath;
  const root = useRef(null);
  const dark = useTheme(snapshot => snapshot?.active?.colorScheme === 'dark');
  const [source, setSource] = useState(false);
  useEffect(() => {
    if (!root.current || source || content.kind !== 'text') return;
    root.current.dataset.state = 'rendering';
    let view = null;
    const frame = requestAnimationFrame(() => {
      if (!root.current || source) return;
      view = mountMarkdown(root.current, content.text, { documentPath: absolutePath, dark, resourceAddress });
    });
    return () => {
      cancelAnimationFrame(frame);
      view?.dispose();
    };
  }, [content.kind, content.text, absolutePath, dark, source]);
  if (content.kind !== 'text') return React.createElement('p', null, '正在读取文档…');
  return React.createElement('section', { className: 'mds-native', 'data-md-studio': '1.3.17' },
    React.createElement('div', { className: 'mds-document-tools' },
      React.createElement('span', null, 'Markdown Studio'),
      React.createElement('button', { type: 'button', onClick: () => setSource(!source), 'aria-pressed': source }, source ? '阅读文档' : '查看源码')),
    source ? React.createElement('pre', { className: 'mds-raw-document' }, content.text)
      : React.createElement('div', { ref: root, 'data-document-markdown': true, 'data-mds-root': true }));
}

/**
 * HOC layer for language-tagged chat fences. Streaming fences keep DSH's code
 * block; settled Mermaid, latex/tex math, and any SVG document become cards.
 * Everything else returns the original children unchanged.
 */
export function MarkdownFenceLayer({ lang, code, streaming, meta, children, useTheme }) {
  const dark = typeof useTheme === 'function'
    ? useTheme(snapshot => snapshot?.active?.colorScheme === 'dark')
    : false;
  const hostRef = useRef(null);
  const text = String(code ?? '');
  const trimmed = text.trim();
  const kind = !streaming && trimmed !== ''
    ? (FENCE_KEYS.slice(0, 3).includes(lang) ? 'mermaid'
      : FENCE_KEYS.slice(3).includes(lang) ? 'math'
        : /^\s*<svg[\s>]/i.test(text) ? 'widget' : null)
    : null;
  useEffect(() => {
    const host = hostRef.current;
    if (!host || kind === null) return;
    const controller = new AbortController();
    let dispose;
    let card = null;
    if (kind === 'mermaid') {
      const result = createMermaidCard(text, dark, controller.signal);
      card = result.card;
      dispose = result.dispose;
    } else if (kind === 'math') {
      card = createMathCard(text, controller.signal);
    } else {
      card = createSvgWidgetCard(text, { title: meta || '', ownerSignal: controller.signal });
    }
    if (card) {
      host.replaceChildren(card);
      if (kind === 'widget') ensureSvgTextContrast(card.querySelector('.mds-widget-body svg'));
    }
    return () => {
      controller.abort();
      dispose?.();
      host.replaceChildren();
    };
  }, [kind, text, dark, meta]);
  if (kind === null) return children;
  return React.createElement('div', { className: 'mds-chat-fence', ref: hostRef });
}

export function registerFenceLayers(ctx) {
  const register = (key) => ctx.slots.inject('conversation.chat.markdown.fence', () =>
    ctx.slots.register({
      name: 'conversation.chat.markdown.fence',
      id: FENCE_HOC_ID,
      ...(key === undefined ? {} : { key }),
    }, MarkdownFenceLayer));
  for (const key of FENCE_KEYS) register(key);
  register(undefined);
}

export function apply(ctx) {
  ctx.effect(() => {
    const tag = document.createElement('style');
    tag.dataset.plugin = name; tag.textContent = `${css}\n${katexCss}\n${highlightCss}`;
    document.head.append(tag);
    diagnostics.active = true;
    // A read-only diagnostic snapshot, no paths or document content.
    const previous = Object.getOwnPropertyDescriptor(window, '__dshMdStudio');
    Object.defineProperty(window, '__dshMdStudio', { configurable: true, get: () => Object.freeze({ ...diagnostics }) });
    return () => {
      tag.remove(); diagnostics.active = false;
      if (previous) Object.defineProperty(window, '__dshMdStudio', previous);
      else delete window.__dshMdStudio;
    };
  }, 'Markdown Studio: local styles and lifetime');
  // v1.2: render Mermaid blocks inside the conversation stream. The watcher
  // skips regions already rendered by us (document preview) or by dsh-mermaid,
  // and re-renders everything on theme flips.
  ctx.effect(() => {
    if (typeof document === 'undefined' || !document.body) return;
    const watcher = watchMermaid(document.body, { getDark: darkMode });
    const themeObserver = new MutationObserver(() => watcher.rebuildAll());
    themeObserver.observe(document.body, { attributes: true, attributeFilter: ['data-ds-dark-theme'] });
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => { themeObserver.disconnect(); watcher.dispose(); };
  }, 'Markdown Studio: chat mermaid renderer');
  // DSH 0.3 selects document renderers through ctx.documentPreviews; extension
  // implementations outrank the builtin Markdown registration. The body slot
  // key must equal the definition id.
  ctx.effect(() => ctx.documentPreviews.register({
    id: MD_STUDIO_MARKDOWN_ID,
    extensions: ['md', 'markdown'],
    priority: 'extension',
    title: () => 'Markdown Studio',
    loading: 'text-pages',
    wrap: false,
  }), 'Markdown Studio: markdown preview definition');
  ctx.slots.inject('sidebar.right.tab.document', () => ctx.slots.register({
    name: 'sidebar.right.tab.document', key: MD_STUDIO_MARKDOWN_ID,
  }, MarkdownBody));
  registerFenceLayers(ctx);
}
