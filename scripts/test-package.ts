/**
 * This script is used to test the ropm package. It does the following:
 * 1. builds the ropm package
 * 2. renames the package so that npm caching won't accidentally use a cached version from a previous run
 * 3. installs the package with an alias (to ensure ropm is prefixing things correctly)
 * 4. do a brighterscript validation of the package to ensure there are no issues
 * 5. make sure ropm only copied Roku files into the project (not the BrighterScript plugin)
 * 6. load the bundled BrighterScript plugin and make sure it flags mistakes for both the default ropm name and a custom alias
 */

import { execSync, spawnSync } from 'child_process';
import * as fsExtra from 'fs-extra';
import * as semver from 'semver';
import * as path from 'path';
import * as assert from 'assert';

const rootDir = path.resolve(__dirname, '../');
const tempDir = path.resolve(rootDir, '.tmp');
const testProjectDir = path.resolve(tempDir, 'test-project');

//set during the `run()` function
let renamedPackagePath: string;

function run() {

    //make a temp directory
    fsExtra.emptydirSync(testProjectDir);

    execSync('npm i', { stdio: 'inherit' });
    execSync('npm run package', { stdio: 'inherit' });
    const tgzPackageName = fsExtra
        .readdirSync(rootDir)
        .filter((file) => file.endsWith('.tgz'))
        .sort((a, b) => {
            const aVersion = (/(\d+\.\d+\.\d+.*)\.tgz/).exec(a)?.[1];
            const bVersion = (/(\d+\.\d+\.\d+.*)\.tgz/).exec(b)?.[1];
            return semver.rcompare(aVersion, bVersion);
        })[0];
    const tgzPackagePath = path.resolve(rootDir, tgzPackageName);

    renamedPackagePath = `${tempDir}/${path.basename(tgzPackagePath.replace('.tgz', `-${Date.now()}.tgz`))}`;
    //rename the package so that npm caching won't accidentally use a cached version from a previous run
    fsExtra.moveSync(tgzPackagePath, renamedPackagePath);

    //create a temp project to test this package
    execSync(`npm init -y`, { cwd: testProjectDir, stdio: 'inherit' });
    execSync(`npm i brighterscript ropm --save-dev`, {
        cwd: testProjectDir,
        stdio: 'inherit'
    });
    //install the package
    execSync(`npm i "${renamedPackagePath}"`, {
        cwd: testProjectDir,
        stdio: 'inherit'
    });
    //do a ropm install
    execSync(`npx ropm install`, {
        cwd: testProjectDir,
        stdio: 'inherit'
    });
    verifyRopmOnlyCopiedRokuFiles(testProjectDir);

    //create a brighterscript project that uses the stuff from promises
    fsExtra.outputJsonSync(`${testProjectDir}/bsconfig.json`, {
        rootDir: testProjectDir,
        createPackage: false,
        diagnosticFilters: [
            //temporarily disable the "cannot find name" error since ropm has a bug with that...
            {
                'src': 'source/roku_modules/**/*.bs',
                'codes': [
                    1001
                ]
            },
        ]
    });
    fsExtra.outputFileSync(`${testProjectDir}/source/main.bs`, `
        import "pkg:/source/roku_modules/rokucommunity_promises/promises.brs"

        function main()
            'test a normal function from the lib
            promise = rokucommunity.promises.create()

            'use promise chaining
            result = rokucommunity.promises.chain(promise, function(result)
                return rokucommunity.promises.resolve("Hello world")
            end function).toPromise()

            'make sure the internal namespace exists
            uuid = rokucommunity.promises.internal.createUuid()
        end function
    `);

    //do a brighterscript validation of the package to ensure there are no issues
    execSync(`npx bsc --loglevel trace`, {
        cwd: testProjectDir,
        stdio: 'inherit'
    });

    verifyPlugin(testProjectDir, 'rokucommunity.promises', '@rokucommunity/promises', false);

    testCustomAlias();
}

/**
 * Installs the package again in a fresh project under a custom ropm alias, then checks the plugin picks the alias up.
 * (This is a separate project because ropm folds two installs of the same package into one folder.)
 */
function testCustomAlias() {
    const aliasProjectDir = path.resolve(tempDir, 'alias-project');
    fsExtra.emptydirSync(aliasProjectDir);
    execSync(`npm init -y`, { cwd: aliasProjectDir, stdio: 'inherit' });
    execSync(`npm i brighterscript ropm --save-dev`, { cwd: aliasProjectDir, stdio: 'inherit' });
    execSync(`npm i "myprom@file:${renamedPackagePath}"`, { cwd: aliasProjectDir, stdio: 'inherit' });
    execSync(`npx ropm install`, { cwd: aliasProjectDir, stdio: 'inherit' });
    fsExtra.outputJsonSync(`${aliasProjectDir}/bsconfig.json`, {
        rootDir: aliasProjectDir,
        createPackage: false,
        diagnosticFilters: [{ 'src': 'source/roku_modules/**/*.bs', 'codes': [1001] }]
    });
    verifyRopmOnlyCopiedRokuFiles(aliasProjectDir);
    verifyPlugin(aliasProjectDir, 'myprom', 'myprom', true);
}

