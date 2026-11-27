// Redux slice for scan history management
import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import {
    getScanHistory,
    deleteScanFromHistory,
    clearScanHistory,
} from '../services/storageService';

const genId = () => {
    try {
        // eslint-disable-next-line global-require
        const uuid = require('react-native-uuid').default || require('react-native-uuid');
        if (uuid?.v4) return uuid.v4();
    } catch (_) { /* fallback below */ }
    return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
};

// Async thunk for loading history
export const loadHistory = createAsyncThunk(
    'history/loadHistory',
    async (userId, { rejectWithValue }) => {
        try {
            const history = await getScanHistory(userId);
            return history;
        } catch (error) {
            return rejectWithValue(error.message || 'Failed to load history');
        }
    }
);

// Async thunk for deleting a scan
export const deleteScan = createAsyncThunk(
    'history/deleteScan',
    async ({ scanId, userId }, { rejectWithValue }) => {
        // Back-compat: allow plain string id.
        const id = typeof scanId === 'string' ? scanId : scanId?.scanId;
        const uid = typeof scanId === 'object' ? scanId?.userId : userId;
        try {
            const result = await deleteScanFromHistory(id, uid);
            if (!result.success) {
                throw new Error(result.error);
            }
            return id;
        } catch (error) {
            return rejectWithValue(error.message || 'Failed to delete scan');
        }
    }
);

// Async thunk for clearing all history
export const clearHistory = createAsyncThunk(
    'history/clearHistory',
    async (userId, { rejectWithValue }) => {
        try {
            const result = await clearScanHistory(userId);
            if (!result.success) {
                throw new Error(result.error);
            }
            return true;
        } catch (error) {
            return rejectWithValue(error.message || 'Failed to clear history');
        }
    }
);

const initialState = {
    items: [],
    isLoading: false,
    hasLoaded: false,
    error: null,
    selectedScan: null,
};

const historySlice = createSlice({
    name: 'history',
    initialState,
    reducers: {
        // Add a new scan to history (persisted entry already has id/timestamp)
        addScanToHistory: (state, action) => {
            const payload = action.payload || {};
            state.items.unshift({
                id: payload.id || genId(),
                timestamp: payload.timestamp || new Date().toISOString(),
                ...payload,
            });
        },

        // Select a scan for viewing
        selectScan: (state, action) => {
            state.selectedScan = action.payload;
        },

        // Clear selection
        clearSelection: (state) => {
            state.selectedScan = null;
        },

        // Clear error
        clearHistoryError: (state) => {
            state.error = null;
        },
    },
    extraReducers: (builder) => {
        builder
            // Load history
            .addCase(loadHistory.pending, (state) => {
                state.isLoading = true;
                state.error = null;
            })
            .addCase(loadHistory.fulfilled, (state, action) => {
                state.isLoading = false;
                state.hasLoaded = true;
                state.items = action.payload;
            })
            .addCase(loadHistory.rejected, (state, action) => {
                state.isLoading = false;
                state.hasLoaded = true;
                state.error = action.payload;
            })
            // Delete scan
            .addCase(deleteScan.fulfilled, (state, action) => {
                state.items = state.items.filter(item => item.id !== action.payload);
                if (state.selectedScan?.id === action.payload) {
                    state.selectedScan = null;
                }
            })
            // Clear history
            .addCase(clearHistory.fulfilled, (state) => {
                state.items = [];
                state.selectedScan = null;
            });
    },
});

export const {
    addScanToHistory,
    selectScan,
    clearSelection,
    clearHistoryError,
} = historySlice.actions;

export default historySlice.reducer;
