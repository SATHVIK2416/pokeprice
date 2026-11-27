// Redux slice for scan state management
import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { scanCard, cancelScan } from '../services/apiService';
import { preprocessImage, validateImage } from '../services/imageService';
import { saveScanToHistory } from '../services/storageService';
import { addScanToHistory } from './historySlice';


// Async thunk for scanning a card
export const performScan = createAsyncThunk(
    'scan/performScan',
    async ({ imageUri, userId }, { dispatch, rejectWithValue }) => {
        try {
            // Validate before any heavy work (size, type, HEIC).
            const validation = await validateImage(imageUri);
            if (!validation.valid) {
                throw new Error(validation.error || 'Invalid image');
            }
            // Preprocess the image
            dispatch(setStatus('preprocessing'));
            const processedImage = await preprocessImage(imageUri);

            if (!processedImage.success) {
                throw new Error(processedImage.error || 'Failed to process image');
            }

            // Upload and scan
            dispatch(setStatus('uploading'));

            const result = await scanCard(
                processedImage.uri,
                (progress) => dispatch(setUploadProgress(progress))
            );

            if (!result.success) {
                // CANCELLED is user-initiated — keep idle instead of error state.
                if (result.code === 'CANCELLED') {
                    dispatch(resetScan());
                    return rejectWithValue('__CANCELLED__');
                }
                throw new Error(result.error || 'Scan failed');
            }

            // Auto-save to history + update Redux so UI is not stale.
            const saved = await saveScanToHistory(result.data, userId);
            if (saved.success && saved.entry) {
                dispatch(addScanToHistory(saved.entry));
            } else {
                // Fallback optimistic update if persistence failed.
                dispatch(addScanToHistory(result.data));
            }

            return result.data;
        } catch (error) {
            if (
                error?.message === '__CANCELLED__' ||
                error === '__CANCELLED__' ||
                error?.code === 'CANCELLED'
            ) {
                return rejectWithValue('__CANCELLED__');
            }
            return rejectWithValue(error?.error || error?.message || 'Unknown error occurred');
        }
    }
);

export const cancelActiveScan = createAsyncThunk(
    'scan/cancelActiveScan',
    async (_, { dispatch }) => {
        cancelScan();
        dispatch(resetScan());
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
                if (action.payload === '__CANCELLED__') {
                    state.status = 'idle';
                    state.error = null;
                    state.uploadProgress = 0;
                    return;
                }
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
    resetScan,
    clearError,
} = scanSlice.actions;

export default scanSlice.reducer;
