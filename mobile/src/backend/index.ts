import { demoBackend } from './demo';
import type { Backend } from './types';

/** The one place that decides where data comes from. The real database replaces this line. */
export const backend: Backend = demoBackend();
export * from './types';
