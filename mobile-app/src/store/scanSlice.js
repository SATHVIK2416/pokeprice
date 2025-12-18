// Redux slice for scan state management
import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { scanCard, mockScanCard } from '../services/apiService';
import { preprocessImage } from '../services/imageService';
import { saveScanToHistory } from '../services/storageService';

// Use mock API for development (set to false when backend is ready)
const USE_MOCK_API = false;

// Async thunk for scanning a card
export const performScan = createAsyncThunk(
    'scan/performScan',
    async ({ imageUri }, { dispatch, rejectWithValue }) => {
        try {
            // Preprocess the image
            dispatch(setStatus('preprocessing'));
            const processedImage = await preprocessImage(imageUri);

            if (!processedImage.success) {
                throw new Error(processedImage.error || 'Failed to process image');
            }

            // Upload and scan
            dispatch(setStatus('uploading'));

            const scanFunction = USE_MOCK_API ? mockScanCard : scanCard;

            const result = await scanFunction(
                processedImage.uri,
                (progress) => dispatch(setUploadProgress(progress))
            );

            if (!result.success) {
                throw new Error(result.error || 'Scan failed');
            }

            // Auto-save to history
            await saveScanToHistory(result.data);

            return result.data;
        } catch (error) {
            return rejectWithValue(error.message || 'Unknown error occurred');
        }
    }
);

const initialState = {
    // Current scan state
    status: 'idle', // idle, capturing, preprocessing, uploading, success, error
    uploadProgress: 0,
    currentImage: null,
    result: null,
    error: null,

    // Camera state
    cameraReady: false,
    flashMode: 'off', // off, on, auto
};

const scanSlice = createSlice({
    name: 'scan',
    initialState,
    reducers: {
        // Set current image from capture or gallery
        setCurrentImage: (state, action) => {
            state.currentImage = action.payload;
            state.status = 'idle';
            state.error = null;
            state.result = null;
        },

        // Set scan status
        setStatus: (state, action) => {
            state.status = action.payload;
        },

        // Set upload progress
        setUploadProgress: (state, action) => {
            state.uploadProgress = action.payload;
        },

        // Set camera ready state
        setCameraReady: (state, action) => {
            state.cameraReady = action.payload;
        },

        // Toggle flash mode
        toggleFlash: (state) => {
            const modes = ['off', 'on', 'auto'];
            const currentIndex = modes.indexOf(state.flashMode);
            state.flashMode = modes[(currentIndex + 1) % modes.length];
        },

        // Reset scan state
        resetScan: (state) => {
            state.status = 'idle';
            state.uploadProgress = 0;
            state.currentImage = null;
            state.result = null;
            state.error = null;
        },

        // Clear error
        clearError: (state) => {
            state.error = null;
        },
    },
    extraReducers: (builder) => {
        builder
            .addCase(performScan.pending, (state) => {
                state.status = 'preprocessing';
                state.error = null;
                state.uploadProgress = 0;
            })
            .addCase(performScan.fulfilled, (state, action) => {
                state.status = 'success';
                state.result = action.payload;
                state.uploadProgress = 100;
            })
            .addCase(performScan.rejected, (state, action) => {
                state.status = 'error';
                state.error = action.payload || 'An error occurred';
            });
    },
});

export const {
    setCurrentImage,
    setStatus,
    setUploadProgress,
    setCameraReady,
    toggleFlash,
    resetScan,
    clearError,
} = scanSlice.actions;

export default scanSlice.reducer;
