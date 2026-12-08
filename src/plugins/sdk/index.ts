// What a plugin may use besides the contract (../api.ts): the building blocks every plugin needs. Plugins import
// only from here, the contract and the shared modules (lint enforces it); the app's internals stay out of reach.
export { SchematicBuilder } from './builder';
export { BlockCounts } from './ui/BlockCounts';
export { errorMessage, runTask, TaskError } from './tasks';
export type { Task, TaskContext, TaskOptions, TaskResult, TaskState } from './tasks';
export { Field, NumberField, Segmented } from './ui/controls';
export { createSession, usePluginSettings } from './storage';
export type { Session } from './storage';
export { registerPluginMessages } from './messages';
export { PathOverlay, pathAt } from './overlay';
export type { Marker, PathOptions, PathPoint } from './overlay';
export { TimeSlider } from './ui/TimeSlider';
export { BlockSearchList, BlockChip } from '../../components/BlockSearchList';
export { BlockIcon } from '../../components/BlockIcon';
export { canPickFile, pickSchematicFile, pickImageFile } from '../../app/pick-file';
export * from './blocks';
