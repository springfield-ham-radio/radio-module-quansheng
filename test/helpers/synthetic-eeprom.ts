import { Frequency, type RadioModelId, RadioToneType, type RadioMemoryConfig } from '@springfield/ham-radio-api';
import { createMemoryMapCodec } from '@springfield/ham-radio-utils';
import type { ILogLayer } from 'loglayer';
import { loadQuanshengMemoryMap } from './load-quansheng-config.js';

const modelId = 'quansheng-uvk5' as RadioModelId;

export function buildSyntheticUvk5Eeprom(memoryConfig: RadioMemoryConfig, logger: ILogLayer): Uint8Array {
  const memoryMap = loadQuanshengMemoryMap();
  const codec = createMemoryMapCodec({
    radioModel: modelId,
    memoryMap,
    memoryConfig,
    logger,
  });

  const ctcss100Index = memoryMap.channelBindings!.splitTones!.ctcss.indexOf(1000);
  const dcs23Index = memoryMap.channelBindings!.splitTones!.dcs.indexOf(23);

  const encoded = codec.encode(
    {
      channels: [
        {
          channelNumber: 0,
          radioChannel: {
            name: 'SIMPLEX',
            receiveFrequency: Frequency(146_520_000),
            receiveTone: { tone: 0, type: RadioToneType.CTCSS },
            transmitFrequency: Frequency(146_520_000),
            transmitTone: { tone: 0, type: RadioToneType.CTCSS },
          },
          settings: { power: 'High' },
        },
        {
          channelNumber: 1,
          radioChannel: {
            name: 'REPEATER',
            receiveFrequency: Frequency(146_520_000),
            receiveTone: { tone: 0, type: RadioToneType.CTCSS },
            transmitFrequency: Frequency(147_120_000),
            transmitTone: { tone: ctcss100Index >= 0 ? 1000 : 1000, type: RadioToneType.CTCSS },
          },
          settings: { power: 'Mid' },
        },
        {
          channelNumber: 2,
          radioChannel: {
            name: 'DCS SPLIT',
            receiveFrequency: Frequency(440_000_000),
            receiveTone: { tone: 23, type: RadioToneType.DCS },
            transmitFrequency: Frequency(435_000_000),
            transmitTone: { tone: 23, type: RadioToneType.DCS },
          },
          settings: { power: 'Low' },
        },
        {
          channelNumber: 4,
          radioChannel: {
            name: 'NO ATTR',
            receiveFrequency: Frequency(145_000_000),
            receiveTone: { tone: 0, type: RadioToneType.CTCSS },
            transmitFrequency: Frequency(145_000_000),
            transmitTone: { tone: 0, type: RadioToneType.CTCSS },
          },
          settings: { power: 'Low' },
        },
      ],
      settings: {},
    },
    { contents: new Uint8Array(8192).fill(0xff), radioModel: modelId },
  );

  const image = new Uint8Array(encoded.contents);

  if (ctcss100Index >= 0) {
    const offset = 1 * 16;
    image[offset + 8] = ctcss100Index;
    image[offset + 9] = ctcss100Index;
    image[offset + 10] = 0x11;
  }

  if (dcs23Index >= 0) {
    const offset = 2 * 16;
    image[offset + 8] = dcs23Index;
    image[offset + 9] = dcs23Index;
    image[offset + 10] = 0x32;
  }

  image[0x0d60 + 4] = 0xff;

  return image;
}
