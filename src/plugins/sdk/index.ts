// What a plugin may use besides the contract (../api.ts): the building blocks every plugin needs. Plugins import
// only from here, the contract and the shared modules (lint enforces it); the app's internals stay out of reach.
export { SchematicBuilder } from './builder';
export { BlockCounts } from './BlockCounts';
export { errorMessage, runTask, TaskError } from './tasks';
export type { Task, TaskContext, TaskOptions, TaskResult, TaskState } from './tasks';
export { Field, NumberField, Segmented } from './ui';
export { createSession, usePluginSettings } from './storage';
export type { Session } from './storage';
export { registerPluginMessages } from './messages';
export { PathOverlay, pathAt } from './overlay-kit';
export type { Marker, PathOptions, PathPoint } from './overlay-kit';
export { TimeSlider } from './TimeSlider';
export { BlockSearchList, BlockChip } from '../../components/BlockSearchList';
