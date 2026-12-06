import { RadioToneType, type RadioMemoryConfig } from '@springfield/ham-radio-api';
import { createMemoryMapCodec } from '@springfield/ham-radio-utils';
import { MockLogLayer } from 'loglayer';
import { describe, expect, it } from 'vitest';
import { loadQuanshengMemoryMap, loadQuanshengRadioConfig } from '../helpers/load-quansheng-config.js';
import { buildSyntheticUvk5Eeprom } from '../helpers/synthetic-eeprom.js';

describe('quansheng-uvk5 memory-map codec', () => {
  const config = loadQuanshengRadioConfig();
  const memoryMap = loadQuanshengMemoryMap();

  it('decodes three programmed channels from the synthetic EEPROM image', () => {
    const memoryConfig = config.memoryConfig as RadioMemoryConfig;
    const codec = createMemoryMapCodec({
      radioModel: config.id.model,
      memoryMap,
      memoryConfig,
      logger: new MockLogLayer(),
    });

    const contents = buildSyntheticUvk5Eeprom();
    const decoded = codec.decode({ contents, radioModel: config.id.model });

    expect(decoded.channels).toHaveLength(3);
    expect(decoded.channels.some((entry) => entry.channelNumber === 4)).toBe(false);
    expect(decoded.channels.some((entry) => typeof entry.radioChannel === 'object' && entry.radioChannel?.name === 'NO ATTR')).toBe(
      false,
    );

    const simplex = decoded.channels.find(
      (entry) => entry.radioChannel && typeof entry.radioChannel === 'object' && entry.radioChannel.name === 'SIMPLEX',
    );
    expect(simplex?.radioChannel).toMatchObject({
      name: 'SIMPLEX',
      receiveFrequency: 146_520_000,
      transmitFrequency: 146_520_000,
    });
    expect(simplex?.settings?.duplex).toBe('');
    expect(simplex?.radioChannel?.receiveTone).toEqual({ tone: 0, type: RadioToneType.CTCSS });
    expect(simplex?.radioChannel?.transmitTone).toEqual({ tone: 0, type: RadioToneType.CTCSS });
    expect(simplex?.settings?.power).toBe('High');

    const repeater = decoded.channels.find((entry) => typeof entry.radioChannel === 'object' && entry.radioChannel?.name === 'REPEATER');
    expect(repeater?.radioChannel).toMatchObject({
      receiveFrequency: 146_520_000,
      transmitFrequency: 147_120_000,
    });
    expect(repeater?.settings?.duplex).toBe('+');
    expect(repeater?.radioChannel?.receiveTone).toEqual({ tone: 0, type: RadioToneType.CTCSS });
    expect(repeater?.radioChannel?.transmitTone).toEqual({ tone: 1000, type: RadioToneType.CTCSS });
    expect(repeater?.settings?.power).toBe('Mid');

    const dcs = decoded.channels.find((entry) => typeof entry.radioChannel === 'object' && entry.radioChannel?.name === 'DCS SPLIT');
    expect(dcs?.radioChannel).toMatchObject({
      receiveFrequency: 440_000_000,
      transmitFrequency: 435_000_000,
    });
    expect(dcs?.settings?.duplex).toBe('-');
    expect(dcs?.radioChannel?.transmitTone).toEqual({ tone: 23, type: RadioToneType.DCS });
    expect(dcs?.radioChannel?.receiveTone).toEqual({ tone: 23, type: RadioToneType.DCS });
    expect(dcs?.settings?.power).toBe('Low');
  });

  it('decodes power raw value 3 as Unknown', () => {
    const memoryConfig = config.memoryConfig as RadioMemoryConfig;
    const codec = createMemoryMapCodec({
      radioModel: config.id.model,
      memoryMap,
      memoryConfig,
      logger: new MockLogLayer(),
    });

    const contents = buildSyntheticUvk5Eeprom();
    contents[0x0c] = packBitsMsbFirst([3, 1, 2, 1, 1], [0, 0, 3, 0, 0]);

    const decoded = codec.decode({ contents, radioModel: config.id.model });
    const simplex = decoded.channels.find(
      (entry) => typeof entry.radioChannel === 'object' && entry.radioChannel?.name === 'SIMPLEX',
    );

    expect(simplex?.settings?.power).toBe('Unknown');
  });
});

function packBitsMsbFirst(widths: number[], values: number[]): number {
  let byte = 0;
  let bitPosition = 7;

  for (let fieldIndex = 0; fieldIndex < widths.length; fieldIndex += 1) {
    const width = widths[fieldIndex]!;
    const value = values[fieldIndex]!;

    for (let bit = 0; bit < width; bit += 1) {
      if ((value >> (width - 1 - bit)) & 1) {
        byte |= 1 << bitPosition;
      }

      bitPosition -= 1;
    }
  }

  return byte;
}
