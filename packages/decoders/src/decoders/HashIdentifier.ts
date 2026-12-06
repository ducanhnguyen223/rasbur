import { Decoder } from '../base/Decoder.js';

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

const HASH_TYPES: Record<number, string> = {
    8: 'CRC32',
    16: 'CRC-64 / half MD5',
    32: 'MD5',
    40: 'SHA-1 / RIPEMD-160',
    56: 'SHA-224 / SHA-512/224',
    64: 'SHA-256 / SHA-512/256',
    96: 'SHA-384',
    128: 'SHA-512',
};

function normalizeHashInput(input: string): string | null {
    const groups = input.trim().split(/\s+/);
    if (groups.length > 1) {
        const groupLength = groups[0]?.length;
        // Fewer than four groups are too ambiguous to distinguish a wrapped hash from unrelated hex words.
        if (
            groups.length < 4 ||
            groupLength === 2 ||
            groups.some((group) => group.length !== groupLength)
        ) {
            return null;
        }
    }

    const cleanInput = input.replace(/[\s\-:]/g, '');
    return /^[a-fA-F0-9]+$/.test(cleanInput) ? cleanInput : null;
}

export class HashIdentifier extends Decoder {
    readonly name = 'Hash';

    confidence(input: string): number {
        if (!input || UUID.test(input.trim())) return 0;

        const cleanInput = normalizeHashInput(input);
        if (!cleanInput) return 0;

        const len = cleanInput.length;

        if (HASH_TYPES[len]) {
            const bitString = input.replace(/[\s,]/g, '');
            if (/^[01]+$/.test(bitString) && bitString.length % 8 === 0) {
                // Byte-aligned bits are ambiguous with hexadecimal hashes.
                // Keep hash identification possible, but let a readable
                // Binary decode win during automatic selection.
                return 0.35;
            }

            // A real digest is random bytes, so hex that decodes to printable
            // ASCII is almost certainly wrapped text, such as hex of Base64.
            // Let the Hex decoder claim it instead.
            if (this.isPrintableHex(cleanInput)) return 0.3;

            if (len === 32 || len === 64) return 0.95;
            return 0.9;
        }

        return 0;
    }

    private isPrintableHex(hex: string): boolean {
        for (let i = 0; i < hex.length; i += 2) {
            const byte = parseInt(hex.substring(i, i + 2), 16);
            if (byte < 0x20 || byte > 0x7e) return false;
        }
        return true;
    }

    decode(input: string): string | null {
        if (UUID.test(input.trim())) return null;

        try {
            const cleanInput = normalizeHashInput(input);
            if (!cleanInput) return null;
            const len = cleanInput.length;

            const hashType = HASH_TYPES[len];

            if (!hashType) return null;

            const bits = len * 4;

            return `Identified Hash:\nAlgorithm: ${hashType}\nBit Length: ${bits}\nHex Length: ${len} characters\n\nNote: Hashes are one-way. Decoding shows the identified algorithm, not the original input.`;
        } catch {
            return null;
        }
    }

    explain(): string {
        return 'Identified a hash by length: CRC32 (8), CRC-64 / half MD5 (16), MD5 (32), SHA-1 (40), SHA-224 (56), SHA-256 (64), SHA-384 (96), SHA-512 (128 hex chars).';
    }
}
