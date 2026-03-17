/**
 * @file Vitest setup — load Skulpt into the global scope.
 *
 * Skulpt is a CJS module that sets a global `Sk`. This setup file
 * loads it before any test that needs Skulpt runs.
 */

/* eslint-disable @typescript-eslint/no-require-imports, @typescript-eslint/no-unsafe-assignment */

import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
require('skulpt');
