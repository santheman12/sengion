# sengion

`sengion` is a domain-agnostic TypeScript engine for modeling conditional, branching flows as directed acyclic graphs.

It knows nothing about surveys, forms, support trees, product configurators, or clinical workflows. Those concerns stay in your application layer. The engine operates on nodes, transitions, predicates, and immutable session snapshots.

## Status

Draft v0.1.

## Install

```sh
npm install sengion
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
- `computed` expressions are app-injected context values and are not validated against flow node ids.
- `ref` expressions and `answered` predicates read flat context keys. By default, `validateFlow()` accepts node ids as context keys; pass `contextKeys` to validate app- or adapter-owned keys.
- Terminal ids are not appended to `path`; terminal sessions preserve the last realized node as `currentId`.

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

The core package does not render UI, validate answer formats, manage identity, perform I/O, track quotas, or interpolate localized strings. Put those concerns in an application layer or adapter package.

## Development

```sh
npm install
npm test
npm run typecheck
npm run build
```

## License

MIT
