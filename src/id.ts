/**
 * @file Tracer identifier.
 *
 * Convention: '<language>:<engine>' — e.g. 'py:pyodide', 'js:acorn', 'wasm:wabt'
 * Change when options shape changes incompatibly (invalidates consumer caches).
 */

const id = 'py:skulpt';

export default id;
