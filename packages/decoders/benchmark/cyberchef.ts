import { registerHooks } from 'node:module';

interface MagicOption {
    recipe: { op: string; args: unknown[] }[];
}

interface Dish {
    value: MagicOption[];
    toString(): string;
}

interface ChefApi {
    magic(input: string, args: unknown[]): Promise<Dish>;
    bake(input: string, recipe: MagicOption['recipe']): Promise<Dish>;
}

export const MAGIC_ARGS = [3, false, false, ''];

registerHooks({
    resolve(specifier, context, next) {
        if (specifier === 'terser') {
            return { url: 'data:text/javascript,export const minify=null', shortCircuit: true };
        }
        try {
            return next(specifier, context);
        } catch (err) {
            if (specifier.startsWith('.') && context.parentURL?.includes('/crypto-api/')) {
                return next(`${specifier}.mjs`, context);
            }
            throw err;
        }
    },
});

const loadChef = async (): Promise<ChefApi> => {
    try {
        const mod = await import('cyberchef');
        return (mod.default ?? mod) as ChefApi;
    } catch {
        console.error(
            'CyberChef is not installed. Run: npm i --no-save --ignore-scripts cyberchef -w @rasbur/decoders'
        );
        process.exit(1);
    }
};

export interface MagicResult {
    recipe: string[];
    output: string | null;
}

export const runMagic = async (inputs: string[]): Promise<MagicResult[]> => {
    const chef = await loadChef();
    const results: MagicResult[] = [];
    const write = process.stderr.write;
    process.stderr.write = () => true;
    try {
        for (const input of inputs) {
            try {
                const top = (await chef.magic(input, MAGIC_ARGS)).value[0];
                if (!top || top.recipe.length === 0) {
                    results.push({ recipe: [], output: null });
                    continue;
                }
                const output = (await chef.bake(input, top.recipe)).toString();
                results.push({ recipe: top.recipe.map((step) => step.op), output });
            } catch (err) {
                results.push({ recipe: ['error'], output: `error: ${(err as Error).message}` });
            }
        }
    } finally {
        process.stderr.write = write;
    }
    return results;
};
