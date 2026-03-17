/**
 * @file Map Skulpt errors to @study-lenses/tracing error types.
 */

/* eslint-disable @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-explicit-any, sonarjs/function-return-type, @typescript-eslint/no-unsafe-return */

import { LimitExceededError, ParseError, RuntimeError } from '@study-lenses/tracing';

function mapSkulptError(error: unknown): Error {
  // Pass through @study-lenses/tracing errors that were thrown from builtins
  // and wrapped by Skulpt — check both the error itself and any nativeError property
  if (error instanceof LimitExceededError) return error as Error;
  if (error instanceof ParseError) return error as Error;
  if (error instanceof RuntimeError) return error as Error;

  if (error && typeof error === 'object') {
    const nativeError: unknown = (error as any).nativeError;
    if (nativeError instanceof LimitExceededError) return nativeError as Error;
    if (nativeError instanceof ParseError) return nativeError as Error;
    if (nativeError instanceof RuntimeError) return nativeError as Error;
  }

  if (error && typeof error === 'object' && 'traceback' in error) {
    const skulptError = error as any;

    const message = skulptError.args?.v?.[0]
      ? String(skulptError.args.v[0] as unknown)
      : 'Unknown error';

    const traceback = skulptError.traceback?.[0] as
      | { readonly lineno?: number; readonly colno?: number }
      | undefined;
    const location = traceback
      ? { line: traceback.lineno ?? 1, column: traceback.colno ?? 0 }
      : undefined;

    const typeName = String(skulptError.tp$name ?? '');

    if (typeName === 'SyntaxError' || typeName === 'IndentationError') {
      return new ParseError(message, location ?? { line: 1, column: 0 });
    }

    return new RuntimeError(message, location);
  }

  if (error instanceof Error) {
    return new RuntimeError(error.message);
  }

  return new RuntimeError(String(error));
}

export default mapSkulptError;
