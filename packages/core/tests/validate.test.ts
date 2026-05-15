import { describe, expect, test } from 'vitest';
import { validateFlow } from '../src/validate';
import type { Flow } from '../src/types';

const baseFlow: Flow = {
  id: 'valid',
  version: 1,
  entryId: 'a',
  terminals: ['__END__'],
  nodes: {
    a: { id: 'a', payload: null },
    b: { id: 'b', payload: null },
    c: { id: 'c', payload: null }
  },
  transitions: [
    {
      from: 'a',
      to: 'b',
      priority: 0,
      condition: { op: 'eq', left: { kind: 'ref', key: 'a' }, right: { kind: 'literal', value: 'next' } }
    },
    { from: 'a', to: 'c', priority: 1, condition: null },
    { from: 'b', to: '__END__', priority: 0, condition: null },
    { from: 'c', to: '__END__', priority: 0, condition: null }
  ]
};

describe('validateFlow', () => {
  test('accepts a reachable acyclic flow with declared terminals and defaults', () => {
    expect(validateFlow(baseFlow)).toEqual({ valid: true, errors: [] });
  });

  test('reports missing nodes, orphans, dead ends, missing defaults, and cycles', () => {
    const invalid: Flow = {
      ...baseFlow,
      nodes: {
        a: { id: 'a', payload: null },
        b: { id: 'b', payload: null },
        c: { id: 'c', payload: null },
        orphan: { id: 'orphan', payload: null }
      },
      transitions: [
        { from: 'a', to: 'b', priority: 0, condition: { op: 'answered', key: 'a' } },
        { from: 'a', to: 'missing', priority: 1, condition: { op: 'answered', key: 'b' } },
        { from: 'b', to: 'c', priority: 0, condition: null },
        { from: 'c', to: 'b', priority: 0, condition: null }
      ]
    };

    expect(validateFlow(invalid).errors).toEqual(
      expect.arrayContaining([
        { type: 'MISSING_NODE', nodeId: 'missing', referencedBy: 'a' },
        { type: 'ORPHAN_NODE', nodeId: 'orphan' },
        { type: 'DEAD_END', nodeId: 'orphan' },
        { type: 'MISSING_DEFAULT', nodeId: 'a' },
        { type: 'CYCLE', nodes: expect.arrayContaining(['b', 'c']) }
      ])
    );
  });

  test('reports missing entry, duplicate transition priorities, and unknown predicate refs', () => {
    const invalid: Flow = {
      ...baseFlow,
      entryId: 'missing-entry',
      transitions: [
        {
          from: 'a',
          to: 'b',
          priority: 0,
          condition: {
            op: 'and',
            operands: [
              { op: 'answered', key: 'ghost-answer' },
              {
                op: 'eq',
                left: { kind: 'ref', key: 'ghost-ref' },
                right: { kind: 'computed', key: 'external-score' }
              }
            ]
          }
        },
        { from: 'a', to: 'c', priority: 0, condition: null },
        { from: 'b', to: '__END__', priority: 0, condition: null },
        { from: 'c', to: '__END__', priority: 0, condition: null }
      ]
    };

    expect(validateFlow(invalid).errors).toEqual(
      expect.arrayContaining([
        { type: 'MISSING_ENTRY', nodeId: 'missing-entry' },
        { type: 'DUPLICATE_PRIORITY', nodeId: 'a', priority: 0 },
        { type: 'UNKNOWN_PREDICATE_REF', key: 'ghost-answer', referencedBy: 'a' },
        { type: 'UNKNOWN_PREDICATE_REF', key: 'ghost-ref', referencedBy: 'a' }
      ])
    );
  });

  test('accepts predicate refs declared as external context keys', () => {
    const external: Flow = {
      ...baseFlow,
      transitions: [
        {
          from: 'a',
          to: 'b',
          priority: 0,
          condition: { op: 'eq', left: { kind: 'ref', key: 'item.answer' }, right: { kind: 'literal', value: 'yes' } }
        },
        { from: 'a', to: 'c', priority: 1, condition: null },
        { from: 'b', to: '__END__', priority: 0, condition: null },
        { from: 'c', to: '__END__', priority: 0, condition: null }
      ]
    };

    expect(validateFlow(external, { contextKeys: ['item.answer'] })).toEqual({ valid: true, errors: [] });
  });
});
