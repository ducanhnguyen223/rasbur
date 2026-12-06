import { describe, it, expect, beforeAll, vi } from 'vitest';
import {
    Base64Decoder,
    HexDecoder,
    HashIdentifier,
    BinaryDecoder,
    OctalDecoder,
    UrlDecoder,
    ROT13Decoder,
    ROT47Decoder,
    QuotedPrintableDecoder,
    CaesarCipherDecoder,
    decodeRegistry,
    DecodePipeline,
    DecodeRegistry,
    registerDecoders,
    decodePipeline,
    plaintextScore,
} from './index.js';
import { decodeBase64, bytesToUtf8, decodeBase64Text } from './utils/base64.js';

describe('QuotedPrintableDecoder', () => {
    it('decodes UTF-8 byte runs across soft line breaks', () => {
        const decoder = new QuotedPrintableDecoder();
        expect(decoder.decode('caf=C3=\r\n=A9 =F0=9F=98=80')).toBe('café 😀');
        expect(decoder.decode('á =3D')).toBe('á =');
        expect(decoder.decode('plain')).toBeNull();
    });
});

describe('Base64Decoder', () => {
    const d = new Base64Decoder();

    it('decodes a padded Base64 string', () => {
        expect(d.decode('SGVsbG8gV29ybGQ=')).toBe('Hello World');
    });

    it('scores padded input highly', () => {
        expect(d.confidence('SGVsbG8gV29ybGQ=')).toBeGreaterThanOrEqual(0.9);
    });

    it('decodes unpadded Base64url input', () => {
        expect(d.confidence('eyJzdWIiOiIxMjM0NTY3ODkwIn0')).toBeGreaterThan(0);
        expect(d.decode('eyJzdWIiOiIxMjM0NTY3ODkwIn0')).toBe('{"sub":"1234567890"}');
    });

    it('returns 0 confidence for empty or non-Base64 input', () => {
        expect(d.confidence('')).toBe(0);
        expect(d.confidence('abc')).toBe(0); // length not divisible by 4
        expect(d.confidence('abcde')).toBe(0); // impossible Base64 length
    });
});

describe('HexDecoder', () => {
    const d = new HexDecoder();

    it('decodes hex to text', () => {
        expect(d.decode('48656c6c6f')).toBe('Hello');
    });

    it('scores 0x-prefixed input highest', () => {
        expect(d.confidence('0x48656c6c6f')).toBe(0.95);
    });

    it('rejects odd-length hex', () => {
        expect(d.confidence('abc')).toBe(0);
    });
});

describe('BinaryDecoder', () => {
    const d = new BinaryDecoder();

    it('decodes space-separated binary octets', () => {
        expect(d.decode('01001000 01101001')).toBe('Hi');
    });

    it('scores clean octet groups highly', () => {
        expect(d.confidence('01001000 01101001')).toBe(0.95);
    });

    it('returns 0 for non-binary input', () => {
        expect(d.confidence('hello')).toBe(0);
    });
});

describe('OctalDecoder', () => {
    const d = new OctalDecoder();
    const encoded = '110 145 154 154 157 040 127 157 162 154 144';

    it('decodes space-separated octal ASCII bytes', () => {
        expect(d.decode(encoded)).toBe('Hello World');
    });

    it('recognizes octal byte groups', () => {
        expect(d.confidence(encoded)).toBeGreaterThan(0);
    });

    it('rejects values outside printable ASCII bytes', () => {
        expect(d.confidence('400 400')).toBe(0);
        expect(d.decode('400 400')).toBeNull();
    });
});

describe('UrlDecoder', () => {
    const d = new UrlDecoder();

    it('decodes percent-encoded text', () => {
        expect(d.decode('Hello%20World')).toBe('Hello World');
    });

    it('returns null when nothing changes', () => {
        expect(d.decode('plain-text')).toBeNull();
    });

    it('returns 0 confidence without percent sequences', () => {
        expect(d.confidence('plain text')).toBe(0);
    });
});

describe('ROT13Decoder', () => {
    const d = new ROT13Decoder();

    it('decodes a ROT13 string back to plaintext', () => {
        expect(d.decode('Uryyb')).toBe('Hello');
    });

    it('returns null when there are no letters to rotate', () => {
        expect(d.decode('12345')).toBeNull();
    });
});

