import { describe, expect, it } from 'vitest';

import mapSkulptLocation from '../map-skulpt-location.js';

describe('mapSkulptLocation', () => {
  describe('start position', () => {
    it('maps line directly (1-indexed)', () => {
      expect(mapSkulptLocation(5, 0).start.line).toBe(5);
    });

    it('maps column directly (0-indexed)', () => {
      expect(mapSkulptLocation(1, 10).start.column).toBe(10);
    });
  });

  describe('end position without explicit end', () => {
    it('defaults end line to start line', () => {
      expect(mapSkulptLocation(3, 7).end.line).toBe(3);
    });

    it('defaults end column to start column', () => {
      expect(mapSkulptLocation(3, 7).end.column).toBe(7);
    });
  });

  describe('end position with explicit end', () => {
    it('uses provided end line', () => {
      expect(mapSkulptLocation(1, 0, 3, 5).end.line).toBe(3);
    });

    it('uses provided end column', () => {
      expect(mapSkulptLocation(1, 0, 3, 5).end.column).toBe(5);
    });
  });

  describe('edge cases', () => {
    it('handles line 1 column 0 (minimum valid position)', () => {
      const loc = mapSkulptLocation(1, 0);
      expect(loc.start).toStrictEqual({ line: 1, column: 0 });
    });

    it('returns correct shape with all four arguments', () => {
      const loc = mapSkulptLocation(1, 4, 10, 20);
      expect(loc).toStrictEqual({
        start: { line: 1, column: 4 },
        end: { line: 10, column: 20 },
      });
    });
  });
});
