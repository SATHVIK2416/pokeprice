import { useEffect } from 'react';
import { useAuth } from '@clerk/clerk-expo';
import { setApiTokenProvider, clearApiTokenProvider } from '../services/apiService';

export default function AuthTokenSync() {
    const { getToken, isSignedIn } = useAuth();

    useEffect(() => {
        if (isSignedIn) {
            setApiTokenProvider(getToken);
        } else {
            // Avoid sending a stale token once after sign-out.
            clearApiTokenProvider();
        }

        return () => {
            clearApiTokenProvider();
        };
    }, [getToken, isSignedIn]);

    return null;
}
