// __tests__/test_import_resolution.js
// Empirical Challenger Suite: Complete Relative Import & Export Symbol Resolution
global.__DEV__ = false;

const fs = require('fs');
const path = require('path');
const parser = require('@babel/parser');
const traverse = require('@babel/traverse').default;
const assert = require('assert');

console.log('=== RUNNING EMPIRICAL STRESS TESTS: Relative Import & Export Resolution ===\n');

const rootDir = path.resolve(__dirname, '..');
const srcDir = path.join(rootDir, 'src');
const appJsPath = path.join(rootDir, 'App.js');

let passCount = 0;
let failCount = 0;

function it(desc, fn) {
    try {
        fn();
        console.log(`  PASS: ${desc}`);
        passCount++;
    } catch (err) {
        console.error(`  FAIL: ${desc}`);
        console.error(`    ${err.message}`);
        failCount++;
    }
}

// Helper to collect all JS files in src/
function getAllJsFiles(dir) {
    let files = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            if (!['node_modules', '.expo', 'dist', '__tests__'].includes(entry.name)) {
                files = files.concat(getAllJsFiles(fullPath));
            }
        } else if (entry.isFile() && (entry.name.endsWith('.js') || entry.name.endsWith('.jsx'))) {
            files.push(fullPath);
        }
    }
    return files;
}

const allProjectFiles = [appJsPath, ...getAllJsFiles(srcDir)];

// Cache ASTs and file exports
const fileDataCache = new Map();

function resolveRelativeTarget(fromFile, sourceStr) {
    const dir = path.dirname(fromFile);
    const candidate = path.resolve(dir, sourceStr);

    const extensions = ['', '.js', '.jsx', '/index.js', '/index.jsx'];
    for (const ext of extensions) {
        const p = candidate + ext;
        if (fs.existsSync(p) && fs.statSync(p).isFile()) {
            return path.normalize(p);
        }
    }
    return null;
}

function parseAndAnalyzeFile(filePath) {
    if (fileDataCache.has(filePath)) return fileDataCache.get(filePath);

    const code = fs.readFileSync(filePath, 'utf8');
    const ast = parser.parse(code, {
        sourceType: 'module',
        plugins: ['jsx'],
    });

    const namedExports = new Set();
    let hasDefaultExport = false;
    const reexports = []; // { source, specifiers: [{ local, exported }], isAll: boolean }
    const relativeImports = []; // { source, targetFile, specifiers: [{ type, importedName, localName }] }

    traverse(ast, {
        ExportDefaultDeclaration() {
            hasDefaultExport = true;
        },
        ExportNamedDeclaration({ node }) {
            if (node.declaration) {
                const decl = node.declaration;
                if (decl.declarations) {
                    for (const d of decl.declarations) {
                        const extractIds = (pattern) => {
                            if (!pattern) return;
                            if (pattern.type === 'Identifier') {
                                namedExports.add(pattern.name);
                            } else if (pattern.type === 'ObjectPattern') {
                                for (const prop of pattern.properties) {
                                    if (prop.type === 'ObjectProperty') {
                                        extractIds(prop.value);
                                    } else if (prop.type === 'RestElement') {
                                        extractIds(prop.argument);
                                    }
                                }
                            } else if (pattern.type === 'ArrayPattern') {
                                for (const elem of pattern.elements) {
                                    extractIds(elem);
                                }
                            }
                        };
                        extractIds(d.id);
                    }
                } else if (decl.id && decl.id.name) {
                    namedExports.add(decl.id.name);
                }
            } else if (node.specifiers) {
                if (node.source) {
                    // export { X as Y } from './foo'
                    const specs = node.specifiers.map(s => ({
                        local: s.local.name,
                        exported: s.exported.name,
                    }));
                    reexports.push({
                        source: node.source.value,
                        specifiers: specs,
                        isAll: false,
                    });
                } else {
                    // export { X }
                    for (const s of node.specifiers) {
                        namedExports.add(s.exported.name);
                    }
                }
            }
        },
        ExportAllDeclaration({ node }) {
            reexports.push({
                source: node.source.value,
                specifiers: [],
                isAll: true,
            });
        },
        ImportDeclaration({ node }) {
            const src = node.source.value;
            if (src.startsWith('.')) {
                const target = resolveRelativeTarget(filePath, src);
                const specs = node.specifiers.map(s => {
                    if (s.type === 'ImportDefaultSpecifier') {
                        return { type: 'default', importedName: 'default', localName: s.local.name };
                    } else if (s.type === 'ImportNamespaceSpecifier') {
                        return { type: 'namespace', importedName: '*', localName: s.local.name };
                    } else if (s.type === 'ImportSpecifier') {
                        return { type: 'named', importedName: s.imported.name, localName: s.local.name };
                    }
                });
                relativeImports.push({ source: src, targetFile: target, specifiers: specs });
            }
        },
    });

    const data = { filePath, namedExports, hasDefaultExport, reexports, relativeImports };
    fileDataCache.set(filePath, data);
    return data;
}

// Pre-parse all project files
for (const f of allProjectFiles) {
    parseAndAnalyzeFile(f);
}

