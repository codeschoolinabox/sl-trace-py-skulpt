/**
 * @file Data structures instrumentation — stub for future implementation.
 *
 * Data structure tracing (literals, comprehensions, slicing, indexing, mutation)
 * requires expression-level wrapping or runtime hooks, which is substantially
 * more complex than statement-level AST injection.
 *
 * The config flags exist in options.schema.json and TracerOptions for
 * forward-compatibility — this instrumentor is a no-op until implemented.
 * See DOCS.md "Known Limitations" for details.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */

import type { TracerOptions } from '../types.js';

type DataStructuresConfig = TracerOptions['dataStructures'];

function instrumentDataStructures(_ast: any, _config: DataStructuresConfig): void {
  // No-op stub. See file header for rationale.
}

export default instrumentDataStructures;
