import { describe, expect, test } from 'vitest';
import { compileCompositeFlow, createCompositeSession, getVisibleItems } from '../src';

describe('getVisibleItems', () => {
  test('evaluates item guards against session context merged with draft values', () => {
    const compiled = compileCompositeFlow({
      id: 'same-page-visibility',
      version: 1,
      entryStepId: 'household',
      terminals: ['__END__'],
      steps: {
        household: {
          id: 'household',
          payload: {},
          items: [
            { id: 'has_children', payload: {} },
            {
              id: 'child_count',
              payload: {},
              guard: {
                op: 'eq',
                left: { kind: 'ref', key: 'has_children' },
                right: { kind: 'literal', value: true }
              }
            }
          ]
        }
      },
      transitions: [{ from: 'household', to: '__END__', priority: 0, condition: null }]
    });

    const session = createCompositeSession(compiled);

    expect(getVisibleItems(compiled, session, 'household', { has_children: false }).map(item => item.id)).toEqual([
      'has_children'
    ]);
    expect(getVisibleItems(compiled, session, 'household', { has_children: true }).map(item => item.id)).toEqual([
      'has_children',
      'child_count'
    ]);
  });
});
