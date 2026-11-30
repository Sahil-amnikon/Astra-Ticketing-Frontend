import { createElement, type ReactNode } from 'react';
import type { KnowledgeAsset } from './knowledge-content';

export const richMarker = '[ASTRA_KB_RICH_V1]';
export type RichNode = string | { tag: string; children: RichNode[]; href?: string; image?: string; alt?: string };
const tags = new Set(['div', 'p', 'strong', 'b', 'em', 'i', 'u', 's', 'ul', 'ol', 'li', 'br', 'figure', 'img', 'a', 'h1', 'h2', 'h3', 'h4', 'blockquote', 'pre', 'code', 'table', 'thead', 'tbody', 'tr', 'td', 'th', 'hr']);
export function safeKnowledgeHref(value: string): string | undefined {
  try { const url = new URL(value); return ['https:', 'http:', 'mailto:'].includes(url.protocol) ? value : undefined; } catch { return undefined; }
}
export function readRichKnowledge(value: string): RichNode[] | undefined {
  if (!value.startsWith(richMarker)) return undefined;
  try {
    const parsed: unknown = JSON.parse(value.slice(richMarker.length));
    let count = 0;
    function valid(node: unknown, depth: number): node is RichNode {
      if (++count > 10000 || depth > 60) return false;
      if (typeof node === 'string') return true;
      if (!node || typeof node !== 'object') return false;
      const n = node as Exclude<RichNode, string>;
      return tags.has(n.tag) && Array.isArray(n.children) && n.children.every(x => valid(x, depth + 1)) &&
        (n.href === undefined || typeof n.href === 'string') && (n.alt === undefined || typeof n.alt === 'string') &&
        (n.image === undefined || typeof n.image === 'string' && /^[a-f0-9]{64}$/.test(n.image));
    }
    return Array.isArray(parsed) && parsed.every(n => valid(n, 0)) ? parsed : undefined;
  } catch { return undefined; }
}
export function renderRichKnowledge(nodes: RichNode[], id: string, files: KnowledgeAsset[]): ReactNode {
  function render(node: RichNode, key: string): ReactNode {
    if (typeof node === 'string') return node;
    if (node.tag === 'img') {
      const file = files.find(f => f.id === node.image && f.type.startsWith('image/'));
      return file ? <img key={key} src={`/api/knowledge/${id}/files/${file.id}`} alt={node.alt ?? file.name} loading="lazy" /> : null;
    }
    const props = node.tag === 'a' ? { key, href: safeKnowledgeHref(node.href ?? ''), target: '_blank', rel: 'noopener noreferrer' } : { key };
    return createElement(node.tag, props, ...node.children.map((child, i) => render(child, `${key}-${i}`)));
  }
  return nodes.map((n, i) => render(n, String(i)));
}
export function richKnowledgeText(nodes: RichNode[]): string {
  return nodes.map(n => typeof n === 'string' ? n : n.tag === 'img' ? '' : richKnowledgeText(n.children)).join('');
}
/** Build editor DOM without interpreting source HTML or event attributes. */
export function richKnowledgeEditorNodes(nodes: RichNode[], image: (hash: string) => Node | undefined): Node[] {
  function build(n: RichNode): Node[] {
    if (typeof n === 'string') return [document.createTextNode(n)];
    if (n.tag === 'img') { const result = image(n.image ?? ''); return result ? [result] : []; }
    const el = document.createElement(n.tag);
    if (n.tag === 'a') { const href = safeKnowledgeHref(n.href ?? ''); if (href) el.setAttribute('href', href); }
    el.append(...n.children.flatMap(build)); return [el];
  }
  return nodes.flatMap(build);
}
export function serializeRichKnowledge(host: HTMLElement): string {
  function read(n: Node): RichNode[] {
    if (n.nodeType === Node.TEXT_NODE) return [n.textContent ?? ''];
    if (!(n instanceof HTMLElement) || n.tagName === 'BUTTON') return [];
    if (n.classList.contains('kb-editor-image')) return [{ tag: 'img', image: n.dataset.kbImage, children: [] }];
    const tag = n.tagName.toLowerCase(); const children = [...n.childNodes].flatMap(read);
    if (!tags.has(tag)) return children;
    if (tag === 'img') return /^[a-f0-9]{64}$/.test(n.dataset.kbImage ?? '') ? [{ tag, image: n.dataset.kbImage, alt: n.getAttribute('alt') ?? '', children: [] }] : [];
    return [{ tag, children, ...(tag === 'a' && safeKnowledgeHref(n.getAttribute('href') ?? '') ? { href: n.getAttribute('href')! } : {}) }];
  }
  return richMarker + JSON.stringify([...host.childNodes].flatMap(read));
}
