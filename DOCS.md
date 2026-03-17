# @study-lenses/trace-py-skulpt — Architecture & Decisions

## Why this tracer exists

Instruments Python source code using the Skulpt engine, returning a step-by-step
execution trace. Exists as a separate package so other `@study-lenses` tracers can
follow the same `TracerModule` contract without coupling.

Skulpt was chosen because it runs Python in JavaScript — both in the browser and in
Node.js — making it ideal for educational tools that need client-side execution
without a server backend.

## Architecture

```text
code (string)
  → record/index.ts          ← entry point (Skulpt loading, env detection)
  → record/record.ts         ← orchestrator: parse → instrument → compile → execute → collect
  → record/instrument/       ← AST injection per category (10 instrumentors + 1 stub)
  → record/runtime/          ← __t__/__r__ builtins, value serialization, error mapping
  → StepCore[]               ← returned via @study-lenses/tracing wrappers
```

`src/index.ts` is wire-up only — no logic. All tracer logic lives in `record/`.

### Pipeline

```mermaid
flowchart TB
    consumer1["<b>CONSUMER PROGRAM</b><br/>(educational tool)<br/><br/>calls trace(tracer, code, config?)"]

    consumer1 -- "source code + partial config" --> prepareMeta

    subgraph wrapper ["@study-lenses/tracing — API WRAPPER"]
        direction TB

        subgraph validation ["VALIDATION (sync)"]
            direction TB
            prepareMeta["<b>Prepare meta config</b><br/>expand shorthand, fill defaults,<br/>validate against wrapper schema"]
            prepareOpts["<b>Prepare tracer options</b><br/>expand shorthand, fill defaults,<br/>validate against tracer schema<br/>(skipped if no optionsSchema)"]
            freezeConfig["<b>Freeze config</b><br/>deep-freeze resolved<br/>meta + options"]
            verifyOpts["<b>Verify options semantics</b><br/>cross-field constraints<br/>(skipped if no verifyOptions)"]

            prepareMeta --> prepareOpts --> freezeConfig --> verifyOpts
        end

        subgraph execution ["EXECUTION (async)"]
            direction TB
            executeTracer["<b>Execute tracer</b><br/>call record() with code +<br/>fully resolved frozen config"]
        end

        subgraph postprocessing ["POST-PROCESSING (sync)"]
            direction TB
            validateSteps["<b>Validate steps</b><br/>array of POJOs, 1-indexed step,<br/>valid source locations"]
            freezeOutput["<b>Freeze output</b><br/>deep-freeze steps for<br/>immutable consumer access"]

            validateSteps --> freezeOutput
        end

        verifyOpts -- "code + frozen config" --> executeTracer
        executeTracer -- "raw steps" --> validateSteps
    end

    freezeOutput -- "frozen steps" --> consumer2
    consumer2["<b>CONSUMER PROGRAM</b><br/>(receives frozen steps)"]

    subgraph tracermod ["PY:SKULPT TRACER MODULE  ★ = implemented"]
        direction TB
        tid["<b>★ id</b>  'py:skulpt'"]
        tlangs["<b>★ langs</b>  ['py']"]
        tschema["<b>★ optionsSchema</b>  11-category JSON Schema"]
        tverify["<b>★ verifyOptions</b>  no-op (no cross-field constraints)"]
        trecord["<b>★ record</b>  AST injection + Skulpt execution"]

        tid ~~~ tlangs
        tlangs ~~~ tschema
        tschema ~~~ tverify
        tverify ~~~ trecord
    end

    tschema -. "uses schema" .-> prepareOpts
    tverify -. "calls verify" .-> verifyOpts
    trecord -. "calls record" .-> executeTracer

    style wrapper fill:none,stroke:#333,stroke-width:3px
    style validation fill:none,stroke:#666,stroke-dasharray:5 5
    style execution fill:none,stroke:#666,stroke-dasharray:5 5
    style postprocessing fill:none,stroke:#666,stroke-dasharray:5 5
    style tracermod fill:#fff8e1,stroke:#f9a825,stroke-width:2px
    style consumer1 fill:#e3f2fd,stroke:#1565c0
    style consumer2 fill:#e3f2fd,stroke:#1565c0
```