describe('ROT47Decoder', () => {
    const d = new ROT47Decoder();

    it('decodes the reported printable-ASCII sample', () => {
        const encoded = 'w6==@ (@C=5[ E9:D :D 2 E6DE';

        expect(d.decode(encoded)).toBe('Hello World, this is a test');
        expect(d.confidence(encoded)).toBeGreaterThan(0);
    });

    it('does not claim plain English as ROT47', () => {
        expect(d.confidence('Hello World, this is a test')).toBe(0);
    });

    it('does not claim hexadecimal input as ROT47', () => {
        expect(d.confidence('48656c6c6f20526173627572')).toBe(0);
    });

    it('does not claim whitespace-separated decimal ASCII as ROT47', () => {
        expect(d.confidence('065 066 067')).toBe(0);
    });

    it.each(['dXNlcjpwYXNzQDEyMw%3D%3D', 'search=%D0%9C%D0%BE%D1%81%D0%BA%D0%B2%D0%B0'])(
        'does not claim percent-encoded URL data as ROT47: %s',
        (input) => {
            expect(d.confidence(input)).toBe(0);
        }
    );

    it('does not claim URL user-info as ROT47 after decoding a Base64 layer', () => {
        expect(d.confidence('user:pass@123')).toBe(0);
    });

    it.each(['P@ssw0rd!2024', 'sk-1234567890abcdef', 'ghp_abcdefghijklmnopqrstuvwxyz123456'])(
        'does not claim password or API-key-like input as ROT47: %s',
        (input) => {
            expect(d.confidence(input)).toBe(0);
        }
    );

    it('returns null for input outside printable ASCII', () => {
        expect(d.decode('encoded\ntext')).toBeNull();
    });
});

describe('decodeRegistry + registerDecoders', () => {
    beforeAll(() => registerDecoders());

    it('registers all 20 decoders (idempotently)', () => {
        registerDecoders(); // second call should be a no-op
        expect(decodeRegistry.getAll()).toHaveLength(20);
    });

    it('looks up a decoder by name', () => {
        expect(decodeRegistry.getByName('Base64')).toBeDefined();
        expect(decodeRegistry.getByName('ROT47')).toBeDefined();
        expect(decodeRegistry.getByName('Nonexistent')).toBeUndefined();
    });

    it('auto-detects and decodes the reported ROT47 sample', () => {
        const result = decodePipeline.decode('w6==@ (@C=5[ E9:D :D 2 E6DE');

        expect(result.steps[0]!.decoderName).toBe('ROT47');
        expect(result.finalOutput).toBe('Hello World, this is a test');
    });

    it('stops after decoding URL-encoded Base64 padding instead of applying ROT47 to credentials', () => {
        const result = decodePipeline.decode('dXNlcjpwYXNzQDEyMw%3D%3D');

        expect(result.steps.map((step) => step.decoderName)).toEqual(['URL', 'Base64']);
        expect(result.finalOutput).toBe('user:pass@123');
    });

    it('does not identify plain English text as ROT47', () => {
        const names = decodePipeline
            .identify('Hello World, this is a test')
            .matches.map((match) => match.name);

        expect(names).not.toContain('ROT47');
    });

    it('every decoder exposes a non-empty explanation', () => {
        for (const decoder of decodeRegistry.getAll()) {
            expect(decoder.explain().length).toBeGreaterThan(0);
        }
    });
});

