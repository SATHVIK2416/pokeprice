// Redux store configuration
import { configureStore } from '@reduxjs/toolkit';
import scanReducer from './scanSlice';
import historyReducer from './historySlice';

export const store = configureStore({
    reducer: {
        scan: scanReducer,
        history: historyReducer,
    },
    middleware: (getDefaultMiddleware) =>
        getDefaultMiddleware({
            serializableCheck: {
                // Ignore paths that may contain non-serializable values
                ignoredPaths: ['scan.currentImage'],
            },
        }),
});

export default store;
