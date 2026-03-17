/**
 * @file Function instrumentation — inject trace calls for function events.
 *
 * Handles: FunctionDef definition, Return tracing, Call tracing.
 * After each FunctionDef, inserts __t__('function', 'definition', name, line, col).
 * Before each Return, inserts __t__('function', 'return', name, value, line, col).
 * Around Call expressions, inserts __t__('function', 'call', name, line, col).
 */

/* eslint-disable @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-explicit-any, functional/prefer-readonly-type, functional/immutable-data */

import type { TracerOptions } from '../types.js';

import astHelpers from './ast-helpers.js';

type FunctionsConfig = TracerOptions['functions'];

function instrumentFunctions(ast: any, config: FunctionsConfig): void {
  instrumentBody(ast.body, config, null);
}

function instrumentBody(body: any[], config: FunctionsConfig, enclosingFunctionName: string | null): void {
  const newBody: any[] = [];

  for (const statement of body) {
    // Recurse into nested bodies first
    instrumentNestedBodies(statement, config, enclosingFunctionName);

    // Function definition tracing
    if (isFunctionDef(statement) && config.kind.function && config.events.definition) {
      const name = extractFunctionName(statement);
      if (passesFilter(name, config.filter)) {
        // Instrument the function body (return tracing, nested calls)
        instrumentFunctionBody(statement, config);
        newBody.push(statement);
        newBody.push(
          astHelpers.makeTraceCall(
            'function', 'definition',
            [
              astHelpers.makeString(name, statement.lineno, statement.col_offset),
              astHelpers.makeNumber(statement.lineno, statement.lineno, statement.col_offset),
              astHelpers.makeNumber(statement.col_offset, statement.lineno, statement.col_offset),
            ],
            statement.lineno, statement.col_offset,
          ),
        );
        continue;
      }
    }

    // Even if definition tracing is off, we still need to recurse into function bodies
    if (isFunctionDef(statement)) {
      instrumentFunctionBody(statement, config);
    }

    // Call expression tracing (standalone function calls like foo())
    if (statement instanceof Sk.astnodes.Expr
      && statement.value instanceof Sk.astnodes.Call
      && config.events.call) {
      const callName = extractCallName(statement.value);
      if (callName && passesFilter(callName, config.filter)) {
        newBody.push(
          astHelpers.makeTraceCall(
            'function', 'call',
            [
              astHelpers.makeString(callName, statement.lineno, statement.col_offset),
              astHelpers.makeNumber(statement.lineno, statement.lineno, statement.col_offset),
              astHelpers.makeNumber(statement.col_offset, statement.lineno, statement.col_offset),
            ],
            statement.lineno, statement.col_offset,
          ),
        );
      }
    }

    newBody.push(statement);
  }

  // Replace body in-place
  body.length = 0;
  for (const statement of newBody) {
    body.push(statement);
  }
}

function instrumentFunctionBody(funcDef: any, config: FunctionsConfig): void {
  const name = extractFunctionName(funcDef);
  const body: any[] = funcDef.body;

  if (config.events.return) {
    instrumentReturns(body, config, name);
  }

  // Process the function body for nested definitions, calls, and further nesting
  instrumentBody(body, config, name);
}

function instrumentReturns(body: any[], config: FunctionsConfig, functionName: string): void {
  const newBody: any[] = [];

  for (const statement of body) {
    if (statement instanceof Sk.astnodes.Return) {
      if (passesFilter(functionName, config.filter)) {
        // Inject trace call before return
        newBody.push(
          astHelpers.makeTraceCall(
            'function', 'return',
            [
              astHelpers.makeString(functionName, statement.lineno, statement.col_offset),
              astHelpers.makeNumber(statement.lineno, statement.lineno, statement.col_offset),
              astHelpers.makeNumber(statement.col_offset, statement.lineno, statement.col_offset),
            ],
            statement.lineno, statement.col_offset,
          ),
        );
      }
    }

    newBody.push(statement);
  }

  // Replace body in-place
  body.length = 0;
  for (const statement of newBody) {
    body.push(statement);
  }
}

function instrumentNestedBodies(node: any, config: FunctionsConfig, enclosingFunctionName: string | null): void {
  // Recurse into control flow structures to find calls and nested function defs
  if (node instanceof Sk.astnodes.If) {
    instrumentBody(node.body, config, enclosingFunctionName);
    if (node.orelse) instrumentBody(node.orelse, config, enclosingFunctionName);
  }
  if (node instanceof Sk.astnodes.For || node instanceof Sk.astnodes.AsyncFor) {
    instrumentBody(node.body, config, enclosingFunctionName);
    if (node.orelse) instrumentBody(node.orelse, config, enclosingFunctionName);
  }
  if (node instanceof Sk.astnodes.While) {
    instrumentBody(node.body, config, enclosingFunctionName);
    if (node.orelse) instrumentBody(node.orelse, config, enclosingFunctionName);
  }
  if (node instanceof Sk.astnodes.Try) {
    instrumentBody(node.body, config, enclosingFunctionName);
    for (const handler of node.handlers ?? []) {
      instrumentBody(handler.body, config, enclosingFunctionName);
    }
    if (node.orelse) instrumentBody(node.orelse, config, enclosingFunctionName);
    if (node.finalbody) instrumentBody(node.finalbody, config, enclosingFunctionName);
  }
  if (node instanceof Sk.astnodes.With) {
    instrumentBody(node.body, config, enclosingFunctionName);
  }
  if (node instanceof Sk.astnodes.ClassDef) {
    instrumentBody(node.body, config, enclosingFunctionName);
  }
}

function isFunctionDef(node: any): boolean {
  return node instanceof Sk.astnodes.FunctionDef
    || node instanceof Sk.astnodes.AsyncFunctionDef;
}

function extractFunctionName(funcDef: any): string {
  return funcDef.name?.v ?? String(funcDef.name);
}

function extractCallName(callNode: any): string | null {
  // Simple function call: foo()
  if (callNode.func instanceof Sk.astnodes.Name) {
    return callNode.func.id?.v ?? String(callNode.func.id);
  }
  // Method call: obj.method() — use the method name
  if (callNode.func instanceof Sk.astnodes.Attribute) {
    return callNode.func.attr?.v ?? String(callNode.func.attr);
  }
  return null;
}

function passesFilter(name: string, filter: readonly string[]): boolean {
  if (filter.length === 0) return true;
  return filter.includes(name);
}

export default instrumentFunctions;
