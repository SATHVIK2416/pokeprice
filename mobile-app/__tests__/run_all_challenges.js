// __tests__/run_all_challenges.js
// Master Empirical Challenger Runner for Milestone 2 Refactoring
global.__DEV__ = false;

const { spawnSync } = require('child_process');
const path = require('path');

const testSuites = [
    { name: 'tokenCache.js Stress Test', file: 'test_token_cache.js' },
    { name: 'imageService.js Stress Test', file: 'test_image_service.js' },
    { name: 'Relative Import & Export Symbol Resolution', file: 'test_import_resolution.js' },
    { name: 'Component Invariants, Hooks & Dead Code Integrity', file: 'test_components_integrity.js' },
    { name: 'Component Contracts & Hooks Stress Test', file: 'test_components_stress.js' },
];

console.log('================================================================');
console.log('       POKEPRICE FRONTEND MILESTONE 2: CHALLENGER HARNESS       ');
console.log('================================================================\n');

let totalPassed = 0;
let totalFailed = 0;
const results = [];

const startTime = Date.now();

for (const suite of testSuites) {
    const suitePath = path.join(__dirname, suite.file);
    console.log(`>>> RUNNING: ${suite.name} (${suite.file})`);
    const proc = spawnSync(process.execPath, [suitePath], {
        cwd: path.resolve(__dirname, '..'),
        encoding: 'utf8',
        env: { ...process.env, NODE_ENV: 'test' },
    });

    const output = proc.stdout + proc.stderr;
    const passMatches = output.match(/(?:\[PASS\]|PASS:)/g) || [];
    const failMatches = output.match(/(?:\[FAIL\]|FAIL:)/g) || [];

    const passed = passMatches.length;
    const failed = failMatches.length;

    totalPassed += passed;
    totalFailed += failed;

    results.push({
        name: suite.name,
        file: suite.file,
        code: proc.status,
        passed,
        failed,
        output: output.trim(),
    });

    if (proc.status === 0 && failed === 0) {
        console.log(`[PASSED] ${suite.name} (${passed} assertions, 0 failures)\n`);
    } else {
        console.error(`[FAILED] ${suite.name} (exit ${proc.status}, ${failed} failures)`);
        console.error(output);
        console.log('');
    }
}

const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);

console.log('================================================================');
console.log('                  CHALLENGER HARNESS SUMMARY                    ');
console.log('================================================================');
console.log(`Execution Time: ${elapsed}s`);
console.log(`Total Test Suites: ${testSuites.length}`);
console.log(`Total Assertions Passed: ${totalPassed}`);
console.log(`Total Assertions Failed: ${totalFailed}`);

for (const r of results) {
    const statusStr = (r.code === 0 && r.failed === 0) ? 'PASS' : 'FAIL';
    console.log(`  [${statusStr}] ${r.name.padEnd(50)} : ${r.passed} passed, ${r.failed} failed`);
}

console.log('================================================================\n');

if (totalFailed > 0) {
    console.error(`VERDICT: REJECT (${totalFailed} assertion failures)`);
    process.exit(1);
} else {
    console.log('VERDICT: APPROVE (All empirical stress tests passed with 0 failures)');
    process.exit(0);
}
