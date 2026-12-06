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

const flag = (name: string): boolean =>
    process.argv.includes(`--${name}`) || process.env[`npm_config_${name}`] === 'true';
const full = flag('full');

const passed = results.filter((r) => r.outcome === 'pass').length;
const wrong = results.filter((r) => r.outcome === 'wrong').length;
const missed = results.filter((r) => r.outcome === 'missed').length;
const percent = (ok: number, total: number): string =>
    total ? `${((ok / total) * 100).toFixed(1)}%` : '0.0%';

console.log(
    `\nRasbur benchmark: ${passed}/${results.length} correct (${percent(passed, results.length)})`
);
console.log(`wrong decodes: ${wrong}   missed: ${missed}\n`);

const categories = [...new Set(cases.map((c) => c.category))];

const printFailures = (): void => {
    for (const { c, outcome, layers, output } of results.filter((r) => r.outcome !== 'pass')) {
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
};

if (!flag('cyberchef')) {
    for (const category of categories) {
        const inCategory = results.filter((r) => r.c.category === category);
        const ok = inCategory.filter((r) => r.outcome === 'pass').length;
        console.log(`  ${category.padEnd(10)} ${ok}/${inCategory.length}`);
    }
    console.log('');
    if (full) printFailures();
} else {
    const { runMagic, MAGIC_ARGS } = await import('./cyberchef.js');
    const comparable = results.filter((r) => r.c.expect !== undefined);
    const magic = await runMagic(comparable.map((r) => r.c.input));

    const rows = comparable.map((r, i) => ({
        r,
        expect: r.c.expect ?? null,
        rasbur: r.layers.length === 0 ? null : r.output,
        chef: magic[i].output,
        recipe: magic[i].recipe,
    }));
    type Row = (typeof rows)[number];

    const rasburOk = (row: Row) => row.rasbur === row.expect;
    const chefOk = (row: Row) => row.chef === row.expect;
    const rasburFalse = (row: Row) => row.rasbur !== null && row.rasbur !== row.expect;
    const chefFalse = (row: Row) => row.chef !== null && row.chef !== row.expect;

    const cell = (subset: Row[], pick: (row: Row) => boolean): string => {
        const ok = subset.filter(pick).length;
        return `${`${ok}/${subset.length}`.padStart(7)} ${percent(ok, subset.length).padStart(6)}`;
    };
    const line = (label: string, subset: Row[]): string =>
        subset.length
            ? `  ${label.padEnd(14)}${cell(subset, rasburOk)}    ${cell(subset, chefOk)}`
            : `  ${label.padEnd(14)}${'n/a'.padStart(7)}           ${'n/a'.padStart(7)}`;

    console.log(
        `Rasbur vs CyberChef Magic on ${rows.length} comparable cases (Magic args ${JSON.stringify(MAGIC_ARGS)})\n`
    );
    console.log(`  ${''.padEnd(14)}${'Rasbur'.padStart(14)}    ${'CyberChef'.padStart(14)}`);
    console.log(line('overall', rows));
    for (const category of categories) {
        console.log(
            line(
                category,
                rows.filter((x) => x.r.c.category === category)
            )
        );
    }
    console.log(
        `  ${'wrong decodes'.padEnd(14)}${String(rows.filter(rasburFalse).length).padStart(7)}           ${String(rows.filter(chefFalse).length).padStart(7)}\n`
    );

    if (full) {
        printFailures();
        const show = (text: string | null) =>
            text === null ? 'nothing' : JSON.stringify(text.slice(0, 60));
        const disagreements = rows.filter((x) => x.rasbur !== x.chef);
        console.log(`Disagreements with CyberChef: ${disagreements.length}\n`);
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
}

const min = Number(process.env.BENCHMARK_MIN ?? Number.NaN);
if (Number.isFinite(min) && passed < min) {
    console.log(`Benchmark below minimum: ${passed} < ${min}`);
    process.exit(1);
}
