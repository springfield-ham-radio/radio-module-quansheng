import type { Radio } from '@springfield/ham-radio-api';
import { RadioDriver } from '@springfield/ham-radio-driver';
import type { ILogLayer } from 'loglayer';
import type { SerialPort } from 'serialport';
import type { FakeUvk5Radio } from './fake-uvk5-radio.js';
import { createMockSerialPort } from './mock-serial-port.js';

export class TestableRadioDriver extends RadioDriver {
  readonly serialWrites: Uint8Array[] = [];

  constructor(
    radio: Radio,
    logger: ILogLayer,
    private readonly fake: FakeUvk5Radio,
    private readonly fixedSessionToken?: Uint8Array,
  ) {
    super(radio, logger);
  }

  protected createSessionToken(session: NonNullable<Radio['session']>): Uint8Array {
    if (this.fixedSessionToken) {
      return this.fixedSessionToken;
    }

    return super.createSessionToken(session);
  }

  protected createSerialPort(): SerialPort {
    return createMockSerialPort(this.fake, this.serialWrites) as unknown as SerialPort;
  }
}