describe('DecodePipeline', () => {
    beforeAll(() => registerDecoders());

    it('auto-detects and decodes a single layer', () => {
        const result = decodePipeline.decode('SGVsbG8gV29ybGQ=');
        expect(result.finalOutput).toBe('Hello World');
        expect(result.steps.length).toBeGreaterThanOrEqual(1);
        expect(result.steps[0]!.decoderName).toBe('Base64');
    });

    it.each([
        ['Japanese', '5pel5pys6Kqe44Gu44OG44Kt44K544OI44Gn44GZ', '日本語のテキストです'],
        ['Cyrillic', Buffer.from('Привет, мир!', 'utf8').toString('base64'), 'Привет, мир!'],
    ])('auto-detects Base64 containing %s text', (_script, input, expected) => {
        const result = decodePipeline.decode(input);

        expect(result.finalOutput).toBe(expected);
        expect(result.steps.map((step) => step.decoderName)).toEqual(['Base64']);
        expect(decodePipeline.identify(input).matches.map((match) => match.name)).toContain(
            'Base64'
        );
    });

    it.each([
        ['01001000 01101001', 'Hi'],
        ['0100100001100101011011000110110001101111', 'Hello'],
    ])('prefers readable binary over a hash-shaped bit string', (input, expected) => {
        const result = decodePipeline.decode(input);
        expect(result.steps[0]!.decoderName).toBe('Binary');
        expect(result.finalOutput).toBe(expected);
    });

    it('auto-detects octal bytes without treating decimal ASCII as octal', () => {
        const octal = decodePipeline.decode('110 145 154 154 157 040 127 157 162 154 144');
        expect(octal.steps[0]!.decoderName).toBe('Octal');
        expect(octal.finalOutput).toBe('Hello World');

        const decimal = decodePipeline.decode('065 066 067');
        expect(decimal.steps[0]!.decoderName).toBe('ASCII');
        expect(decimal.finalOutput).toBe('ABC');
    });

    it('does not classify a canonical UUID as MD5', () => {
        const decoder = new HashIdentifier();
        const uuid = '  550e8400-e29b-41d4-a716-446655440000  ';
        expect(decoder.confidence(uuid)).toBe(0);
        expect(decoder.decode(uuid)).toBeNull();
    });

    it('still identifies a conventional MD5 hash', () => {
        const result = decodePipeline.decode('5d41402abc4b2a76b9719d911017c592');
        expect(result.steps[0]!.decoderName).toBe('Hash');
        expect(result.finalOutput).toContain('MD5');
    });

    it('decodes hex of Base64 instead of identifying a 40-character hash', () => {
        const result = decodePipeline.decode('6332566a636d56304947316c63334e685a32553d');
        expect(result.steps[0]!.decoderName).toBe('Hex');
        expect(result.steps.map((step) => step.decoderName)).toEqual(['Hex', 'Base64']);
        expect(result.finalOutput).toBe('secret message');
    });

    it('names a 16-character hex string as a 64-bit hash, not CRC16', () => {
        const result = decodePipeline.decode('deadbeefcafebabe');
        expect(result.steps[0]!.decoderName).toBe('Hash');
        // 16 hex characters are 64 bits; CRC16 is only 4 hex characters.
        expect(result.finalOutput).toContain('CRC-64');
        expect(result.finalOutput).toContain('Bit Length: 64');
        expect(result.finalOutput).not.toContain('CRC16');
    });

    it('uses an isolated registry without changing the default registry', () => {
        const registry = new DecodeRegistry();
        registry.register(new HexDecoder());
        const pipeline = new DecodePipeline(registry);
        const base64 = 'SGVsbG8gV29ybGQ=';

        expect(pipeline.decode('48656c6c6f').finalOutput).toBe('Hello');
        expect(pipeline.decode(base64).finalOutput).toBe(base64);
        expect(pipeline.decode(base64, { forceDecoder: 'Base64' }).steps).toEqual([]);
        expect(pipeline.identify(base64).matches).toEqual([]);
        expect(decodePipeline.decode(base64).finalOutput).toBe('Hello World');
    });

    it('returns the original input when nothing decodes', () => {
        const result = decodePipeline.decode('');
        expect(result.steps).toHaveLength(0);
        expect(result.finalOutput).toBe('');
    });

    it('honors forceDecoder', () => {
        const result = decodePipeline.decode('48656c6c6f', { forceDecoder: 'Hex' });
        expect(result.steps[0]!.decoderName).toBe('Hex');
        expect(result.finalOutput).toBe('Hello');
    });

    it('identify ranks candidate decoders by confidence', () => {
        const result = decodePipeline.identify('SGVsbG8gV29ybGQ=');
        expect(result.matches.length).toBeGreaterThan(0);
        expect(result.matches[0]!.confidence).toBeGreaterThan(0);
        // sorted descending
        expect(result.matches[0]!.confidence).toBeGreaterThanOrEqual(
            result.matches[result.matches.length - 1]!.confidence
        );
    });

    it('does not identify Base64-shaped garbage as a confident match', () => {
        const result = decodePipeline.identify('AKIAIOSFODNN7EXAMPLE');
        expect(result.matches).toEqual([]);
    });

    it('does not decode Base64-shaped garbage', () => {
        const result = decodePipeline.decode('AKIAIOSFODNN7EXAMPLE');
        expect(result.steps).toEqual([]);
        expect(result.finalOutput).toBe('AKIAIOSFODNN7EXAMPLE');
    });

    it.each(['just some words', 'The quick brown fox', 'hello world'])(
        'leaves plain English untouched: %s',
        (text) => {
            expect(decodePipeline.decode(text).steps).toEqual([]);
            expect(decodePipeline.identify(text).matches).toEqual([]);
        }
    );
});

