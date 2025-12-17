// Image processing service for client-side preprocessing
import * as ImageManipulator from 'expo-image-manipulator';
import { IMAGE_CONFIG } from '../utils/constants';

/**
 * Preprocess an image before upload
 * - Resize to max dimensions while maintaining aspect ratio
 * - Compress to JPEG format
 * @param {string} imageUri - URI of the original image
 * @returns {Promise<Object>} - Processed image info
 */
export const preprocessImage = async (imageUri) => {
    try {
        // Define resize action
        const actions = [
            {
                resize: {
                    width: IMAGE_CONFIG.MAX_WIDTH,
                    // Height will be calculated automatically to maintain aspect ratio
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
        console.error('Image preprocessing error:', error);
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

        // Check file extension
        const extension = imageUri.split('.').pop()?.toLowerCase();
        const validExtensions = ['jpg', 'jpeg', 'png', 'webp'];

        if (extension && !validExtensions.includes(extension)) {
            return {
                valid: false,
                error: 'Invalid image format. Please use JPG, PNG, or WebP.',
            };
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
