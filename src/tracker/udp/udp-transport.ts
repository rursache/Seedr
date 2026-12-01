import type dgram from 'node:dgram';

const MIN_RESPONSE_LENGTH = 8;

export function sendAndReceive(
  socket: dgram.Socket,
  message: Buffer,
  host: string,
  port: number,
  expectedTransactionId: number,
  timeoutMs: number
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.removeAllListeners('message');
      reject(new Error('UDP tracker timeout'));
    }, timeoutMs);

    socket.on('message', (msg) => {
      if (msg.length < MIN_RESPONSE_LENGTH) return;
      if (msg.readUInt32BE(4) !== expectedTransactionId) return;

      clearTimeout(timer);
      socket.removeAllListeners('message');
      resolve(msg);
    });

    socket.send(message, 0, message.length, port, host, (err) => {
      if (err) {
        clearTimeout(timer);
        reject(err);
      }
    });
  });
}

export function retransmitTimeout(attempt: number): number {
  return 15000 * Math.pow(2, attempt);
}
