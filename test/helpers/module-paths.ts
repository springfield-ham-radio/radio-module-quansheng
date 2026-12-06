import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const moduleRoot = join(dirname(fileURLToPath(import.meta.url)), '../..');

export const quanshengConfigPath = join(moduleRoot, 'configs/quansheng-uvk5.json');
