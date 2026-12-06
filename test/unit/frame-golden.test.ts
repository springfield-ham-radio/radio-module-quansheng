import { createFrameCodec } from '@springfield/ham-radio-utils';
import { describe, expect, it } from 'vitest';
import { loadQuanshengRadioConfig } from '../helpers/load-quansheng-config.js';

const hex = (string: string): number[] => string.trim().split(/\s+/).map((part) => Number.parseInt(part, 16));

const sessionToken = hex('6A 39 57 64');

describe('quansheng-uvk5 framing golden vectors', () => {
  const config = loadQuanshengRadioConfig();
  const codec = createFrameCodec(config.framing!);

  it('encodes hello and read requests from the spec', () => {
    expect([...codec.encode(Uint8Array.from([0x14, 0x05, 0x04, 0x00, ...sessionToken]))]).toEqual(
      hex('AB CD 08 00 02 69 10 E6 44 A8 5A 24 B9 A9 DC BA'),
    );
    expect([...codec.encode(Uint8Array.from([0x1b, 0x05, 0x08, 0x00, 0x70, 0x0e, 0x60, 0x00, ...sessionToken]))]).toEqual(
      hex('AB CD 0C 00 0D 69 1C E6 5E 9F 6D 40 4B 0C 82 24 EA E5 DC BA'),
    );
  });

  it('decodes a synthetic reply with footer XOR padding and verifyChecksum disabled', () => {
    const decoder = codec.createDecoder();
    const wire = Uint8Array.from(
      hex(
        'AB CD 18 00 0A 69 00 E6 2E 91 1D 40 41 A7 0A 40 13 03 E9 80 16 6C 14 E6 26 91 0D 40 DE CA DC BA',
      ),
    );
    const { frames, error } = decoder.push(wire);
    expect(error).toBeUndefined();
    expect(frames).toHaveLength(1);
    expect([...frames[0]!.payload]).toEqual(
      hex('1C 05 14 00 00 00 10 00 60 92 DF 00 00 00 00 00 00 00 00 00 08 00 00 00'),
    );
  });
});
