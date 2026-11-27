// __tests__/test_token_cache.js
// Empirical Challenger Stress-Test Suite for src/utils/tokenCache.js
global.__DEV__ = false;

const fs = require('fs');
const path = require('path');
const babel = require('@babel/core');
const assert = require('assert');

console.log('=== RUNNING EMPIRICAL STRESS TESTS: tokenCache.js ===\n');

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

async function itAsync(desc, fn) {
    try {
        await fn();
        console.log(`  PASS: ${desc}`);
        passCount++;
    } catch (err) {
        console.error(`  FAIL: ${desc}`);
        console.error(`    ${err.message}`);
        failCount++;
    }
}

function loadTokenCache(platformOS, mockSecureStore = {}) {
    const filePath = path.resolve(__dirname, '../src/utils/tokenCache.js');
    const code = fs.readFileSync(filePath, 'utf8');
    const transpiled = babel.transformSync(code, {
        plugins: ['@babel/plugin-transform-modules-commonjs'],
        configFile: false,
        babelrc: false,
        filename: filePath,
    }).code;

    const mockReactNative = {
        Platform: { OS: platformOS }
    };

    const moduleExports = {};
    const moduleObj = { exports: moduleExports };

    const customRequire = (id) => {
        if (id === 'react-native') return mockReactNative;
        if (id === 'expo-secure-store') return mockSecureStore;
        return require(id);
    };

    const fn = new Function('require', 'exports', 'module', transpiled);
    fn(customRequire, moduleExports, moduleObj);

    return moduleObj.exports;
}

