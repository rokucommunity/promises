import {
    type Plugin,
    type Program,
    type BscFile,
    type BsDiagnostic,
    type CallExpression,
    type Expression,
    type FunctionExpression,
    type OnGetCodeActionsEvent,
    type InsertChange,
    type DeleteChange,
    type Position,
    type Range,
    type ProvideCompletionsEvent,
    isBrsFile,
    WalkMode,
    createVisitor,
    DiagnosticSeverity,
    isDottedGetExpression,
    isVariableExpression,
    isCallExpression,
    isFunctionExpression,
    isLiteralExpression,
    TokenKind,
    codeActionUtil,
    CodeActionKind,
    util,
} from 'brighterscript';

/**
 * Options accepted by the promises plugin factory.
 *
 * In most projects you don't need to set anything. The plugin auto-detects the
 * ropm install by scanning for `roku_modules/<alias>/promises.brs`. If that fails
 * (e.g. non-standard install layout) supply the alias explicitly:
 *
 * ```js
 * module.exports = require('@rokucommunity/promises')({ alias: 'myPromises' });
 * ```
 */
interface PromisesPluginOptions {
    /** The ropm alias(es) used when installing @rokucommunity/promises. When omitted the plugin scans roku_modules. */
    alias?: string | string[];
}

/** Diagnostic codes emitted by the promises plugin. */
enum PromisesDiagnosticCode {
    /** A context argument was passed but the inline callback has no parameter to receive it. */
    MissingContextParam = 'promises-missing-context-param',
    /** A chain expression was returned without calling `.toPromise()` first. */
    MissingToPromise = 'promises-missing-topromise',
    /** No context was passed but the inline callback declares extra params (the library passes a placeholder `0`). */
    UnexpectedParam = 'promises-unexpected-param',
    /** A `.then`/`.catch` callback without context declares no params, so it can't receive the value. */
    MissingValueParam = 'promises-missing-value-param',
}

/** The code and message of every diagnostic the plugin reports, so tests can build the exact diagnostics they expect. */
const DiagnosticMessages = {
    /**
     * @param displayName the function or method that was given a context (i.e. `promises.onThen`, `.then`)
     * @param missingParams the parameters to add (i.e. `context`, `value, context`)
     */
    missingContextParam: (displayName: string, missingParams: string) => ({
        code: PromisesDiagnosticCode.MissingContextParam,
        message: `'${displayName}' is given a context, but the callback can't receive it. Add \`${missingParams}\`.`
    }),
    /**
     * @param displayName the function or method the callback was passed to
     * @param valueName `value` for `.then` callbacks, `error` for `.catch` callbacks
     */
    missingValueParam: (displayName: string, valueName: string) => ({
        code: PromisesDiagnosticCode.MissingValueParam,
        message: `'${displayName}' callbacks are called with the ${valueName}. Add a \`${valueName}\` parameter.`
    }),
    /**
     * @param displayName the function or method the callback was passed to
     */
    unexpectedParam: (displayName: string) => ({
        code: PromisesDiagnosticCode.UnexpectedParam,
        message: `'${displayName}' has no context, so extra callback params get 0. Remove them or pass one.`
    }),
    missingToPromise: () => ({
        code: PromisesDiagnosticCode.MissingToPromise,
        message: `Chain returned without '.toPromise()'. Add it to return a Promise node.`
    })
};

const DEFAULT_NAMESPACE = 'promises';
const SOURCE = 'promises';

type ListenerKind = 'then' | 'catch' | 'finally';

/** The edit a quick fix applies, stored on the diagnostic so code actions can be built without re-parsing. */
type FixEdit = { insert: { position: Position; text: string } } | { remove: Range };

// ─────────────────────────────────────────────────────────────────────────────
// Name matching (BrightScript is case-insensitive, so everything is lowercased)
// ─────────────────────────────────────────────────────────────────────────────

/** `a`, `a.b`, `a.b.c` for variable / dotted-get chains; undefined for anything else. */
function getDottedName(expr: Expression | undefined): string | undefined {
    if (expr && isVariableExpression(expr)) {
        return expr.name.text;
    }
    if (expr && isDottedGetExpression(expr)) {
        const left = getDottedName(expr.obj);
        return left && expr.name?.text ? `${left}.${expr.name.text}` : undefined;
    }
    return undefined;
}

