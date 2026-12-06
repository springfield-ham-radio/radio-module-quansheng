import { loadQuanshengMemoryMap } from './load-quansheng-config.js';

const CHANNELS_BASE = 0x0000;
const CHANNEL_STRIDE = 16;
const ATTRIBUTES_BASE = 0x0d60;
const NAMES_BASE = 0x0f50;
const NAME_STRIDE = 16;

const CTCSS_1000_INDEX = 12;
const DCS_23_INDEX = 0;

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

function writeU32Le(image: Uint8Array, offset: number, frequencyHz: number): void {
  const scaled = Math.round(frequencyHz / 10);
  image[offset] = scaled & 0xff;
  image[offset + 1] = (scaled >> 8) & 0xff;
  image[offset + 2] = (scaled >> 16) & 0xff;
  image[offset + 3] = (scaled >> 24) & 0xff;
}

function writeAsciiName(image: Uint8Array, channelIndex: number, name: string): void {
  const base = NAMES_BASE + channelIndex * NAME_STRIDE;
  const bytes = new TextEncoder().encode(name);

  for (let index = 0; index < NAME_STRIDE; index += 1) {
    image[base + index] = index < bytes.length ? bytes[index]! : 0x00;
  }
}

function writeAttribute(image: Uint8Array, channelIndex: number, band: number): void {
  const byte = packBitsMsbFirst([1, 1, 2, 1, 3], [0, 0, 0, 0, band]);
  image[ATTRIBUTES_BASE + channelIndex] = byte;
}

function writeChannel(
  image: Uint8Array,
  channelIndex: number,
  options: {
    rxHz: number;
    offsetHz: number;
    duplex: number;
    rxToneCode: number;
    txToneCode: number;
    toneModes: number;
    power: number;
    name: string;
    band: number;
  },
): void {
  const base = CHANNELS_BASE + channelIndex * CHANNEL_STRIDE;

  writeU32Le(image, base + 0x00, options.rxHz);
  writeU32Le(image, base + 0x04, options.offsetHz);
  image[base + 0x08] = options.rxToneCode;
  image[base + 0x09] = options.txToneCode;
  image[base + 0x0a] = options.toneModes;
  image[base + 0x0b] = packBitsMsbFirst([3, 1, 1, 1, 2], [0, 0, 0, 1, options.duplex]);
  image[base + 0x0c] = packBitsMsbFirst([3, 1, 2, 1, 1], [0, 0, options.power, 0, 0]);
  image[base + 0x0d] = packBitsMsbFirst([5, 2, 1], [0, 0, 0]);
  image[base + 0x0e] = 0x00;
  image[base + 0x0f] = 0x00;

  writeAsciiName(image, channelIndex, options.name);
  writeAttribute(image, channelIndex, options.band);
}

export function buildSyntheticUvk5Eeprom(): Uint8Array {
  const memoryMap = loadQuanshengMemoryMap();
  const ctcssIndex = memoryMap.channelBindings!.splitTones!.ctcss.indexOf(1000);
  const dcsIndex = memoryMap.channelBindings!.splitTones!.dcs.indexOf(23);

  if (ctcssIndex !== CTCSS_1000_INDEX) {
    throw new Error(`expected CTCSS 100.0 Hz at index ${CTCSS_1000_INDEX}, map has ${ctcssIndex}`);
  }

  if (dcsIndex !== DCS_23_INDEX) {
    throw new Error(`expected DCS 023 at index ${DCS_23_INDEX}, map has ${dcsIndex}`);
  }

  const image = new Uint8Array(8192).fill(0xff);

  writeChannel(image, 0, {
    rxHz: 146_520_000,
    offsetHz: 0,
    duplex: 0,
    rxToneCode: 0,
    txToneCode: 0,
    toneModes: 0x00,
    power: 2,
    name: 'SIMPLEX',
    band: 1,
  });

  writeChannel(image, 1, {
    rxHz: 146_520_000,
    offsetHz: 600_000,
    duplex: 1,
    rxToneCode: CTCSS_1000_INDEX,
    txToneCode: CTCSS_1000_INDEX,
    toneModes: 0x11,
    power: 1,
    name: 'REPEATER',
    band: 1,
  });

  writeChannel(image, 2, {
    rxHz: 440_000_000,
    offsetHz: 5_000_000,
    duplex: 2,
    rxToneCode: DCS_23_INDEX,
    txToneCode: DCS_23_INDEX,
    toneModes: 0x23,
    power: 0,
    name: 'DCS SPLIT',
    band: 2,
  });

  writeChannel(image, 4, {
    rxHz: 145_000_000,
    offsetHz: 0,
    duplex: 0,
    rxToneCode: 0,
    txToneCode: 0,
    toneModes: 0x00,
    power: 0,
    name: 'NO ATTR',
    band: 1,
  });
  image[ATTRIBUTES_BASE + 4] = 0xff;

  return image;
}
