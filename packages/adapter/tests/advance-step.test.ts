import { describe, expect, test } from 'vitest';
import { advanceStep, compileCompositeFlow, createCompositeSession } from '../src';

describe('advanceStep', () => {
  test('commits multiple item values and evaluates transitions once', () => {
    const compiled = compileCompositeFlow({
      id: 'household-flow',
      version: 1,
      entryStepId: 'household',
      terminals: ['__END__'],
      steps: {
        household: {
          id: 'household',
          payload: {},
          items: [
            { id: 'has_children', payload: {} },
            { id: 'child_count', payload: {} }
          ]
        },
        children: { id: 'children', payload: {}, items: [] },
        summary: { id: 'summary', payload: {}, items: [] }
      },
      transitions: [
        {
          from: 'household',
          to: 'children',
          priority: 0,
          condition: {
            op: 'and',
            operands: [
              { op: 'eq', left: { kind: 'ref', key: 'has_children' }, right: { kind: 'literal', value: true } },
              { op: 'gt', left: { kind: 'ref', key: 'child_count' }, right: { kind: 'literal', value: 0 } }
            ]
          }
        },
        { from: 'household', to: 'summary', priority: 1, condition: null },
        { from: 'children', to: '__END__', priority: 0, condition: null },
        { from: 'summary', to: '__END__', priority: 0, condition: null }
      ]
    });

    const session = createCompositeSession(compiled);
    const next = advanceStep(compiled, session, { has_children: true, child_count: 2 });

    expect(next.context).toMatchObject({ has_children: true, child_count: 2 });
    expect(next.currentId).toBe('children');
    expect(next.path).toEqual(['household', 'children']);
  });
});
