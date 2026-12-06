import type { RadioFraming } from '@springfield/ham-radio-api';
import { createFrameCodec } from '@springfield/ham-radio-utils';

const readU16le = (bytes: Uint8Array, offset: number): number => bytes[offset]! | (bytes[offset + 1]! << 8);

const sessionTokenFromPayload = (payload: Uint8Array): Uint8Array | undefined => {
  if (payload.length >= 4) {
    return payload.slice(-4);
  }

  return undefined;
};

export class FakeUvk5Radio {
  readonly eeprom: Uint8Array;
  sessionToken: Uint8Array | undefined;
  firmwareVersion: string;
  failHelloFirst = false;
  bootloaderReply = false;
  /** After hello, expect a different token so read chunks are ignored (timeout test). */
  desyncTokenAfterHello = false;

  private readonly requestCodec;
  private readonly replyCodec;

  constructor(framing: RadioFraming, eeprom: Uint8Array, firmwareVersion = 'k5_2.01.23') {
    this.requestCodec = createFrameCodec(framing);
    this.replyCodec = createFrameCodec({
      ...framing,
      decode: { ...framing.decode, verifyChecksum: false },
    });
    this.eeprom = eeprom;
    this.firmwareVersion = firmwareVersion;
  }

  async handleWire(bytes: Uint8Array, respond: (bytes: Uint8Array) => void): Promise<void> {
    const decoder = this.requestCodec.createDecoder();
    const { frames } = decoder.push(bytes);

    for (const frame of frames) {
      const payload = frame.payload;

      if (this.failHelloFirst && payload[0] === 0x14) {
        this.failHelloFirst = false;
        continue;
      }

      if (this.bootloaderReply && payload[0] === 0x14) {
        respond(this.replyCodec.encode(Uint8Array.from([0x18, 0x05, 0x00, 0x00])));
        continue;
      }

      const token = sessionTokenFromPayload(payload);
      if (this.sessionToken && token && !token.every((byte, index) => byte === this.sessionToken![index]!)) {
        continue;
      }

      if (payload[0] === 0x14) {
        this.sessionToken = token;
        if (this.desyncTokenAfterHello) {
          this.sessionToken = Uint8Array.from([0x00, 0x00, 0x00, 0x00]);
        }

        const version = new TextEncoder().encode(this.firmwareVersion);
        const reply = new Uint8Array(4 + 16);
        reply.set([0x15, 0x05, 0x00, 0x00]);
        reply.set(version.subarray(0, Math.min(version.length, 15)), 4);
        respond(this.replyCodec.encode(reply));
        continue;
      }

      if (payload[0] === 0x1b) {
        const address = readU16le(payload, 4);
        const length = payload[6] ?? 0;
        const data = this.eeprom.slice(address, address + length);
        const typedLength = length + 4;
        const reply = new Uint8Array(8 + data.length);
        reply[0] = 0x1c;
        reply[1] = 0x05;
        reply[2] = typedLength & 0xff;
        reply[3] = (typedLength >> 8) & 0xff;
        reply[4] = payload[4]!;
        reply[5] = payload[5]!;
        reply[6] = length;
        reply[7] = 0x00;
        reply.set(data, 8);
        respond(this.replyCodec.encode(reply));
      }
    }
  }
}
