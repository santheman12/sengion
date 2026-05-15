import { describe, expect, test } from 'vitest';
import { FlowEngine } from '../src/engine';
import {
  CurrentNodeMissingError,
  NoMatchingTransitionError,
  NodeNotInPathError,
  SessionTerminatedError
} from '../src/errors';
import type { Flow } from '../src/types';

interface StepPayload {
  label: string;
}

const flow: Flow<StepPayload> = {
  id: 'screening',
  version: 1,
  entryId: 'age',
  terminals: ['__END__', '__SCREEN_OUT__'],
  nodes: {
    age: { id: 'age', payload: { label: 'Age' } },
    plan: {
      id: 'plan',
      payload: { label: 'Plan' },
      guard: {
        op: 'gte',
        left: { kind: 'ref', key: 'age' },
        right: { kind: 'literal', value: 18 }
      }
    },
    extras: { id: 'extras', payload: { label: 'Extras' } }
  },
  transitions: [
    {
      from: 'age',
      to: '__SCREEN_OUT__',
      priority: 0,
      condition: {
        op: 'lt',
        left: { kind: 'ref', key: 'age' },
        right: { kind: 'literal', value: 18 }
      }
    },
    { from: 'age', to: 'plan', priority: 1, condition: null },
    {
      from: 'plan',
      to: 'extras',
      priority: 0,
      condition: {
        op: 'eq',
        left: { kind: 'ref', key: 'plan' },
        right: { kind: 'literal', value: 'pro' }
      }
    },
    { from: 'plan', to: '__END__', priority: 1, condition: null },
    { from: 'extras', to: '__END__', priority: 0, condition: null }
  ]
};

describe('FlowEngine', () => {
  test('creates immutable sessions and advances through prioritized transitions', () => {
    const engine = new FlowEngine(flow);
    const initial = engine.createSession();
    const afterAge = engine.advance(initial, 21);
    const afterPlan = engine.advance(afterAge, 'pro');

    expect(initial.context).toEqual({});
    expect(afterAge).toMatchObject({
      currentId: 'plan',
      path: ['age', 'plan'],
      context: { age: 21 },
      status: 'active'
    });
    expect(afterPlan).toMatchObject({
      currentId: 'extras',
      path: ['age', 'plan', 'extras'],
      context: { age: 21, plan: 'pro' },
      status: 'active'
    });
  });

  test('returns terminal sessions without appending terminal ids to the realized path', () => {
    const engine = new FlowEngine(flow);
    const terminal = engine.advance(engine.createSession(), 16);

    expect(terminal).toMatchObject({
      status: 'terminal',
      terminalId: '__SCREEN_OUT__',
      currentId: 'age',
      path: ['age'],
      context: { age: 16 }
    });
  });

  test('commits context values and advances once', () => {
    const engine = new FlowEngine(flow);
    const next = engine.commitAndAdvance(engine.createSession(), {
      age: 21,
      plan: 'pro'
    });

    expect(next).toMatchObject({
      currentId: 'plan',
      path: ['age', 'plan'],
      context: { age: 21, plan: 'pro' },
      status: 'active'
    });
  });

  test('revise truncates downstream path and context before replaying from the changed node', () => {
    const engine = new FlowEngine(flow);
    const session = engine.advance(engine.advance(engine.createSession(), 21), 'pro');
    const revised = engine.revise(session, 'plan', 'free');

    expect(revised).toMatchObject({
      status: 'terminal',
      terminalId: '__END__',
      currentId: 'plan',
      path: ['age', 'plan'],
      context: { age: 21, plan: 'free' }
    });
    expect(revised.context).not.toHaveProperty('extras');
  });

  test('injects computed context and evaluates node guards without mutating input', () => {
    const engine = new FlowEngine(flow);
    const initial = engine.createSession();
    const injected = engine.injectContext(initial, { 'user.plan': 'team' });

    expect(initial.context).toEqual({});
    expect(injected.context).toEqual({ 'user.plan': 'team' });
    expect(engine.isVisible(engine.advance(initial, 17), 'plan')).toBe(false);
    expect(engine.currentNode(initial)).toEqual(flow.nodes.age);
  });

  test('throws typed errors for invalid session operations', () => {
    const engine = new FlowEngine(flow);
    const terminal = engine.advance(engine.createSession(), 16);

    expect(() => engine.advance(terminal, 'ignored')).toThrow(SessionTerminatedError);
    expect(() => engine.revise(engine.createSession(), 'missing', 'ignored')).toThrow(NodeNotInPathError);
    expect(() =>
      new FlowEngine({
        ...flow,
        transitions: []
      }).advance(engine.createSession(), 21)
    ).toThrow(NoMatchingTransitionError);
    expect(() => engine.currentNode({ ...engine.createSession(), currentId: 'missing' })).toThrow(
      CurrentNodeMissingError
    );
  });
});
