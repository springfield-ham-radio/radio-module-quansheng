import { createFrameCodec } from '@springfield/ham-radio-utils';
import { describe, expect, it } from 'vitest';
import { KnownFailureReplyError, ReadOnlyDriverError } from '@springfield/ham-radio-driver';
import { MockLogLayer } from 'loglayer';
import { FakeUvk5Radio } from '../helpers/fake-uvk5-radio.js';
import { loadQuanshengRadioConfig } from '../helpers/load-quansheng-config.js';
import { buildSyntheticUvk5Eeprom } from '../helpers/synthetic-eeprom.js';
import { TestableRadioDriver } from '../helpers/testable-radio-driver.js';

const progress = { isCanceled: false, setValue: () => undefined };

const BOOTLOADER_MESSAGE =
  'The radio is in firmware update mode. Turn it off, then on normally, and try again.';

function requestOpcodes(writes: Uint8Array[], config = loadQuanshengRadioConfig()): number[] {
  const codec = createFrameCodec(config.framing!);
  const opcodes: number[] = [];

  for (const wire of writes) {
    const { frames } = codec.createDecoder().push(wire);
    for (const frame of frames) {
      opcodes.push(frame.payload[0]!);
    }
  }

  return opcodes;
}

function createDriver(fake: FakeUvk5Radio, logger = new MockLogLayer()): TestableRadioDriver {
  return new TestableRadioDriver(loadQuanshengRadioConfig(), logger, fake);
}

describe('quansheng-uvk5 integration', () => {
  const config = loadQuanshengRadioConfig();
  const logger = new MockLogLayer();
  const eeprom = buildSyntheticUvk5Eeprom();

  it('uses an empty writeMemory list on the read-only config', () => {
    expect(config.writeMemory).toEqual([]);
  });

  it('configures hello and read retries as total attempt counts', () => {
    const helloStep = config.readMemory[0] as { retry?: { attempts?: number } };
    const readStep = config.readMemory[1] as { read: { retry?: { attempts?: number } } };

    expect(helloStep.retry?.attempts).toBe(5);
    expect(readStep.read.retry?.attempts).toBe(3);
  });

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

    await expect(driver.readRadio('/dev/ttyTEST', progress)).rejects.toMatchObject({
      message: BOOTLOADER_MESSAGE,
    });
    expect(requestOpcodes(driver.serialWrites).filter((opcode) => opcode === 0x1b)).toHaveLength(0);
    expect(requestOpcodes(driver.serialWrites).filter((opcode) => opcode === 0x14)).toHaveLength(1);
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

    await expect(driver.readRadio('/dev/ttyTEST', progress)).rejects.toThrow(
      expect.objectContaining({ message: expect.stringMatching(/^Timeout waiting for response:/) }),
    );
  });

  it('refuses writeMemory on the read-only config', async () => {
    const fake = new FakeUvk5Radio(config.framing!, eeprom);
    const driver = createDriver(fake, logger);

    await expect(driver.writeRadio('/dev/ttyTEST', eeprom, progress)).rejects.toThrow(ReadOnlyDriverError);
  });
});