async function runTests() {
    // -------------------------------------------------------------
    // Test Category 1: Web Platform Behavior
    // -------------------------------------------------------------
    console.log('[Category 1: Web Platform Platform.OS === "web"]');

    it('returns undefined for named tokenCache export on web', () => {
        const mod = loadTokenCache('web');
        assert.strictEqual(mod.tokenCache, undefined, 'tokenCache named export must be undefined on web');
    });

    it('returns undefined for default export on web', () => {
        const mod = loadTokenCache('web');
        assert.strictEqual(mod.default, undefined, 'default export must be undefined on web');
    });

    it('does not invoke SecureStore methods on web at load time', () => {
        let invokedMethod = false;
        const mockStore = {
            getItemAsync: () => { invokedMethod = true; },
            setItemAsync: () => { invokedMethod = true; },
            deleteItemAsync: () => { invokedMethod = true; },
        };
        const mod = loadTokenCache('web', mockStore);
        assert.strictEqual(mod.tokenCache, undefined);
        assert.strictEqual(invokedMethod, false, 'SecureStore methods should not be invoked on web');
    });

    // -------------------------------------------------------------
    // Test Category 2: Native Platform (iOS & Android)
    // -------------------------------------------------------------
    console.log('\n[Category 2: Native Platform (iOS / Android)]');

    for (const os of ['ios', 'android']) {
        it(`exports tokenCache on ${os} matching Clerk TokenCache interface`, () => {
            const mod = loadTokenCache(os);
            const tc = mod.tokenCache;
            assert.ok(tc, `tokenCache must be defined on ${os}`);
            assert.strictEqual(typeof tc.getToken, 'function', 'getToken must be a function');
            assert.strictEqual(typeof tc.saveToken, 'function', 'saveToken must be a function');
            assert.strictEqual(typeof tc.clearToken, 'function', 'clearToken must be a function');
        });

        it(`default export equals named export on ${os}`, () => {
            const mod = loadTokenCache(os);
            assert.strictEqual(mod.default, mod.tokenCache, 'default export must equal named export');
        });
    }

    // -------------------------------------------------------------
    // Test Category 3: Functional Round-Trip Storage & Persistence
    // -------------------------------------------------------------
    console.log('\n[Category 3: Functional Persistence & Token Round-Trip]');

    await itAsync('saves, retrieves, and clears token successfully', async () => {
        const store = new Map();
        const mockSecureStore = {
            getItemAsync: async (key) => store.get(key) || null,
            setItemAsync: async (key, val) => { store.set(key, val); },
            deleteItemAsync: async (key) => { store.delete(key); },
        };

        const mod = loadTokenCache('ios', mockSecureStore);
        const tc = mod.tokenCache;

        // Initial check
        const initial = await tc.getToken('clerk_jwt');
        assert.strictEqual(initial, null, 'Initial token should be null');

        // Save token
        await tc.saveToken('clerk_jwt', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.test');
        const retrieved = await tc.getToken('clerk_jwt');
        assert.strictEqual(retrieved, 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.test');

        // Overwrite token
        await tc.saveToken('clerk_jwt', 'new_token_value');
        const updated = await tc.getToken('clerk_jwt');
        assert.strictEqual(updated, 'new_token_value');

        // Clear token
        await tc.clearToken('clerk_jwt');
        const afterClear = await tc.getToken('clerk_jwt');
        assert.strictEqual(afterClear, null, 'Token after clearToken should be null');
    });

    // -------------------------------------------------------------
    // Test Category 4: Error Resiliency & Exception Safety
    // -------------------------------------------------------------
    console.log('\n[Category 4: Error Resiliency & Exception Safety in Hostile Environment]');

    await itAsync('getToken catches SecureStore exceptions and returns null without throwing', async () => {
        const mockSecureStore = {
            getItemAsync: async () => { throw new Error('Keychain locked by system'); },
        };
        const mod = loadTokenCache('ios', mockSecureStore);
        const result = await mod.tokenCache.getToken('any_key');
        assert.strictEqual(result, null, 'getToken must return null on exception');
    });

    await itAsync('saveToken catches SecureStore exceptions and resolves gracefully without throwing', async () => {
        const mockSecureStore = {
            setItemAsync: async () => { throw new Error('Storage quota exceeded'); },
        };
        const mod = loadTokenCache('ios', mockSecureStore);
        // Must not throw
        let threw = false;
        try {
            await mod.tokenCache.saveToken('key', 'val');
        } catch (e) {
            threw = true;
        }
        assert.strictEqual(threw, false, 'saveToken must not throw when storage fails');
    });

    await itAsync('clearToken catches SecureStore exceptions and resolves gracefully without throwing', async () => {
        const mockSecureStore = {
            deleteItemAsync: async () => { throw new Error('Key not found or hardware error'); },
        };
        const mod = loadTokenCache('ios', mockSecureStore);
        let threw = false;
        try {
            await mod.tokenCache.clearToken('key');
        } catch (e) {
            threw = true;
        }
        assert.strictEqual(threw, false, 'clearToken must not throw when deletion fails');
    });

    // -------------------------------------------------------------
    // Test Category 5: Adversarial Boundary & Concurrency Tests
    // -------------------------------------------------------------
    console.log('\n[Category 5: Adversarial Inputs & High Concurrency]');

    await itAsync('handles empty string key and token', async () => {
        const store = new Map();
        const mockSecureStore = {
            getItemAsync: async (k) => (store.has(k) ? store.get(k) : null),
            setItemAsync: async (k, v) => { store.set(k, v); },
            deleteItemAsync: async (k) => { store.delete(k); },
        };
        const tc = loadTokenCache('android', mockSecureStore).tokenCache;

        await tc.saveToken('', '');
        const retrieved = await tc.getToken('');
        assert.strictEqual(retrieved, '');
        await tc.clearToken('');
        assert.strictEqual(await tc.getToken(''), null);
    });

    await itAsync('handles special characters and Clerk JWT naming format', async () => {
        const store = new Map();
        const mockSecureStore = {
            getItemAsync: async (k) => store.get(k) || null,
            setItemAsync: async (k, v) => { store.set(k, v); },
            deleteItemAsync: async (k) => { store.delete(k); },
        };
        const tc = loadTokenCache('ios', mockSecureStore).tokenCache;

        const clerkKey = '__clerk_client_jwt__';
        const specialToken = 'token.with.dots-and_underscores~and#special$symbols!🔥';
        await tc.saveToken(clerkKey, specialToken);
        assert.strictEqual(await tc.getToken(clerkKey), specialToken);
    });

    await itAsync('handles large token payloads (128 KB simulated JWT)', async () => {
        const store = new Map();
        const mockSecureStore = {
            getItemAsync: async (k) => store.get(k) || null,
            setItemAsync: async (k, v) => { store.set(k, v); },
            deleteItemAsync: async (k) => { store.delete(k); },
        };
        const tc = loadTokenCache('ios', mockSecureStore).tokenCache;

        const largeToken = 'A'.repeat(128 * 1024);
        await tc.saveToken('large_key', largeToken);
        const retrieved = await tc.getToken('large_key');
        assert.strictEqual(retrieved.length, 128 * 1024);
    });

    await itAsync('survives 100 concurrent async read/write operations without race condition crashes', async () => {
        const store = new Map();
        const mockSecureStore = {
            getItemAsync: async (k) => {
                await new Promise(r => setImmediate(r));
                return store.get(k) || null;
            },
            setItemAsync: async (k, v) => {
                await new Promise(r => setImmediate(r));
                store.set(k, v);
            },
            deleteItemAsync: async (k) => {
                await new Promise(r => setImmediate(r));
                store.delete(k);
            },
        };
        const tc = loadTokenCache('android', mockSecureStore).tokenCache;

        const ops = [];
        for (let i = 0; i < 100; i++) {
            ops.push(tc.saveToken(`key_${i}`, `val_${i}`));
        }
        await Promise.all(ops);

        const reads = [];
        for (let i = 0; i < 100; i++) {
            reads.push(tc.getToken(`key_${i}`));
        }
        const results = await Promise.all(reads);
        for (let i = 0; i < 100; i++) {
            assert.strictEqual(results[i], `val_${i}`);
        }
    });

    console.log(`\nResults: ${passCount} passed, ${failCount} failed.`);
    if (failCount > 0) process.exit(1);
}

runTests().catch(err => {
    console.error('Fatal test failure:', err);
    process.exit(1);
});

