import { expect } from 'chai';
import * as path from 'path';
import { type Program, ProgramBuilder, util } from 'brighterscript';
import promisesPlugin = require('./index');

// eslint-disable-next-line @typescript-eslint/no-var-requires
const { RooibosPlugin } = require('rooibos-roku');

const rootDir = path.resolve(__dirname, '../../.tmp/rootDir');
const pluginCodes: string[] = Object.values(promisesPlugin.DiagnosticCode);
const { missingContextParam, missingValueParam, unexpectedParam, missingToPromise } = promisesPlugin.diagnosticMessages;

/**
 * Removes the leading newline and the indentation shared by every line, so a test's source can be indented with the test
 * but still start at line 0, column 0
 */
function trim(strings: TemplateStringsArray, ...values: any[]) {
    const text = strings.reduce((result, part, i) => result + part + (i < values.length ? values[i] : ''), '');
    const lines = text.replace(/^\r?\n/, '').replace(/\r?\n[ \t]*$/, '').split(/\r?\n/);
    const indent = Math.min(...lines.filter(line => line.trim()).map(line => /^[ \t]*/.exec(line)![0].length));
    return lines.map(line => line.slice(indent)).join('\n');
}

describe('plugin in a Rooibos project', function() {
    //loading the Rooibos plugin and framework takes a moment
    this.timeout(30_000);

    let program: Program;
    let rooibos: any;

    beforeEach(() => {
        //create the program the way `bsc` does for a Rooibos project. Rooibos sets itself up in `beforeProgramCreate` and adds
        //its framework in `afterProgramCreate`, so it does nothing at all in a program created without a builder
        const builder = new ProgramBuilder();
        builder.options = util.normalizeAndResolveConfig({ rootDir: rootDir });
        rooibos = new RooibosPlugin();
        builder.plugins.add(rooibos);
        builder.plugins.add(promisesPlugin());
        builder.plugins.emit('beforeProgramCreate', builder);
        program = (builder as any).createProgram();
    });

    afterEach(() => {
        program.dispose();
    });

    /**
     * Validates the program and returns what this plugin reported, in the order they appear in the file.
     * Also makes sure Rooibos found the test suite and had no problems with it, so the test really ran against a working Rooibos spec
     */
    function getPluginDiagnostics() {
        program.validate();
        const diagnostics = program.getDiagnostics();
        expect(
            diagnostics.filter(diagnostic => String(diagnostic.code).startsWith('RBS')).map(diagnostic => diagnostic.message),
            'Rooibos errors'
        ).to.eql([]);
        expect(rooibos.session.sessionInfo.testSuites.size, 'test suites Rooibos found').to.equal(1);
        return diagnostics
            .filter(diagnostic => pluginCodes.includes(diagnostic.code as string))
            .map(diagnostic => ({ code: diagnostic.code, message: diagnostic.message, range: diagnostic.range }))
            .sort((a, b) => a.range.start.line - b.range.start.line || a.range.start.character - b.range.start.character);
    }

    describe('through the `promises` namespace', () => {
        it('flags a context passed to a callback with no parameter for it', () => {
            program.setFile('source/Promises.spec.bs', trim`
                @suite("promises")
                class PromisesSpec extends rooibos.BaseTestSuite
                    @describe("context")
                    @it("passes a context")
                    function _()
                        context = { count: 0 }
                        promises.onThen(promises.resolve(1), sub(value) end sub, context)
                        promises.onCatch(promises.reject("x"), sub(error)
                        end sub, context)
                        promises.onFinally(promises.resolve(1), sub() end sub, context)
                        promises.chain(promises.resolve(1), context).then(sub(value) end sub)
                        promises.chain(promises.resolve(1), context).finally(sub() end sub)
                    end function
                end class
            `);
            expect(getPluginDiagnostics()).to.eql([{
                ...missingContextParam('promises.onThen', 'context'),
                range: util.createRange(6, 45, 6, 63)
            }, {
                ...missingContextParam('promises.onCatch', 'context'),
                range: util.createRange(7, 47, 8, 15)
            }, {
                ...missingContextParam('promises.onFinally', 'context'),
                range: util.createRange(9, 48, 9, 61)
            }, {
                ...missingContextParam('.then', 'context'),
                range: util.createRange(10, 58, 10, 76)
            }, {
                ...missingContextParam('.finally', 'context'),
                range: util.createRange(11, 61, 11, 74)
            }]);
        });

        it('flags callbacks that ask for a context nobody passes', () => {
            program.setFile('source/Promises.spec.bs', trim`
                @suite("promises")
                class PromisesSpec extends rooibos.BaseTestSuite
                    @describe("context")
                    @it("passes no context")
                    function _()
                        promises.onThen(promises.resolve(1), sub(value, extra) end sub)
                        promises.onFinally(promises.resolve(1), sub(extra) end sub)
                        promises.chain(promises.resolve(1)).catch(sub(error, extra) end sub)
                    end function
                end class
            `);
            expect(getPluginDiagnostics()).to.eql([{
                ...unexpectedParam('promises.onThen'),
                range: util.createRange(5, 45, 5, 70)
            }, {
                ...unexpectedParam('promises.onFinally'),
                range: util.createRange(6, 48, 6, 66)
            }, {
                ...unexpectedParam('.catch'),
                range: util.createRange(7, 50, 7, 75)
            }]);
        });

        it('flags .then and .catch callbacks with no parameters', () => {
            program.setFile('source/Promises.spec.bs', trim`
                @suite("promises")
                class PromisesSpec extends rooibos.BaseTestSuite
                    @describe("callbacks")
                    @it("ignores the value")
                    function _()
                        promises.onThen(promises.resolve(1), sub() end sub)
                        promises.chain(promises.resolve(1)).catch(sub() end sub)
                    end function
                end class
            `);
            expect(getPluginDiagnostics()).to.eql([{
                ...missingValueParam('promises.onThen', 'value'),
                range: util.createRange(5, 45, 5, 58)
            }, {
                ...missingValueParam('.catch', 'error'),
                range: util.createRange(6, 50, 6, 63)
            }]);
        });

        it('flags a chain returned without .toPromise()', () => {
            program.setFile('source/Promises.spec.bs', trim`
                @suite("promises")
                class PromisesSpec extends rooibos.BaseTestSuite
                    @describe("chains")
                    @it("returns a chain")
                    function _()
                        return m.load()
                    end function

                    function load() as object
                        return promises.chain(promises.resolve(1)).then(sub(value) end sub)
                    end function
                end class
            `);
            expect(getPluginDiagnostics()).to.eql([{
                ...missingToPromise(),
                range: util.createRange(9, 8, 9, 75)
            }]);
        });

        it('does not flag correct usage', () => {
            program.setFile('source/Promises.spec.bs', trim`
                @suite("promises")
                class PromisesSpec extends rooibos.BaseTestSuite
                    @describe("promises")
                    @it("uses promises correctly")
                    function _()
                        context = { count: 0 }
                        promises.onThen(promises.resolve(1), sub(value, context) end sub, context)
                        promises.onThen(promises.resolve(1), sub(value) end sub)
                        promises.onCatch(promises.reject("x"), sub(error, context) end sub, context)
                        promises.onFinally(promises.resolve(1), sub(context) end sub, context)
                        promises.onFinally(promises.resolve(1), sub() end sub)
                        promises.chain(promises.resolve(1), context).then(sub(value, context) end sub).finally(sub(context) end sub).toPromise()
                        promises.chain(promises.resolve(1)).then(sub(value) end sub).catch(sub(error) end sub).finally(sub() end sub).toPromise()
                        callback = sub(value)
                        end sub
                        promises.onThen(promises.resolve(1), callback, context)
                        promises.onThen(promises.resolve(1), sub(value) end sub, invalid)
                    end function

                    function load() as object
                        return promises.chain(promises.resolve(1)).then(sub(value) end sub).toPromise()
                    end function
                end class
            `);
            expect(getPluginDiagnostics()).to.eql([]);
        });
    });

    //Rooibos installs this library with ropm under the alias `rooibos_promises`, so its calls look like `rooibos.promises.onThen()`
    describe('through the `rooibos_promises` ropm alias', () => {
        beforeEach(() => {
            //the plugin learns the alias from where ropm installed the library, so the file's contents don't matter
            program.setFile('source/roku_modules/rooibos_promises/promises.brs', '');
        });

        it('flags mistakes', () => {
            program.setFile('source/Promises.spec.bs', trim`
                @suite("rooibos_promises")
                class PromisesSpec extends rooibos.BaseTestSuite
                    @describe("promises")
                    @it("makes mistakes")
                    function _()
                        context = { count: 0 }
                        rooibos.promises.onThen(rooibos.promises.resolve(1), sub(value) end sub, context)
                        rooibos.promises.onFinally(rooibos.promises.resolve(1), sub(extra) end sub)
                        rooibos.promises.chain(rooibos.promises.resolve(1)).catch(sub() end sub)
                        rooibos.promises.chain(rooibos.promises.resolve(1), context).then(sub(value) end sub)
                    end function

                    function load() as object
                        return rooibos.promises.chain(rooibos.promises.resolve(1)).then(sub(value) end sub)
                    end function
                end class
            `);
            expect(getPluginDiagnostics()).to.eql([{
                ...missingContextParam('rooibos.promises.onThen', 'context'),
                range: util.createRange(6, 61, 6, 79)
            }, {
                ...unexpectedParam('rooibos.promises.onFinally'),
                range: util.createRange(7, 64, 7, 82)
            }, {
                ...missingValueParam('.catch', 'error'),
                range: util.createRange(8, 66, 8, 79)
            }, {
                ...missingContextParam('.then', 'context'),
                range: util.createRange(9, 74, 9, 92)
            }, {
                ...missingToPromise(),
                range: util.createRange(13, 8, 13, 91)
            }]);
        });

        it('does not flag correct usage', () => {
            program.setFile('source/Promises.spec.bs', trim`
                @suite("rooibos_promises")
                class PromisesSpec extends rooibos.BaseTestSuite
                    @describe("promises")
                    @it("uses promises correctly")
                    function _()
                        context = { count: 0 }
                        rooibos.promises.onThen(rooibos.promises.resolve(1), sub(value, context) end sub, context)
                        rooibos.promises.onCatch(rooibos.promises.reject("x"), sub(error) end sub)
                        rooibos.promises.onFinally(rooibos.promises.resolve(1), sub() end sub)
                        rooibos.promises.chain(rooibos.promises.resolve(1), context).then(sub(value, context) end sub).toPromise()
                    end function

                    function load() as object
                        return rooibos.promises.chain(rooibos.promises.resolve(1)).then(sub(value) end sub).toPromise()
                    end function
                end class
            `);
            expect(getPluginDiagnostics()).to.eql([]);
        });
    });
});
