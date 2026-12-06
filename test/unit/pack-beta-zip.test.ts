import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MAX_BETA_ZIP_BYTES, expectedBetaZipName, packBetaZip } from '@springfield/ham-radio-utils';
import { describe, expect, it } from 'vitest';
import { closurePathsForConfig, parseConfigDescriptor } from '../../scripts/pack-release-zip.mjs';
import { moduleRoot } from '../helpers/module-paths.js';

function betaOutputDirectory(): string {
  return mkdtempSync(join(tmpdir(), 'pack-beta-out-'));
}

function zipHasOnlyPaths(zipPath: string, expectedPaths: string[]): void {
  const listing = spawnSync('unzip', ['-Z1', zipPath], { encoding: 'utf8' });
  expect(listing.status).toBe(0);
  const paths = listing.stdout
    .trim()
    .split('\n')
    .filter(Boolean)
    .sort();
  expect(paths).toEqual([...expectedPaths].sort());
}

describe('pack:beta quansheng-uvk5', () => {
  it('writes radio-module-quansheng-uvk5-1.0.0-beta.1.zip with the config closure', () => {
    const before = readFileSync(join(moduleRoot, 'configs/quansheng-uvk5.json'), 'utf8');
    const descriptor = parseConfigDescriptor(moduleRoot, 'quansheng-uvk5.json');
    const releasePaths = closurePathsForConfig(moduleRoot, descriptor);

    const outputDirectory = betaOutputDirectory();
    const result = packBetaZip(moduleRoot, 'quansheng-uvk5', 1, { outputDirectory });

    expect(result.zipName).toBe(expectedBetaZipName('quansheng-uvk5', descriptor.configVersion, 1));
    expect(result.zipName).toBe('radio-module-quansheng-uvk5-1.0.0-beta.1.zip');
    expect(existsSync(result.zipPath)).toBe(true);
    expect(statSync(result.zipPath).size).toBeLessThanOrEqual(MAX_BETA_ZIP_BYTES);

    const after = readFileSync(join(moduleRoot, 'configs/quansheng-uvk5.json'), 'utf8');
    expect(after).toBe(before);

    zipHasOnlyPaths(result.zipPath, releasePaths);

    const extracted = spawnSync('unzip', ['-p', result.zipPath, 'configs/quansheng-uvk5.json'], {
      encoding: 'utf8',
    });
    expect(extracted.status).toBe(0);
    const packedConfig = JSON.parse(extracted.stdout) as { version: string };
    expect(packedConfig.version).toBe('1.0.0-beta.1');

    const hash = createHash('sha256').update(readFileSync(result.zipPath)).digest('hex');
    expect(result.sha256).toBe(`sha256:${hash}`);

    rmSync(outputDirectory, { recursive: true, force: true });
  });
});