// Function to resolve all available exports from a file (including transitive re-exports)
function getAvailableExports(filePath, visited = new Set()) {
    if (visited.has(filePath)) return { named: new Set(), hasDefault: false };
    visited.add(filePath);

    const data = fileDataCache.get(filePath);
    if (!data) return { named: new Set(), hasDefault: false };

    const allNamed = new Set(data.namedExports);
    let hasDefault = data.hasDefaultExport;

    for (const re of data.reexports) {
        if (re.source.startsWith('.')) {
            const target = resolveRelativeTarget(filePath, re.source);
            if (!target) continue;
            const targetExports = getAvailableExports(target, new Set(visited));

            if (re.isAll) {
                // export * from './foo'
                for (const name of targetExports.named) {
                    allNamed.add(name);
                }
            } else {
                // export { X as Y } from './foo'
                for (const spec of re.specifiers) {
                    if (spec.local === 'default') {
                        // export { default as X } from './foo'
                        allNamed.add(spec.exported);
                    } else {
                        allNamed.add(spec.exported);
                    }
                }
            }
        }
    }

    return { named: allNamed, hasDefault };
}

// -------------------------------------------------------------
// Test Category 1: Physical File Resolution
// -------------------------------------------------------------
console.log('[Category 1: Target File Path Resolution for All Relative Imports]');

let totalRelativeImportsChecked = 0;

for (const filePath of allProjectFiles) {
    const relPath = path.relative(rootDir, filePath);
    const data = fileDataCache.get(filePath);

    for (const imp of data.relativeImports) {
        totalRelativeImportsChecked++;
        it(`Resolves file target for ${relPath} -> ${imp.source}`, () => {
            assert.ok(imp.targetFile, `File not found on disk: "${imp.source}" imported by "${relPath}"`);
            assert.ok(fs.existsSync(imp.targetFile), `Target does not exist: "${imp.targetFile}"`);
        });
    }
}

console.log(`\nVerified ${totalRelativeImportsChecked} relative import declarations exist on disk.`);

// -------------------------------------------------------------
// Test Category 2: Named & Default Export Symbol Validation
// -------------------------------------------------------------
console.log('\n[Category 2: Exported Symbol Resolution (Named & Default Exports)]');

let totalSpecifiersChecked = 0;

for (const filePath of allProjectFiles) {
    const relPath = path.relative(rootDir, filePath);
    const data = fileDataCache.get(filePath);

    for (const imp of data.relativeImports) {
        if (!imp.targetFile) continue;
        const targetRelPath = path.relative(rootDir, imp.targetFile);
        const targetExports = getAvailableExports(imp.targetFile);

        for (const spec of imp.specifiers) {
            totalSpecifiersChecked++;
            if (spec.type === 'default') {
                it(`${relPath} imports default from ${targetRelPath}`, () => {
                    assert.ok(
                        targetExports.hasDefault,
                        `Module "${targetRelPath}" has no default export (imported by "${relPath}")`
                    );
                });
            } else if (spec.type === 'named') {
                it(`${relPath} imports named "${spec.importedName}" from ${targetRelPath}`, () => {
                    assert.ok(
                        targetExports.named.has(spec.importedName),
                        `Module "${targetRelPath}" does not export named identifier "${spec.importedName}" (imported by "${relPath}")`
                    );
                });
            } else if (spec.type === 'namespace') {
                it(`${relPath} imports namespace * from ${targetRelPath}`, () => {
                    assert.ok(targetExports.named.size > 0 || targetExports.hasDefault, `Target module "${targetRelPath}" is empty`);
                });
            }
        }
    }
}

console.log(`\nVerified ${totalSpecifiersChecked} imported specifiers match actual exported symbols.`);

// -------------------------------------------------------------
// Test Category 3: Circular Dependency Analysis
// -------------------------------------------------------------
console.log('\n[Category 3: Circular Dependency Cycle Detection]');

function detectCycles() {
    const adjList = new Map();
    for (const f of allProjectFiles) {
        adjList.set(f, []);
    }

    for (const f of allProjectFiles) {
        const data = fileDataCache.get(f);
        for (const imp of data.relativeImports) {
            if (imp.targetFile) {
                adjList.get(f).push(imp.targetFile);
            }
        }
        for (const re of data.reexports) {
            if (re.source.startsWith('.')) {
                const target = resolveRelativeTarget(f, re.source);
                if (target) adjList.get(f).push(target);
            }
        }
    }

    const visited = new Set();
    const recStack = new Set();
    const cycles = [];

    function dfs(node, pathStack) {
        visited.add(node);
        recStack.add(node);
        pathStack.push(node);

        const neighbors = adjList.get(node) || [];
        for (const neighbor of neighbors) {
            if (!visited.has(neighbor)) {
                dfs(neighbor, [...pathStack]);
            } else if (recStack.has(neighbor)) {
                const cycleStartIndex = pathStack.indexOf(neighbor);
                cycles.push([...pathStack.slice(cycleStartIndex), neighbor]);
            }
        }

        recStack.delete(node);
    }

    for (const f of allProjectFiles) {
        if (!visited.has(f)) {
            dfs(f, []);
        }
    }

    return cycles;
}

it('has zero circular dependency cycles across all internal modules', () => {
    const cycles = detectCycles();
    if (cycles.length > 0) {
        console.error('Detected dependency cycles:');
        for (const c of cycles) {
            console.error('  Cycle: ' + c.map(p => path.relative(rootDir, p)).join(' -> '));
        }
    }
    assert.strictEqual(cycles.length, 0, `Found ${cycles.length} circular dependency cycles`);
});

console.log(`\nTotal Checks: ${passCount} passed, ${failCount} failed.`);
if (failCount > 0) process.exit(1);

