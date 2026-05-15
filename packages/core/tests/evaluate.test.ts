import { describe, expect, test } from 'vitest';
import { evaluate, resolveExpr } from '../src/evaluate';
import type { Context, Predicate } from '../src/types';

describe('evaluate', () => {
  const context: Context = {
    age: 42,
    plan: 'pro',
    roles: ['admin', 'editor'],
    score: 7,
    empty: null
  };

  test('compares literal, ref, and computed expressions', () => {
    expect(resolveExpr({ kind: 'literal', value: 'pro' }, context)).toBe('pro');
    expect(resolveExpr({ kind: 'ref', nodeId: 'age' }, context)).toBe(42);
    expect(resolveExpr({ kind: 'computed', key: 'score' }, context)).toBe(7);
    expect(resolveExpr({ kind: 'ref', nodeId: 'missing' }, context)).toBeNull();
  });

  test('evaluates comparison predicates', () => {
    const predicates: Predicate[] = [
      { op: 'eq', left: { kind: 'ref', nodeId: 'plan' }, right: { kind: 'literal', value: 'pro' } },
      { op: 'neq', left: { kind: 'ref', nodeId: 'plan' }, right: { kind: 'literal', value: 'free' } },
      { op: 'gt', left: { kind: 'ref', nodeId: 'age' }, right: { kind: 'literal', value: 18 } },
      { op: 'gte', left: { kind: 'ref', nodeId: 'age' }, right: { kind: 'literal', value: 42 } },
      { op: 'lt', left: { kind: 'computed', key: 'score' }, right: { kind: 'literal', value: 10 } },
      { op: 'lte', left: { kind: 'computed', key: 'score' }, right: { kind: 'literal', value: 7 } }
    ];

    expect(predicates.every(predicate => evaluate(predicate, context))).toBe(true);
  });

  test('evaluates logical predicates and contains', () => {
    expect(
      evaluate(
        {
          op: 'and',
          operands: [
            { op: 'answered', nodeId: 'age' },
            {
              op: 'contains',
              left: { kind: 'ref', nodeId: 'roles' },
              right: { kind: 'literal', value: 'admin' }
            },
            {
              op: 'not',
              operand: { op: 'answered', nodeId: 'empty' }
            }
          ]
        },
        context
      )
    ).toBe(true);
  });
});
