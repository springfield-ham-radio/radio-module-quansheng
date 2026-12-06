import { RadioToneType, type RadioMemoryConfig } from '@springfield/ham-radio-api';
import { createMemoryMapCodec } from '@springfield/ham-radio-utils';
import { MockLogLayer } from 'loglayer';
import { describe, expect, it } from 'vitest';
import { loadQuanshengMemoryMap, loadQuanshengRadioConfig } from '../helpers/load-quansheng-config.js';
import { buildSyntheticUvk5Eeprom } from '../helpers/synthetic-eeprom.js';

describe('quansheng-uvk5 memory-map codec', () => {
  const config = loadQuanshengRadioConfig();
  const memoryMap = loadQuanshengMemoryMap();

  it('builds a codec from the real config and map', () => {
    const codec = createMemoryMapCodec({
      radioModel: config.id.model,
      memoryMap,
      memoryConfig: config.memoryConfig as RadioMemoryConfig,
      logger: new MockLogLayer(),
    });

    expect(codec.decode).toBeTypeOf('function');
    expect(codec.encode).toBeTypeOf('function');
  });

  it('decodes three programmed channels from the synthetic EEPROM image', () => {
    const logger = new MockLogLayer();
    const memoryConfig = config.memoryConfig as RadioMemoryConfig;
    const codec = createMemoryMapCodec({
      radioModel: config.id.model,
      memoryMap,
      memoryConfig,
      logger,
    });

    const contents = buildSyntheticUvk5Eeprom(memoryConfig, logger);
    const decoded = codec.decode({ contents, radioModel: config.id.model });

    expect(decoded.channels).toHaveLength(3);

    const simplex = decoded.channels.find((entry) => entry.radioChannel && typeof entry.radioChannel === 'object' && entry.radioChannel.name === 'SIMPLEX');
    expect(simplex?.radioChannel).toMatchObject({
      name: 'SIMPLEX',
      receiveFrequency: 146_520_000,
      transmitFrequency: 146_520_000,
    });
    expect(simplex?.settings?.power).toBe('High');

    const repeater = decoded.channels.find((entry) => typeof entry.radioChannel === 'object' && entry.radioChannel?.name === 'REPEATER');
    expect(repeater?.radioChannel).toMatchObject({
      receiveFrequency: 146_520_000,
      transmitFrequency: 147_120_000,
    });
    expect(repeater?.radioChannel?.transmitTone).toEqual({ tone: 1000, type: RadioToneType.CTCSS });
    expect(repeater?.settings?.power).toBe('Mid');

    const dcs = decoded.channels.find((entry) => typeof entry.radioChannel === 'object' && entry.radioChannel?.name === 'DCS SPLIT');
    expect(dcs?.radioChannel).toMatchObject({
      receiveFrequency: 440_000_000,
      transmitFrequency: 435_000_000,
    });
    expect(dcs?.radioChannel?.transmitTone).toEqual({ tone: 23, type: RadioToneType.DCS });
    expect(dcs?.radioChannel?.receiveTone).toEqual({ tone: 23, type: RadioToneType.DCS });
    expect(dcs?.settings?.power).toBe('Low');
  });
});
