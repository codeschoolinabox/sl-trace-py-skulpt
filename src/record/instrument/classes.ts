/**
 * @file Class instrumentation — inject trace calls for class events.
 *
 * Handles: ClassDef definition, decorator detection.
 * After ClassDef: inserts __t__('class', 'definition', name, line, col).
 */

/* eslint-disable @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-explicit-any, functional/prefer-readonly-type, functional/immutable-data */

import type { TracerOptions } from '../types.js';

import astHelpers from './ast-helpers.js';

type ClassesConfig = TracerOptions['classes'];

function instrumentClasses(ast: any, config: ClassesConfig): void {
  instrumentBody(ast.body, config);
}

function instrumentBody(body: any[], config: ClassesConfig): void {
  const newBody: any[] = [];

  for (const statement of body) {
    recurseIntoBody(statement, config);

    newBody.push(statement);

    if (statement instanceof Sk.astnodes.ClassDef && config.definition) {
      const name = extractName(statement);
      newBody.push(
        astHelpers.makeTraceCall(
          'class', 'definition',
          [
            astHelpers.makeString(name, statement.lineno, statement.col_offset),
            astHelpers.makeString(extractBases(statement), statement.lineno, statement.col_offset),
            astHelpers.makeNumber(statement.lineno, statement.lineno, statement.col_offset),
            astHelpers.makeNumber(statement.col_offset, statement.lineno, statement.col_offset),
          ],
          statement.lineno, statement.col_offset,
        ),
      );
    }
  }

  replaceBodyInPlace(body, newBody);
}

function extractName(node: any): string {
  return node.name?.v ?? String(node.name);
}

function extractBases(classDefinition: any): string {
  if (!classDefinition.bases || classDefinition.bases.length === 0) return '';
  return classDefinition.bases
    .map((base: any) => base.id?.v ?? String(base.id ?? base.attr?.v ?? ''))
    .join(',');
}

function recurseIntoBody(node: any, config: ClassesConfig): void {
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

function replaceBodyInPlace(body: any[], newBody: any[]): void {
  body.length = 0;
  for (const statement of newBody) {
    body.push(statement);
  }
}

export default instrumentClasses;
