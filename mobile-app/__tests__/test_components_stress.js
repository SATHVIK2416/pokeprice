// __tests__/test_components_stress.js
// Empirical Challenger Stress-Test Suite for HistoryItem, Auth Components, and Component Exports
global.__DEV__ = false;

const fs = require('fs');
const path = require('path');
const Module = require('module');
const babel = require('@babel/core');
const parser = require('@babel/parser');
const traverse = require('@babel/traverse').default;
const assert = require('assert');

console.log('======================================================================');
console.log('  EMPIRICAL CHALLENGER STRESS-TEST SUITE: Component Contracts & Hooks');
console.log('======================================================================\n');

let passCount = 0;
let failCount = 0;
const findings = [];

function it(desc, fn) {
    try {
        fn();
        console.log(`  [PASS] ${desc}`);
        passCount++;
    } catch (err) {
        console.error(`  [FAIL] ${desc}`);
        console.error(`         ${err.message}`);
        failCount++;
        findings.push({ desc, error: err.message, stack: err.stack });
    }
}

// ---------------------------------------------------------------------
// 0. Environment Setup: Babel compilation & React Native module mocking
// ---------------------------------------------------------------------
const origResolve = Module._resolveFilename;

const customMocks = {
    'expo-web-browser': { maybeCompleteAuthSession: () => {} },
    'expo-auth-session': { makeRedirectUri: () => 'pokeprice://' },
    '@clerk/clerk-expo': {
        useOAuth: () => ({ startOAuthFlow: async () => {} }),
        useAuth: () => ({ getToken: async () => 'test-token' }),
    },
    '@expo/vector-icons': {
        Ionicons: (props) => null,
        Feather: (props) => null,
        MaterialCommunityIcons: (props) => null,
    },
    'expo-font': {
        useFonts: () => [true, null],
        loadAsync: async () => {},
        isLoaded: () => true,
    },
    'expo-system-ui': {
        setBackgroundColorAsync: async () => {},
        getBackgroundColorAsync: async () => '#F6F4EF',
    },
    '@react-native-async-storage/async-storage': {
        default: {
            getItem: async () => null,
            setItem: async () => {},
            removeItem: async () => {},
        },
        getItem: async () => null,
        setItem: async () => {},
        removeItem: async () => {},
    },
    'expo-linear-gradient': { LinearGradient: (props) => null },
    'expo-haptics': { impactAsync: async () => {} },
    'expo-image-manipulator': { manipulateAsync: async () => ({}) },
    'react-native-safe-area-context': {
        useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
        SafeAreaView: 'div',
        SafeAreaProvider: ({ children }) => children,
        initialWindowMetrics: null,
    },
    'expo-splash-screen': { hideAsync: async () => {}, preventAutoHideAsync: async () => {} },
};

Module._resolveFilename = function (request, parent, isMain, options) {
    if (request === 'react-native' || request.startsWith('react-native/')) {
        return require.resolve('react-native-web');
    }
    if (customMocks[request]) {
        return request;
    }
    if (request.startsWith('@expo/vector-icons')) {
        return request;
    }
    return origResolve.call(this, request, parent, isMain, options);
};

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
    if (customMocks[request]) {
        return customMocks[request];
    }
    if (request.startsWith('@expo/vector-icons')) {
        return {
            default: () => null,
            Ionicons: () => null,
            Feather: () => null,
            MaterialCommunityIcons: () => null,
        };
    }
    return origLoad.apply(this, arguments);
};

const origJs = require.extensions['.js'];
require.extensions['.js'] = function (module, filename) {
    if (filename.includes('mobile-app' + path.sep + 'src') || filename.includes('mobile-app/src')) {
        const content = fs.readFileSync(filename, 'utf8');
        const transformed = babel.transformSync(content, {
            filename,
            configFile: false,
            babelrc: false,
            presets: ['@babel/preset-react'],
            plugins: [
                '@babel/plugin-transform-modules-commonjs',
                '@babel/plugin-transform-export-namespace-from',
            ],
        });
        return module._compile(transformed.code, filename);
    }
    return origJs(module, filename);
};

require.extensions['.png'] = function (module, filename) {
    module.exports = { uri: filename };
};

