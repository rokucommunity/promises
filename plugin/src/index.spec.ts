import { expect } from 'chai';
import { type BsDiagnostic, type CodeAction, DiagnosticSeverity, Program } from 'brighterscript';
import promisesPlugin = require('./index');

const DIAG_CODE = promisesPlugin.MISSING_CONTEXT_PARAM_CODE;

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

/** Wraps a snippet in a sub so it's valid BrightScript. */
function inSub(snippet: string): string {
    return `
        sub test()
            promise = invalid
            myContext = {}
            ${snippet}
        end sub
    `;
}

// ─────────────────────────────────────────────────────────────────────────────
// Suite
// ─────────────────────────────────────────────────────────────────────────────

describe('roku-promises-plugin', () => {
    let program: Program;

    beforeEach(() => {
        program = new Program({ rootDir: '/' });
        program.plugins.add(promisesPlugin());
    });

    afterEach(() => {
        program.dispose();
    });

    /**
     * Sets source/test.bs with the given snippet, validates the program, and
     * returns only the diagnostics emitted by this plugin.
     */
    function validate(snippet: string) {
        program.setFile('source/test.bs', inSub(snippet));
        program.validate();
        return program.getDiagnostics().filter(d => d.code === DIAG_CODE);
    }

    // ── onThen ────────────────────────────────────────────────────────────────

    describe('onThen', () => {
        it('no diagnostic when callback accepts 2 params and context is provided', () => {
            expect(validate(`
                promises.onThen(promise, function(value, context)
                end function, myContext)
            `)).to.be.empty;
        });

        it('no diagnostic when no context argument is provided', () => {
            expect(validate(`
                promises.onThen(promise, function(value)
                end function)
            `)).to.be.empty;
        });

        it('no diagnostic when invalid is passed as context', () => {
            expect(validate(`
                promises.onThen(promise, function(value)
                end function, invalid)
            `)).to.be.empty;
        });

        it('no diagnostic when callback is a variable reference (not inline)', () => {
            expect(validate(`
                myCallback = function(value)
                end function
                promises.onThen(promise, myCallback, myContext)
            `)).to.be.empty;
        });

        it('warns when callback has 1 param but context is provided', () => {
            const diags = validate(`
                promises.onThen(promise, function(value)
                end function, myContext)
            `);
            expect(diags).to.have.lengthOf(1);
            expect(diags[0].message).to.include('onThen');
        });

        it('warns when callback has 0 params but context is provided', () => {
            expect(validate(`
                promises.onThen(promise, sub()
                end sub, myContext)
            `)).to.have.lengthOf(1);
        });

        it('diagnostic range points at the callback, not the whole call', () => {
            const diags = validate(`
                promises.onThen(promise, function(value)
                end function, myContext)
            `);
            expect(diags).to.have.lengthOf(1);
            // The squiggle should be on the function expression, not line 0
            expect(diags[0].range.start.line).to.be.greaterThan(0);
        });
    });

    // ── onCatch ───────────────────────────────────────────────────────────────

    describe('onCatch', () => {
        it('no diagnostic when callback accepts 2 params and context is provided', () => {
            expect(validate(`
                promises.onCatch(promise, function(error, context)
                end function, myContext)
            `)).to.be.empty;
        });

        it('no diagnostic when no context argument is provided', () => {
            expect(validate(`
                promises.onCatch(promise, function(error)
                end function)
            `)).to.be.empty;
        });

        it('warns when callback has 1 param but context is provided', () => {
            const diags = validate(`
                promises.onCatch(promise, function(error)
                end function, myContext)
            `);
            expect(diags).to.have.lengthOf(1);
            expect(diags[0].message).to.include('onCatch');
        });
    });

    // ── onFinally ─────────────────────────────────────────────────────────────

    describe('onFinally', () => {
        it('no diagnostic when callback accepts 1 param and context is provided', () => {
            expect(validate(`
                promises.onFinally(promise, sub(context)
                end sub, myContext)
            `)).to.be.empty;
        });

        it('no diagnostic when no context argument is provided', () => {
            expect(validate(`
                promises.onFinally(promise, sub()
                end sub)
            `)).to.be.empty;
        });

        it('warns when callback has 0 params but context is provided', () => {
            const diags = validate(`
                promises.onFinally(promise, sub()
                end sub, myContext)
            `);
            expect(diags).to.have.lengthOf(1);
            expect(diags[0].message).to.include('onFinally');
        });

        it('message names exactly the parameter to add', () => {
            const finallyDiag = validate(`
                promises.onFinally(promise, sub()
                end sub, myContext)
            `)[0];
            expect(finallyDiag.message).to.include('Add `context`');
            const thenDiag = validate(`
                promises.onThen(promise, sub()
                end sub, myContext)
            `)[0];
            expect(thenDiag.message).to.include('Add `value, context`');
        });

        it('messages stay short', () => {
            program.setFile('source/test.bs', inSub(`
                promises.onThen(promise, sub(v) end sub, myContext)
                promises.onThen(promise, sub(v, c) end sub)
                promises.onThen(promise, sub() end sub)
                return promises.chain(promise)
            `));
            program.validate();
            const messages = program.getDiagnostics().filter(d => d.source === 'promises').map(d => d.message);
            expect(messages).to.have.lengthOf(4);
            for (const message of messages) {
                expect(message.length, message).to.be.lessThan(100);
            }
        });
    });

    // ── chain API ─────────────────────────────────────────────────────────────

    describe('chain API', () => {
        it('no diagnostic when .then callback has 2 params and chain has context', () => {
            expect(validate(`
                promises.chain(promise, myContext).then(function(value, context)
                end function)
            `)).to.be.empty;
        });

        it('no diagnostic when chain is called without context', () => {
            expect(validate(`
                promises.chain(promise).then(function(value)
                end function)
            `)).to.be.empty;
        });

        it('no diagnostic when chain context is invalid literal', () => {
            expect(validate(`
                promises.chain(promise, invalid).then(function(value)
                end function)
            `)).to.be.empty;
        });

        it('warns when .then callback has 1 param but chain has context', () => {
            const diags = validate(`
                promises.chain(promise, myContext).then(function(value)
                end function)
            `);
            expect(diags).to.have.lengthOf(1);
            expect(diags[0].message).to.include('.then');
        });

        it('warns when .catch callback has 1 param but chain has context', () => {
            const diags = validate(`
                promises.chain(promise, myContext).catch(function(error)
                end function)
            `);
            expect(diags).to.have.lengthOf(1);
            expect(diags[0].message).to.include('.catch');
        });

        it('warns when .finally callback has 0 params but chain has context', () => {
            const diags = validate(`
                promises.chain(promise, myContext).finally(sub()
                end sub)
            `);
            expect(diags).to.have.lengthOf(1);
            expect(diags[0].message).to.include('.finally');
        });

        it('no diagnostic when .finally callback has 1 param and chain has context', () => {
            expect(validate(`
                promises.chain(promise, myContext).finally(sub(context)
                end sub)
            `)).to.be.empty;
        });

        it('emits one diagnostic per missing param across a multi-method chain', () => {
            // .then is missing context param, .catch has it, .finally is missing
            expect(validate(`
                promises.chain(promise, myContext).then(function(value)
                end function).catch(function(error, context)
                end function).finally(sub()
                end sub)
            `)).to.have.lengthOf(2);
        });
    });

    // ── ropm alias detection ──────────────────────────────────────────────────

    describe('ropm alias detection', () => {
        it('detects alias from roku_modules directory and applies the rule', () => {
            program.setFile('roku_modules/myAlias/source/promises.brs', '');
            program.setFile('source/test.bs', inSub(`
                myAlias_onThen(promise, function(value)
                end function, myContext)
            `));
            program.validate();
            const diags = program.getDiagnostics().filter(d => d.code === DIAG_CODE);
            expect(diags).to.have.lengthOf(1);
        });

        it('does not warn for an unknown alias', () => {
            // No roku_modules entry for "unknownAlias" — should produce no diagnostic
            program.setFile('source/test.bs', inSub(`
                unknownAlias_onThen(promise, function(value)
                end function, myContext)
            `));
            program.validate();
            const diags = program.getDiagnostics().filter(d => d.code === DIAG_CODE);
            expect(diags).to.be.empty;
        });

        it('supports multiple aliases simultaneously', () => {
            program.setFile('roku_modules/aliasA/source/promises.brs', '');
            program.setFile('roku_modules/aliasB/source/promises.brs', '');
            program.setFile('source/test.bs', inSub(`
                aliasA_onThen(promise, function(value)
                end function, myContext)
                aliasB_onThen(promise, function(value)
                end function, myContext)
            `));
            program.validate();
            const diags = program.getDiagnostics().filter(d => d.code === DIAG_CODE);
            expect(diags).to.have.lengthOf(2);
        });

        it('applies alias to chain API as well', () => {
            program.setFile('roku_modules/myAlias/source/promises.brs', '');
            program.setFile('source/test.bs', inSub(`
                myAlias_chain(promise, myContext).then(function(value)
                end function)
            `));
            program.validate();
            const diags = program.getDiagnostics().filter(d => d.code === DIAG_CODE);
            expect(diags).to.have.lengthOf(1);
        });
    });

    // ── promises-unexpected-param: extra callback params without context ───────────────────────

    const UNEXPECTED_PARAM_CODE = promisesPlugin.DiagnosticCode.UnexpectedParam;

    function validateUnexpectedParam(snippet: string) {
        program.setFile('source/test.bs', inSub(snippet));
        program.validate();
        return program.getDiagnostics().filter(d => d.code === UNEXPECTED_PARAM_CODE);
    }

    describe('promises-unexpected-param: extra callback params without context', () => {
        it('no diagnostic when onThen callback has 1 param and no context', () => {
            expect(validateUnexpectedParam(
                'promises.onThen(promise, function(value) end function)'
            )).to.be.empty;
        });

        it('no diagnostic when onFinally callback has 0 params and no context', () => {
            expect(validateUnexpectedParam(
                'promises.onFinally(promise, function() end function)'
            )).to.be.empty;
        });

        it('no diagnostic when callback is a variable reference (not inline)', () => {
            expect(validateUnexpectedParam(
                'promises.onThen(promise, myCallback)'
            )).to.be.empty;
        });

        it('warns when onThen callback has 2 params but no context', () => {
            expect(validateUnexpectedParam(
                'promises.onThen(promise, function(value, ctx) end function)'
            )).to.have.lengthOf(1);
        });

        it('warns when onCatch callback has 2 params but no context', () => {
            expect(validateUnexpectedParam(
                'promises.onCatch(promise, function(err, ctx) end function)'
            )).to.have.lengthOf(1);
        });

        it('warns when onFinally callback has 1 param but no context', () => {
            expect(validateUnexpectedParam(
                'promises.onFinally(promise, function(ctx) end function)'
            )).to.have.lengthOf(1);
        });

        it('no diagnostic when .then callback has 1 param and chain has no context', () => {
            expect(validateUnexpectedParam(
                'promises.chain(promise).then(function(value) end function)'
            )).to.be.empty;
        });

        it('warns when .then callback has 2 params but chain has no context', () => {
            expect(validateUnexpectedParam(
                'promises.chain(promise).then(function(value, ctx) end function)'
            )).to.have.lengthOf(1);
        });

        it('warns when .catch callback has 2 params but chain has no context', () => {
            expect(validateUnexpectedParam(
                'promises.chain(promise).catch(function(err, ctx) end function)'
            )).to.have.lengthOf(1);
        });

        it('warns when .finally callback has 1 param but chain has no context', () => {
            expect(validateUnexpectedParam(
                'promises.chain(promise).finally(function(ctx) end function)'
            )).to.have.lengthOf(1);
        });

        it('treats an invalid-literal chain context as no context (still flags extra params)', () => {
            expect(validateUnexpectedParam(
                'promises.chain(promise, invalid).then(function(value, ctx) end function)'
            )).to.have.lengthOf(1);
        });

        it('diagnostic is a warning (the library recovers, but logs and passes a placeholder)', () => {
            const diags = validateUnexpectedParam(
                'promises.onThen(promise, function(value, ctx) end function)'
            );
            expect(diags[0].severity).to.equal(DiagnosticSeverity.Warning);
        });
    });

    // ── Shared code-action helpers ────────────────────────────────────────────

    /** Returns all newText strings across every workspace edit in the action. */
    function insertedTexts(action: CodeAction): string[] {
        const result: string[] = [];
        for (const edits of Object.values(action.edit?.changes ?? {})) {
            for (const edit of edits) {
                result.push(edit.newText);
            }
        }
        return result;
    }

    /** Returns the number of delete edits (newText === '') in the action. */
    function deleteCount(action: CodeAction): number {
        let count = 0;
        for (const edits of Object.values(action.edit?.changes ?? {})) {
            for (const edit of edits) {
                if (edit.newText === '') {
                    count++;
                }
            }
        }
        return count;
    }

    /** Validates the current file state and returns code actions at the first matching diagnostic. */
    function codeActionsFor(code: string): CodeAction[] {
        program.validate();
        const diag = program.getDiagnostics().find(d => d.code === code) as BsDiagnostic;
        if (!diag) {
            return [];
        }
        return program.getCodeActions(diag.file.srcPath, diag.range);
    }

    const CHAIN_RETURN_CODE = promisesPlugin.DiagnosticCode.MissingToPromise;

    describe('chain .toPromise()', () => {
        it('no warning when .toPromise() is called', () => {
            program.setFile('source/test.bs', `
                function doWork() as object
                    return promises.chain(promise).then(function(value)
                    end function).toPromise()
                end function
            `);
            program.validate();
            expect(program.getDiagnostics().filter(d => d.code === CHAIN_RETURN_CODE)).to.be.empty;
        });

        it('no warning when chain result is not returned', () => {
            program.setFile('source/test.bs', inSub(`
                promises.chain(promise).then(function(value)
                end function)
            `));
            program.validate();
            expect(program.getDiagnostics().filter(d => d.code === CHAIN_RETURN_CODE)).to.be.empty;
        });

        it('warns when .then() result is returned without .toPromise()', () => {
            program.setFile('source/test.bs', `
                function doWork() as object
                    return promises.chain(promise).then(function(value)
                    end function)
                end function
            `);
            program.validate();
            expect(program.getDiagnostics().filter(d => d.code === CHAIN_RETURN_CODE)).to.have.lengthOf(1);
        });

        it('warns when .catch() result is returned without .toPromise()', () => {
            program.setFile('source/test.bs', `
                function doWork() as object
                    return promises.chain(promise).catch(function(err)
                    end function)
                end function
            `);
            program.validate();
            expect(program.getDiagnostics().filter(d => d.code === CHAIN_RETURN_CODE)).to.have.lengthOf(1);
        });

        it('warns when multi-step chain is returned without .toPromise()', () => {
            program.setFile('source/test.bs', `
                function doWork() as object
                    return promises.chain(promise).then(function(value)
                    end function).catch(function(err)
                    end function)
                end function
            `);
            program.validate();
            expect(program.getDiagnostics().filter(d => d.code === CHAIN_RETURN_CODE)).to.have.lengthOf(1);
        });

        it('warns when chain root is returned directly without any method call', () => {
            program.setFile('source/test.bs', `
                function doWork() as object
                    return promises.chain(promise)
                end function
            `);
            program.validate();
            expect(program.getDiagnostics().filter(d => d.code === CHAIN_RETURN_CODE)).to.have.lengthOf(1);
        });

        it('warns inside a .then() callback that returns a sub-chain without .toPromise()', () => {
            program.setFile('source/test.bs', `
                function doWork() as object
                    return promises.chain(promise).then(function(value)
                        return promises.chain(promise).then(function(inner)
                        end function)
                    end function).toPromise()
                end function
            `);
            program.validate();
            expect(program.getDiagnostics().filter(d => d.code === CHAIN_RETURN_CODE)).to.have.lengthOf(1);
        });

        it('no warning for an unrelated object with a .then() method', () => {
            program.setFile('source/test.bs', `
                function doWork() as object
                    builder = { then: function(cb) : return m : end function }
                    return builder.then(myCallback)
                end function
            `);
            program.validate();
            expect(program.getDiagnostics().filter(d => d.code === CHAIN_RETURN_CODE)).to.be.empty;
        });

        it('warns when using ropm alias without .toPromise()', () => {
            program.setFile('roku_modules/myAlias/source/promises.brs', '');
            program.setFile('source/test.bs', `
                function doWork() as object
                    return myAlias_chain(promise).then(function(value)
                    end function)
                end function
            `);
            program.validate();
            expect(program.getDiagnostics().filter(d => d.code === CHAIN_RETURN_CODE)).to.have.lengthOf(1);
        });
    });

    // ── Code actions ──────────────────────────────────────────────────────────

    describe('code actions: promises-missing-context-param add context parameter', () => {
        it('inserts "value, context" when callback has 0 params', () => {
            program.setFile('source/test.bs', inSub(
                'promises.onThen(promise, function() end function, myContext)'
            ));
            const actions = codeActionsFor(DIAG_CODE);
            const fix = actions.find(a => a.title === 'Add missing context parameter');
            expect(fix).to.exist;
            expect(fix!.isPreferred).to.be.true;
            expect(insertedTexts(fix!)).to.include('value, context');
        });

        it('inserts ", context" when callback already has 1 param', () => {
            program.setFile('source/test.bs', inSub(
                'promises.onThen(promise, function(value) end function, myContext)'
            ));
            const actions = codeActionsFor(DIAG_CODE);
            const fix = actions.find(a => a.title === 'Add missing context parameter');
            expect(fix).to.exist;
            expect(insertedTexts(fix!)).to.include(', context');
        });

        it('inserts "context" as first param for onFinally', () => {
            program.setFile('source/test.bs', inSub(
                'promises.onFinally(promise, function() end function, myContext)'
            ));
            const actions = codeActionsFor(DIAG_CODE);
            const fix = actions.find(a => a.title === 'Add missing context parameter');
            expect(fix).to.exist;
            expect(insertedTexts(fix!)).to.deep.equal(['context']);
        });

        it('offers fix-all when multiple promises-missing-context-param diagnostics exist in the file', () => {
            program.setFile('source/test.bs', inSub(`
                promises.onThen(promise, function() end function, myContext)
                promises.onThen(promise, function() end function, myContext)
            `));
            const actions = codeActionsFor(DIAG_CODE);
            const fixAll = actions.find(a => a.title.includes('in file (2)'));
            expect(fixAll).to.exist;
            expect(insertedTexts(fixAll!)).to.have.lengthOf(2);
        });

        it('does not offer fix-all when only one promises-missing-context-param exists', () => {
            program.setFile('source/test.bs', inSub(
                'promises.onThen(promise, function() end function, myContext)'
            ));
            const actions = codeActionsFor(DIAG_CODE);
            const fixAll = actions.find(a => a.title.includes('in file ('));
            expect(fixAll).to.be.undefined;
        });
    });

    describe('code actions: promises-missing-topromise add .toPromise()', () => {
        it('inserts ".toPromise()" at the end of the chain expression', () => {
            program.setFile('source/test.bs', `
                function doWork() as object
                    return promises.chain(promise).then(function(value)
                    end function)
                end function
            `);
            const actions = codeActionsFor(CHAIN_RETURN_CODE);
            const fix = actions.find(a => a.title === 'Add \'.toPromise()\'');
            expect(fix).to.exist;
            expect(fix!.isPreferred).to.be.true;
            expect(insertedTexts(fix!)).to.deep.equal(['.toPromise()']);
        });

        it('offers fix-all when multiple promises-missing-topromise diagnostics exist in the file', () => {
            program.setFile('source/test.bs', `
                function doWork1() as object
                    return promises.chain(promise).then(function(value)
                    end function)
                end function
                function doWork2() as object
                    return promises.chain(promise).catch(function(err)
                    end function)
                end function
            `);
            const actions = codeActionsFor(CHAIN_RETURN_CODE);
            const fixAll = actions.find(a => a.title.includes('in file (2)'));
            expect(fixAll).to.exist;
            expect(insertedTexts(fixAll!)).to.deep.equal(['.toPromise()', '.toPromise()']);
        });

        it('does not offer fix-all when only one promises-missing-topromise exists', () => {
            program.setFile('source/test.bs', `
                function doWork() as object
                    return promises.chain(promise).then(function(value)
                    end function)
                end function
            `);
            const actions = codeActionsFor(CHAIN_RETURN_CODE);
            const fixAll = actions.find(a => a.title.includes('in file ('));
            expect(fixAll).to.be.undefined;
        });
    });

    describe('code actions: promises-unexpected-param remove extra parameter', () => {
        it('offers "Remove extra parameter(s)" quick fix for onThen', () => {
            program.setFile('source/test.bs', inSub(
                'promises.onThen(promise, function(value, ctx) end function)'
            ));
            const actions = codeActionsFor(UNEXPECTED_PARAM_CODE);
            const fix = actions.find(a => a.title === 'Remove extra parameter(s)');
            expect(fix).to.exist;
            expect(fix!.isPreferred).to.be.true;
            expect(deleteCount(fix!)).to.equal(1);
        });

        it('offers "Remove extra parameter(s)" quick fix for onFinally', () => {
            program.setFile('source/test.bs', inSub(
                'promises.onFinally(promise, function(ctx) end function)'
            ));
            const actions = codeActionsFor(UNEXPECTED_PARAM_CODE);
            const fix = actions.find(a => a.title === 'Remove extra parameter(s)');
            expect(fix).to.exist;
            expect(deleteCount(fix!)).to.equal(1);
        });

        it('offers "Remove extra parameter(s)" quick fix for chain .then', () => {
            program.setFile('source/test.bs', inSub(
                'promises.chain(promise).then(function(value, ctx) end function)'
            ));
            const actions = codeActionsFor(UNEXPECTED_PARAM_CODE);
            const fix = actions.find(a => a.title === 'Remove extra parameter(s)');
            expect(fix).to.exist;
            expect(deleteCount(fix!)).to.equal(1);
        });

        it('offers fix-all when multiple promises-unexpected-param diagnostics exist in the file', () => {
            program.setFile('source/test.bs', inSub(`
                promises.onThen(promise, function(value, ctx) end function)
                promises.onCatch(promise, function(err, ctx) end function)
            `));
            const actions = codeActionsFor(UNEXPECTED_PARAM_CODE);
            const fixAll = actions.find(a => a.title.includes('in file (2)'));
            expect(fixAll).to.exist;
            expect(deleteCount(fixAll!)).to.equal(2);
        });

        it('does not offer fix-all when only one promises-unexpected-param exists', () => {
            program.setFile('source/test.bs', inSub(
                'promises.onThen(promise, function(value, ctx) end function)'
            ));
            const actions = codeActionsFor(UNEXPECTED_PARAM_CODE);
            const fixAll = actions.find(a => a.title.includes('in file ('));
            expect(fixAll).to.be.undefined;
        });
    });

    // ── Helpers for the edge-case suites ──────────────────────────────────────

    const VALUE_PARAM_CODE = promisesPlugin.DiagnosticCode.MissingValueParam;
    const ALL_CODES: string[] = Object.values(promisesPlugin.DiagnosticCode);

    /** Validates `source` as source/test.bs and returns every diagnostic emitted by this plugin. */
    function pluginDiagnostics(source: string) {
        program.setFile('source/test.bs', source);
        program.validate();
        return program.getDiagnostics().filter(d => ALL_CODES.includes(d.code as string));
    }

    /** Applies every edit in `action` to `text` (back to front so offsets stay valid). */
    function applyAction(text: string, action: CodeAction): string {
        const lines = text.split('\n');
        const offsetOf = (pos: { line: number; character: number }) => {
            let off = 0;
            for (let i = 0; i < pos.line; i++) {
                off += lines[i].length + 1;
            }
            return off + pos.character;
        };
        const edits = Object.values(action.edit?.changes ?? {}).flat();
        edits.sort((a, b) => offsetOf(b.range.start) - offsetOf(a.range.start));
        for (const e of edits) {
            text = text.slice(0, offsetOf(e.range.start)) + e.newText + text.slice(offsetOf(e.range.end));
        }
        return text;
    }

    /** Runs every quick fix of `title` found for `code`, then re-validates and returns the remaining plugin diagnostics. */
    function fixAndRevalidate(source: string, title: RegExp) {
        program.setFile('source/test.bs', source);
        program.validate();
        const diag = program.getDiagnostics().find(d => ALL_CODES.includes(d.code as string)) as BsDiagnostic;
        const actions = program.getCodeActions(diag.file.srcPath, diag.range);
        const action = actions.find(a => title.test(a.title));
        expect(action, `no action matching ${title}; got ${actions.map(a => a.title).join(' | ')}`).to.exist;
        const fixed = applyAction(source, action!);
        return { fixed: fixed, remaining: pluginDiagnostics(fixed) };
    }

    // ── promises-missing-value-param: zero-param .then/.catch callback without context ────────────

    describe('promises-missing-value-param: missing value param without context', () => {
        function validateValueParam(snippet: string) {
            program.setFile('source/test.bs', inSub(snippet));
            program.validate();
            return program.getDiagnostics().filter(d => d.code === VALUE_PARAM_CODE);
        }

        it('warns for onThen with a no-param callback and no context', () => {
            const diags = validateValueParam('promises.onThen(promise, function() end function)');
            expect(diags).to.have.lengthOf(1);
            expect(diags[0].severity).to.equal(DiagnosticSeverity.Warning);
        });

        it('warns for onCatch with a no-param callback and no context', () => {
            expect(validateValueParam('promises.onCatch(promise, sub() end sub)')).to.have.lengthOf(1);
        });

        it('warns for chain .then and .catch with a no-param callback and no context', () => {
            expect(validateValueParam(`
                promises.chain(promise).then(sub() end sub).catch(sub() end sub)
            `)).to.have.lengthOf(2);
        });

        it('suggests "error" for catch and "value" for then', () => {
            const thenDiag = validateValueParam('promises.onThen(promise, sub() end sub)')[0];
            expect(thenDiag.data.newParams).to.equal('value');
            const catchDiag = validateValueParam('promises.onCatch(promise, sub() end sub)')[0];
            expect(catchDiag.data.newParams).to.equal('error');
        });

        it('never fires for finally (zero params is correct without context)', () => {
            expect(validateValueParam('promises.onFinally(promise, sub() end sub)')).to.be.empty;
            expect(validateValueParam('promises.chain(promise).finally(sub() end sub)')).to.be.empty;
        });

        it('does not fire when a context is present (promises-missing-context-param covers that case)', () => {
            expect(validateValueParam('promises.onThen(promise, sub() end sub, myContext)')).to.be.empty;
            expect(validateValueParam('promises.chain(promise, myContext).then(sub() end sub)')).to.be.empty;
        });

        it('does not fire for variable-reference callbacks', () => {
            expect(validateValueParam('promises.onThen(promise, myCallback)')).to.be.empty;
        });

        it('quick fix adds the param and clears the diagnostic', () => {
            const { fixed, remaining } = fixAndRevalidate(inSub('promises.onThen(promise, sub() end sub)'), /Add missing 'value' parameter/);
            expect(fixed).to.include('sub(value)');
            expect(remaining).to.be.empty;
        });

        it('offers fix-all when several exist', () => {
            program.setFile('source/test.bs', inSub(`
                promises.onThen(promise, sub() end sub)
                promises.onCatch(promise, sub() end sub)
            `));
            program.validate();
            const diag = program.getDiagnostics().find(d => d.code === VALUE_PARAM_CODE) as BsDiagnostic;
            const actions = program.getCodeActions(diag.file.srcPath, diag.range);
            const all = actions.find(a => a.title.includes('in file (2)'));
            expect(all).to.exist;
            const fixed = applyAction(inSub(`
                promises.onThen(promise, sub() end sub)
                promises.onCatch(promise, sub() end sub)
            `), all!);
            expect(pluginDiagnostics(fixed)).to.be.empty;
        });
    });

    // ── Call-matching edge cases ──────────────────────────────────────────────

    describe('call matching edge cases', () => {
        it('is case-insensitive for namespace and function names', () => {
            expect(validate('Promises.OnThen(promise, sub(v) end sub, myContext)')).to.have.lengthOf(1);
            expect(validate('PROMISES.ONFINALLY(promise, sub() end sub, myContext)')).to.have.lengthOf(1);
        });

        it('is case-insensitive for chain methods', () => {
            expect(validate('promises.Chain(promise, myContext).Then(sub(v) end sub)')).to.have.lengthOf(1);
        });

        it('matches flat default-namespace calls (promises_onThen)', () => {
            expect(validate('promises_onThen(promise, sub(v) end sub, myContext)')).to.have.lengthOf(1);
        });

        it('ignores calls that do not belong to a known namespace', () => {
            expect(pluginDiagnostics(inSub(`
                other.onThen(promise, sub(v) end sub, myContext)
                other.chain(promise, myContext).then(sub(v) end sub)
                m.promises.onThen(promise, sub(v) end sub, myContext)
            `))).to.be.empty;
        });

        it('ignores a function that merely contains the namespace name', () => {
            expect(pluginDiagnostics(inSub('notpromises_onThen(promise, sub(v) end sub, myContext)'))).to.be.empty;
        });

        it('ignores other promises.* functions (resolve/reject/all)', () => {
            expect(pluginDiagnostics(inSub(`
                promises.resolve(1)
                promises.reject("x")
                promises.all([promise], sub(a, b, c) end sub)
            `))).to.be.empty;
        });

        it('does not crash when the callback argument is missing', () => {
            expect(pluginDiagnostics(inSub(`
                promises.onThen(promise)
                promises.chain(promise).then()
            `))).to.be.empty;
        });

        it('treats callback = invalid literal as not inline', () => {
            expect(pluginDiagnostics(inSub('promises.onThen(promise, invalid, myContext)'))).to.be.empty;
        });

        it('counts typed and defaulted params', () => {
            expect(validate(`
                promises.onThen(promise, function(value as dynamic, context = invalid as dynamic) as dynamic
                    return invalid
                end function, myContext)
            `)).to.be.empty;
            expect(validate(`
                promises.onThen(promise, function(value as dynamic) as dynamic
                    return invalid
                end function, myContext)
            `)).to.have.lengthOf(1);
        });

        it('treats a differently-cased Invalid literal as no context', () => {
            expect(validate('promises.onThen(promise, sub(v) end sub, Invalid)')).to.be.empty;
        });

        it('context that is a literal (number/string/aa) counts as context', () => {
            expect(validate('promises.onThen(promise, sub(v) end sub, 1)')).to.have.lengthOf(1);
            expect(validate('promises.onThen(promise, sub(v) end sub, {a: 1})')).to.have.lengthOf(1);
        });

        it('a variable named like the literal is still context', () => {
            expect(validate('promises.onThen(promise, sub(v) end sub, invalidContext)')).to.have.lengthOf(1);
        });

        it('does not follow chain builders stored in variables (documented limitation)', () => {
            expect(validate(`
                c = promises.chain(promise, myContext)
                c.then(sub(v) end sub)
            `)).to.be.empty;
        });

        it('does not flag .then on an unrelated object', () => {
            expect(pluginDiagnostics(inSub(`
                thing.then(sub() end sub)
                thing.chain(promise).then(function(a, b) end function)
            `))).to.be.empty;
        });

        it('flags inline callbacks nested inside other callbacks', () => {
            expect(validate(`
                promises.chain(promise, myContext).then(function(value, ctx)
                    promises.onThen(promise, function(inner)
                    end function, ctx)
                end function)
            `)).to.have.lengthOf(1);
        });

        it('works in a namespaced function and a class method', () => {
            const diags = pluginDiagnostics(`
                namespace app
                    sub a()
                        promises.onThen(invalid, sub(v) end sub, {})
                    end sub
                    class Foo
                        sub b()
                            promises.chain(invalid, {}).then(sub(v) end sub)
                        end sub
                    end class
                end namespace
            `);
            expect(diags.map(d => d.code)).to.deep.equal([DIAG_CODE, DIAG_CODE]);
        });

        it('works with CRLF line endings', () => {
            const src = inSub(`
                promises.chain(promise, myContext).then(function(value)
                end function).catch(function(error, context)
                end function)
            `).replace(/\n/g, '\r\n');
            expect(pluginDiagnostics(src)).to.have.lengthOf(1);
        });
    });

    // ── promises-missing-topromise edge cases ───────────────────────────────────────────────────

    describe('promises-missing-topromise edge cases', () => {
        const run = (ret: string) => pluginDiagnostics(`
            function f() as object
                ${ret}
            end function
        `).filter(d => d.code === CHAIN_RETURN_CODE);

        it('does not flag a bare return', () => {
            expect(pluginDiagnostics(`
                sub f()
                    return
                end sub
            `)).to.be.empty;
        });

        it('does not flag returning a variable that holds a chain', () => {
            expect(run('c = promises.chain(promise)\n return c')).to.be.empty;
        });

        it('does not flag returning a plain promise', () => {
            expect(run('return promises.resolve(1)')).to.be.empty;
        });

        it('flags .finally() chains', () => {
            expect(run('return promises.chain(promise).finally(sub() end sub)')).to.have.lengthOf(1);
        });

        it('does not flag when .toPromise() follows a long chain', () => {
            expect(run('return promises.chain(promise).then(sub(v) end sub).catch(sub(e) end sub).finally(sub() end sub).toPromise()')).to.be.empty;
        });

        it('is case-insensitive about toPromise', () => {
            expect(run('return promises.chain(promise).then(sub(v) end sub).TOPROMISE()')).to.be.empty;
        });

        it('flags flat-style chain returns', () => {
            expect(run('return promises_chain(promise)')).to.have.lengthOf(1);
        });

        it('flags each unterminated return independently', () => {
            const diags = pluginDiagnostics(`
                function f(x) as object
                    if x then
                        return promises.chain(promise)
                    end if
                    return promises.chain(promise).then(sub(v) end sub)
                end function
            `).filter(d => d.code === CHAIN_RETURN_CODE);
            expect(diags).to.have.lengthOf(2);
        });

        it('quick fix adds .toPromise() and clears the diagnostic', () => {
            const src = `
                function f() as object
                    return promises.chain(promise).then(sub(v) end sub)
                end function
            `;
            const { fixed, remaining } = fixAndRevalidate(src, /^Add '\.toPromise\(\)'$/);
            expect(fixed, fixed).to.include('end sub).toPromise()');
            expect(remaining).to.be.empty;
        });

        it('fix-all clears every diagnostic', () => {
            const src = `
                function f(x) as object
                    if x then
                        return promises.chain(promise)
                    end if
                    return promises.chain(promise).then(sub(v) end sub)
                end function
            `;
            const { remaining } = fixAndRevalidate(src, /all chains in file \(2\)/);
            expect(remaining).to.be.empty;
        });
    });

    // ── Quick fixes applied to real text ──────────────────────────────────────

    describe('quick fixes produce valid, diagnostic-free code', () => {
        it('promises-missing-context-param: adds "value, context" to a zero-param callback', () => {
            const { fixed, remaining } = fixAndRevalidate(inSub('promises.onThen(promise, sub() end sub, myContext)'), /Add missing context parameter$/);
            expect(fixed).to.include('sub(value, context)');
            expect(remaining).to.be.empty;
        });

        it('promises-missing-context-param: adds ", context" to a one-param callback', () => {
            const { fixed, remaining } = fixAndRevalidate(inSub('promises.onCatch(promise, sub(err as dynamic) end sub, myContext)'), /Add missing context parameter$/);
            expect(fixed).to.include('sub(err as dynamic, context)');
            expect(remaining).to.be.empty;
        });

        it('promises-missing-context-param: adds "context" to a finally callback', () => {
            const { fixed, remaining } = fixAndRevalidate(inSub('promises.chain(promise, myContext).finally(sub() end sub)'), /Add missing context parameter$/);
            expect(fixed).to.include('sub(context)');
            expect(remaining).to.be.empty;
        });

        it('promises-missing-context-param fix-all clears every diagnostic', () => {
            const { remaining } = fixAndRevalidate(inSub(`
                promises.onThen(promise, sub() end sub, myContext)
                promises.onCatch(promise, sub(e) end sub, myContext)
                promises.chain(promise, myContext).then(sub(v) end sub).finally(sub() end sub)
            `), /all callbacks in file \(4\)/);
            expect(remaining).to.be.empty;
        });

        it('promises-unexpected-param: removes extra params from then and keeps the first', () => {
            const { fixed, remaining } = fixAndRevalidate(inSub('promises.onThen(promise, sub(value, a, b) end sub)'), /^Remove extra parameter\(s\)$/);
            expect(fixed).to.include('sub(value)');
            expect(remaining).to.be.empty;
        });

        it('promises-unexpected-param: removes all params from finally', () => {
            const { fixed, remaining } = fixAndRevalidate(inSub('promises.onFinally(promise, sub(a) end sub)'), /^Remove extra parameter\(s\)$/);
            expect(fixed).to.include('sub()');
            expect(remaining).to.be.empty;
        });

        it('promises-unexpected-param fix-all clears every diagnostic', () => {
            const { remaining } = fixAndRevalidate(inSub(`
                promises.onThen(promise, sub(v, c) end sub)
                promises.chain(promise).catch(sub(e, c) end sub).finally(sub(c) end sub)
            `), /all callbacks in file \(3\)/);
            expect(remaining).to.be.empty;
        });
    });

    // ── Alias handling ────────────────────────────────────────────────────────

    describe('alias handling edge cases', () => {
        it('keeps the default "promises" namespace when an explicit alias is given', () => {
            const p = new Program({ rootDir: '/' });
            p.plugins.add(promisesPlugin({ alias: 'custom' }));
            p.setFile('source/test.bs', inSub(`
                promises.onThen(promise, sub(v) end sub, myContext)
                custom_onThen(promise, sub(v) end sub, myContext)
                custom.onThen(promise, sub(v) end sub, myContext)
            `));
            p.validate();
            expect(p.getDiagnostics().filter(d => d.code === DIAG_CODE)).to.have.lengthOf(3);
            p.dispose();
        });

        it('explicit alias disables auto-detection', () => {
            const p = new Program({ rootDir: '/' });
            p.plugins.add(promisesPlugin({ alias: 'custom' }));
            p.setFile('roku_modules/detected/source/promises.brs', '');
            p.setFile('source/test.bs', inSub('detected_onThen(promise, sub(v) end sub, myContext)'));
            p.validate();
            expect(p.getDiagnostics().filter(d => d.code === DIAG_CODE)).to.be.empty;
            p.dispose();
        });

        it('detects aliases from a .d.bs declaration file too', () => {
            program.setFile('roku_modules/fromTypedef/source/promises.d.bs', '');
            program.setFile('source/test.bs', inSub('fromTypedef_onThen(promise, sub(v) end sub, myContext)'));
            program.validate();
            expect(program.getDiagnostics().filter(d => d.code === DIAG_CODE)).to.have.lengthOf(1);
        });

        it('alias detection is case-insensitive', () => {
            program.setFile('roku_modules/MyAlias/source/promises.brs', '');
            program.setFile('source/test.bs', inSub('MYALIAS_ONTHEN(promise, sub(v) end sub, myContext)'));
            program.validate();
            expect(program.getDiagnostics().filter(d => d.code === DIAG_CODE)).to.have.lengthOf(1);
        });

        it('ignores roku_modules packages that are not promises', () => {
            program.setFile('roku_modules/other/source/other.brs', '');
            program.setFile('source/test.bs', inSub('other_onThen(promise, sub(v) end sub, myContext)'));
            program.validate();
            expect(program.getDiagnostics().filter(d => d.code === DIAG_CODE)).to.be.empty;
        });

        it('accepts an array of aliases', () => {
            const p = new Program({ rootDir: '/' });
            p.plugins.add(promisesPlugin({ alias: ['a1', 'a2'] }));
            p.setFile('source/test.bs', inSub(`
                a1_onThen(promise, sub(v) end sub, myContext)
                a2_onThen(promise, sub(v) end sub, myContext)
            `));
            p.validate();
            expect(p.getDiagnostics().filter(d => d.code === DIAG_CODE)).to.have.lengthOf(2);
            p.dispose();
        });
    });

    // ── Non-bs files ──────────────────────────────────────────────────────────

    describe('file types', () => {
        it('checks plain .brs files', () => {
            program.setFile('source/test.brs', `
                sub test()
                    promises_onThen(invalid, sub(v)
                    end sub, {})
                end sub
            `);
            program.validate();
            expect(program.getDiagnostics().filter(d => d.code === DIAG_CODE)).to.have.lengthOf(1);
        });

        it('does not crash on xml component files', () => {
            program.setFile('components/Foo.xml', `<?xml version="1.0" encoding="utf-8" ?>
                <component name="Foo" extends="Group"></component>
            `);
            expect(() => program.validate()).not.to.throw();
        });

        it('does not crash on empty files', () => {
            program.setFile('source/empty.bs', '');
            expect(() => program.validate()).not.to.throw();
        });

        it('revalidating the same file does not duplicate diagnostics', () => {
            program.setFile('source/test.bs', inSub('promises.onThen(promise, sub(v) end sub, myContext)'));
            program.validate();
            program.validate();
            expect(program.getDiagnostics().filter(d => d.code === DIAG_CODE)).to.have.lengthOf(1);
        });

        it('re-evaluates when the file is edited', () => {
            program.setFile('source/test.bs', inSub('promises.onThen(promise, sub(v) end sub, myContext)'));
            program.validate();
            expect(program.getDiagnostics().filter(d => d.code === DIAG_CODE)).to.have.lengthOf(1);
            program.setFile('source/test.bs', inSub('promises.onThen(promise, sub(v, c) end sub, myContext)'));
            program.validate();
            expect(program.getDiagnostics().filter(d => d.code === DIAG_CODE)).to.be.empty;
        });
    });

    // ── Hover ─────────────────────────────────────────────────────────────────

    describe('hover', () => {
        function hoverAt(source: string, needle: string, offsetInNeedle = 1) {
            program.setFile('source/test.bs', source);
            program.validate();
            const lines = source.split('\n');
            const line = lines.findIndex(l => l.includes(needle));
            expect(line, `needle "${needle}" not found`).to.be.greaterThan(-1);
            const character = lines[line].indexOf(needle) + offsetInNeedle;
            return program.getHover('source/test.bs', { line: line, character: character });
        }
        const text = (hovers: any[]) => hovers.map(h => (typeof h.contents === 'string' ? h.contents : JSON.stringify(h.contents))).join('\n');

        it('shows (value) for .then without context', () => {
            const h = hoverAt(inSub('promises.chain(promise).then(sub(v) end sub)'), '.then(', 2);
            expect(text(h)).to.include('.then(function(value)').and.not.include('context');
        });

        it('shows (value, context) for .then with context', () => {
            const h = hoverAt(inSub('promises.chain(promise, myContext).then(sub(v, c) end sub)'), '.then(', 2);
            expect(text(h)).to.include('function(value, context)');
        });

        it('shows (error) / (error, context) for .catch', () => {
            expect(text(hoverAt(inSub('promises.chain(promise).catch(sub(e) end sub)'), '.catch(', 2))).to.include('function(error)');
            expect(text(hoverAt(inSub('promises.chain(promise, myContext).catch(sub(e, c) end sub)'), '.catch(', 2))).to.include('function(error, context)');
        });

        it('shows () / (context) for .finally', () => {
            expect(text(hoverAt(inSub('promises.chain(promise).finally(sub() end sub)'), '.finally(', 2))).to.include('function()');
            expect(text(hoverAt(inSub('promises.chain(promise, myContext).finally(sub(c) end sub)'), '.finally(', 2))).to.include('function(context)');
        });

        it('treats an invalid-literal context as no context', () => {
            const h = hoverAt(inSub('promises.chain(promise, invalid).then(sub(v) end sub)'), '.then(', 2);
            expect(text(h)).to.include('function(value)').and.not.include('context');
        });

        it('works on later links in a multi-step chain', () => {
            const src = inSub('promises.chain(promise, myContext).then(sub(v, c) end sub).catch(sub(e, c) end sub)');
            expect(text(hoverAt(src, '.catch(', 2))).to.include('function(error, context)');
        });

        it('shows nothing for non-promise .then', () => {
            const h = hoverAt(inSub('thing.then(sub(v) end sub)'), '.then(', 2);
            expect(text(h)).not.to.include('function(value');
        });

        it('shows nothing when hovering outside the method name', () => {
            const h = hoverAt(inSub('promises.chain(promise).then(sub(v) end sub)'), 'promises.chain', 2);
            expect(text(h)).not.to.include('function(value)');
        });
    });

    // ── Completions ───────────────────────────────────────────────────────────

    describe('completions', () => {
        function completionsAt(lineText: string) {
            const src = `sub test()\n    ${lineText}\nend sub\n`;
            program.setFile('source/test.bs', src);
            program.validate();
            return program.getCompletions('source/test.bs', { line: 1, character: 4 + lineText.length });
        }
        const labels = (items: any[]) => items.map(i => i.label);

        it('offers context callback snippets as 2nd arg of onThen/onCatch', () => {
            expect(labels(completionsAt('promises.onThen(promise, '))).to.include.members(['function(value, context)', 'function(value)']);
            expect(labels(completionsAt('promises.onCatch(promise, '))).to.include('function(value, context)');
        });

        it('offers finally snippets as 2nd arg of onFinally', () => {
            expect(labels(completionsAt('promises.onFinally(promise, '))).to.include.members(['function(context)', 'function()']);
        });

        it('offers a context snippet as 2nd arg of chain', () => {
            expect(labels(completionsAt('promises.chain(promise, '))).to.include('context');
        });

        it('offers nothing for the first argument', () => {
            const l = labels(completionsAt('promises.onThen('));
            expect(l).not.to.include('function(value, context)');
            expect(labels(completionsAt('promises.chain('))).not.to.include('context');
        });

        it('offers nothing for the third argument (context itself)', () => {
            expect(labels(completionsAt('promises.onThen(promise, cb, '))).not.to.include('function(value, context)');
        });

        it('offers nothing for unrelated calls', () => {
            expect(labels(completionsAt('other.onThen(promise, '))).not.to.include('function(value, context)');
        });

        it('handles nested parens/brackets before the cursor', () => {
            expect(labels(completionsAt('promises.onThen(getPromise(a, b), '))).to.include('function(value, context)');
            expect(labels(completionsAt('promises.onThen([a, b][0], '))).to.include('function(value, context)');
        });

        it('works for flat-style ropm calls', () => {
            expect(labels(completionsAt('promises_onThen(promise, '))).to.include('function(value, context)');
        });

        it('uses snippet insert format with tab stops', () => {
            const item = completionsAt('promises.onThen(promise, ').find(i => i.label === 'function(value, context)') as any;
            expect(item.insertTextFormat).to.equal(2);
            // eslint-disable-next-line no-template-curly-in-string
            expect(item.insertText).to.include('${1:value}').and.include('${2:context}').and.include('$0');
        });
    });

    // ── Real ropm layout ──────────────────────────────────────────────────────

    describe('real ropm install layout', () => {
        beforeEach(() => {
            //this is exactly where `ropm install` puts @rokucommunity/promises by default
            program.setFile('source/roku_modules/rokucommunity_promises/promises.brs', '');
            program.setFile('source/roku_modules/rokucommunity_promises/promises.d.bs', '');
        });

        it('flags the dotted namespace call style (rokucommunity.promises.onThen)', () => {
            expect(validate('rokucommunity.promises.onThen(promise, sub(v) end sub, myContext)')).to.have.lengthOf(1);
            expect(validate('rokucommunity.promises.onFinally(promise, sub() end sub, myContext)')).to.have.lengthOf(1);
        });

        it('flags the flat call style (rokucommunity_promises_onThen)', () => {
            expect(validate('rokucommunity_promises_onThen(promise, sub(v) end sub, myContext)')).to.have.lengthOf(1);
        });

        it('flags dotted chain api calls and .toPromise() omissions', () => {
            expect(validate('rokucommunity.promises.chain(promise, myContext).then(sub(v) end sub)')).to.have.lengthOf(1);
            const diags = pluginDiagnostics(`
                function f() as object
                    return rokucommunity.promises.chain(promise).then(sub(v) end sub)
                end function
            `);
            expect(diags.map(d => d.code)).to.deep.equal([CHAIN_RETURN_CODE]);
        });

        it('is quiet for correct dotted calls', () => {
            expect(pluginDiagnostics(inSub(`
                rokucommunity.promises.onThen(promise, sub(v, c) end sub, myContext)
                rokucommunity.promises.chain(promise).then(sub(v) end sub).toPromise()
            `))).to.be.empty;
        });

        it('does not match a partially-qualified or different dotted namespace', () => {
            expect(pluginDiagnostics(inSub(`
                promises.onThen(promise, sub(v) end sub, myContext)
                rokucommunity.onThen(promise, sub(v) end sub, myContext)
                other.promises.onThen(promise, sub(v) end sub, myContext)
            `)).filter(d => d.code === DIAG_CODE)).to.have.lengthOf(1); //only the default `promises.` namespace
        });

        it('offers completions and hover through the dotted namespace', () => {
            const src = 'sub test()\n    rokucommunity.promises.onThen(promise, \nend sub\n';
            program.setFile('source/test.bs', src);
            program.validate();
            const items = program.getCompletions('source/test.bs', { line: 1, character: 42 });
            expect(items.map(i => i.label)).to.include('function(value, context)');
        });

        it('supports a custom ropm --alias directory (source/roku_modules/myProm)', () => {
            program.setFile('source/roku_modules/myProm/promises.brs', '');
            expect(validate('myProm.onThen(promise, sub(v) end sub, myContext)')).to.have.lengthOf(1);
            expect(validate('myProm_onThen(promise, sub(v) end sub, myContext)')).to.have.lengthOf(1);
        });

        it('explicit alias with underscores also matches the dotted namespace', () => {
            const p = new Program({ rootDir: '/' });
            p.plugins.add(promisesPlugin({ alias: 'my_scope_promises' }));
            p.setFile('source/test.bs', inSub('my.scope.promises.onThen(promise, sub(v) end sub, myContext)'));
            p.validate();
            expect(p.getDiagnostics().filter(d => d.code === DIAG_CODE)).to.have.lengthOf(1);
            p.dispose();
        });
    });
});
