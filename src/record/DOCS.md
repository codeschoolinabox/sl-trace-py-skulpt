# record — Architecture & Decisions

## Responsibility

This module owns the boundary between `@study-lenses/tracing`'s `RecordFunction`
contract and the Skulpt engine. `record.ts` is the orchestrator; `index.ts` is the entry
point (Skulpt loading and re-export).

## Why a folder?

Keeps engine code, AST instrumentors, runtime builtins, types, and tests co-located
and out of `src/`. The two main subdirectories are:

- `instrument/` — one file per trace category, each walking the AST and injecting trace-call nodes
- `runtime/` — the `__t__`/`__r__` builtin factories, value serialization, and error mapping

## What we own vs what we don't

| File | Owned by |
| --- | --- |
| `index.ts` | This package — entry point / Skulpt loading |
| `record.ts` | This package — pipeline orchestrator |
| `types.ts` | This package — TracerOptions, TraceStep, detail types |
| `skulpt.d.ts` | This package — Skulpt type declarations |
| `instrument/*.ts` | This package — AST injection per category |
| `runtime/*.ts` | This package — trace collection and serialization |

External dependency: `skulpt` (npm package) — loaded as a CJS global. Type declarations
in `skulpt.d.ts` are maintained by this package since Skulpt does not ship its own.

## Error mapping

Skulpt signals errors via JavaScript exceptions thrown during `Sk.importMainWithBody`:

- `Sk.builtin.SyntaxError` → `ParseError` — syntax errors found during Skulpt's parse phase
- `Sk.builtin.BaseException` and subclasses → `RuntimeError` — runtime errors during execution
- Step count exceeding `meta.maxSteps` → `LimitExceededError` — enforced in `trace-collector.ts` by checking the step count on each `__t__` call

Source locations are extracted from Skulpt error objects (which include `traceback` arrays
with `lineno` and `colno` properties) and converted to ESTree-compliant `SourceLocation`
via `map-skulpt-location.ts`.

## Step format

- Steps extend `StepCore` from `@study-lenses/tracing` with `category`, `event`, and `detail`
- The `TraceStep` type is a discriminated union on `category` — consumers type-narrow with `if (step.category === 'binding')`
- Steps are 1-indexed (`step: 1, 2, 3, ...`)
- Source locations use ESTree format: `{ start: { line, column }, end: { line, column } }` where `line` is 1-indexed and `column` is 0-indexed
- Skulpt's AST nodes provide `lineno` (1-indexed) and `col_offset` (0-indexed), which map directly

## The `__t__` and `__r__` builtins

Two Skulpt builtins registered in `Sk.builtins` before compilation:

- **`__t__(category, event, name, value, line, col)`** — general trace event emitter. Converts Skulpt values to JSON via `serialize-value.ts`, creates a step object, pushes to the steps array. Returns `Sk.builtin.none.none$`.
- **`__r__(name, value, line, col)`** — read wrapper for binding reads. Returns the value transparently (so it works inline in expressions). If binding reads are disabled, just returns the value with no trace.

Both builtins check `meta.maxSteps` and throw `LimitExceededError` when exceeded.

## Known limitation: generic detail shape

Currently `__t__` creates a generic `{ name, value }` detail object for all categories.
The `TraceStep` discriminated union defines category-specific detail types (e.g.,
`OperatorDetail` with `op, operands, result`), but the runtime shape uses the generic form.

To fix this properly, either:

1. Create category-specific `__t__` variants (e.g., `__t_op__`, `__t_scope__`) that construct the correct detail shape, or
2. Add a mapping layer in the collector that transforms generic args into typed detail objects based on category