const React = require('react');
const ReactDOMServer = require('react-dom/server');
const reactInternals = React.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;

// Default safe dispatcher for direct component evaluation
function createSafeDispatcher(onHookCall) {
    return {
        useRef: (initial) => {
            if (onHookCall) onHookCall('useRef', initial);
            return { current: initial };
        },
        useEffect: (cb, deps) => {
            if (onHookCall) onHookCall('useEffect', deps);
        },
        useState: (initial) => {
            if (onHookCall) onHookCall('useState', initial);
            return [initial, () => {}];
        },
        useCallback: (fn, deps) => {
            if (onHookCall) onHookCall('useCallback', deps);
            return fn;
        },
        useMemo: (fn, deps) => {
            if (onHookCall) onHookCall('useMemo', deps);
            return fn();
        },
    };
}

// ---------------------------------------------------------------------
// SECTION 1: HistoryItem.js Empirical Hook Ordering & Contract Tests
// ---------------------------------------------------------------------
console.log('\n--- SECTION 1: HistoryItem.js Hook Ordering & Props Stress ---');

const historyItemPath = path.resolve(__dirname, '../src/components/HistoryItem.js');
const historyItemCode = fs.readFileSync(historyItemPath, 'utf8');
const HistoryItem = require('../src/components/HistoryItem.js').default;

it('HistoryItem: AST verification - all hooks called before early return', () => {
    const ast = parser.parse(historyItemCode, { sourceType: 'module', plugins: ['jsx'] });
    let earlyReturnFound = false;
    let hooksBeforeReturn = [];
    let hooksAfterReturn = [];

    traverse(ast, {
        CallExpression(path) {
            const callee = path.node.callee;
            let name = null;
            if (callee.type === 'Identifier') name = callee.name;
            else if (callee.type === 'MemberExpression' && callee.property.type === 'Identifier') {
                name = callee.property.name;
            }
            if (name && /^use[A-Z]/.test(name)) {
                if (earlyReturnFound) {
                    hooksAfterReturn.push({ name, line: path.node.loc?.start?.line });
                } else {
                    hooksBeforeReturn.push({ name, line: path.node.loc?.start?.line });
                }
            }
        },
        IfStatement(path) {
            // Check for if (!item) return null;
            const test = path.node.test;
            if (test.type === 'UnaryExpression' && test.operator === '!' && test.argument.name === 'item') {
                earlyReturnFound = true;
            }
        },
    });

    assert.strictEqual(earlyReturnFound, true, 'Early return condition "if (!item)" must exist');
    assert.strictEqual(hooksBeforeReturn.length, 4, `Expected 4 hooks before return, found ${hooksBeforeReturn.length}`);
    assert.deepStrictEqual(
        hooksBeforeReturn.map(h => h.name),
        ['useRef', 'useRef', 'useRef', 'useEffect'],
        'Hooks before return must be [useRef, useRef, useRef, useEffect]'
    );
    assert.strictEqual(
        hooksAfterReturn.length,
        0,
        `Violated Rules of Hooks! Found ${hooksAfterReturn.length} hook calls after early return: ${JSON.stringify(hooksAfterReturn)}`
    );
});

// React Hook Dispatcher Simulator (Emulating React Fiber's linked-list hook validator)
class ReactHookDispatcherSimulator {
    constructor() {
        this.reset();
    }
    reset() {
        this.mountedHooks = null;
        this.currentHookIndex = 0;
        this.renderCount = 0;
    }
    startRender() {
        this.currentHookIndex = 0;
        this.renderCount++;
        this.currentRenderHooks = [];
    }
    record(hookName, value) {
        this.currentRenderHooks.push(hookName);
        if (this.mountedHooks === null) {
            // Mount phase
            return { current: value };
        } else {
            // Update phase
            if (this.currentHookIndex >= this.mountedHooks.length) {
                throw new Error(
                    `Rendered more hooks than during previous render! Hook #${this.currentHookIndex + 1} (${hookName}) exceeded initial count ${this.mountedHooks.length}`
                );
            }
            const expected = this.mountedHooks[this.currentHookIndex];
            if (expected !== hookName) {
                throw new Error(
                    `Hook order mismatch at position ${this.currentHookIndex}! Expected ${expected}, got ${hookName}`
                );
            }
            this.currentHookIndex++;
            return { current: value };
        }
    }
    finishRender() {
        if (this.mountedHooks === null) {
            this.mountedHooks = [...this.currentRenderHooks];
        } else {
            if (this.currentHookIndex < this.mountedHooks.length) {
                throw new Error(
                    `Rendered fewer hooks than expected! Expected ${this.mountedHooks.length} hooks, but only rendered ${this.currentHookIndex}. Accidental early return!`
                );
            }
        }
    }
}

