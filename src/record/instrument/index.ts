/**
 * @file AST instrumentation orchestrator.
 *
 * Walks the Skulpt AST and dispatches to category-specific instrumentors
 * based on enabled config flags. Modifies the AST in-place.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */

import type { TracerOptions } from '../types.js';

import instrumentBindings from './bindings.js';
import instrumentClasses from './classes.js';
import instrumentControlFlow from './control-flow.js';
import instrumentDataStructures from './data-structures.js';
import instrumentErrorHandling from './error-handling.js';
import instrumentExpressions from './expressions.js';
import instrumentFunctions from './functions.js';
import instrumentImports from './imports.js';
import instrumentOperators from './operators.js';
import instrumentProperties from './properties.js';
import instrumentScopes from './scopes.js';

function instrumentAst(
  ast: any,
  options: TracerOptions,
): void {
  // Bindings instrumentation
  const bindingsEnabled =
    Object.values(options.bindings.kind).some(Boolean) &&
    Object.values(options.bindings.events).some(Boolean);

  if (bindingsEnabled) {
    instrumentBindings(ast, options.bindings);
  }

  // Functions instrumentation
  const functionsEnabled =
    Object.values(options.functions.kind).some(Boolean) &&
    Object.values(options.functions.events).some(Boolean);

  if (functionsEnabled) {
    instrumentFunctions(ast, options.functions);
  }

  // Control flow instrumentation
  const controlFlowEnabled =
    Object.values(options.controlFlow.kind).some(Boolean) &&
    Object.values(options.controlFlow.events).some(Boolean);

  if (controlFlowEnabled) {
    instrumentControlFlow(ast, options.controlFlow);
  }

  // Scopes instrumentation
  const scopesEnabled =
    Object.values(options.scopes.kind).some(Boolean) &&
    Object.values(options.scopes.events).some(Boolean);

  if (scopesEnabled) {
    instrumentScopes(ast, options.scopes);
  }

  // Error handling instrumentation
  const errorHandlingEnabled =
    Object.values(options.errorHandling).some(Boolean);

  if (errorHandlingEnabled) {
    instrumentErrorHandling(ast, options.errorHandling);
  }

  // Classes instrumentation
  const classesEnabled =
    Object.values(options.classes).some(Boolean);

  if (classesEnabled) {
    instrumentClasses(ast, options.classes);
  }

  // Operators instrumentation
  const operatorsEnabled =
    Object.values(options.operators).some(Boolean);

  if (operatorsEnabled) {
    instrumentOperators(ast, options.operators);
  }

  // Data structures instrumentation
  const dataStructuresEnabled =
    Object.values(options.dataStructures).some(Boolean);

  if (dataStructuresEnabled) {
    instrumentDataStructures(ast, options.dataStructures);
  }

  // Properties instrumentation
  const propertiesEnabled =
    Object.values(options.properties).some(Boolean);

  if (propertiesEnabled) {
    instrumentProperties(ast, options.properties);
  }

  // Imports instrumentation
  const importsEnabled =
    Object.values(options.imports).some(Boolean);

  if (importsEnabled) {
    instrumentImports(ast, options.imports);
  }

  // Expressions instrumentation
  const expressionsEnabled =
    Object.values(options.expressions).some(Boolean);

  if (expressionsEnabled) {
    instrumentExpressions(ast, options.expressions);
  }
}

export default instrumentAst;