describe('HashIdentifier grouping', () => {
    const d = new HashIdentifier();

    it('rejects two unrelated whitespace-separated hex words', () => {
        expect(d.confidence('deadbeef cafebabe')).toBe(0);
        expect(d.decode('deadbeef cafebabe')).toBeNull();
    });

    it('keeps consistently grouped hash output recognizable', () => {
        const input = '5d41402a bc4b2a76 b9719d91 1017c592';
        expect(d.confidence(input)).toBeGreaterThan(0);
        expect(d.decode(input)).toContain('MD5');
    });

    it('leaves space-separated hex bytes to the Hex decoder', () => {
        const input = '48 65 6c 6c 6f 20 57 6f 72 6c 64 21 21 21 21 21';
        expect(d.confidence(input)).toBe(0);
        expect(d.decode(input)).toBeNull();

        registerDecoders();
        const result = decodePipeline.decode(input);
        expect(result.steps[0]?.decoderName).toBe('Hex');
        expect(result.finalOutput).toBe('Hello World!!!!!');
    });
});

describe('plaintextScore control characters', () => {
    it('rejects output containing a control character', () => {
        expect(plaintextScore('hello\u0010world')).toBe(0);
    });

    it('still accepts tabs and newlines', () => {
        expect(plaintextScore('line one\nline two\ttabbed')).toBeGreaterThan(0.5);
    });
});

describe('plaintextScore', () => {
    it('rates real text highly', () => {
        expect(plaintextScore('Hello World')).toBeGreaterThan(0.8);
    });

    it('rates JSON as acceptable structured output', () => {
        expect(plaintextScore('{"key":"value"}')).toBeGreaterThan(0.6);
    });

    it('rejects high-byte mojibake', () => {
        expect(plaintextScore('ÞÊÞ')).toBeLessThan(0.3);
    });

    it('rejects replacement-char garbage', () => {
        expect(plaintextScore('��-')).toBeLessThan(0.2);
    });

    it('rejects control characters', () => {
        expect(plaintextScore('i\x01\x02\x1d')).toBeLessThan(0.2);
    });

    it('returns 0 for empty input', () => {
        expect(plaintextScore('')).toBe(0);
    });
});

describe('base64 helper', () => {
    it('decodes padded and unpadded base64 to the same bytes', () => {
        expect([...decodeBase64('SGVsbG8gV29ybGQ=')]).toEqual([...Buffer.from('Hello World')]);
        expect([...decodeBase64('SGVsbG8gV29ybGQ')]).toEqual([...Buffer.from('Hello World')]);
    });

    it('decodes base64url characters', () => {
        expect([...decodeBase64('-_-_')]).toEqual([...Buffer.from('-_-_', 'base64')]);
        expect([...decodeBase64('a-g_')]).toEqual([...Buffer.from('a-g_', 'base64')]);
    });

    it('decodes JWT header and payload segments', () => {
        expect(decodeBase64Text('eyJhbGciOiJIUzI1NiJ9')).toBe('{"alg":"HS256"}');
        expect(decodeBase64Text('eyJzdWIiOiJyYXNidXIifQ')).toBe('{"sub":"rasbur"}');
    });

    it('skips invalid characters instead of throwing', () => {
        expect(decodeBase64Text('SGV!s!bG8=')).toBe('Hello');
        expect(decodeBase64('!!!')).toHaveLength(0);
    });

    it('handles missing padding of every remainder length', () => {
        expect([...decodeBase64('QQ')]).toEqual([...Buffer.from('QQ', 'base64')]);
        expect([...decodeBase64('QUJDR')]).toEqual([...Buffer.from('QUJDR', 'base64')]);
        expect([...decodeBase64('QUJDRE')]).toEqual([...Buffer.from('QUJDRE', 'base64')]);
        expect([...decodeBase64('QUJDREF')]).toEqual([...Buffer.from('QUJDREF', 'base64')]);
        expect([...decodeBase64('QUJDREFU')]).toEqual([...Buffer.from('QUJDREFU', 'base64')]);
        expect([...decodeBase64('QUJDREFUR')]).toEqual([...Buffer.from('QUJDREFUR', 'base64')]);
        expect([...decodeBase64('A')]).toEqual([]);
        expect(decodeBase64('')).toHaveLength(0);
    });

    it('stops decoding at the first padding character', () => {
        expect([...decodeBase64('QQ==QQ==')]).toEqual([65]);
    });

    it('converts bytes to utf-8 with replacement chars for invalid sequences', () => {
        expect(bytesToUtf8(Uint8Array.from([200]))).toBe('\uFFFD');
        expect(bytesToUtf8(Uint8Array.from([72, 255, 73]))).toBe('H\uFFFDI');
        expect(bytesToUtf8(Uint8Array.from([104, 105]))).toBe('hi');
    });

    it('keeps a utf-8 byte order mark in the output', () => {
        expect(bytesToUtf8(Uint8Array.from([0xef, 0xbb, 0xbf, 0x7a]))).toBe('\uFEFFz');
    });
});