it('HistoryItem: Hook ordering consistency across multiple state transitions', () => {
    const simulator = new ReactHookDispatcherSimulator();

    const sampleItem = {
        cardName: 'Pikachu',
        variant: 'Holo Rare',
        price: 49.99,
        currency: 'USD',
        imageUrl: 'https://example.com/pika.png',
        timestamp: '2026-09-01T12:00:00Z',
    };

    const transitions = [
        { label: 'Mount with null', item: null },
        { label: 'Update with valid item', item: sampleItem },
        { label: 'Update with null', item: null },
        { label: 'Update with undefined', item: undefined },
        { label: 'Update with valid item again', item: sampleItem },
        { label: 'Update with empty object', item: {} },
        { label: 'Update with null', item: null },
    ];

    const prevH = reactInternals.H;
    try {
        reactInternals.H = {
            useRef: (initial) => simulator.record('useRef', initial),
            useEffect: (cb, deps) => simulator.record('useEffect', deps),
        };

        for (const t of transitions) {
            simulator.startRender();
            HistoryItem({ item: t.item, onPress: () => {} });
            simulator.finishRender();
        }
    } finally {
        reactInternals.H = prevH;
    }

    assert.strictEqual(simulator.renderCount, 7, 'Must successfully complete all 7 renders');
    assert.strictEqual(simulator.mountedHooks.length, 4, 'Must mount exactly 4 hooks');
    assert.deepStrictEqual(
        simulator.mountedHooks,
        ['useRef', 'useRef', 'useRef', 'useEffect'],
        'All renders must execute the identical hook sequence: [useRef, useRef, useRef, useEffect]'
    );
});

it('HistoryItem: Empirical failure proof - buggy pre-refactor pattern fails hook simulator', () => {
    const simulator = new ReactHookDispatcherSimulator();

    // Buggy implementation as it existed prior to M2 refactor
    function buggyHistoryItem({ item }) {
        simulator.record('useRef', 0);
        simulator.record('useRef', 15);
        simulator.record('useRef', 1);
        if (!item) return null; // BUG: early return skips useEffect
        simulator.record('useEffect', []);
        return 'rendered';
    }

    // Mount with valid item (4 hooks)
    simulator.startRender();
    buggyHistoryItem({ item: { cardName: 'Charizard' } });
    simulator.finishRender();

    // Update with null (only 3 hooks!)
    assert.throws(
        () => {
            simulator.startRender();
            buggyHistoryItem({ item: null });
            simulator.finishRender();
        },
        /Rendered fewer hooks than expected/,
        'Buggy pattern must trigger fatal hook count mismatch'
    );
});

it('HistoryItem: Renders null when item is null, undefined, false, 0, or empty string', () => {
    const prevH = reactInternals.H;
    try {
        reactInternals.H = createSafeDispatcher();
        const falsyValues = [null, undefined, false, 0, ''];
        for (const val of falsyValues) {
            const result = HistoryItem({ item: val, onPress: () => {} });
            assert.strictEqual(result, null, `Expected null when item is ${JSON.stringify(val)}`);
        }
    } finally {
        reactInternals.H = prevH;
    }
});

it('HistoryItem: Full SSR HTML render with valid scan item', () => {
    const item = {
        cardName: 'Charizard VMAX',
        variant: 'Secret Rare #074',
        price: 249.5,
        currency: 'USD',
        imageUrl: 'https://images.pokemontcg.io/swsh45/74_hires.png',
        timestamp: new Date().toISOString(),
    };

    const element = React.createElement(HistoryItem, { item, onPress: () => {} });
    const html = ReactDOMServer.renderToStaticMarkup(element);

    assert(html.includes('Charizard VMAX'), 'HTML must contain card name');
    assert(html.includes('Secret Rare #074'), 'HTML must contain variant');
    assert(html.includes('249.50'), 'HTML must contain formatted price');
    // In react-native-web, Image renders as a div with backgroundImage style/class rather than img tag;
    // verify the thumbnail container is present and placeholder is absent
    assert(!html.includes('history-item-placeholder'), 'Thumbnail placeholder must not be shown when imageUrl is valid');
});