## Key decisions

### Engine choice

**Skulpt** — a Python-to-JavaScript compiler that runs entirely in the browser and Node.js.

Alternatives considered:

- **Pyodide/CPython WASM**: Full CPython fidelity but ~10MB download, slow cold start. Too heavy for educational tools that need instant feedback.
- **Brython**: Browser-only, no Node.js support, less mature AST access.
- **Custom interpreter**: Maximum control but massive engineering effort for diminishing returns.

Skulpt was chosen for: small bundle size, browser+Node compatibility, accessible AST via `Sk.astnodes.*`, and patchable compilation pipeline via `Sk.astFromParse`.

### Instrumentation approach

**AST injection via `Sk.astFromParse` monkey-patch.** Before Skulpt compiles the AST to JavaScript, we intercept and inject trace-call AST nodes (`Expr(Call(__t__, ...))`) into the tree. The Skulpt compiler then processes our modified AST through its normal pipeline — symtable analysis, code generation, and JS wrapping all happen automatically.

This approach:

- Preserves original line numbers (injected nodes carry the source node's location)
- Requires no access to Skulpt's internal `Compiler` (which is not exported)
- Is config-driven: only inject nodes for categories/events enabled in options

### Error mapping

Skulpt signals errors via JavaScript exceptions:

- `Sk.builtin.SyntaxError` → `ParseError` — syntax errors in the traced code
- `Sk.builtin.BaseException` (and subclasses) → `RuntimeError` — runtime errors during execution
- Step count exceeding `meta.maxSteps` → `LimitExceededError` — enforced in `trace-collector.ts`

Error mapping happens in `record/runtime/map-skulpt-error.ts`. Source locations are extracted from Skulpt's error objects and converted to ESTree-compliant `SourceLocation`.

### Step format

Each trace event produces a `TraceStep` — a discriminated union on `category`:

- 11 categories: `binding`, `function`, `controlFlow`, `scope`, `error`, `class`, `operator`, `data`, `property`, `import`, `expression`
- Each has its own `event` values and typed `detail` object
- Steps are 1-indexed (`step: 1, 2, 3, ...`) — Skulpt's internal line numbers are also 1-indexed, so no conversion needed
- Source locations use ESTree format: `{ start: { line, column }, end: { line, column } }` where line is 1-indexed and column is 0-indexed

### Options design

The config uses nested categories with fine-grained boolean flags:

```text
category → kind (what constructs to trace) → events (what moments to capture)
```

**JSON Schema** handles structural validation (correct types, no unknown keys, defaults).
**`verifyOptions`** is a no-op — the py:skulpt config has no cross-field constraints that JSON Schema cannot express. The `filter` arrays are simple string lists with no mutual exclusivity.

## What this package deliberately does NOT do

- **Make pedagogical decisions** — what to show, how to explain, what level of detail is appropriate
- **Persist or accumulate traces** — each `record()` call is stateless
- **Sandbox Python execution** — Skulpt's limitations are the only boundary
- **Support full CPython standard library** — limited by Skulpt's Python 3 support
- **Provide expression-level data structure tracing** — the `dataStructures` config category exists for forward-compatibility but is currently a no-op stub (see Known Limitations)

## Known Limitations

1. **`dataStructures` instrumentor is a stub.** The config flags exist in `options.schema.json` and `TracerOptions` for forward-compatibility, but the instrumentor (`data-structures.ts`) is a no-op. Data structure tracing (literals, comprehensions, slicing, indexing, mutation) requires expression-level wrapping or runtime hooks — substantially harder than statement-level AST injection.

2. **`__t__` produces generic detail objects.** The `trace-collector.ts` builtin creates `{ name, value }` detail objects for all categories. While the `TraceStep` discriminated union defines category-specific detail types (e.g., `OperatorDetail` with `op, operands, result`), the runtime shape uses the generic form. Consumers should access `detail` properties defensively until category-specific collectors are implemented.

3. **`verifyOptions` is a no-op.** The py:skulpt config has no cross-field constraints. This is intentional, not a gap — but it means invalid combinations (e.g., enabling an event without any matching kind) are silently accepted.
