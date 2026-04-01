// API Service for communicating with the ML backend
import { API_BASE_URL, API_ENDPOINTS, TIMEOUTS } from '../utils/constants';

/**
 * Scan a Pokémon card image and get pricing information
 * @param {string} imageUri - Local URI of the image to upload
 * @param {function} onProgress - Callback for upload progress (0-100)
 * @returns {Promise<Object>} - Scan result from the API
 */
export const scanCard = async (imageUri, onProgress = () => { }) => {
    try {
        // Create form data for multipart upload
        const formData = new FormData();

        // Extract filename from URI
        const filename = imageUri.split('/').pop() || 'card.jpg';

        // Determine MIME type
        const match = /\.(\w+)$/.exec(filename);
        const type = match ? `image/${match[1]}` : 'image/jpeg';

        // Append the image file
        formData.append('file', {
            uri: imageUri,
            
            name: filename,
            type: type,
        });

        // Create XMLHttpRequest for progress tracking
        return new Promise((resolve, reject) => {
            const xhr = new XMLHttpRequest();

            // Track upload progress
            xhr.upload.onprogress = (event) => {
                if (event.lengthComputable) {
                    const progress = Math.round((event.loaded / event.total) * 100);
                    onProgress(progress);
                }
            };

            // Handle response
            xhr.onload = () => {
                if (xhr.status >= 200 && xhr.status < 300) {
                    try {
                        const response = JSON.parse(xhr.responseText);
                        resolve({
                            success: true,
                            data: {
                                cardName: response.card_name,
                                variant: response.variant,
                                price: response.price_usd,
                                currency: response.currency || 'USD',
                                confidence: response.confidence,
                                imageUrl: response.image_url || imageUri, // Change: Use local URI as fallback
                            },
                        });
                    } catch (parseError) {
                        reject({
                            success: false,
                            error: 'Invalid response from server',
                            code: 'PARSE_ERROR',
                        });
                    }
                } else {
                    reject({
                        success: false,
                        error: `Server error: ${xhr.status}`,
                        code: 'SERVER_ERROR',
                    });
                }
            };

            // Handle network errors
            xhr.onerror = () => {
                reject({
                    success: false,
                    error: 'Network error. Please check your connection.',
                    code: 'NETWORK_ERROR',
                });
            };

            // Handle timeout
            xhr.ontimeout = () => {
                reject({
                    success: false,
                    error: 'Request timed out. Please try again.',
                    code: 'TIMEOUT',
                });
            };

            // Configure and send request
            xhr.open('POST', `${API_BASE_URL}${API_ENDPOINTS.SCAN}`);
            xhr.timeout = TIMEOUTS.UPLOAD;
            xhr.setRequestHeader('Accept', 'application/json');
            xhr.send(formData);
        });
    } catch (error) {
        return {
            success: false,
            error: error.message || 'Unknown error occurred',
            code: 'UNKNOWN_ERROR',
        };
    }
};

/**
 * Mock scan for development/testing without a backend
 * @param {string} imageUri - Local URI of the image
 * @param {function} onProgress - Callback for upload progress
 * @returns {Promise<Object>} - Mock scan result
 */
export const mockScanCard = async (imageUri, onProgress = () => { }) => {
    // Simulate upload progress
    for (let i = 0; i <= 100; i += 10) {
        await new Promise(resolve => setTimeout(resolve, 200));
        onProgress(i);
    }

    // Simulate network delay
    await new Promise(resolve => setTimeout(resolve, 500));

    // Return mock data
    const mockCards = [
        {
            cardName: 'Pikachu',
            variant: 'Base Set - 1st Edition',
            price: 425.50,
            currency: 'USD',
            confidence: 0.95,
            imageUrl: 'https://images.pokemontcg.io/base1/58.png',
        },
        {
            cardName: 'Charizard',
            variant: 'Base Set - Shadowless',
            price: 1250.00,
            currency: 'USD',
            confidence: 0.92,
            imageUrl: 'https://images.pokemontcg.io/base1/4.png',
        },
        {
            cardName: 'Mewtwo',
            variant: 'Base Set - Holo',
            price: 89.99,
            currency: 'USD',
            confidence: 0.88,
            imageUrl: 'https://images.pokemontcg.io/base1/10.png',
        },
    ];

    const randomCard = mockCards[Math.floor(Math.random() * mockCards.length)];

    return {
        success: true,
        data: randomCard,
    };
};