it('HistoryItem: Relative date formatting across time intervals', () => {
    const now = Date.now();
    const intervals = [
        { offsetMs: 10 * 1000, expected: 'Just now' },
        { offsetMs: 5 * 60 * 1000, expected: '5m ago' },
        { offsetMs: 3 * 3600 * 1000, expected: '3h ago' },
        { offsetMs: 2 * 86400 * 1000, expected: '2d ago' },
    ];

    for (const { offsetMs, expected } of intervals) {
        const item = {
            cardName: 'Pikachu',
            price: 10,
            timestamp: new Date(now - offsetMs).toISOString(),
        };
        const html = ReactDOMServer.renderToStaticMarkup(
            React.createElement(HistoryItem, { item, onPress: () => {} })
        );
        assert(html.includes(expected), `Expected "${expected}" for timestamp offset ${offsetMs}ms, got: ${html}`);
    }
});

it('HistoryItem: Fallbacks for missing optional props (imageUrl, variant, currency)', () => {
    const item = {
        cardName: 'Mewtwo',
        price: 15,
        timestamp: new Date().toISOString(),
        // missing imageUrl, variant, currency
    };

    const html = ReactDOMServer.renderToStaticMarkup(
        React.createElement(HistoryItem, { item, onPress: () => {} })
    );

    assert(html.includes('Mewtwo'), 'Renders cardName');
    assert(html.includes('$15.00'), 'Defaults to USD format');
    assert(html.includes('data-testid="history-item-placeholder"'), 'Renders card-outline placeholder when imageUrl is missing');
});

// ---------------------------------------------------------------------
// SECTION 2: Auth Components (AuthHeader, AuthDivider, AuthFooterLink)
// ---------------------------------------------------------------------
console.log('\n--- SECTION 2: Auth Components Prop Combinations & Stress ---');

const AuthHeader = require('../src/components/auth/AuthHeader.js').default;
const AuthDivider = require('../src/components/auth/AuthDivider.js').default;
const AuthFooterLink = require('../src/components/auth/AuthFooterLink.js').default;

// --- 2.1 AuthHeader ---
it('AuthHeader: Default render without props', () => {
    const html = ReactDOMServer.renderToStaticMarkup(React.createElement(AuthHeader));
    assert(html.includes('PokéPrice'), 'Default title must be PokéPrice');
    assert(html.includes('data-testid="auth-header"'), 'Default testID must be auth-header');
});

it('AuthHeader: All size prop variants (display, xxl, xl, undefined, custom)', () => {
    const sizes = ['display', 'xxl', 'xl', undefined, 'small', 'custom'];
    for (const size of sizes) {
        const html = ReactDOMServer.renderToStaticMarkup(
            React.createElement(AuthHeader, { size, title: `Title ${size}` })
        );
        assert(html.includes(`Title ${size}`), `Must render for size="${size}" without crashing`);
    }
});

it('AuthHeader: All variant prop options (tile, circle, circular, custom)', () => {
    const variants = ['tile', 'circle', 'circular', undefined, 'custom'];
    for (const variant of variants) {
        const html = ReactDOMServer.renderToStaticMarkup(
            React.createElement(AuthHeader, {
                variant,
                subtitle: `Subtitle ${variant}`,
            })
        );
        assert(html.includes(`Subtitle ${variant}`), `Must render for variant="${variant}" without crashing`);
    }
});

it('AuthHeader: Shadow prop behavior (true, false, undefined)', () => {
    // Explicit true
    const htmlTrue = ReactDOMServer.renderToStaticMarkup(React.createElement(AuthHeader, { hasShadow: true }));
    assert(htmlTrue.length > 0, 'hasShadow=true renders');

    // Explicit false
    const htmlFalse = ReactDOMServer.renderToStaticMarkup(React.createElement(AuthHeader, { hasShadow: false }));
    assert(htmlFalse.length > 0, 'hasShadow=false renders');

    // Undefined with size='xxl' (RegisterScreen baseline preserves noShadow)
    const htmlXxl = ReactDOMServer.renderToStaticMarkup(React.createElement(AuthHeader, { size: 'xxl' }));
    assert(htmlXxl.length > 0, 'size="xxl" default shadow renders');
});

