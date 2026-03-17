# instrument/

AST instrumentation — one file per trace category. Each instrumentor walks the Skulpt AST
and injects `Expr(Call(__t__, ...))` nodes to emit trace events at runtime.

## Files

| File | Category | What it traces |
| --- | --- | --- |
| `index.ts` | orchestrator | Dispatches to category instrumentors based on enabled config flags |
| `ast-helpers.ts` | shared | AST node construction: `makeString`, `makeNumber`, `makeName`, `makeCall`, `makeTraceCall` |
| `bindings.ts` | bindings | Variable assignment, augmented assignment, reads (`__r__` wrapping), unpacking, delete |
| `functions.ts` | functions | Function definition, call, return, yield |
| `control-flow.ts` | controlFlow | If/elif/else, while, for, break/continue |
| `scopes.ts` | scopes | Module/function/class scope enter/exit |
| `error-handling.ts` | errorHandling | try/except/finally/raise |
| `classes.ts` | classes | Class definition (with base classes) |
| `operators.ts` | operators | Arithmetic, comparison, logical, bitwise, unary operators |
| `properties.ts` | properties | Attribute access, assignment, deletion |
| `imports.ts` | imports | import, from...import |
| `expressions.ts` | expressions | Ternary (IfExp), f-string (JoinedStr) |
| `data-structures.ts` | dataStructures | **Stub** — not yet implemented (see DOCS.md Known Limitations) |

## How `index.ts` dispatches

For each category, `instrumentAst()` checks if any flags are enabled:

- Categories with `kind` + `events`: both must have at least one `true` value
- Flat categories (e.g., `errorHandling`): at least one `true` value

If enabled, calls the category's instrumentor with `(ast, categoryConfig)`.

## Instrumentation pattern

Each instrumentor follows the same pattern:

1. **`instrumentBody(body, config)`** — iterates over an AST body array
2. For each statement, checks if it matches a traceable construct
3. Builds a `newBody` array with original statements + injected trace calls
4. **`replaceBodyInPlace(body, newBody)`** — clears the original array and pushes new contents
5. **`recurseIntoBody(node, config)` / `instrumentNestedBodies(node, config)`** — recurses into nested bodies (if/else, for, while, try/except, with, function, class)

## AST node construction

`ast-helpers.ts` provides factory functions that create properly-formed Skulpt AST nodes:

- `makeString(value, line, col)` — `Sk.astnodes.Constant` with `Sk.builtin.str`
- `makeNumber(value, line, col)` — `Sk.astnodes.Constant` with `Sk.builtin.int_`
- `makeName(name, line, col)` — `Sk.astnodes.Name` with `Sk.builtin.str` id and `Sk.astnodes.Load` context
- `makeCall(func, args, line, col)` — `Sk.astnodes.Call`
- `makeTraceCall(category, event, args, line, col)` — convenience wrapper that creates `Expr(Call(Name('__t__'), [Str(category), Str(event), ...args]))`
- `makeReadWrap(name, node, line, col)` — wraps a node in `Call(Name('__r__'), [Str(name), node, Num(line), Num(col)])`

## Tests

Unit tests live in `tests/` — one test file per instrumentor. Tests use Skulpt to parse
real Python code, run the instrumentor, and verify the AST was modified correctly (injected
nodes are `Sk.astnodes.Expr` with `Call` to `__t__`).
