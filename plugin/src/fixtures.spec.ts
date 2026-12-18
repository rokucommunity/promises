import { expect } from 'chai';
import * as fs from 'fs';
import * as path from 'path';
import { Program } from 'brighterscript';
import promisesPlugin = require('./index');

// eslint-disable-next-line @typescript-eslint/no-var-requires
const { RooibosPlugin } = require('rooibos-roku');

const fixturesDir = path.resolve(__dirname, '../fixtures');
const pluginCodes: string[] = Object.values(promisesPlugin.DiagnosticCode);

/** Every file under `dir`, as paths relative to it. */
function listFiles(dir: string): string[] {
    return fs.readdirSync(dir, { recursive: true } as any)
        .map(String)
        .filter(file => fs.statSync(path.join(dir, file)).isFile());
}

/** Collects `'@expect CODE` markers; each applies to the line directly below it. Returns `<line>:<code>` (0-based line). */
function readExpectations(source: string): string[] {
    const expected: string[] = [];
    source.split(/\r?\n/).forEach((line, index) => {
        const code = /^\s*'@expect (promises-[a-z-]+)\s*$/.exec(line)?.[1];
        if (code) {
            expected.push(`${index + 1}:${code}`);
        }
    });
    return expected.sort();
}

/**
 * Loads a fixture project into a real BrighterScript program together with the Rooibos plugin (the same way
 * a Rooibos project compiles) and returns what our plugin reported, as `<line>:<code>`.
 */
function runFixture(name: string, spec: string): { actual: string[]; expected: string[] } {
    const rootDir = path.join(fixturesDir, name);
    const program = new Program({ rootDir: rootDir });
    program.plugins.add(new RooibosPlugin());
    program.plugins.add(promisesPlugin());
    for (const file of listFiles(rootDir)) {
        program.setFile(file, fs.readFileSync(path.join(rootDir, file), 'utf8'));
    }
    program.validate();
    const actual = program.getDiagnostics()
        .filter(d => pluginCodes.includes(d.code as string))
        .map(d => `${d.range.start.line}:${d.code}`)
        .sort();
    program.dispose();
    return { actual: actual, expected: readExpectations(fs.readFileSync(path.join(rootDir, spec), 'utf8')) };
}

describe('plugin against real Rooibos spec projects', function() {
    //loading the Rooibos plugin and framework takes a moment
    this.timeout(30_000);

    for (const [fixture, description] of [
        ['library-style', 'calls through the `promises` namespace (how this repo\'s own tests use it)'],
        ['rooibos-alias', 'calls through the ropm alias `rooibos_promises` (how Rooibos uses it: `rooibos.promises.*`)']
    ]) {
        it(`flags every marked mistake and nothing else: ${description}`, () => {
            const { actual, expected } = runFixture(fixture, 'source/Promises.spec.bs');
            //guard against the markers silently disappearing, which would make this test pass trivially
            expect(expected).to.have.lengthOf(11);
            expect(actual).to.deep.equal(expected);
        });
    }
});