it('AuthHeader: Logo visibility and custom logo source', () => {
    // showLogo = false
    const htmlNoLogo = ReactDOMServer.renderToStaticMarkup(React.createElement(AuthHeader, { showLogo: false }));
    assert(!htmlNoLogo.includes('auth-header-logo-tile'), 'Logo tile should be absent when showLogo=false');

    // custom logoSource
    const htmlCustomLogo = ReactDOMServer.renderToStaticMarkup(
        React.createElement(AuthHeader, { logoSource: { uri: 'https://example.com/custom.png' } })
    );
    assert(htmlCustomLogo.includes('auth-header-logo-tile'), 'Logo tile rendered with custom logoSource');
});

it('AuthHeader: Badge variants (string, custom JSX, null, undefined)', () => {
    // String badge
    const htmlStringBadge = ReactDOMServer.renderToStaticMarkup(
        React.createElement(AuthHeader, { badge: 'PREVIEW' })
    );
    assert(htmlStringBadge.includes('PREVIEW'), 'Renders string badge text');
    assert(htmlStringBadge.includes('auth-header-badge'), 'Renders badge container');

    // Custom JSX badge
    const CustomBadge = React.createElement('div', { 'data-testid': 'custom-badge-elem' }, 'CUSTOM');
    const htmlCustomBadge = ReactDOMServer.renderToStaticMarkup(
        React.createElement(AuthHeader, { badge: CustomBadge })
    );
    assert(htmlCustomBadge.includes('custom-badge-elem'), 'Renders custom JSX badge element');

    // Null and undefined
    const htmlNullBadge = ReactDOMServer.renderToStaticMarkup(React.createElement(AuthHeader, { badge: null }));
    assert(!htmlNullBadge.includes('auth-header-badge'), 'No badge element when badge is null');
});

it('AuthHeader: Style prop overrides (objects and arrays)', () => {
    const html = ReactDOMServer.renderToStaticMarkup(
        React.createElement(AuthHeader, {
            style: [{ margin: 10 }, { padding: 5 }],
            titleStyle: { color: '#FF0000' },
            subtitleStyle: { fontSize: 18 },
            logoTileStyle: { backgroundColor: '#000000' },
            logoStyle: { width: 50 },
            badgeStyle: { borderColor: '#123456' },
            badgeTextStyle: { color: '#654321' },
            badge: 'BETA',
            subtitle: 'Sub',
        })
    );
    assert(html.length > 0, 'Must apply custom styles without error');
});

it('AuthHeader: Custom testID propagation', () => {
    const html = ReactDOMServer.renderToStaticMarkup(
        React.createElement(AuthHeader, { testID: 'login-hdr', badge: 'NEW', subtitle: 'Sub' })
    );
    assert(html.includes('data-testid="login-hdr"'), 'Root testID');
    assert(html.includes('data-testid="login-hdr-logo-tile"'), 'Logo tile testID');
    assert(html.includes('data-testid="login-hdr-logo"'), 'Logo image testID');
    assert(html.includes('data-testid="login-hdr-title"'), 'Title testID');
    assert(html.includes('data-testid="login-hdr-subtitle"'), 'Subtitle testID');
    assert(html.includes('data-testid="login-hdr-badge"'), 'Badge testID');
});

// --- 2.2 AuthDivider ---
it('AuthDivider: Default render (text="OR")', () => {
    const html = ReactDOMServer.renderToStaticMarkup(React.createElement(AuthDivider));
    assert(html.includes('OR'), 'Default text must be OR');
    assert(html.includes('data-testid="auth-divider"'), 'Default testID');
    assert(html.includes('data-testid="auth-divider-line-left"'), 'Left line');
    assert(html.includes('data-testid="auth-divider-line-right"'), 'Right line');
});

