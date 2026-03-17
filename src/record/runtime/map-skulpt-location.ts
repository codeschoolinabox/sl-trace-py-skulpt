/**
 * @file Map Skulpt AST node locations to ESTree SourceLocation.
 *
 * Skulpt AST nodes have `lineno` (1-indexed) and `col_offset` (0-indexed),
 * which maps directly to ESTree Position format.
 */

import type { SourceLocation } from '@study-lenses/tracing';

function mapSkulptLocation(
  lineno: number,
  colOffset: number,
  endLineno?: number,
  endColOffset?: number,
): SourceLocation {
  return {
    start: { line: lineno, column: colOffset },
    end: {
      line: endLineno ?? lineno,
      column: endColOffset ?? colOffset,
    },
  };
}

export default mapSkulptLocation;
