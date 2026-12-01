import type { UrlEncoderConfig } from '../types/index.js';

export function urlEncode(data: Buffer, config: UrlEncoderConfig): string {
  const exclusionRegex = new RegExp(config.encodingExclusionPattern);
  const hexCase = config.encodedHexCase;
  let result = '';

  for (const byte of data) {
    const char = String.fromCharCode(byte);
    if (exclusionRegex.test(char)) {
      result += char;
    } else {
      const hex = byte.toString(16).padStart(2, '0');
      result += '%' + (hexCase === 'upper' ? hex.toUpperCase() : hex.toLowerCase());
    }
  }

  return result;
}

export function urlEncodeString(str: string, config: UrlEncoderConfig): string {
  const bytes: number[] = [];
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (code <= 0xff) {
      bytes.push(code);
    } else {
      const encoded = Buffer.from(str[i]!, 'utf-8');
      for (const b of encoded) {
        bytes.push(b);
      }
    }
  }

  return urlEncode(Buffer.from(bytes), config);
}
