import { readFileSync } from 'node:fs';
import { decodePipeline, registerDecoders } from '../src/index.js';

interface Case {
    category: string;
    input: string;
    expect?: string | null;
    layers?: string[];
    note?: string;
}

type Outcome = 'pass' | 'wrong' | 'missed';

const cases: Case[] = JSON.parse(readFileSync(new URL('./cases.json', import.meta.url), 'utf8'));

registerDecoders();

const stripShift = (text: string): string => text.replace(/^\[Shift: \d+\] /, '');

const results = cases.map((c) => {
    const result = decodePipeline.decode(c.input);
    const layers = result.steps.map((step) => step.decoderName);
    const output = stripShift(result.finalOutput);

    let outcome: Outcome = 'pass';
    if (c.expect === null) {
        if (layers.length > 0) outcome = 'wrong';
    } else if (layers.length === 0) {
        outcome = 'missed';
    } else if (
        (c.expect !== undefined && output !== c.expect) ||
        (c.layers !== undefined && layers.join('>') !== c.layers.join('>'))
    ) {
        outcome = 'wrong';
    }

    return { c, outcome, layers, output };
});

const passed = results.filter((r) => r.outcome === 'pass').length;
const wrong = results.filter((r) => r.outcome === 'wrong').length;
const missed = results.filter((r) => r.outcome === 'missed').length;
const pct = ((passed / results.length) * 100).toFixed(1);

console.log(`\nRasbur benchmark: ${passed}/${results.length} correct (${pct}%)`);
console.log(`wrong decodes: ${wrong}   missed: ${missed}\n`);

const categories = [...new Set(cases.map((c) => c.category))];
for (const category of categories) {
    const inCategory = results.filter((r) => r.c.category === category);
    const ok = inCategory.filter((r) => r.outcome === 'pass').length;
    console.log(`  ${category.padEnd(10)} ${ok}/${inCategory.length}`);
}

const failures = results.filter((r) => r.outcome !== 'pass');
if (failures.length > 0) console.log('');

for (const { c, outcome, layers, output } of failures) {
    const expected =
        c.expect === null
            ? 'nothing'
            : [c.layers?.join(' > '), c.expect !== undefined ? JSON.stringify(c.expect) : '']
                  .filter(Boolean)
                  .join(' -> ');
    const got =
        layers.length === 0
            ? 'nothing'
            : `${layers.join(' > ')} -> ${JSON.stringify(output.slice(0, 60))}`;

    console.log(`${outcome.toUpperCase()} [${c.category}] ${c.input.slice(0, 70)}`);
    if (c.note) console.log(`  note:     ${c.note}`);
    console.log(`  expected: ${expected}`);
    console.log(`  got:      ${got}\n`);
}