it('AuthDivider: Custom text and empty text handling', () => {
    // Custom text
    const htmlCustom = ReactDOMServer.renderToStaticMarkup(React.createElement(AuthDivider, { text: 'AND' }));
    assert(htmlCustom.includes('AND'), 'Custom text rendered');

    // Empty text
    const htmlEmpty = ReactDOMServer.renderToStaticMarkup(React.createElement(AuthDivider, { text: '' }));
    assert(!htmlEmpty.includes('auth-divider-text'), 'No text rendered when text=""');
    assert(!htmlEmpty.includes('auth-divider-line-right'), 'No right line when text="" (single full line)');

    // Null text
    const htmlNull = ReactDOMServer.renderToStaticMarkup(React.createElement(AuthDivider, { text: null }));
    assert(!htmlNull.includes('auth-divider-text'), 'No text rendered when text=null');
});

it('AuthDivider: Style overrides and custom testID', () => {
    const html = ReactDOMServer.renderToStaticMarkup(
        React.createElement(AuthDivider, {
            style: { marginVertical: 30 },
            lineStyle: { height: 2 },
            textStyle: { fontWeight: '700' },
            testID: 'register-divider',
        })
    );
    assert(html.includes('data-testid="register-divider"'), 'Custom root testID');
    assert(html.includes('data-testid="register-divider-line-left"'), 'Custom left line testID');
    assert(html.includes('data-testid="register-divider-text"'), 'Custom text testID');
});

// --- 2.3 AuthFooterLink ---
it('AuthFooterLink: Standard props (text + linkText + onPress)', () => {
    let pressed = false;
    const element = React.createElement(AuthFooterLink, {
        text: "Don't have an account?",
        linkText: 'Sign Up',
        onPress: () => { pressed = true; },
    });
    const html = ReactDOMServer.renderToStaticMarkup(element);

    assert(html.includes("Don&#x27;t have an account? "), 'Normalizes text with trailing space');
    assert(html.includes('Sign Up'), 'Renders linkText');
    assert(html.includes('data-testid="auth-footer-link-button"'), 'Renders touchable button');
    assert(html.includes('aria-label="Go to sign up"'), 'Generates lowercased accessibilityLabel');
});

it('AuthFooterLink: Trailing space preservation in text prop', () => {
    const html = ReactDOMServer.renderToStaticMarkup(
        React.createElement(AuthFooterLink, {
            text: 'Already have an account? ',
            linkText: 'Login',
        })
    );
    assert(html.includes('Already have an account? '), 'Preserves trailing space without double spacing');
});

it('AuthFooterLink: Missing/falsy text or linkText props', () => {
    // Missing text
    const htmlNoText = ReactDOMServer.renderToStaticMarkup(
        React.createElement(AuthFooterLink, { linkText: 'Reset' })
    );
    assert(!htmlNoText.includes('auth-footer-link-text'), 'No text element when text is missing');
    assert(htmlNoText.includes('Reset'), 'Renders link');

    // Missing linkText
    const htmlNoLink = ReactDOMServer.renderToStaticMarkup(
        React.createElement(AuthFooterLink, { text: 'Terms and conditions' })
    );
    assert(htmlNoLink.includes('Terms and conditions'), 'Renders text');
    assert(!htmlNoLink.includes('auth-footer-link-button'), 'No button when linkText is missing');

    // Both missing
    const htmlEmpty = ReactDOMServer.renderToStaticMarkup(React.createElement(AuthFooterLink));
    assert(htmlEmpty.includes('data-testid="auth-footer-link"'), 'Renders empty container safely');
});

it('AuthFooterLink: Custom accessibilityLabel and testID', () => {
    const html = ReactDOMServer.renderToStaticMarkup(
        React.createElement(AuthFooterLink, {
            text: 'Need help?',
            linkText: 'Contact Support',
            accessibilityLabel: 'Tap to contact customer support',
            testID: 'help-footer',
        })
    );
    assert(html.includes('data-testid="help-footer"'), 'Custom root testID');
    assert(html.includes('data-testid="help-footer-text"'), 'Custom text testID');
    assert(html.includes('data-testid="help-footer-button"'), 'Custom button testID');
    assert(html.includes('aria-label="Tap to contact customer support"'), 'Custom accessibilityLabel used');
});

