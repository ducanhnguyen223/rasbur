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

if (process.argv.includes('--cyberchef') || process.env.npm_config_cyberchef === 'true') {
    const { runMagic, MAGIC_ARGS } = await import('./cyberchef.js');
    const comparable = results.filter((r) => r.c.expect !== undefined);
    const magic = await runMagic(comparable.map((r) => r.c.input));

    const rows = comparable.map((r, i) => {
        const expect = r.c.expect ?? null;
        const rasbur = r.layers.length === 0 ? null : r.output;
        const chef = magic[i].output;
        return { r, expect, rasbur, chef, recipe: magic[i].recipe };
    });

    const score = (pick: (row: (typeof rows)[number]) => boolean, subset = rows): string => {
        const ok = subset.filter(pick).length;
        const pct = subset.length ? ((ok / subset.length) * 100).toFixed(1) : '0.0';
        return `${ok}/${subset.length} (${pct}%)`;
    };
    const rasburOk = (row: (typeof rows)[number]) => row.rasbur === row.expect;
    const chefOk = (row: (typeof rows)[number]) => row.chef === row.expect;
    const show = (text: string | null) =>
        text === null ? 'nothing' : JSON.stringify(text.slice(0, 60));

    console.log(`CyberChef Magic comparison (args ${JSON.stringify(MAGIC_ARGS)})`);
    console.log(
        `comparable: ${rows.length}/${results.length} cases, ${results.length - rows.length} layers-only n/a\n`
    );
    console.log(`  Rasbur     ${score(rasburOk)}`);
    console.log(`  CyberChef  ${score(chefOk)}`);
    console.log(
        `  both right ${rows.filter((x) => rasburOk(x) && chefOk(x)).length}   only Rasbur ${
            rows.filter((x) => rasburOk(x) && !chefOk(x)).length
        }   only CyberChef ${rows.filter((x) => !rasburOk(x) && chefOk(x)).length}   both wrong ${
            rows.filter((x) => !rasburOk(x) && !chefOk(x)).length
        }\n`
    );

    for (const category of categories) {
        const subset = rows.filter((x) => x.r.c.category === category);
        const cells = subset.length
            ? `rasbur ${score(rasburOk, subset).padEnd(16)} cyberchef ${score(chefOk, subset)}`
            : 'n/a';
        console.log(`  ${category.padEnd(10)} ${cells}`);
    }

    const disagreements = rows.filter((x) => x.rasbur !== x.chef);
    console.log(`\nDisagreements: ${disagreements.length}\n`);
    for (const { r, expect, rasbur, chef, recipe } of disagreements) {
        const winner = rasbur === expect ? 'rasbur' : chef === expect ? 'cyberchef' : 'neither';
        console.log(`[${r.c.category}] ${r.c.input.slice(0, 70)}   (${winner})`);
        console.log(`  expected:  ${show(expect)}`);
        console.log(
            `  rasbur:    ${r.layers.length ? `${r.layers.join(' > ')} -> ` : ''}${show(rasbur)}`
        );
        console.log(
            `  cyberchef: ${recipe.length ? `${recipe.join(' > ')} -> ` : ''}${show(chef)}\n`
        );
    }
}

const min = Number(process.env.BENCHMARK_MIN ?? Number.NaN);
if (Number.isFinite(min) && passed < min) {
    console.log(`Benchmark below minimum: ${passed} < ${min}`);
    process.exit(1);
}
