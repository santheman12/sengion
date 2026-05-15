# sengion

Core DAG traversal engine for Sengion.

Use this package when each flow node submits one value and then chooses the next transition.

```txt
one node = one value = one transition decision
```

For screens or pages that submit multiple values at once, use `@sengion/adapter` on top of this core package.

## API

- `FlowEngine`
- `evaluate`
- `resolveExpr`
- `validateFlow`
- `compileFlow`
- `GuardCache`

Predicates read flat context keys:

```ts
{ kind: 'ref', key: 'has_children' }
```

## Non-Goals

The core package does not render UI, validate field requiredness, manage storage, or perform I/O.
