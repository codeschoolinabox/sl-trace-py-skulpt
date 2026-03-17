# record/

Tracer core for py:skulpt. Exposes one function: `record(code, config)`.

## What this directory contains

```
record/
  index.ts              ← Entry point. Loads Skulpt, re-exports record.ts.
  record.ts             ← RecordFunction orchestrator: parse → instrument → compile → execute → collect.
  types.ts              ← TracerOptions, TraceStep (discriminated union), detail types, JSONValue.
  skulpt.d.ts           ← Type declarations for Skulpt's global API (Sk.*).
  instrument/           ← AST injection per trace category. See instrument/README.md.
  runtime/              ← Trace collection builtins, value serialization, error mapping.
    trace-collector.ts  ← __t__ and __r__ builtin factories + step accumulation.
    serialize-value.ts  ← Skulpt value → JSONValue conversion.
    map-skulpt-error.ts ← Skulpt exception → ParseError/RuntimeError/LimitExceededError.
    map-skulpt-location.ts ← AST node → ESTree SourceLocation.
  tests/
    record.test.ts           ← Integration tests (47 tests across all categories).
    serialize-value.test.ts  ← Unit tests for Skulpt value serialization.
```

## The Pipeline

```
record(code, { meta, options })
  1. Register __t__/__r__ as Sk.builtins
  2. Monkey-patch Sk.astFromParse to intercept AST
  3. In the patch: call original → inject trace-call AST nodes per config → return modified AST
  4. Sk.compile(code) — internally calls patched astFromParse, then symtable + codegen
  5. Restore original Sk.astFromParse
  6. Execute compiled JS via Sk.importMainWithBody
  7. __t__/__r__ builtins collect events into steps array
  8. Number steps (1-indexed), return frozen array
```

## What `index.ts` exposes

`record(code, { meta, options })` — the `RecordFunction` as required by
`@study-lenses/tracing`. Called by the tracing wrappers after schema validation and
options verification.

Skulpt is loaded via `require('skulpt')` (CJS global) in the entry point.
In browser environments, Skulpt must be loaded as a global script before this module.

## Tests

- `record.test.ts` — integration tests through `record()`: real Python code strings,
  checks step structure, category/event values, frozen output, error propagation
- `serialize-value.test.ts` — unit tests for Skulpt-to-JSON value conversion
- `instrument/tests/` — unit tests per instrumentor module (AST injection verification)
