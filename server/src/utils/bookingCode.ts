import { randomInt } from 'node:crypto';

/** Letters and digits that are easy to read aloud (no 0/O, 1/I). */
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 8;

/** Creates a random code such as "K7M2QXTB" using a secure random generator. */
export function generateBookingCode(): string {
  let code = '';
  for (let i = 0; i < CODE_LENGTH; i += 1) {
    code += ALPHABET[randomInt(ALPHABET.length)];
  }
  return code;
}
