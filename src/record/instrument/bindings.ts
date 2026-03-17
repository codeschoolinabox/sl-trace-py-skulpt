/**
 * @file Binding instrumentation — inject trace calls for variable events.
 *
 * Handles: Assign, AugAssign, Delete.
 * After each assignment, inserts __t__('binding', event, name, value, line, col).
 * For reads, wraps Name(Load) nodes in __r__(name, value, line, col).
 */

/* eslint-disable @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-explicit-any, functional/prefer-readonly-type, functional/immutable-data */

import type { TracerOptions } from '../types.js';

import astHelpers from './ast-helpers.js';

type BindingsConfig = TracerOptions['bindings'];

function instrumentBindings(ast: any, config: BindingsConfig): void {
  instrumentBody(ast.body, config);
}

function instrumentBody(body: any[], config: BindingsConfig): void {
   
  const newBody: any[] = [];

  for (const statement of body) {
    instrumentNestedBodies(statement, config);

    if (config.events.read) {
      wrapReadsInStatement(statement, config);
    }

     
    newBody.push(statement);

    if (statement instanceof Sk.astnodes.Assign && config.kind.assignment) {
      injectAssignTrace(statement, newBody, config);
    }

    if (statement instanceof Sk.astnodes.AugAssign && config.kind.augmented) {
      injectAugAssignTrace(statement, newBody, config);
    }

    if (statement instanceof Sk.astnodes.Delete && config.events.delete) {
      injectDeleteTrace(statement, newBody, config);
    }
  }

  // Replace body in-place
  // eslint-disable-next-line functional/immutable-data
  body.length = 0;
  for (const statement of newBody) {
     
    body.push(statement);
  }
}

function injectAssignTrace(statement: any, newBody: any[], config: BindingsConfig): void {
  for (const target of statement.targets) {
    for (const name of extractNames(target)) {
      if (!passesFilter(name, config.filter)) continue;
       
      newBody.push(
        astHelpers.makeTraceCall(
          'binding', 'assign',
          [
            astHelpers.makeString(name, statement.lineno, statement.col_offset),
            astHelpers.makeName(name, Sk.astnodes.Load, statement.lineno, statement.col_offset),
            astHelpers.makeNumber(statement.lineno, statement.lineno, statement.col_offset),
            astHelpers.makeNumber(statement.col_offset, statement.lineno, statement.col_offset),
          ],
          statement.lineno, statement.col_offset,
        ),
      );
    }
  }
}

function injectAugAssignTrace(statement: any, newBody: any[], config: BindingsConfig): void {
  for (const name of extractNames(statement.target)) {
    if (!passesFilter(name, config.filter)) continue;
     
    newBody.push(
      astHelpers.makeTraceCall(
        'binding', 'assign',
        [
          astHelpers.makeString(name, statement.lineno, statement.col_offset),
          astHelpers.makeName(name, Sk.astnodes.Load, statement.lineno, statement.col_offset),
          astHelpers.makeNumber(statement.lineno, statement.lineno, statement.col_offset),
          astHelpers.makeNumber(statement.col_offset, statement.lineno, statement.col_offset),
        ],
        statement.lineno, statement.col_offset,
      ),
    );
  }
}

function injectDeleteTrace(statement: any, newBody: any[], config: BindingsConfig): void {
  for (const target of statement.targets) {
    for (const name of extractNames(target)) {
      if (!passesFilter(name, config.filter)) continue;
       
      newBody.push(
        astHelpers.makeTraceCall(
          'binding', 'delete',
          [
            astHelpers.makeString(name, statement.lineno, statement.col_offset),
            astHelpers.makeNumber(statement.lineno, statement.lineno, statement.col_offset),
            astHelpers.makeNumber(statement.col_offset, statement.lineno, statement.col_offset),
          ],
          statement.lineno, statement.col_offset,
        ),
      );
    }
  }
}

