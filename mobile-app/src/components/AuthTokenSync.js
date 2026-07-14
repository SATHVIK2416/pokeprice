import { useEffect } from 'react';
import { useAuth } from '@clerk/clerk-expo';
import { setApiTokenProvider } from '../services/apiService';

export default function AuthTokenSync() {
    const { getToken } = useAuth();

    useEffect(() => {
        setApiTokenProvider(getToken);

        return () => {
            setApiTokenProvider(null);
        };
    }, [getToken]);

    return null;
}
