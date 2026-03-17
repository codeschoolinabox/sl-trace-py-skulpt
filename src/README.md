# src/

Source module map for `@study-lenses/trace-py-skulpt`.

## Module Overview

```text
src/
  index.ts            ← Assembly point. Wire-up only — do not add logic here.
  id.ts               ← Tracer ID: 'py:skulpt'
  langs.ts            ← Supported extensions: ['py']
  options-schema.ts   ← Re-exports options.schema.json (thin wrapper)
  options.schema.json ← JSON Schema for 11-category tracer options
  verify-options/     ← Semantic validation (no-op — no cross-field constraints)
  record/             ← Tracer core. See record/README.md.
  utils/              ← Deep object utilities. See utils/README.md.
```

## What To Edit

| File | When to touch it |
| --- | --- |
| `record/record.ts` | Main tracer orchestrator — parse, instrument, compile, execute, collect |
| `record/instrument/*.ts` | Add or modify AST instrumentation for a trace category |
| `record/runtime/*.ts` | Modify trace collection, value serialization, or error mapping |
| `record/index.ts` | Only if you need environment detection / conditional loading |
| `verify-options/index.ts` | Add cross-field constraints your schema cannot express |
| `options.schema.json` | Modify the tracer's options structure |
| `id.ts` | Bump when options schema changes incompatibly |
| `langs.ts` | Add supported file extensions |

## What NOT To Touch

- `index.ts` — pure assembly; if you find yourself adding logic here, it belongs in `record/`
- `options-schema.ts` — thin re-export, no logic

## Dependency DAG

```text
entry (index.ts)
  → record/          (record/index.ts → record/record.ts)
  → verify-options/  (verify-options/index.ts)
  → core             (id, langs, options-schema, options.schema.json)
  → utils/           (deep-freeze, deep-clone, ...)
```
