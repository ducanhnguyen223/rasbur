import { Decoder } from '../base/Decoder.js';
import { bytesToUtf8 } from '../utils/base64.js';

export class QuotedPrintableDecoder extends Decoder {
    readonly name = 'Quoted-Printable';

    confidence(input: string): number {
        if (!input) return 0;

        const hexPattern = /=[0-9A-Fa-f]{2}/g;
        const matches = input.match(hexPattern) || [];

        if (matches.length === 0) return 0;

        const ratio = matches.length / (input.length / 3);

        if (ratio > 0.2) return 0.9;
        if (ratio > 0.05) return 0.8;
        return 0.6;
    }

    decode(input: string): string | null {
        const unfolded = input.replace(/=\r?\n/g, '');
        const result = unfolded.replace(/(?:=[0-9a-f]{2})+/gi, (run) => {
            const escapes = run.slice(1).split('=');
            const bytes = Uint8Array.from(escapes, (hex) => Number.parseInt(hex, 16));
            return bytesToUtf8(bytes);
        });
        return result === input ? null : result;
    }

    explain(): string {
        return 'Decoded Quoted-Printable encoding, which converts =XX hex escape sequences (common in email/MIME) to their character equivalents.';
    }
}
