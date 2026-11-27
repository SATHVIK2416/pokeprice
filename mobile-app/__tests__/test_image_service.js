// __tests__/test_image_service.js
// Empirical Challenger Stress-Test Suite for src/services/imageService.js
global.__DEV__ = false;

const fs = require('fs');
const path = require('path');
const babel = require('@babel/core');
const assert = require('assert');

console.log('=== RUNNING EMPIRICAL STRESS TESTS: imageService.js ===\n');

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

function loadImageService(mockReactNative = {}, mockManipulator = {}) {
    const filePath = path.resolve(__dirname, '../src/services/imageService.js');
    const code = fs.readFileSync(filePath, 'utf8');
    const transpiled = babel.transformSync(code, {
        plugins: ['@babel/plugin-transform-modules-commonjs'],
        configFile: false,
        babelrc: false,
        filename: filePath,
    }).code;

    const moduleExports = {};
    const moduleObj = { exports: moduleExports };

    const customRequire = (id) => {
        if (id === 'react-native') return mockReactNative;
        if (id === 'expo-image-manipulator') return mockManipulator;
        if (id === '../utils/constants' || id.endsWith('constants')) {
            return {
                IMAGE_CONFIG: {
                    MAX_WIDTH: 1024,
                    MAX_HEIGHT: 1024,
                    QUALITY: 0.8,
                },
            };
        }
        return require(id);
    };

    const fn = new Function('require', 'exports', 'module', transpiled);
    fn(customRequire, moduleExports, moduleObj);

    return moduleObj.exports;
}

