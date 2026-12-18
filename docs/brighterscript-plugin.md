# BrighterScript plugin

`@rokucommunity/promises` ships with a [BrighterScript](https://github.com/rokucommunity/brighterscript) plugin that checks your promise code at compile time. It flags callbacks whose parameters don't match what the library passes them, and chains that are returned without `.toPromise()`. In VS Code you also get quick fixes, hover docs for chain callbacks, and callback snippets.

## Install

You need BrighterScript 0.69 or newer in your project, plus `@rokucommunity/promises` installed from npm (for example through [ropm](https://github.com/rokucommunity/ropm)).

Add the package to `plugins` in your `bsconfig.json`:

```json
{
    "plugins": ["@rokucommunity/promises"]
}
```

Run `npx bsc` (or reload VS Code) and the diagnostics show up. There is nothing else to configure for most projects. The package works as a plugin and as the promise library at once; ropm ignores the plugin and only copies the Roku files.

### How it finds the library

The plugin recognizes calls through any of these names:

| How you installed it | Calls it recognizes |
| --- | --- |
| Copied into your project, or the library's own repo | `promises.onThen(...)`, `promises.chain(...)` |
| ropm, default name | `rokucommunity.promises.onThen(...)` and `rokucommunity_promises_onThen(...)` |
| ropm with `--alias myProm` | `myProm.onThen(...)` and `myProm_onThen(...)` |

For ropm installs it detects the name by looking for `source/roku_modules/<name>/promises.brs` in your project. Matching is case-insensitive, like BrightScript.

> **Using an alias?** An aliased install lives in `node_modules` under the alias, so list that name instead: `"plugins": ["myProm"]`.

If your layout is unusual, pass the name yourself. That needs a small loader file in your project, for example `bsplugin-promises.js`:

```js
module.exports = require('@rokucommunity/promises')({ alias: 'myProm' });
// or several: { alias: ['myProm', 'other'] }
```

Then point `bsconfig.json` at the file: `"plugins": ["./bsplugin-promises.js"]`.

## What it flags

Callbacks should declare exactly the parameters the library passes. A context is only passed when you supply one:

| Listener | With context | Without context |
| --- | --- | --- |
| `.then()` / `.catch()` | `function(value, context)` | `function(value)` |
| `.finally()` | `sub(context)` | `sub()` |

When the count is wrong the library still calls your callback, but it logs `[promises.error]`, retries with other argument counts (each one costs an exception), and sometimes hands you a placeholder `0` in place of the context. The plugin catches this before it ships.

Everything below applies to the direct functions (`promises.onThen`, `onCatch`, `onFinally`) and to the chain API (`promises.chain(...).then/.catch/.finally`). Only inline `function`/`sub` callbacks are checked. A callback passed as a variable can't be checked statically, so it's skipped.

### promises-context-param-missing: context passed, callback can't receive it

```brighterscript
promises.onThen(promise, sub(response)
    print response
end sub, context)
```

```
source/main.bs:5:38 - warning BSpromises-context-param-missing: 'promises.onThen' is given a context, but the callback can't receive it. Add `context`.
```

Fix: `sub(response, context)`. The same applies to the chain API when `chain()` was given a context:

```brighterscript
promises.chain(promise, context).then(function(response)   ' promises-context-param-missing
    print response
end function)
```

### promises-extra-callback-param: callback declares more parameters than are passed

```brighterscript
promises.onThen(promise, sub(response, ctx)   ' no context was passed, so ctx would be 0
    print response
end sub)
```

Fix: remove `ctx`, or pass a context as the third argument.

### promises-missing-value-param: `.then` / `.catch` callback with no parameters

```brighterscript
promises.chain(promise).then(sub()   ' the value is always passed
    print "done"
end sub)
```

Fix: `sub(value)`. This is the one `.finally` never triggers, because a `.finally` callback without context correctly takes zero parameters.

### promises-chain-missing-to-promise: chain returned without `.toPromise()`

`promises.chain()` and everything after it returns a chain builder, which is a plain associative array. It isn't a Promise node, so anything that observes or awaits the result breaks.

```brighterscript
function loadData() as object
    return promises.chain(fetchData()).then(function(result)   ' promises-chain-missing-to-promise
        return promises.resolve(result.items)
    end function)
end function
```

Fix: end the chain with `.toPromise()`:

```brighterscript
function loadData() as object
    return promises.chain(fetchData()).then(function(result)
        return promises.resolve(result.items)
    end function).toPromise()
end function
```

This also applies to a chain returned from inside a `.then()` callback.

### Correct code is left alone

```brighterscript
promises.onThen(promise, sub(value, context) end sub, context)
promises.onFinally(promise, sub() end sub)
promises.chain(promise, context).then(function(value, context) end function).toPromise()
promises.onThen(promise, myCallback, context)      ' variable callbacks aren't checked
```

## Quick fixes

Every diagnostic has a quick fix (the lightbulb in VS Code, or `Ctrl+.`). When a file has two or more of the same diagnostic you also get a "fix all in file" action.

| Diagnostic | Quick fix |
| --- | --- |
| promises-context-param-missing | Add missing context parameter |
| promises-chain-missing-to-promise | Add `.toPromise()` |
| promises-extra-callback-param | Remove extra parameter(s) |
| promises-missing-value-param | Add missing `value` / `error` parameter |

## Editor help

- **Hover**: hover `.then`, `.catch` or `.finally` in a `promises.chain(...)` call to see the callback signature. It includes `context` when `chain()` was given one.
- **Completions**: when typing the callback argument of `onThen`, `onCatch`, `onFinally` or the context argument of `chain`, you get snippets like `function(value, context)` with tab stops.

## Turning diagnostics off

Diagnostics are warnings, so they don't fail a build. To silence a diagnostic for some files, use `diagnosticFilters`:

```json
{
    "diagnosticFilters": [
        { "src": "source/legacy/**/*.bs", "codes": ["promises-context-param-missing", "promises-missing-value-param"] }
    ]
}
```

The command line prints a `BS` prefix in front of every plugin code (`BSpromises-...`). Leave it off in filters and comments.

For a single line, use BrighterScript's comment: `' bs:disable-next-line: promises-extra-callback-param`.

## Diagnostic reference

| Diagnostic | Constant | Meaning |
| --- | --- | --- |
| `promises-context-param-missing` | `DiagnosticCode.ContextParamMissing` | Context passed, callback has no parameter for it |
| `promises-chain-missing-to-promise` | `DiagnosticCode.ChainMissingToPromise` | Chain returned without `.toPromise()` |
| `promises-extra-callback-param` | `DiagnosticCode.ExtraCallbackParam` | No context passed, callback declares extra parameter(s) |
| `promises-missing-value-param` | `DiagnosticCode.MissingValueParam` | `.then`/`.catch` callback (no context) declares no parameters |

## Limitations

- Only inline callbacks are checked, not callbacks stored in variables or defined elsewhere.
- A chain builder stored in a variable (`c = promises.chain(p, ctx)`, later `c.then(...)`) isn't followed. Call `.then` directly on the `chain()` expression to get checking.
- Detection relies on the call names above. A promise library under some other wrapper function isn't recognized.
