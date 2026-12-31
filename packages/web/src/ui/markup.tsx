/**
 * Draws the small drawings the story writes as text (badges, figures) as elements, so that no markup is ever handed to the
 * page. Only the tags of those drawings are made, with no handlers and no addresses but an own raster image.
 */
import { h, type ComponentChildren, type VNode } from 'preact';
import { isImageUri } from '@git-wrapped/core';

const TAGS = new Set([
  'svg',
  'g',
  'path',
  'circle',
  'rect',
  'line',
  'ellipse',
  'polyline',
  'polygon',
  'img',
  'i',
  'span',
]);
const TAG = /<(\/?)([a-zA-Z]+)((?:\s+[\w:-]+="[^"]*")*)\s*(\/?)>/g;
const ENTITIES: Readonly<Record<string, string>> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
};

interface Node {
  tag: string;
  attrs: Record<string, string>;
  children: Node[];
}

const attributes = (text: string): Record<string, string> =>
  Object.fromEntries(
    [...text.matchAll(/([\w:-]+)="([^"]*)"/g)]
      .map((a) => [a[1]!, a[2]!.replace(/&(amp|lt|gt|quot|#39);/g, (e) => ENTITIES[e]!)] as const)
      .filter(([name, value]) => !/^on|href$/i.test(name) && (name !== 'src' || isImageUri(value))),
  );

export function markup(source: string): VNode[] {
  const top: Node = { tag: '', attrs: {}, children: [] };
  const open = [top];
  for (const [, closing, tag, attrs, single] of source.matchAll(TAG)) {
    if (!TAGS.has(tag!)) continue;
    if (closing) {
      if (open.length > 1) open.pop();
      continue;
    }
    const node: Node = { tag: tag!, attrs: attributes(attrs!), children: [] };
    open[open.length - 1]!.children.push(node);
    if (!single && tag !== 'img') open.push(node);
  }
  const draw = (n: Node, i: number): VNode =>
    h(n.tag, { ...n.attrs, key: i }, n.children.map(draw) as ComponentChildren) as VNode;
  return top.children.map(draw);
}
