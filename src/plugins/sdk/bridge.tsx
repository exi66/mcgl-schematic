// What the app gives a third-party plugin (window.mcglSchematic, declared in public/plugin-api.d.ts). Loaded with the
// first such plugin: it brings the whole of three.js and every component listed here.

import i18next from 'i18next';
import * as React from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import * as ReactI18next from 'react-i18next';
import * as THREE from 'three';
import { Tip } from '@/components/Tip';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { readStored, writeStored } from '@/lib/storage';
import { cn } from '@/lib/utils';
import type * as Public from '../../../public/plugin-api';
import { blockIndex } from '../../schematic/schematic';
import type { PluginHost, PluginWindowHost } from '../api';
import {
  BlockCounts,
  BlockIcon,
  blockName,
  createSession,
  Field,
  NumberField,
  PathOverlay,
  pickImageFile,
  pickSchematicFile,
  registerPluginMessages,
  SchematicBuilder,
  Segmented,
  TimeSlider,
} from '.';

const app = {
  apiVersion: 1,
  modules: {
    react: React,
    'react/jsx-runtime': jsxRuntime,
    'react-i18next': ReactI18next,
    i18next,
    three: THREE,
  },
  ui: { Alert, AlertDescription, Badge, Button, Checkbox, Input, Label, Slider, Switch, Tip, cn },
  sdk: {
    registerPluginMessages,
    createSession,
    readStored,
    writeStored,
    blockIndex,
    blockName,
    PathOverlay,
    SchematicBuilder,
    Field,
    NumberField,
    Segmented: Segmented as Public.Sdk['Segmented'],
    TimeSlider,
    BlockCounts,
    BlockIcon,
    pickSchematicFile,
    pickImageFile,
  },
} satisfies Public.McglSchematicApp;

// The hosts the app makes fit what a plugin is told it gets (a type error here: the public API is out of step).
type Fits<T extends U, U> = [T, U];
export type HostsFit = [Fits<PluginHost, Public.PluginHost>, Fits<PluginWindowHost, Public.PluginWindowHost>];

export function installBridge(): void {
  window.mcglSchematic = app;
}