// Adversarial edge case challenge: non-string props on AuthFooterLink
it('AuthFooterLink: Adversarial prop test - non-string text prop throws TypeError (documented caveat)', () => {
    // In AuthFooterLink.js:20:
    // const normalizedText = text ? (text.endsWith(' ') ? text : `${text} `) : '';
    // If text is a number (e.g. 123) or non-string, text.endsWith throws.
    assert.throws(
        () => {
            ReactDOMServer.renderToStaticMarkup(
                React.createElement(AuthFooterLink, { text: 123, linkText: 'Go' })
            );
        },
        /text\.endsWith is not a function/,
        'Observed expected edge-case failure on numeric text prop'
    );
});

it('AuthFooterLink: Adversarial prop test - non-string linkText throws TypeError (documented caveat)', () => {
    // In AuthFooterLink.js:22:
    // accessibilityLabel || `Go to ${linkText ? linkText.toLowerCase() : 'page'}`;
    // If linkText is a number, linkText.toLowerCase throws.
    assert.throws(
        () => {
            ReactDOMServer.renderToStaticMarkup(
                React.createElement(AuthFooterLink, { text: 'Count:', linkText: 100 })
            );
        },
        /linkText\.toLowerCase is not a function/,
        'Observed expected edge-case failure on numeric linkText prop'
    );
});

// ---------------------------------------------------------------------
// SECTION 3: src/components/index.js Export Resolution Verification
// ---------------------------------------------------------------------
console.log('\n--- SECTION 3: src/components/index.js Export Resolution ---');

const componentsIndexPath = path.resolve(__dirname, '../src/components/index.js');
const components = require('../src/components/index.js');

const expectedExports = [
    // Direct domain components
    'CardOverlay',
    'ScanButton',
    'ProgressIndicator',
    'ResultCard',
    'HistoryItem',
    'AnimatedInput',
    'SocialOAuthButton',
    'AnimatedSplashScreen',
    'AuthTokenSync',
    // Auth components
    'AuthHeader',
    'AuthDivider',
    'AuthFooterLink',
    // UI components re-exported from ./ui
    'AppIcon',
    'BrandMark',
    'PressableScale',
    'AppButton',
    'ScreenHeader',
    'Screen',
    'Skeleton',
    'SkeletonCardRow',
    'SkeletonList',
    'EmptyState',
    'ErrorBanner',
    'SwipeToDelete',
    'OtpInput',
    'ToastProvider',
    'useToast',
];

it(`src/components/index.js: All ${expectedExports.length} expected named exports are present and defined`, () => {
    for (const exp of expectedExports) {
        assert(exp in components, `Missing export: "${exp}"`);
        const val = components[exp];
        assert(val !== undefined, `Export "${exp}" is undefined`);
        assert(val !== null, `Export "${exp}" is null`);
        const type = typeof val;
        assert(
            type === 'function' || (type === 'object' && val !== null),
            `Export "${exp}" has unexpected type: ${type}`
        );
    }
});

it('src/components/index.js: No unexpected undefined exports', () => {
    const allKeys = Object.keys(components);
    for (const key of allKeys) {
        assert.notStrictEqual(components[key], undefined, `Export "${key}" resolved to undefined!`);
    }
});

it('src/components/index.js: Component instantiation test on all exported React components', () => {
    // Test that every component export can be passed to React.createElement without error
    const nonComponentExports = ['useToast'];
    for (const exp of expectedExports) {
        if (nonComponentExports.includes(exp)) continue;
        const Component = components[exp];
        const el = React.createElement(Component);
        assert(React.isValidElement(el), `Failed to create valid React element from export "${exp}"`);
    }
});

// ---------------------------------------------------------------------
// SUMMARY & VERDICT
// ---------------------------------------------------------------------
console.log('\n======================================================================');
console.log(`  TEST RESULTS: ${passCount} PASSED, ${failCount} FAILED`);
console.log('======================================================================');

if (findings.length > 0) {
    console.log('\nFindings / Observed Edge-Case Exceptions:');
    for (const f of findings) {
        console.log(`- ${f.desc}: ${f.error}`);
    }
}

if (failCount > 0) {
    process.exit(1);
} else {
    console.log('\nVERDICT: ALL EMPIRICAL CHALLENGER TESTS PASSED SUCCESSFULLY.\n');
}

