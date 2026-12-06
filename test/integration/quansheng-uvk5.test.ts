import { describe, expect, it } from 'vitest';
import {
  KnownFailureReplyError,
  ReadOnlyDriverError,
} from '@springfield/ham-radio-driver';
import { MockLogLayer } from 'loglayer';
import { FakeUvk5Radio } from '../helpers/fake-uvk5-radio.js';
import { loadQuanshengRadioConfig } from '../helpers/load-quansheng-config.js';
import { buildSyntheticUvk5Eeprom } from '../helpers/synthetic-eeprom.js';
import { TestableRadioDriver } from '../helpers/testable-radio-driver.js';

const progress = { isCanceled: false, setValue: () => undefined };

function createDriver(fake: FakeUvk5Radio, logger = new MockLogLayer()): TestableRadioDriver {
  return new TestableRadioDriver(loadQuanshengRadioConfig(), logger, fake);
}

describe('quansheng-uvk5 integration', () => {
  const config = loadQuanshengRadioConfig();
  const logger = new MockLogLayer();
  const eeprom = buildSyntheticUvk5Eeprom(config.memoryConfig, logger);

  it('reads stock firmware with pass gate and returns the EEPROM byte for byte', async () => {
    const fake = new FakeUvk5Radio(config.framing!, eeprom, 'k5_2.01.23');
    const driver = createDriver(fake, logger);

    const image = await driver.readRadio('/dev/ttyTEST', progress);

    expect(image).toEqual(eeprom);
    expect(driver.getLastSessionInfo()?.firmware?.action).toBe('pass');
  });

  it('warns on non-stock firmware but still reads the full image', async () => {
    const fake = new FakeUvk5Radio(config.framing!, eeprom, 'EGZUMER v0.22');
    const driver = createDriver(fake, logger);

    const image = await driver.readRadio('/dev/ttyTEST', progress);

    expect(image).toEqual(eeprom);
    expect(driver.getLastSessionInfo()?.firmware?.action).toBe('warn');
    expect(driver.getLastSessionInfo()?.firmware?.value).toBe('EGZUMER v0.22');
  });

  it('fails on bootloader prefix without reading EEPROM', async () => {
    const fake = new FakeUvk5Radio(config.framing!, eeprom);
    fake.bootloaderReply = true;
    const driver = createDriver(fake, logger);

    await expect(driver.readRadio('/dev/ttyTEST', progress)).rejects.toThrow(KnownFailureReplyError);
  });

  it('retries when the first hello is dropped', async () => {
    const fake = new FakeUvk5Radio(config.framing!, eeprom);
    fake.failHelloFirst = true;
    const driver = createDriver(fake, logger);

    const image = await driver.readRadio('/dev/ttyTEST', progress);

    expect(image).toEqual(eeprom);
  });

  it('times out when the radio ignores commands after a token desync', async () => {
    const fake = new FakeUvk5Radio(config.framing!, eeprom);
    fake.desyncTokenAfterHello = true;
    const driver = createDriver(fake, logger);

    await expect(driver.readRadio('/dev/ttyTEST', progress)).rejects.toThrow();
  });

  it('refuses writeMemory on the read-only config', async () => {
    const fake = new FakeUvk5Radio(config.framing!, eeprom);
    const driver = createDriver(fake, logger);

    await expect(driver.writeRadio('/dev/ttyTEST', eeprom, progress)).rejects.toThrow(ReadOnlyDriverError);
  });
});