/**
 * ropm copies every folder under the package's `packageRootDir`, so anything non-Roku (like the BrighterScript plugin)
 * must live outside of it or it ends up in the consumer's project.
 */
function verifyRopmOnlyCopiedRokuFiles(projectDir: string) {
    const allowed = ['source', 'components', 'node_modules', '.git'];
    const unexpected = fsExtra.readdirSync(projectDir).filter((name) => {
        return !allowed.includes(name) && !/^(package(-lock)?\.json|bsconfig\.json|.*\.js)$/.exec(name);
    });
    assert.deepStrictEqual(unexpected, [], `ropm copied unexpected folders into the project: ${unexpected.join(', ')}`);
    for (const dir of ['source', 'components']) {
        const jsFiles = fsExtra.readdirSync(`${projectDir}/${dir}`, { recursive: true } as any)
            .map(String)
            .filter((file) => /\.(js|ts|map)$/.exec(file));
        assert.deepStrictEqual(jsFiles, [], `unexpected non-Roku files in ${dir}/: ${jsFiles.join(', ')}`);
    }
}

/**
 * Loads the plugin from the installed package and checks that it flags one of each mistake through the given
 * namespace (the dotted namespace, the flat `ns_fn` style, and `.toPromise()`), but leaves correct code alone.
 * @param projectDir the project the package was installed into
 * @param namespace the ropm namespace the package was installed under, e.g. `rokucommunity.promises` or `myprom`
 * @param npmName the folder name in `node_modules` the plugin is loaded from (an aliased install uses the alias)
 * @param useLoaderFile true to load through a `bsplugin-*.js` file (needed to pass options), false to list the package name in `plugins`
 */
function verifyPlugin(projectDir: string, namespace: string, npmName: string, useLoaderFile: boolean) {
    const flat = namespace.replace(/\./g, '_');
    fsExtra.outputFileSync(`${projectDir}/bsplugin-promises.js`, `module.exports = require('${npmName}')();`);
    const bsconfigPath = `${projectDir}/bsconfig.json`;
    const bsconfig = fsExtra.readJsonSync(bsconfigPath);
    bsconfig.plugins = [useLoaderFile ? './bsplugin-promises.js' : npmName];
    fsExtra.outputJsonSync(bsconfigPath, bsconfig);

    fsExtra.outputFileSync(`${projectDir}/source/plugin-check.bs`, `
        sub pluginCheck(p as object, ctx as object)
            'promises-context-param-missing: context passed but callback can't receive it
            ${namespace}.onThen(p, sub(v)
            end sub, ctx)
            'promises-extra-callback-param: extra param with no context
            ${namespace}.chain(p).then(sub(v, extra)
            end sub)
            'promises-missing-value-param: flat function style, no params
            ${flat}_onCatch(p, sub()
            end sub)
            'correct usage must not be flagged
            ${namespace}.onThen(p, sub(v, c)
            end sub, ctx)
            ${namespace}.onFinally(p, sub()
            end sub)
        end sub
        function pluginCheckReturn(p as object) as object
            'promises-chain-missing-to-promise: chain returned without .toPromise()
            return ${namespace}.chain(p).then(sub(v)
            end sub)
        end function
    `);

    const result = spawnSync('npx', ['bsc', '--loglevel', 'warn'], { cwd: projectDir, encoding: 'utf8', shell: true });
    const output = `${result.stdout}${result.stderr}`;
    console.log(output);
    const codes = [...output.matchAll(/plugin-check\.bs:\d+:\d+ - warning (?:BS)?(promises-[a-z-]+):/g)].map((m) => m[1]).sort();
    assert.deepStrictEqual(codes, ['promises-chain-missing-to-promise', 'promises-context-param-missing', 'promises-extra-callback-param', 'promises-missing-value-param'], `unexpected plugin diagnostics for ${namespace}:\n${output}`);
    assert.ok(!/error BS/.exec(output), `unexpected compile errors for ${namespace}:\n${output}`);
}

try {
    run();
    console.log('\n\ntest package script completed successfully');
} finally {
    if (!process.argv.includes('--noclean')) {
        fsExtra.removeSync(tempDir);
        fsExtra.removeSync(renamedPackagePath);
    }
}