async function runTests() {
    // -------------------------------------------------------------
    // Test Category 1: Image import verification & scope
    // -------------------------------------------------------------
    console.log('[Category 1: Scope & Image Definition Verification]');

    it('successfully imports and references Image without ReferenceError', () => {
        let getSizeCalled = false;
        const mockReactNative = {
            Image: {
                getSize: (uri, success, failure) => {
                    getSizeCalled = true;
                    success(800, 600);
                },
            },
        };
        const imageService = loadImageService(mockReactNative);
        assert.ok(imageService.getImageDimensions, 'getImageDimensions should be exported');
    });

    // -------------------------------------------------------------
    // Test Category 2: getImageDimensions behavior
    // -------------------------------------------------------------
    console.log('\n[Category 2: getImageDimensions Execution & Error Handling]');

    await itAsync('resolves width and height when Image.getSize succeeds', async () => {
        const mockReactNative = {
            Image: {
                getSize: (uri, success, failure) => {
                    assert.strictEqual(uri, 'file:///path/to/card.jpg');
                    setImmediate(() => success(1920, 1080));
                },
            },
        };
        const imageService = loadImageService(mockReactNative);
        const dimensions = await imageService.getImageDimensions('file:///path/to/card.jpg');
        assert.deepStrictEqual(dimensions, { width: 1920, height: 1080 });
    });

    await itAsync('rejects with error when Image.getSize fails', async () => {
        const mockReactNative = {
            Image: {
                getSize: (uri, success, failure) => {
                    setImmediate(() => failure(new Error('Failed to load image from URI')));
                },
            },
        };
        const imageService = loadImageService(mockReactNative);
        let caught = false;
        try {
            await imageService.getImageDimensions('invalid_uri');
        } catch (err) {
            caught = true;
            assert.strictEqual(err.message, 'Failed to load image from URI');
        }
        assert.strictEqual(caught, true, 'getImageDimensions must reject on Image.getSize failure');
    });

    await itAsync('rejects if Image.getSize throws synchronously', async () => {
        const mockReactNative = {
            Image: {
                getSize: () => {
                    throw new Error('Synchronous native crash in getSize');
                },
            },
        };
        const imageService = loadImageService(mockReactNative);
        let caught = false;
        try {
            await imageService.getImageDimensions('crash_uri');
        } catch (err) {
            caught = true;
            assert.strictEqual(err.message, 'Synchronous native crash in getSize');
        }
        assert.strictEqual(caught, true, 'getImageDimensions must reject when Image.getSize throws synchronously');
    });

    // -------------------------------------------------------------
    // Test Category 3: validateImage adversarial inputs
    // -------------------------------------------------------------
    console.log('\n[Category 3: validateImage Adversarial & Boundary Inputs]');

    const imageService = loadImageService({ Image: { getSize: () => {} } });

    await itAsync('rejects null imageUri', async () => {
        const res = await imageService.validateImage(null);
        assert.strictEqual(res.valid, false);
        assert.strictEqual(res.error, 'No image provided');
    });

    await itAsync('rejects undefined imageUri', async () => {
        const res = await imageService.validateImage(undefined);
        assert.strictEqual(res.valid, false);
        assert.strictEqual(res.error, 'No image provided');
    });

    await itAsync('rejects empty string imageUri', async () => {
        const res = await imageService.validateImage('');
        assert.strictEqual(res.valid, false);
        assert.strictEqual(res.error, 'No image provided');
    });

    const validExtensions = ['jpg', 'JPG', 'jpeg', 'JPEG', 'png', 'PNG', 'webp', 'WebP'];
    for (const ext of validExtensions) {
        await itAsync(`validates format .${ext}`, async () => {
            const res = await imageService.validateImage(`file:///storage/cards/charizard.${ext}`);
            assert.strictEqual(res.valid, true);
            assert.strictEqual(res.error, undefined);
        });
    }

    const invalidExtensions = ['pdf', 'txt', 'gif', 'svg', 'exe', 'bmp', 'tiff'];
    for (const ext of invalidExtensions) {
        await itAsync(`rejects invalid format .${ext}`, async () => {
            const res = await imageService.validateImage(`file:///storage/cards/charizard.${ext}`);
            assert.strictEqual(res.valid, false);
            assert.ok(res.error.includes('Invalid image format'));
        });
    }

    // -------------------------------------------------------------
    // Test Category 4: preprocessImage configuration and error fallback
    // -------------------------------------------------------------
    console.log('\n[Category 4: preprocessImage Configuration & Error Fallback]');

    await itAsync('preprocesses image with width-only 1024 cap (aspect preserved) and 0.8 JPEG quality', async () => {
        let capturedArgs = null;
        const mockManipulator = {
            SaveFormat: { JPEG: 'jpeg' },
            manipulateAsync: async (uri, actions, options) => {
                capturedArgs = { uri, actions, options };
                return {
                    uri: 'file:///cached/resized.jpg',
                    width: 1024,
                    height: 768,
                };
            },
        };
        const service = loadImageService({ Image: { getSize: () => {} } }, mockManipulator);
        const res = await service.preprocessImage('file:///raw/huge_photo.jpg');

        assert.strictEqual(res.success, true);
        assert.strictEqual(res.uri, 'file:///cached/resized.jpg');
        assert.strictEqual(res.width, 1024);
        assert.strictEqual(res.height, 768);

        // Verify actions (aspect-preserving: width-only resize)
        assert.deepStrictEqual(capturedArgs.actions, [
            { resize: { width: 1024 } }
        ]);
        assert.strictEqual(capturedArgs.options.compress, 0.8);
        assert.strictEqual(capturedArgs.options.format, 'jpeg');
    });

    await itAsync('falls back to original URI when manipulateAsync throws', async () => {
        const mockManipulator = {
            SaveFormat: { JPEG: 'jpeg' },
            manipulateAsync: async () => {
                throw new Error('Out of memory in ImageManipulator');
            },
        };
        const service = loadImageService({ Image: { getSize: () => {} } }, mockManipulator);
        const res = await service.preprocessImage('file:///raw/original.jpg');

        assert.strictEqual(res.success, false);
        assert.strictEqual(res.uri, 'file:///raw/original.jpg');
        assert.strictEqual(res.error, 'Out of memory in ImageManipulator');
    });

    console.log(`\nResults: ${passCount} passed, ${failCount} failed.`);
    if (failCount > 0) process.exit(1);
}

runTests().catch(err => {
    console.error('Fatal test failure:', err);
    process.exit(1);
});

