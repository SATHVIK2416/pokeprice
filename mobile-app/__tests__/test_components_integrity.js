// __tests__/test_components_integrity.js
// Empirical Challenger Suite: Component Invariants, Hook Order, Dead Code, and Style Integrity
global.__DEV__ = false;

const fs = require('fs');
const path = require('path');
const parser = require('@babel/parser');
const traverse = require('@babel/traverse').default;
const assert = require('assert');

console.log('=== RUNNING EMPIRICAL STRESS TESTS: Component & Dead Code Integrity ===\n');

const rootDir = path.resolve(__dirname, '..');
const srcDir = path.join(rootDir, 'src');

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

// -------------------------------------------------------------
// Test Category 1: HistoryItem.js Hook Ordering Invariant
// -------------------------------------------------------------
console.log('[Category 1: HistoryItem.js Hook Ordering]');

it('HistoryItem AST declares useEffect before conditional early return', () => {
    const filePath = path.join(srcDir, 'components', 'HistoryItem.js');
    const code = fs.readFileSync(filePath, 'utf8');
    const ast = parser.parse(code, { sourceType: 'module', plugins: ['jsx'] });

    let useEffectLine = -1;
    let earlyReturnLine = -1;

    traverse(ast, {
        CallExpression({ node }) {
            if (node.callee && node.callee.name === 'useEffect') {
                useEffectLine = node.loc.start.line;
            }
        },
        IfStatement({ node }) {
            if (node.test && node.test.type === 'UnaryExpression' && node.test.argument && node.test.argument.name === 'item') {
                earlyReturnLine = node.loc.start.line;
            }
        },
    });

    assert.ok(useEffectLine > 0, 'useEffect must be present in HistoryItem');
    assert.ok(earlyReturnLine > 0, 'early return (if (!item)) must be present in HistoryItem');
    assert.ok(
        useEffectLine < earlyReturnLine,
        `Hook order violation: useEffect (line ${useEffectLine}) must come BEFORE early return (line ${earlyReturnLine})`
    );
});

it('HistoryItem executes identical sequence of React hooks when item is null vs non-null', () => {
    const hooksCalled = [];
    const mockReact = {
        useRef: (val) => {
            hooksCalled.push({ type: 'useRef', val });
            return { current: val };
        },
        useEffect: (cb, deps) => {
            hooksCalled.push({ type: 'useEffect', deps });
        },
        createElement: (type, props, ...children) => ({ type, props, children }),
    };
    mockReact.default = mockReact;

    const mockReactNative = {
        View: 'View',
        Text: 'Text',
        Image: 'Image',
        TouchableOpacity: 'TouchableOpacity',
        StyleSheet: { create: (s) => s },
        Animated: {
            Value: function (v) { this.val = v; },
            parallel: () => ({ start: () => {} }),
            timing: () => ({}),
            spring: () => ({}),
            View: 'Animated.View',
        },
    };

    // Load HistoryItem code with mock React
    const filePath = path.join(srcDir, 'components', 'HistoryItem.js');
    const code = fs.readFileSync(filePath, 'utf8');
    const babel = require('@babel/core');
    const transpiled = babel.transformSync(code, {
        presets: ['@babel/preset-react'],
        plugins: ['@babel/plugin-transform-modules-commonjs'],
        configFile: false,
        babelrc: false,
        filename: filePath,
    }).code;

    const customRequire = (id) => {
        if (id === 'react') return mockReact;
        if (id === 'react-native') return mockReactNative;
        if (id.endsWith('constants')) return {
            COLORS: { surface: '#fff', surfaceAlt: '#eee', textPrimary: '#000', textSecondary: '#666', textTertiary: '#999', primary: '#f00' },
            TYPOGRAPHY: { sizes: { xs: 10, sm: 12, md: 14, lg: 16, xl: 20 } },
            SPACING: { xs: 4, sm: 8, md: 16 },
            BORDER_RADIUS: { sm: 4, md: 8 },
            SHADOWS: { sm: {} },
        };
        return require(id);
    };

    const moduleObj = { exports: {} };
    const fn = new Function('require', 'exports', 'module', transpiled);
    fn(customRequire, moduleObj.exports, moduleObj);
    const HistoryItem = moduleObj.exports.default;

    // Run 1: with item = null
    hooksCalled.length = 0;
    const resultNull = HistoryItem({ item: null });
    assert.strictEqual(resultNull, null);
    const hooksNull = [...hooksCalled];

    // Run 2: with item populated
    hooksCalled.length = 0;
    const mockItem = {
        cardName: 'Pikachu',
        variant: 'Holo',
        price: 49.99,
        currency: 'USD',
        imageUrl: 'https://example.com/pika.jpg',
        timestamp: new Date().toISOString(),
    };
    const resultNonNull = HistoryItem({ item: mockItem });
    assert.notStrictEqual(resultNonNull, null);
    const hooksNonNull = [...hooksCalled];

    // Compare hook counts and types
    assert.strictEqual(hooksNull.length, hooksNonNull.length, 'Hook count must be identical');
    for (let i = 0; i < hooksNull.length; i++) {
        assert.strictEqual(hooksNull[i].type, hooksNonNull[i].type, `Hook index ${i} type must match`);
    }
});