describe('CaesarCipherDecoder', () => {
    const d = new CaesarCipherDecoder();

    it('decodes shifted English back to plaintext', () => {
        expect(d.decode('Khoor Zruog')).toContain('Hello World');
    });

    it('claims shifted English with confidence', () => {
        expect(d.confidence('Khoor Zruog')).toBeGreaterThanOrEqual(0.65);
    });

    it('analyses the same input once across confidence() and decode()', () => {
        const fresh = new CaesarCipherDecoder();
        const spy = vi.spyOn(
            fresh as unknown as { bestShift(input: string): unknown },
            'bestShift'
        );
        expect(fresh.confidence('Khoor Zruog')).toBeGreaterThanOrEqual(0.65);
        expect(fresh.decode('Khoor Zruog')).toContain('Hello World');
        expect(spy).toHaveBeenCalledTimes(1);
        spy.mockRestore();
    });

    it('leaves plain English alone', () => {
        expect(d.confidence('Hello World')).toBe(0);
        expect(d.decode('Hello World')).toBeNull();
    });

    it('rejects gibberish where no shift helps', () => {
        expect(d.confidence('qzkx vbnm jqzx')).toBe(0);
    });

    it('rejects Atbash text that shifts to common-letter soup (issue #20)', () => {
        // Every frequency gate passes here: shift 23 yields
        // "Pslli Aiflt, dpoe oe w dsed" with englishLikeness 1.0, so only the
        // onset check can tell that none of those are words.
        expect(d.confidence('Svool Dliow, gsrh rh z gvhg')).toBe(0);
        expect(d.decode('Svool Dliow, gsrh rh z gvhg')).toBeNull();
    });

    it.each([
        'my password is hidden in the garden',
        'why did they try to fly over the sky',
        'the flag for this ctf is hidden here',
    ])('still decodes real English shifted by 3: %s', (plain) => {
        const encoded = plain.replace(/[a-z]/g, (c) =>
            String.fromCharCode(((c.charCodeAt(0) - 97 + 3) % 26) + 97)
        );
        expect(d.decode(encoded)).toBe(`[Shift: 23] ${plain}`);
    });
});

describe('HexDecoder 0x handling', () => {
    const d = new HexDecoder();

    it('strips per-byte 0x prefixes', () => {
        expect(d.decode('0x48 0x65 0x6c 0x6c 0x6f')).toBe('Hello');
    });

    it('does not strip 0x from the middle of data', () => {
        // "ab0xcd" is not valid hex once 0x stays in place
        expect(d.confidence('ab0xcd')).toBe(0);
    });
});

describe('DecodePipeline robustness', () => {
    beforeAll(() => registerDecoders());

    it('leaves ordinary words alone instead of emitting garbage', () => {
        // each of these passes some decoder's input-shape check
        // ("test" looks like Base64, "decade"/"cafe" look like hex)
        for (const word of ['test', 'decade', 'cafe', 'added']) {
            const result = decodePipeline.decode(word);
            expect(result.steps).toHaveLength(0);
            expect(result.finalOutput).toBe(word);
        }
    });

    it('decodes a Base64 -> Hex layered payload', () => {
        const layered = Buffer.from('48656c6c6f20526173627572').toString('base64');
        const result = decodePipeline.decode(layered);
        expect(result.finalOutput).toBe('Hello Rasbur');
        expect(result.steps.map((s) => s.decoderName)).toEqual(['Base64', 'Hex']);
    });

    it('decodes deeply nested Base64 within maxDepth', () => {
        let nested = 'Hello World';
        for (let i = 0; i < 4; i++) {
            nested = Buffer.from(nested).toString('base64');
        }
        const result = decodePipeline.decode(nested);
        expect(result.finalOutput).toBe('Hello World');
        expect(result.steps).toHaveLength(4);
    });

    it('respects the maxDepth option', () => {
        let nested = 'Hello World';
        for (let i = 0; i < 4; i++) {
            nested = Buffer.from(nested).toString('base64');
        }
        const result = decodePipeline.decode(nested, { maxDepth: 2 });
        expect(result.steps).toHaveLength(2);
    });

    it('reports quality-weighted confidence per step', () => {
        const result = decodePipeline.decode('SGVsbG8gV29ybGQ=');
        expect(result.steps[0]!.confidence).toBeGreaterThan(0.7);
        expect(result.steps[0]!.confidence).toBeLessThanOrEqual(1);
    });
});
