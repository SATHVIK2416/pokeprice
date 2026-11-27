// Image processing service for client-side preprocessing
import { Image } from 'react-native';
import * as ImageManipulator from 'expo-image-manipulator';
import { IMAGE_CONFIG } from '../utils/constants';

const getFileSystem = () => {
    try {
        // Lazy so unit tests without expo-file-system still run.
        // Prefer legacy subpath on Expo SDK 54+ to avoid deprecated getInfoAsync warning.
        // eslint-disable-next-line global-require
        return require('expo-file-system/legacy');
    } catch (_) {
        try {
            // eslint-disable-next-line global-require
            return require('expo-file-system');
        } catch (__) {
            return null;
        }
    }
};

/**
 * Preprocess an image before upload
 * - Cap width to prevent memory exhaustion on high-res images.
 *   expo-image-manipulator can consume 550MB+ RAM on raw high-res photos
 *   (e.g. 6144×8192), causing lag or crashes. Resizing first to a sensible
 *   max (1024px wide, aspect preserved) shrinks 5MB+ images below 500KB.
 * - Compress to JPEG format
 * @param {string} imageUri - URI of the original image
 * @returns {Promise<Object>} - Processed image info
 */
export const preprocessImage = async (imageUri) => {
    try {
        // Preserve aspect ratio: only constrain width (height auto).
        const actions = [
            {
                resize: {
                    width: IMAGE_CONFIG.MAX_WIDTH,
                },
            },
        ];

        // Process the image
        const result = await ImageManipulator.manipulateAsync(
            imageUri,
            actions,
            {
                compress: IMAGE_CONFIG.QUALITY,
                format: ImageManipulator.SaveFormat.JPEG,
            }
        );

        return {
            success: true,
            uri: result.uri,
            width: result.width,
            height: result.height,
        };
    } catch (error) {
        if (typeof __DEV__ !== "undefined" && __DEV__) console.warn('Image preprocessing failed:', error?.message);
        return {
            success: false,
            error: error.message || 'Failed to process image',
            uri: imageUri, // Return original URI as fallback
        };
    }
};

/**
 * Get image dimensions
 * @param {string} imageUri - URI of the image
 * @returns {Promise<Object>} - Image dimensions
 */
export const getImageDimensions = async (imageUri) => {
    return new Promise((resolve, reject) => {
        Image.getSize(
            imageUri,
            (width, height) => resolve({ width, height }),
            (error) => reject(error)
        );
    });
};

/**
 * Validate image for scanning
 * @param {string} imageUri - URI of the image
 * @returns {Promise<Object>} - Validation result
 */
export const validateImage = async (imageUri) => {
    try {
        // Basic validation - check if URI exists
        if (!imageUri) {
            return {
                valid: false,
                error: 'No image provided',
            };
        }

        // Robust extension parse (strip query params, handle HEIC from iOS)
        const clean = String(imageUri).split('?')[0].toLowerCase();
        const match = /\.([a-z0-9]+)$/.exec(clean);
        const extension = match?.[1];
        // HEIC is a valid iOS photo but backend rejects it — surface a clear message.
        if (extension === 'heic' || extension === 'heif') {
            return {
                valid: false,
                error: 'HEIC photos are not supported. Please use JPG or PNG.',
            };
        }
        const validExtensions = ['jpg', 'jpeg', 'png', 'webp'];

        if (extension && !validExtensions.includes(extension)) {
            return {
                valid: false,
                error: 'Invalid image format. Please use JPG, PNG, or WebP.',
            };
        }

        // Client-side size guard (must match backend 10MB cap).
        try {
            const FileSystem = getFileSystem();
            const maxBytes = IMAGE_CONFIG.MAX_UPLOAD_BYTES || 10 * 1024 * 1024;
            if (FileSystem?.getInfoAsync) {
                const info = await FileSystem.getInfoAsync(imageUri, { size: true });
                if (info.exists && typeof info.size === 'number' && info.size > maxBytes) {
                    return {
                        valid: false,
                        error: 'Image is too large (max 10MB). Please pick a smaller photo.',
                    };
                }
            }
        } catch (_) {
            // Size check is best-effort (e.g. content:// URIs) — continue.
        }

        return {
            valid: true,
        };
    } catch (error) {
        return {
            valid: false,
            error: error.message || 'Failed to validate image',
        };
    }
};
