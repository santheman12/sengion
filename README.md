# sengion

`sengion` is a domain-agnostic TypeScript toolkit for modeling conditional, branching flows as directed acyclic graphs.

The core engine knows nothing about surveys, forms, support trees, product configurators, or clinical workflows. Those concerns stay in your application layer. The engine operates on nodes, transitions, predicates, flat context, and immutable session snapshots.

## Status

Draft v0.2.

## Install

```sh
npm install sengion
npm install @sengion/adapter
```

## Core Ideas

- Nodes carry opaque application-owned payloads.
- Transitions are directed edges evaluated by ascending priority.
- Predicates are typed AST objects, interpreted without `eval`.
- Sessions are immutable plain JSON snapshots.
- Flows are validated and compiled outside runtime traversal.

## Example

```ts
import { FlowEngine, type Flow } from 'sengion';

const flow: Flow<{ label: string }> = {
  id: 'screening',
  version: 1,
  entryId: 'age',
  terminals: ['__END__', '__SCREEN_OUT__'],
  nodes: {
    age: { id: 'age', payload: { label: 'Age' } },
    plan: { id: 'plan', payload: { label: 'Plan' } }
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
    { from: 'plan', to: '__END__', priority: 0, condition: null }
  ]
};

const engine = new FlowEngine(flow);
const session = engine.createSession();
const next = engine.advance(session, 21);

console.log(next.currentId); // "plan"
```

## Public API

- `evaluate(predicate, context)`
- `resolveExpr(expr, context)`
- `FlowEngine<TPayload>`
- `validateFlow(flow)`
- `compileFlow(flow)`
- `GuardCache`
- Engine errors:
  - `FlowEngineError`
  - `SessionTerminatedError`
  - `NoMatchingTransitionError`
  - `NodeNotInPathError`
  - `CurrentNodeMissingError`

## Contract Notes

- Equality predicates use strict JavaScript equality (`===` / `!==`).
- `Flow.terminals` accepts any iterable of terminal ids, including arrays and sets.
- `computed` expressions are app-injected context values.
- `ref` expressions and `answered` predicates read flat context keys. By default, `validateFlow()` accepts node ids as context keys; pass `contextKeys` to validate app- or adapter-owned keys.
- Terminal ids are not appended to `path`; terminal sessions preserve the last realized node as `currentId`.

## Core Nodes vs Adapter Steps

Use core `FlowEngine.advance()` when each node submits one value:

```txt
one node = one value = one transition decision
```

Use `@sengion/adapter` when one application screen, page, section, or setup step contains multiple items:

```txt
app page/screen/section = adapter step = Sengion core node
app field/question/item = adapter item = flat context key
```

Adapter step advancement commits multiple values, then evaluates transitions once:

```ts
import { advanceStep, compileCompositeFlow, createCompositeSession } from '@sengion/adapter';

const compiled = compileCompositeFlow({
  id: 'household-flow',
  version: 1,
  entryStepId: 'household',
  terminals: ['__END__'],
  steps: {
    household: {
      id: 'household',
      payload: { title: 'Household' },
      items: [
        { id: 'has_children', payload: { label: 'Do you have children?' } },
        { id: 'child_count', payload: { label: 'How many?' } }
      ]
    },
    summary: { id: 'summary', payload: { title: 'Summary' }, items: [] }
  },
  transitions: [
    { from: 'household', to: 'summary', priority: 0, condition: null },
    { from: 'summary', to: '__END__', priority: 0, condition: null }
  ]
});

const session = createCompositeSession(compiled);
const next = advanceStep(compiled, session, {
  has_children: true,
  child_count: 2
});

console.log(next.context.has_children); // true
```

Item visibility is separate from advancement. You can evaluate item guards live as draft values change:

```ts
getVisibleItems(compiled, session, 'household', { has_children: true });
```

Step advancement happens only when the step is submitted:

```ts
advanceStep(compiled, session, { has_children: true, child_count: 2 });
```

## Validation

`validateFlow()` returns `{ valid, errors }` and reports authoring-time graph issues:

- `MISSING_ENTRY`
- `MISSING_NODE`
- `ORPHAN_NODE`
- `DEAD_END`
- `MISSING_DEFAULT`
- `DUPLICATE_PRIORITY`
- `UNKNOWN_PREDICATE_REF`
- `CYCLE`

## Design Boundaries

Sengion decides flow and visibility. Your application validates input, requiredness, messages, rendering, scroll behavior, identity, storage, quotas, and localization.

`@sengion/adapter` is not survey-specific. It can model one-question survey pages, multi-question survey pages, onboarding setup screens, product configurator steps, or support decision flow sections.

## Development

```sh
npm install
npm test
npm run typecheck
npm run build
```

## License

MIT
