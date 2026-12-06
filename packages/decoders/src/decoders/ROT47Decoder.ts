import { Decoder } from '../base/Decoder.js';
import { englishLikeness } from '../utils/textScore.js';

const PRINTABLE_ASCII = /^[\x20-\x7E]+$/;
const MINIMUM_TEXT_SHARE = 0.7;
const URL_ESCAPE = /%[\da-f]{2}/i;
const URL_CREDENTIALS = /^[^:@/\s]+:[^:@/\s]+@[^/@\s]+$/;

export class ROT47Decoder extends Decoder {
    readonly name = 'ROT47';

    confidence(input: string): number {
        if (
            !PRINTABLE_ASCII.test(input) ||
            /^[\da-f]+$/i.test(input) ||
            /^\d+(?:[\s,]+\d+)+$/.test(input) ||
            URL_ESCAPE.test(input) ||
            URL_CREDENTIALS.test(input)
        ) {
            return 0;
        }

        const decoded = this.rotate(input);
        const inputLetters = input.match(/[a-z]/gi)?.length ?? 0;
        const decodedLetters = decoded.match(/[a-z]/gi)?.length ?? 0;
        const decodedTextShare = (decoded.match(/[a-z ]/gi)?.length ?? 0) / decoded.length;

        if (decodedTextShare < MINIMUM_TEXT_SHARE || decodedLetters <= inputLetters) return 0;
        return englishLikeness(decoded) >= 0.8 ? 0.85 : 0;
    }

    decode(input: string): string | null {
        if (!PRINTABLE_ASCII.test(input)) return null;

        const decoded = this.rotate(input);
        return decoded === input ? null : decoded;
    }

    explain(): string {
        return 'Decoded from ROT47, which rotates every printable ASCII character except space by 47 positions.';
    }

    private rotate(input: string): string {
        return input.replace(/[!-~]/g, (char) => {
            const code = char.charCodeAt(0);
            return String.fromCharCode(((code - 33 + 47) % 94) + 33);
        });
    }
}