// -------------------------------------------------------------
// Test Category 2: Auth Components Integrity & Consumption
// -------------------------------------------------------------
console.log('\n[Category 2: Auth Components Existence & Props Compliance]');

for (const comp of ['AuthHeader', 'AuthDivider', 'AuthFooterLink']) {
    it(`src/components/auth/${comp}.js exists`, () => {
        const p = path.join(srcDir, 'components', 'auth', `${comp}.js`);
        assert.ok(fs.existsSync(p), `File missing: ${p}`);
    });
}

it('src/components/auth/index.js re-exports all auth components', () => {
    const p = path.join(srcDir, 'components', 'auth', 'index.js');
    const code = fs.readFileSync(p, 'utf8');
    assert.ok(code.includes('AuthHeader'), 'Missing AuthHeader export');
    assert.ok(code.includes('AuthDivider'), 'Missing AuthDivider export');
    assert.ok(code.includes('AuthFooterLink'), 'Missing AuthFooterLink export');
});

it('src/components/index.js re-exports auth components and splash/sync', () => {
    const p = path.join(srcDir, 'components', 'index.js');
    const code = fs.readFileSync(p, 'utf8');
    assert.ok(code.includes('AuthHeader'), 'Missing AuthHeader re-export in components/index.js');
    assert.ok(code.includes('AuthDivider'), 'Missing AuthDivider re-export in components/index.js');
    assert.ok(code.includes('AuthFooterLink'), 'Missing AuthFooterLink re-export in components/index.js');
    assert.ok(code.includes('AnimatedSplashScreen'), 'Missing AnimatedSplashScreen re-export');
    assert.ok(code.includes('AuthTokenSync'), 'Missing AuthTokenSync re-export');
});

it('LoginScreen.js consumes AuthHeader, AuthDivider, AuthFooterLink', () => {
    const p = path.join(srcDir, 'screens', 'LoginScreen.js');
    const code = fs.readFileSync(p, 'utf8');
    assert.ok(code.includes('<AuthHeader'), 'LoginScreen should use AuthHeader');
    assert.ok(code.includes('<AuthDivider'), 'LoginScreen should use AuthDivider');
    assert.ok(code.includes('<AuthFooterLink'), 'LoginScreen should use AuthFooterLink');
});

it('RegisterScreen.js consumes AuthHeader, AuthDivider, AuthFooterLink', () => {
    const p = path.join(srcDir, 'screens', 'RegisterScreen.js');
    const code = fs.readFileSync(p, 'utf8');
    assert.ok(code.includes('<AuthHeader'), 'RegisterScreen should use AuthHeader');
    assert.ok(code.includes('<AuthDivider'), 'RegisterScreen should use AuthDivider');
    assert.ok(code.includes('<AuthFooterLink'), 'RegisterScreen should use AuthFooterLink');
});

// -------------------------------------------------------------
// Test Category 3: Dead Code & Unused Import Elimination
// -------------------------------------------------------------
console.log('\n[Category 3: Dead Code Elimination]');