/** The prefix ropm gives flat (non-namespaced) functions: `rokucommunity.promises` -> `rokucommunity_promises_`. */
function flatPrefix(namespace: string): string {
    return `${namespace.toLowerCase().replace(/\./g, '_')}_`;
}

/**
 * If `callee` refers to one of our functions, returns its lowercase name (`onthen`, `chain`, ...), else undefined.
 * Matches namespace style (`promises.onThen`, `rokucommunity.promises.onThen`) and flat ropm style (`alias_onThen`).
 */
function getPromiseFnName(callee: Expression, namespaces: string[]): string | undefined {
    if (isDottedGetExpression(callee)) {
        const ns = getDottedName(callee.obj)?.toLowerCase();
        return ns && namespaces.some(n => n.toLowerCase() === ns) ? callee.name.text.toLowerCase() : undefined;
    }
    const name = getDottedName(callee)?.toLowerCase();
    const prefix = name && namespaces.map(flatPrefix).find(p => name.startsWith(p));
    return prefix ? name.slice(prefix.length) : undefined;
}

/** The lowercase method name if `callee` is `<something>.then|catch|finally`, else undefined. */
function getListenerMethod(callee: Expression): ListenerKind | undefined {
    const method = isDottedGetExpression(callee) ? callee.name.text.toLowerCase() : '';
    return ['then', 'catch', 'finally'].includes(method) ? method as ListenerKind : undefined;
}

/**
 * Walks back through `.then/.catch/.finally` calls to the `chain()` call at the root.
 * Returns null for anything else, including chains ended with `.toPromise()`.
 */
function findChainRoot(expr: Expression, namespaces: string[]): CallExpression | null {
    if (!isCallExpression(expr)) {
        return null;
    }
    if (getPromiseFnName(expr.callee, namespaces) === 'chain') {
        return expr;
    }
    return getListenerMethod(expr.callee) ? findChainRoot((expr.callee as any).obj, namespaces) : null;
}

/** True when a context argument is present (and is not the `invalid` literal). */
function hasContextArg(arg: Expression | undefined): boolean {
    return !!arg && !(isLiteralExpression(arg) && (arg as any).token?.kind === TokenKind.Invalid);
}

// ─────────────────────────────────────────────────────────────────────────────
// Diagnostics
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Checks one inline callback against the signature the library will call it with:
 * `.then/.catch` take `(value[, context])` and `.finally` takes `([context])`.
 * Context is only passed when one was supplied.
 */
function checkCallback(file: BscFile, displayName: string, kind: ListenerKind, fn: FunctionExpression, hasContext: boolean): BsDiagnostic | undefined {
    const valueName = kind === 'catch' ? 'error' : 'value';
    const expected = [kind === 'finally' ? undefined : valueName, hasContext ? 'context' : undefined].filter(Boolean) as string[];
    const actual = fn.parameters.length;
    if (actual === expected.length || !fn.range) {
        return undefined;
    }
    const missing = expected.slice(actual).join(', ');

    const make = (codeAndMessage: { code: PromisesDiagnosticCode; message: string }, fix: FixEdit | undefined): BsDiagnostic => ({
        ...codeAndMessage,
        file: file,
        range: fn.range,
        severity: DiagnosticSeverity.Warning,
        source: SOURCE,
        data: { fix: fix, newParams: missing }
    });

    if (actual < expected.length) {
        // add the missing params right after the last existing one (or just inside the parens)
        const anchor = actual === 0 ? fn.leftParen.range?.end : fn.parameters[actual - 1].range?.end;
        const text = (actual === 0 ? '' : ', ') + missing;
        const fix = anchor ? { insert: { position: anchor, text: text } } : undefined;
        return hasContext
            ? make(DiagnosticMessages.missingContextParam(displayName, missing), fix)
            : make(DiagnosticMessages.missingValueParam(displayName, valueName), fix);
    }

    if (hasContext) {
        return undefined; // more params than we pass, but a context was supplied: nothing we can say statically
    }
    // remove everything after the last expected param
    const start = expected.length === 0 ? fn.leftParen.range?.end : fn.parameters[expected.length - 1].range?.end;
    const end = fn.rightParen.range?.start;
    return make(
        DiagnosticMessages.unexpectedParam(displayName),
        start && end ? { remove: { start: start, end: end } } : undefined
    );
}

