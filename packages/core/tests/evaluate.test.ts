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
    expect(resolveExpr({ kind: 'ref', key: 'age' }, context)).toBe(42);
    expect(resolveExpr({ kind: 'computed', key: 'score' }, context)).toBe(7);
    expect(resolveExpr({ kind: 'ref', key: 'missing' }, context)).toBeNull();
  });

  test('evaluates comparison predicates', () => {
    const predicates: Predicate[] = [
      { op: 'eq', left: { kind: 'ref', key: 'plan' }, right: { kind: 'literal', value: 'pro' } },
      { op: 'neq', left: { kind: 'ref', key: 'plan' }, right: { kind: 'literal', value: 'free' } },
      { op: 'gt', left: { kind: 'ref', key: 'age' }, right: { kind: 'literal', value: 18 } },
      { op: 'gte', left: { kind: 'ref', key: 'age' }, right: { kind: 'literal', value: 42 } },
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
            { op: 'answered', key: 'age' },
            {
              op: 'contains',
              left: { kind: 'ref', key: 'roles' },
              right: { kind: 'literal', value: 'admin' }
            },
            {
              op: 'not',
              operand: { op: 'answered', key: 'empty' }
            }
          ]
        },
        context
      )
    ).toBe(true);
  });
});
