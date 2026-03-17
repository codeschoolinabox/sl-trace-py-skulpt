# @study-lenses/trace-py-skulpt

[![npm version](https://img.shields.io/npm/v/@study-lenses/trace-py-skulpt.svg)](https://www.npmjs.com/package/@study-lenses/trace-py-skulpt)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)

> Python execution tracer using Skulpt for `@study-lenses/tracing`.

## Pedagogical Purpose

**Neutral infrastructure:** This package provides raw execution traces for
educational tool developers. It makes no pedagogical decisions — those belong in the
tools that consume it.

The trace data is deliberately granular: every expression evaluation, variable read,
function call, and control-flow step is captured. Educational tools decide which
subset to show and how to present it.

## Who Is This For

**Primary — Educational tool developers:** Building Study Lenses, custom analysis tools,
or other learning environments that need execution traces.

**Secondary — CS instructors:** Using this package directly to build course-specific
debugging aids or step-through visualizations.

## Install

```bash
npm install @study-lenses/trace-py-skulpt
```

## Quick Start

```typescript
import trace from '@study-lenses/trace-py-skulpt';

const steps = await trace('x = 5\ny = x + 1\nprint(y)\n');
console.log(steps);
// → frozen array of TraceStep objects with category, event, detail, loc
```

With config to trace only bindings:

```typescript
import trace from '@study-lenses/trace-py-skulpt';

const steps = await trace('x = 5\ny = x + 1\n', {
  options: {
    bindings: {
      kind: { assignment: true, augmented: false, annotation: false, unpacking: false, global: false, nonlocal: false, walrus: false },
      events: { create: true, assign: true, read: true, delete: false },
      filter: [],
    },
    // ... other categories set to all-false
  },
});
```

## API Summary

`@study-lenses/trace-py-skulpt` pre-configures all four `@study-lenses/tracing` wrappers
with this tracer:

| Export | Description |
|--------|-------------|
| `trace(code, config?)` | Positional args, throws on error. Default export. |
| `tracify({ code, config? })` | Keyed args, returns Result (no throw). |
| `embody` | Chainable builder with tracer pre-set, throws on error. |
| `embodify({ code?, config? })` | Immutable chainable builder, returns Result. |

See [DOCS.md](./DOCS.md) for the full API reference and options.

## Design Principles

### What this package provides

- Config-driven Python execution tracing with 11 trace categories (bindings, functions, control flow, scopes, error handling, classes, operators, data structures, properties, imports, expressions)
- AST-level instrumentation via Skulpt's `Sk.astFromParse` interception — no source rewriting, preserves original line numbers
- Works in both Node.js and browser environments (Skulpt runs everywhere)
- The four standard `@study-lenses/tracing` wrappers, pre-bound to this tracer

### What this package does NOT do

- Make pedagogical decisions (what to show, how to explain)
- Persist or accumulate traces across calls
- Sandbox or restrict Python execution (Skulpt's limitations are the only boundary)
- Support the full CPython standard library (limited by Skulpt's Python 3 support)

## Architecture

```
python source (string)
  → Skulpt parse (CST → AST)
  → AST injection (instrument based on config)
  → Skulpt compile (modified AST → JavaScript)
  → execute (collect trace events via __t__/__r__ builtins)
  → StepCore[] (frozen, 1-indexed)
```

### Where Your Tracer Plugs In

The ★ items are what you implement. Everything else is handled by the `@study-lenses/tracing` wrapper — config validation, freezing, steps conformity checks, and error handling.

```mermaid
flowchart TB
    consumer1["<b>CONSUMER PROGRAM</b><br/>(educational tool)<br/><br/>calls trace(tracer, code, config?)"]

    consumer1 -- "code + config" --> validation

    subgraph wrapper ["@study-lenses/tracing — API WRAPPER"]
        direction TB
        validation["<b>VALIDATE CONFIG</b> · sync<br/>expand shorthand, fill defaults,<br/>schema + semantic validation"]
        execution["<b>EXECUTE TRACER</b> · async<br/>call record() with code +<br/>fully resolved frozen config"]
        postprocessing["<b>VALIDATE + FREEZE STEPS</b> · sync<br/>check StepCore conformity,<br/>deep-freeze for consumer"]

        validation --> execution --> postprocessing
    end

    postprocessing -- "frozen steps" --> consumer2
    consumer2["<b>CONSUMER PROGRAM</b><br/>(receives frozen steps)"]

    subgraph tracermod ["PY:SKULPT TRACER MODULE  ★ = implemented"]
        direction TB
        fields["<b>★ id</b> · 'py:skulpt'<br/><b>★ langs</b> · ['py']<br/><b>★ optionsSchema</b> · 11-category JSON Schema<br/><b>★ verifyOptions</b> · no-op (no cross-field constraints)<br/><b>★ record</b> · AST injection + Skulpt execution"]
    end

    tracermod -. "schema + verify" .-> validation
    tracermod -. "record()" .-> execution

    style wrapper fill:none,stroke:#333,stroke-width:3px
    style tracermod fill:#fff8e1,stroke:#f9a825,stroke-width:2px
    style consumer1 fill:#e3f2fd,stroke:#1565c0
    style consumer2 fill:#e3f2fd,stroke:#1565c0
```

See [DEV.md](./DEV.md) for full conventions and TDD workflow.

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md) and [DEV.md](./DEV.md).

## License

MIT © 2025 Evan Cole
