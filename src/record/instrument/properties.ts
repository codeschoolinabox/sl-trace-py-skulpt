/**
 * @file Property/attribute instrumentation — inject trace calls for property events.
 *
 * Handles: attribute access (obj.attr), attribute assignment (obj.attr = val),
 * attribute deletion (del obj.attr).
 *
 * Traces at statement level — after statements containing Attribute nodes.
 */

/* eslint-disable @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-explicit-any, functional/prefer-readonly-type, functional/immutable-data */

import type { TracerOptions } from '../types.js';

import astHelpers from './ast-helpers.js';

type PropertiesConfig = TracerOptions['properties'];

function instrumentProperties(ast: any, config: PropertiesConfig): void {
  instrumentBody(ast.body, config);
}

function instrumentBody(body: any[], config: PropertiesConfig): void {
  const newBody: any[] = [];

  for (const statement of body) {
    recurseIntoBody(statement, config);
    newBody.push(statement);
    injectAccessTraces(statement, config, newBody);
    injectAssignTraces(statement, config, newBody);
    injectDeleteTraces(statement, config, newBody);
  }

  replaceBodyInPlace(body, newBody);
}

function injectAccessTraces(statement: any, config: PropertiesConfig, newBody: any[]): void {
  if (!config.access) return;
  if (!(statement instanceof Sk.astnodes.Expr)) return;

  const attributes = collectAttributeAccesses(statement.value);
  for (const attributeName of attributes) {
    newBody.push(makePropertyTrace('access', attributeName, statement));
  }
}

function injectAssignTraces(statement: any, config: PropertiesConfig, newBody: any[]): void {
  if (!config.assign) return;
  if (!(statement instanceof Sk.astnodes.Assign)) return;

  for (const target of statement.targets) {
    if (target instanceof Sk.astnodes.Attribute) {
      newBody.push(makePropertyTrace('assign', extractAttributeName(target), statement));
    }
  }
}

function injectDeleteTraces(statement: any, config: PropertiesConfig, newBody: any[]): void {
  if (!config.delete) return;
  if (!(statement instanceof Sk.astnodes.Delete)) return;

  for (const target of statement.targets) {
    if (target instanceof Sk.astnodes.Attribute) {
      newBody.push(makePropertyTrace('delete', extractAttributeName(target), statement));
    }
  }
}

function collectAttributeAccesses(node: any): string[] {
  if (!node) return [];
  const attributes: string[] = [];

  if (node instanceof Sk.astnodes.Attribute && node.ctx === Sk.astnodes.Load) {
    attributes.push(extractAttributeName(node));
  }

  if (node instanceof Sk.astnodes.Call && node.func instanceof Sk.astnodes.Attribute) {
    attributes.push(extractAttributeName(node.func));
  }

  return attributes;
}

function extractAttributeName(attributeNode: any): string {
  const objectName = attributeNode.value instanceof Sk.astnodes.Name
    ? (attributeNode.value.id?.v ?? String(attributeNode.value.id))
    : '<expr>';
  const attribute = attributeNode.attr?.v ?? String(attributeNode.attr);
  return `${objectName}.${attribute}`;
}

function makePropertyTrace(event: string, attributeName: string, statement: any): any {
  return astHelpers.makeTraceCall(
    'property', event,
    [
      astHelpers.makeString(attributeName, statement.lineno, statement.col_offset),
      astHelpers.makeString(attributeName, statement.lineno, statement.col_offset),
      astHelpers.makeNumber(statement.lineno, statement.lineno, statement.col_offset),
      astHelpers.makeNumber(statement.col_offset, statement.lineno, statement.col_offset),
    ],
    statement.lineno, statement.col_offset,
  );
}

function recurseIntoBody(node: any, config: PropertiesConfig): void {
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

export default instrumentProperties;
