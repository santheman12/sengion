import { describe, expect, test } from 'vitest';
import { compileCompositeFlow } from '../src/compile';

describe('compileCompositeFlow', () => {
  test('maps steps to core nodes while preserving step items in payload', () => {
    const compiled = compileCompositeFlow({
      id: 'onboarding',
      version: 1,
      entryStepId: 'account',
      terminals: ['__END__'],
      steps: {
        account: {
          id: 'account',
          payload: { title: 'Account' },
          items: [{ id: 'email', payload: { label: 'Email' } }]
        }
      },
      transitions: [{ from: 'account', to: '__END__', priority: 0, condition: null }]
    });

    expect(compiled.flow.entryId).toBe('account');
    expect(compiled.flow.nodes.account?.payload.items).toHaveLength(1);
  });
});
