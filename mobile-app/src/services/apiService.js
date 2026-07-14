// API Service for communicating with the ML backend
import { API_BASE_URL, API_ENDPOINTS, TIMEOUTS } from '../utils/constants';

let tokenProvider = null;

export const setApiTokenProvider = (providerFn) => {
    tokenProvider = providerFn;
};

/**
 * Scan a Pokémon card image and get pricing information.
 * Returns the full pipeline result including top-K predictions.
 *
 * @param {string} imageUri - Local URI of the image to upload
 * @param {function} onProgress - Callback for upload progress (0-100)
 * @returns {Promise<Object>} - Scan result from the API
 */
export const scanCard = async (imageUri, onProgress = () => { }) => {
    try {
        const formData = new FormData();

        // Extract filename and MIME type from URI
        const filename = imageUri.split('/').pop() || 'card.jpg';
        const match = /\.(\w+)$/.exec(filename);
        const type = match ? `image/${match[1]}` : 'image/jpeg';

        formData.append('file', {
            uri: imageUri,
            name: filename,
            type: type,
        });

        return new Promise((resolve, reject) => {
            const xhr = new XMLHttpRequest();

            xhr.upload.onprogress = (event) => {
                if (event.lengthComputable) {
                    const progress = Math.round((event.loaded / event.total) * 100);
                    onProgress(progress);
                }
            };

            xhr.onload = () => {
                if (xhr.status >= 200 && xhr.status < 300) {
                    try {
                        const response = JSON.parse(xhr.responseText);

                        // Build human-readable variant string (e.g. "Base Set #4/102")
                        const card = response.card || {};
                        const setParts = [];
                        if (card.set_name) setParts.push(card.set_name);
                        if (card.card_number) setParts.push(`#${card.card_number}`);
                        const variant = setParts.join(' ') || null;

                        // Build predictions list
                        const predictions = (response.predictions || []).map(p => ({
                            rank: p.rank,
                            className: p.class_name,
                            confidence: p.confidence,
                            ocrBoost: p.ocr_boost ?? 0,
                        }));

                        // Build OCR info
                        const ocr = response.ocr
                            ? {
                                  cardName: response.ocr.name || null,
                                  cardNumber: response.ocr.card_number || null,
                              }
                            : null;

                        resolve({
                            success: true,
                            data: {
                                cardName: card.name || 'Unknown',
                                set: card.set_name || null,
                                cardNumber: card.card_number || null,
                                variant: variant,
                                confidence: card.confidence || 0,
                                price: response.price ? response.price.market_usd : null,
                                currency: response.price ? response.price.currency : 'USD',
                                predictions: predictions,
                                ocr: ocr,
                                totalTimeMs: response.total_time_ms || 0,
                                localizationConfidence: response.localization_confidence || 0,
                                imageUrl: imageUri,
                            },
                        });
                    } catch (parseError) {
                        reject({
                            success: false,
                            error: 'Invalid response from server',
                            code: 'PARSE_ERROR',
                        });
                    }
                } else if (xhr.status === 401) {
                    reject({
                        success: false,
                        error: 'Authentication required. Please log in.',
                        code: 'UNAUTHORIZED',
                    });
                } else if (xhr.status === 429) {
                    reject({
                        success: false,
                        error: 'Too many requests. Please wait a moment.',
                        code: 'RATE_LIMITED',
                    });
                } else {
                    let detail = `Server error: ${xhr.status}`;
                    try {
                        const body = JSON.parse(xhr.responseText);
                        if (body.detail) detail = body.detail;
                        if (body.error) detail = body.error;
                    } catch (_) { /* use default detail */ }
                    reject({
                        success: false,
                        error: detail,
                        code: 'SERVER_ERROR',
                    });
                }
            };

            xhr.onerror = () => {
                reject({
                    success: false,
                    error: 'Network error. Please check your connection.',
                    code: 'NETWORK_ERROR',
                });
            };

            xhr.ontimeout = () => {
                reject({
                    success: false,
                    error: 'Request timed out. Please try again.',
                    code: 'TIMEOUT',
                });
            };

            // Send request (with auth token if available)
            xhr.open('POST', `${API_BASE_URL}${API_ENDPOINTS.SCAN}`);
            xhr.timeout = TIMEOUTS.UPLOAD;
            xhr.setRequestHeader('Accept', 'application/json');

            const sendRequest = async () => {
                try {
                    if (tokenProvider) {
                        const token = await tokenProvider();
                        if (token) {
                            xhr.setRequestHeader('Authorization', `Bearer ${token}`);
                        }
                    }
                } catch (e) {
                    console.warn('Failed to get clerk token:', e);
                } finally {
                    xhr.send(formData);
                }
            };
            sendRequest();
        });
    } catch (error) {
        return {
            success: false,
            error: error.message || 'Unknown error occurred',
            code: 'UNKNOWN_ERROR',
        };
    }
};
