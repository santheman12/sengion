import { describe, expect, test } from 'vitest';
import { validateCompositeFlow } from '../src';

describe('validateCompositeFlow', () => {
  test('reports duplicate item ids and unknown item guard refs', () => {
    const result = validateCompositeFlow({
      id: 'invalid',
      version: 1,
      entryStepId: 'step',
      terminals: ['__END__'],
      steps: {
        step: {
          id: 'step',
          payload: {},
          items: [
            { id: 'q1', payload: {} },
            { id: 'q1', payload: {} },
            {
              id: 'q2',
              payload: {},
              guard: { op: 'answered', key: 'missing_item' }
            }
          ]
        }
      },
      transitions: [{ from: 'step', to: '__END__', priority: 0, condition: null }]
    });

    expect(result.valid).toBe(false);
    expect(result.errors).toEqual(
      expect.arrayContaining([
        { type: 'DUPLICATE_ITEM_ID', itemId: 'q1', stepId: 'step' },
        { type: 'UNKNOWN_ITEM_REF', key: 'missing_item', referencedBy: 'step.q2' }
      ])
    );
  });

  test('allows item guards to reference declared computed keys', () => {
    const result = validateCompositeFlow({
      id: 'computed',
      version: 1,
      entryStepId: 'step',
      terminals: ['__END__'],
      computedKeys: ['meta.plan'],
      steps: {
        step: {
          id: 'step',
          payload: {},
          items: [
            {
              id: 'q1',
              payload: {},
              guard: {
                op: 'eq',
                left: { kind: 'ref', key: 'meta.plan' },
                right: { kind: 'literal', value: 'pro' }
              }
            }
          ]
        }
      },
      transitions: [{ from: 'step', to: '__END__', priority: 0, condition: null }]
    });

    expect(result).toEqual({ valid: true, errors: [] });
  });

  test('wraps core validation errors from the generated flow', () => {
    const result = validateCompositeFlow({
      id: 'invalid-core',
      version: 1,
      entryStepId: 'missing',
      terminals: ['__END__'],
      steps: {
        step: {
          id: 'step',
          payload: {},
          items: [{ id: 'q1', payload: {} }]
        }
      },
      transitions: [{ from: 'step', to: '__END__', priority: 0, condition: null }]
    });

    expect(result.errors).toEqual(
      expect.arrayContaining([
        { type: 'MISSING_ENTRY_STEP', stepId: 'missing' },
        { type: 'CORE_VALIDATION_ERROR', error: { type: 'MISSING_ENTRY', nodeId: 'missing' } }
      ])
    );
  });
});
