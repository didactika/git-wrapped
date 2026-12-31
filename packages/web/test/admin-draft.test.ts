import { h, render } from 'preact';
import { describe, expect, it } from 'vitest';
import type { Op } from '@git-wrapped/core';
import { useDraft } from '../src/views/admin/draft';

const op = (id: string): Op => ({ k: 'remove', file: 'rules', key: 'badges', id }) as Op;

describe('draft of the administration', () => {
  it('is stored in the same turn as the change, without waiting for the page to be painted', () => {
    const kept: Record<string, string> = {};
    const store = { setItem: (k: string, v: string) => { kept[k] = v; }, removeItem: (k: string) => { delete kept[k]; } };
    function Probe({ inflight, pending }: { inflight: Op[]; pending: Op[] }) { useDraft(store, 'draft', inflight, pending); return null; }
    // Nothing is drawn, so an empty object is all the document preact needs.
    const root = { childNodes: [], firstChild: null } as unknown as Element;
    render(h(Probe, { inflight: [], pending: [op('owl')] }), root);
    expect(JSON.parse(kept.draft as string)).toEqual([op('owl')]);
    render(h(Probe, { inflight: [op('owl')], pending: [op('lark')] }), root);
    expect(JSON.parse(kept.draft as string)).toEqual([op('owl'), op('lark')]);
    render(h(Probe, { inflight: [], pending: [] }), root);
    expect(kept.draft).toBeUndefined();
  });
});