function checkFile(file: BscFile, namespaces: string[]): void {
    const diagnostics: BsDiagnostic[] = [];
    const checkInline = (displayName: string, kind: ListenerKind, callback: Expression | undefined, hasContext: boolean) => {
        // only inline function literals can be checked; variable references are skipped on purpose
        if (callback && isFunctionExpression(callback)) {
            const diag = checkCallback(file, displayName, kind, callback, hasContext);
            if (diag) {
                diagnostics.push(diag);
            }
        }
    };
    const directKinds: Record<string, ListenerKind> = { onthen: 'then', oncatch: 'catch', onfinally: 'finally' };

    (file.ast as any).walk(createVisitor({
        CallExpression: (node: CallExpression) => {
            // promises.onThen(promise, callback, context) and the other direct functions
            const direct = directKinds[getPromiseFnName(node.callee, namespaces) ?? ''];
            if (direct) {
                checkInline(getDottedName(node.callee) ?? '', direct, node.args[1], hasContextArg(node.args[2]));
                return;
            }

            // promises.chain(promise, context).then(callback) / .catch / .finally
            const method = getListenerMethod(node.callee);
            const root = method && findChainRoot((node.callee as any).obj, namespaces);
            if (root) {
                checkInline(`.${method}`, method, node.args[0], hasContextArg(root.args[1]));
            }
        },

        // return promises.chain(promise).then(cb)  <- the chain builder is a plain AA, not a Promise node
        ReturnStatement: (node) => {
            if (node.value && node.range && findChainRoot(node.value, namespaces)) {
                diagnostics.push({
                    ...DiagnosticMessages.missingToPromise(),
                    file: file,
                    range: node.range,
                    severity: DiagnosticSeverity.Warning,
                    source: SOURCE,
                    data: { fix: node.value.range ? { insert: { position: node.value.range.end, text: '.toPromise()' } } : undefined }
                });
            }
        }
    }), { walkMode: WalkMode.visitAllRecursive });

    if (diagnostics.length > 0) {
        file.addDiagnostics(diagnostics);
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// Quick fixes
// ─────────────────────────────────────────────────────────────────────────────

const FIX_TITLES: Record<string, { one: (d: BsDiagnostic) => string; all: (count: number) => string }> = {
    [PromisesDiagnosticCode.MissingContextParam]: {
        one: () => 'Add missing context parameter',
        all: n => `Add missing context parameter to all callbacks in file (${n})`
    },
    [PromisesDiagnosticCode.MissingValueParam]: {
        one: d => `Add missing '${d.data.newParams}' parameter`,
        all: n => `Add missing value parameter to all callbacks in file (${n})`
    },
    [PromisesDiagnosticCode.UnexpectedParam]: {
        one: () => 'Remove extra parameter(s)',
        all: n => `Remove extra parameter(s) from all callbacks in file (${n})`
    },
    [PromisesDiagnosticCode.MissingToPromise]: {
        one: () => 'Add \'.toPromise()\'',
        all: n => `Add '.toPromise()' to all chains in file (${n})`
    }
};

function toChange(srcPath: string, fix: FixEdit): InsertChange | DeleteChange {
    return 'insert' in fix
        ? { type: 'insert', filePath: srcPath, position: fix.insert.position, newText: fix.insert.text }
        : { type: 'delete', filePath: srcPath, range: fix.remove };
}

function getCodeActions(event: OnGetCodeActionsEvent) {
    const srcPath = event.file.srcPath;
    const fixable = (d: BsDiagnostic) => !!FIX_TITLES[d.code as string] && !!d.data?.fix;

    // one quick fix per diagnostic the editor asked about
    for (const diag of event.diagnostics.filter(fixable)) {
        event.codeActions.push(codeActionUtil.createCodeAction({
            title: FIX_TITLES[diag.code as string].one(diag),
            diagnostics: [diag],
            isPreferred: true,
            kind: CodeActionKind.QuickFix,
            changes: [toChange(srcPath, diag.data.fix)]
        }));
    }

    // "fix all in file" for each code that appears 2+ times
    const inFile = event.program.getDiagnostics().filter(d => d.file?.srcPath === srcPath && fixable(d));
    for (const code of Object.keys(FIX_TITLES)) {
        const matches = inFile.filter(d => d.code === code);
        if (matches.length > 1) {
            event.codeActions.push(codeActionUtil.createCodeAction({
                title: FIX_TITLES[code].all(matches.length),
                diagnostics: matches,
                kind: CodeActionKind.QuickFix,
                changes: matches.map(d => toChange(srcPath, d.data.fix))
            }));
        }
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// Hover and completions
// ─────────────────────────────────────────────────────────────────────────────

const HOVER_PARAMS: Record<ListenerKind, { name?: string; doc?: string }> = {
    then: { name: 'value', doc: 'the resolved value' },
    catch: { name: 'error', doc: 'the rejection value' },
    finally: {}
};

function buildHover(method: ListenerKind, hasContext: boolean): string {
    const { name, doc } = HOVER_PARAMS[method];
    const params = [name, hasContext ? 'context' : undefined].filter(Boolean);
    const lines = [
        name ? `- **${name}** — ${doc}` : undefined,
        hasContext ? '- **context** — the value passed to `chain()`' : undefined
    ].filter(Boolean);
    const docs = lines.length > 0 ? lines.join('\n') : 'Called when the chain settles regardless of outcome.';
    return `\`\`\`brightscript\n.${method}(function(${params.join(', ')})\n    ' ...\nend function)\n\`\`\`\n\n${docs}`;
}

/**
 * Given the text before the cursor, finds which promise function call we're inside (the last unclosed `(`)
 * and which argument index the cursor is at. Returns undefined when not inside one of our calls.
 */
function detectPromiseCall(beforeCursor: string, namespaces: string[]): { fn: string; argIndex: number } | undefined {
    let depth = 0;
    let openParen = -1;
    for (let i = beforeCursor.length - 1; i >= 0 && openParen < 0; i--) {
        if (beforeCursor[i] === ')') {
            depth++;
        } else if (beforeCursor[i] === '(' && depth-- === 0) {
            openParen = i;
        }
    }
    if (openParen < 0) {
        return undefined;
    }

    // count top-level commas between the paren and the cursor
    let argIndex = 0;
    let nested = 0;
    for (const ch of beforeCursor.slice(openParen + 1)) {
        if (ch === '(' || ch === '[') {
            nested++;
        } else if (ch === ')' || ch === ']') {
            nested--;
        } else if (ch === ',' && nested === 0) {
            argIndex++;
        }
    }

    // the callee must be `<namespace>.<fn>` or `<namespace>_<fn>`, starting at an identifier boundary
    const callee = beforeCursor.slice(0, openParen).trimEnd().toLowerCase();
    for (const fn of ['onthen', 'oncatch', 'onfinally', 'chain']) {
        for (const ns of namespaces) {
            for (const prefix of [`${ns.toLowerCase()}.`, flatPrefix(ns)]) {
                const start = callee.length - (prefix.length + fn.length);
                if (callee.endsWith(prefix + fn) && (start === 0 || !/[a-z0-9_.]/.test(callee[start - 1]))) {
                    return { fn: fn, argIndex: argIndex };
                }
            }
        }
    }
    return undefined;
}

function snippet(label: string, detail: string, params: string[], sortText: string): ProvideCompletionsEvent['completions'][number] {
    const stops = params.map((p, i) => `\${${i + 1}:${p}}`).join(', ');
    return {
        label: label,
        detail: detail,
        insertText: `function(${stops})\n\t$0\nend function`,
        insertTextFormat: 2, // LSP: Snippet
        kind: 15, // LSP: Snippet
        sortText: sortText
    };
}

function provideCompletions(event: ProvideCompletionsEvent, namespaces: string[]) {
    const text: string = (event.file as any).fileContents ?? '';
    const line = text.split(/\r?\n/)[event.position.line] ?? '';
    const call = detectPromiseCall(line.slice(0, event.position.character), namespaces);
    if (call?.argIndex !== 1) {
        return;
    }
    if (call.fn === 'onthen' || call.fn === 'oncatch') {
        event.completions.push(
            snippet('function(value, context)', 'Callback with context parameter', ['value', 'context'], '00'),
            snippet('function(value)', 'Callback (no context)', ['value'], '01')
        );
    } else if (call.fn === 'onfinally') {
        event.completions.push(
            snippet('function(context)', 'Finally callback with context', ['context'], '00'),
            snippet('function()', 'Finally callback (no context)', [], '01')
        );
    } else {
        event.completions.push({
            label: 'context',
            detail: 'Context value passed through the chain',
            // eslint-disable-next-line no-template-curly-in-string
            insertText: '${1:context}',
            insertTextFormat: 2,
            kind: 15,
            sortText: '00'
        });
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// Namespace / alias detection
// ─────────────────────────────────────────────────────────────────────────────

/** ropm turns the directory `rokucommunity_promises` into the BrighterScript namespace `rokucommunity.promises`. */
function withDottedForm(alias: string): string[] {
    return alias.includes('_') ? [alias, alias.replace(/_/g, '.')] : [alias];
}

/**
 * Builds the list of namespaces to watch: always `promises`, plus either the explicit `alias` option or every
 * `roku_modules/<alias>/promises.(brs|d.bs)` found in the program (ropm puts packages in `source/roku_modules/<alias>/`).
 */
function detectNamespaces(program: Program, options: PromisesPluginOptions): string[] {
    const result = new Set<string>([DEFAULT_NAMESPACE]);
    if (options.alias) {
        [options.alias].flat().flatMap(withDottedForm).forEach(a => result.add(a));
        return [...result];
    }
    for (const path of Object.keys((program as any).files ?? {})) {
        const alias = /roku_modules\/([^/]+)\/(?:source\/)?promises\.(?:brs|d\.bs)$/i.exec(path.replace(/\\/g, '/'))?.[1];
        if (alias) {
            withDottedForm(alias).forEach(a => result.add(a));
        }
    }
    return [...result];
}

// ─────────────────────────────────────────────────────────────────────────────
// Plugin factory
// ─────────────────────────────────────────────────────────────────────────────

/**
 * BrighterScript plugin that catches common @rokucommunity/promises mistakes at compile time.
 *
 * ```json
 * { "plugins": ["@rokucommunity/promises"] }
 * ```
 *
 * BrighterScript calls this factory with its own `{ version }` object. That has no `alias` key, so it behaves
 * like calling it with no options.
 */
function promisesPlugin(options: PromisesPluginOptions = {}): Plugin {
    let namespaces: string[] = [DEFAULT_NAMESPACE];

    return {
        name: SOURCE,

        // all project files (including roku_modules) are registered by now, so alias auto-detection is reliable
        beforeProgramValidate: (program: Program) => {
            namespaces = detectNamespaces(program, options);
        },

        afterFileValidate: (file: BscFile) => {
            if (isBrsFile(file)) {
                checkFile(file, namespaces);
            }
        },

        onGetCodeActions: getCodeActions,

        provideHover: (event) => {
            if (!isBrsFile(event.file)) {
                return;
            }
            (event.file.ast as any).walk(createVisitor({
                CallExpression: (node: CallExpression) => {
                    const method = getListenerMethod(node.callee);
                    const nameRange = (node.callee as any).name?.range;
                    if (!method || !util.rangeContains(nameRange, event.position)) {
                        return;
                    }
                    const root = findChainRoot((node.callee as any).obj, namespaces);
                    if (root) {
                        event.hovers.push({ contents: buildHover(method, hasContextArg(root.args[1])), range: nameRange });
                    }
                }
            }), { walkMode: WalkMode.visitAllRecursive });
        },

        provideCompletions: (event) => {
            if (isBrsFile(event.file)) {
                provideCompletions(event, namespaces);
            }
        }
    };
}

// eslint-disable-next-line @typescript-eslint/no-namespace
namespace promisesPlugin {
    /** Emitted when context is passed but the callback has no parameter to receive it. */
    export const MISSING_CONTEXT_PARAM_CODE = PromisesDiagnosticCode.MissingContextParam;
    /** Emitted when the callback declares extra parameters that will never receive a value. */
    export const UNEXPECTED_PARAM_CODE = PromisesDiagnosticCode.UnexpectedParam;
    /** Emitted when a `.then`/`.catch` callback without context declares no parameters. */
    export const MISSING_VALUE_PARAM_CODE = PromisesDiagnosticCode.MissingValueParam;
    export import DiagnosticCode = PromisesDiagnosticCode;
    /** The code and message of each diagnostic, for building expected diagnostics in tests */
    export const diagnosticMessages = DiagnosticMessages;
    export type Options = PromisesPluginOptions;
}

export = promisesPlugin;
