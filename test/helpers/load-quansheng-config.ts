import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { Radio, RadioMemoryMap } from '@springfield/ham-radio-api';
import { quanshengConfigPath } from './module-paths.js';

function readJson<T>(absolutePath: string): T {
  return JSON.parse(readFileSync(absolutePath, 'utf8')) as T;
}

function resolveRefFromConfig<T>(configDirectory: string, ref: string): T {
  return readJson<T>(join(configDirectory, ref));
}

/**
 * Load the real module config with the memory map inlined for driver and codec use.
 */
export function loadQuanshengRadioConfig(): Radio {
  const configDirectory = dirname(quanshengConfigPath);
  const config = readJson<Omit<Radio, 'memoryMap'> & { memoryMap: { $ref: string } }>(quanshengConfigPath);
  const memoryMap = resolveRefFromConfig<RadioMemoryMap>(configDirectory, config.memoryMap.$ref);

  return {
    ...config,
    memoryMap,
  } as Radio;
}

export function loadQuanshengMemoryMap(): RadioMemoryMap {
  const configDirectory = dirname(quanshengConfigPath);
  const config = readJson<{ memoryMap: { $ref: string } }>(quanshengConfigPath);

  return resolveRefFromConfig<RadioMemoryMap>(configDirectory, config.memoryMap.$ref);
}
