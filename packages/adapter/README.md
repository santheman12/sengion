# @sengion/adapter

Application-agnostic composite step adapter for Sengion.

Use this package when one application page, screen, section, or setup step contains multiple items and should advance once after submitting all values.

```txt
app page/screen/section = adapter step = Sengion core node
app field/question/item = adapter item = flat context key
```

## Mental Model

Core `sengion`:

```txt
one node = one value = one transition decision
```

Adapter:

```txt
one step = many values = one transition decision
```

## Visibility vs Advancement

Item visibility can be evaluated live as draft values change:

```ts
getVisibleItems(compiled, session, 'household', { has_children: true });
```

Step advancement happens once when the step is submitted:

```ts
advanceStep(compiled, session, {
  has_children: true,
  child_count: 2
});
```

## Non-Goals

The adapter does not render UI, validate required fields, own error messages, scroll the page, or understand survey-specific concepts. Your application owns those behaviors.
