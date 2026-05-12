import { describe, expect, test } from 'vitest';
import { GuardCache } from '../src/cache';
import { compileFlow } from '../src/compile';
import type { Flow } from '../src/types';

const flow: Flow = {
  id: 'compiled',
  version: 1,
  entryId: 'plan',
  terminals: ['__END__'],
  nodes: {
    plan: { id: 'plan', payload: null },
    pro: {
      id: 'pro',
      payload: null,
      guard: {
        op: 'and',
        operands: [
          { op: 'answered', nodeId: 'plan' },
          { op: 'eq', left: { kind: 'computed', key: 'score' }, right: { kind: 'literal', value: 10 } }
        ]
      }
    },
    fallback: { id: 'fallback', payload: null }
  },
  transitions: [
    {
      from: 'plan',
      to: 'pro',
      priority: 0,
      condition: { op: 'eq', left: { kind: 'ref', nodeId: 'plan' }, right: { kind: 'literal', value: 'pro' } }
    },
    { from: 'plan', to: 'fallback', priority: 1, condition: null },
    { from: 'pro', to: '__END__', priority: 0, condition: null },
    { from: 'fallback', to: '__END__', priority: 0, condition: null }
  ]
};

describe('compileFlow and GuardCache', () => {
  test('pre-bakes simple equality branches and extracts guard dependencies', () => {
    expect(compileFlow(flow)).toMatchObject({
      topologicalOrder: ['plan', 'pro', 'fallback'],
      staticBranches: {
        plan: {
          pro: 'pro'
        }
      },
      expressionDeps: {
        pro: ['plan', 'score']
      }
    });
  });

  test('reuses cached guard values until dependencies change', () => {
    const cache = new GuardCache();
    let evaluations = 0;
    const guard = { op: 'answered', nodeId: 'plan' } as const;
    const evaluator = () => {
      evaluations += 1;
      return true;
    };

    expect(cache.evaluate('pro', guard, { plan: 'pro', ignored: 1 }, ['plan'], evaluator)).toBe(true);
    expect(cache.evaluate('pro', guard, { plan: 'pro', ignored: 2 }, ['plan'], evaluator)).toBe(true);
    expect(cache.evaluate('pro', guard, { plan: 'free', ignored: 2 }, ['plan'], evaluator)).toBe(true);
    expect(evaluations).toBe(2);
  });
});