it('src/services/authService.js has been completely removed', () => {
    const p = path.join(srcDir, 'services', 'authService.js');
    assert.strictEqual(fs.existsSync(p), false, 'authService.js should be deleted');
});

it('src/components/ui/Skeleton.js does not import Dimensions', () => {
    const p = path.join(srcDir, 'components', 'ui', 'Skeleton.js');
    const code = fs.readFileSync(p, 'utf8');
    const ast = parser.parse(code, { sourceType: 'module', plugins: ['jsx'] });
    let importedDimensions = false;
    traverse(ast, {
        ImportSpecifier({ node }) {
            if (node.imported && node.imported.name === 'Dimensions') importedDimensions = true;
        },
    });
    assert.strictEqual(importedDimensions, false, 'Skeleton.js should not import Dimensions');
});

it('src/navigation/MainTabs.js does not import SPACING', () => {
    const p = path.join(srcDir, 'navigation', 'MainTabs.js');
    const code = fs.readFileSync(p, 'utf8');
    const ast = parser.parse(code, { sourceType: 'module', plugins: ['jsx'] });
    let importedSpacing = false;
    traverse(ast, {
        ImportSpecifier({ node }) {
            if (node.imported && node.imported.name === 'SPACING') importedSpacing = true;
        },
    });
    assert.strictEqual(importedSpacing, false, 'MainTabs.js should not import SPACING');
});

it('src/screens/ResetPasswordScreen.js does not import Alert', () => {
    const p = path.join(srcDir, 'screens', 'ResetPasswordScreen.js');
    const code = fs.readFileSync(p, 'utf8');
    const ast = parser.parse(code, { sourceType: 'module', plugins: ['jsx'] });
    let importedAlert = false;
    traverse(ast, {
        ImportSpecifier({ node }) {
            if (node.imported && node.imported.name === 'Alert') importedAlert = true;
        },
    });
    assert.strictEqual(importedAlert, false, 'ResetPasswordScreen.js should not import Alert');
});

it('src/components/ProgressIndicator.js does not declare unused svg circumference or strokeDashoffset', () => {
    const p = path.join(srcDir, 'components', 'ProgressIndicator.js');
    const code = fs.readFileSync(p, 'utf8');
    assert.strictEqual(code.includes('circumference'), false, 'Should not contain dead circumference');
    assert.strictEqual(code.includes('strokeDashoffset'), false, 'Should not contain dead strokeDashoffset');
});

// -------------------------------------------------------------
// Test Category 4: StyleSheet & Inline Style Optimization
// -------------------------------------------------------------
console.log('\n[Category 4: StyleSheet & Inline Style Optimization]');

it('App.js defines container in StyleSheet without inline style object', () => {
    const p = path.join(rootDir, 'App.js');
    const code = fs.readFileSync(p, 'utf8');
    assert.ok(code.includes('style={styles.container}'), 'App.js should use styles.container');
    assert.ok(code.includes('container: {'), 'App.js should define container in StyleSheet');
});

it('AnimatedSplashScreen.js defines content in StyleSheet without inline style object', () => {
    const p = path.join(srcDir, 'components', 'AnimatedSplashScreen.js');
    const code = fs.readFileSync(p, 'utf8');
    assert.ok(code.includes('styles.content'), 'AnimatedSplashScreen.js should use styles.content');
    assert.ok(code.includes('content: {'), 'AnimatedSplashScreen.js should define content in StyleSheet');
});

it('ScanButton.js defines touchContainer in StyleSheet without inline style object', () => {
    const p = path.join(srcDir, 'components', 'ScanButton.js');
    const code = fs.readFileSync(p, 'utf8');
    assert.ok(code.includes('styles.touchContainer'), 'ScanButton.js should use styles.touchContainer');
    assert.ok(code.includes('touchContainer: {'), 'ScanButton.js should define touchContainer in StyleSheet');
});

console.log(`\nResults: ${passCount} passed, ${failCount} failed.`);
if (failCount > 0) process.exit(1);