function instrumentNestedBodies(node: any, config: BindingsConfig): void {
  if (node instanceof Sk.astnodes.FunctionDef || node instanceof Sk.astnodes.AsyncFunctionDef) {
    instrumentBody(node.body, config);
  }
  if (node instanceof Sk.astnodes.ClassDef) {
    instrumentBody(node.body, config);
  }
  if (node instanceof Sk.astnodes.If) {
    instrumentBody(node.body, config);
    if (node.orelse) instrumentBody(node.orelse, config);
  }
  if (node instanceof Sk.astnodes.For || node instanceof Sk.astnodes.AsyncFor) {
    instrumentBody(node.body, config);
    if (node.orelse) instrumentBody(node.orelse, config);
  }
  if (node instanceof Sk.astnodes.While) {
    instrumentBody(node.body, config);
    if (node.orelse) instrumentBody(node.orelse, config);
  }
  if (node instanceof Sk.astnodes.Try) {
    instrumentBody(node.body, config);
    for (const handler of node.handlers ?? []) {
      instrumentBody(handler.body, config);
    }
    if (node.orelse) instrumentBody(node.orelse, config);
    if (node.finalbody) instrumentBody(node.finalbody, config);
  }
  if (node instanceof Sk.astnodes.With) {
    instrumentBody(node.body, config);
  }
}

function wrapReadsInStatement(node: any, config: BindingsConfig): void {
  if (node instanceof Sk.astnodes.Assign) {
    // eslint-disable-next-line functional/immutable-data
    node.value = wrapReadsInExpression(node.value, config);
  }
  if (node instanceof Sk.astnodes.AugAssign) {
    // eslint-disable-next-line functional/immutable-data
    node.value = wrapReadsInExpression(node.value, config);
  }
  if (node instanceof Sk.astnodes.Expr) {
    // eslint-disable-next-line functional/immutable-data
    node.value = wrapReadsInExpression(node.value, config);
  }
  if (node instanceof Sk.astnodes.Return && node.value) {
    // eslint-disable-next-line functional/immutable-data
    node.value = wrapReadsInExpression(node.value, config);
  }
}

function wrapReadsInExpression(expression: any, config: BindingsConfig): any {
  if (!expression) return expression;

  // Name(Load) → __r__(name, Name(Load), line, col)
  if (expression instanceof Sk.astnodes.Name && expression.ctx === Sk.astnodes.Load) {
    const name = expression.id?.v ?? String(expression.id);
    if (name === '__t__' || name === '__r__') return expression;
    if (!passesFilter(name, config.filter)) return expression;
    return astHelpers.makeReadWrap(name, expression, expression.lineno, expression.col_offset);
  }

  if (expression instanceof Sk.astnodes.BinOp) {
    // eslint-disable-next-line functional/immutable-data
    expression.left = wrapReadsInExpression(expression.left, config);
    // eslint-disable-next-line functional/immutable-data
    expression.right = wrapReadsInExpression(expression.right, config);
  }

  if (expression instanceof Sk.astnodes.UnaryOp) {
    // eslint-disable-next-line functional/immutable-data
    expression.operand = wrapReadsInExpression(expression.operand, config);
  }

  if (expression instanceof Sk.astnodes.Call) {
    for (let index = 0; index < expression.args.length; index++) {
      // eslint-disable-next-line functional/immutable-data
      expression.args[index] = wrapReadsInExpression(expression.args[index], config);
    }
  }

  if (expression instanceof Sk.astnodes.Compare) {
    // eslint-disable-next-line functional/immutable-data
    expression.left = wrapReadsInExpression(expression.left, config);
    for (let index = 0; index < expression.comparators.length; index++) {
      // eslint-disable-next-line functional/immutable-data
      expression.comparators[index] = wrapReadsInExpression(expression.comparators[index], config);
    }
  }

  return expression;
}

function extractNames(target: any): string[] {
  if (target instanceof Sk.astnodes.Name) {
    return [target.id?.v ?? String(target.id)];
  }
  if (target instanceof Sk.astnodes.Tuple || target instanceof Sk.astnodes.List) {
    const names: string[] = [];
    for (const element of target.elts ?? []) {
       
      names.push(...extractNames(element));
    }
    return names;
  }
  return [];
}

function passesFilter(name: string, filter: readonly string[]): boolean {
  if (filter.length === 0) return true;
  return filter.includes(name);
}

export default instrumentBindings;
