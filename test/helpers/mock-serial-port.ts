import { EventEmitter } from 'node:events';
import type { FakeUvk5Radio } from './fake-uvk5-radio.js';

export function createMockSerialPort(fake: FakeUvk5Radio, writes: Uint8Array[] = []) {
  const emitter = new EventEmitter();

  const port = Object.assign(emitter, {
    isOpen: false,
    write(data: Buffer | Uint8Array, callback?: (error?: Error | null) => void) {
      const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
      writes.push(new Uint8Array(bytes));
      void fake.handleWire(bytes, (reply) => {
        emitter.emit('data', Buffer.from(reply));
      });
      callback?.();
      return true;
    },
    close(callback?: (error?: Error | null) => void) {
      port.isOpen = false;
      emitter.emit('close');
      callback?.();
    },
    update() {
      return Promise.resolve();
    },
    pipe() {
      return new EventEmitter();
    },
  });

  setImmediate(() => {
    port.isOpen = true;
    emitter.emit('open');
  });

  return port;
}
