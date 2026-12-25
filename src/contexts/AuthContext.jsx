import { createContext, useContext, useEffect, useState } from 'react';
import { useNotifications } from './NotificationContext';
import { API_BASE_URL, apiFetch } from '../api/config';

const AuthContext = createContext();
const API_URL = API_BASE_URL;

export function useAuth() {
    return useContext(AuthContext);
}

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [isGuest, setIsGuest] = useState(false);
    const { init, disconnect } = useNotifications();

    const clearSession = () => {
        localStorage.removeItem('swasthya_user_id');
        localStorage.removeItem('swasthya_auth_token');
        localStorage.removeItem('swasthya_user_data');
        setUser(null);
        setIsGuest(false);
        disconnect();
    };
    const acceptSession = (data, guest = false) => {
        const profile = data?.data;
        if (!profile?._id || typeof data.token !== 'string' || !data.token.trim()) {
            throw new Error('The medical server did not create a valid session. Please sign in.');
        }
        const session = { ...profile, token: data.token };
        localStorage.setItem('swasthya_user_id', profile._id);
        localStorage.setItem('swasthya_auth_token', data.token);
        localStorage.removeItem('swasthya_user_data');
        setUser(session);
        setIsGuest(guest || Boolean(profile.username?.startsWith('Guest')));
        init(profile._id, data.token);
        return session;
    };
    useEffect(() => {
        localStorage.removeItem('swasthya_user_data');
        const storedUserId = localStorage.getItem('swasthya_user_id');
        const token = localStorage.getItem('swasthya_auth_token');

        if (storedUserId && token) {
            apiFetch(`${API_URL}/users/${storedUserId}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            })
                .then(async res => {
                    if (!res.ok) throw new Error(`API Error: ${res.status}`);
                    return await res.json();
                })
                .then(result => {
                    if (!result.success || result.data?._id !== storedUserId) throw new Error('Invalid session.');
                    acceptSession({data: result.data, token});

                })
                .catch(err => {
                    clearSession();
                })
                .finally(() => setLoading(false));
        } else {
            clearSession();
            setLoading(false);
        }
    }, []);

    const login = async (identifier, password) => {
        try {
            const res = await apiFetch(`${API_URL}/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ identifier, password })
            });

            if (!res.ok) {
                throw new Error(`Login failed: ${res.status}`);
            }

            let data;
            try {
                data = await res.json();
            } catch (err) {
                throw new Error("Invalid response from server");
            }
            
            if (!data.success) {
                throw new Error(data.message || 'Invalid email or password.');
            }

            return acceptSession(data);
        } catch (error) {
            throw new Error(error.message || "Failed to sign in. Please try again.");
        }
    };

    const signup = async (userData) => {
        try {
            const res = await apiFetch(`${API_URL}/auth/signup`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(userData)
            });

            if (!res.ok) {
                throw new Error(`Signup failed: ${res.status}`);
            }

            let data;
            try {
                data = await res.json();
            } catch (err) {
                throw new Error("Invalid response from server");
            }

            if (!data.success) {
                throw new Error(data.message || 'Failed to create account.');
            }

            // Signup screen sends users to sign-in. Account creation alone is not authentication.
            clearSession();
            return { message: 'Signup successful' };
        } catch (error) {
            throw new Error(error.message || "Failed to create account. Please try again.");
        }
    };

    const loginAsGuest = async (guestDetails) => {
        try {
            const res = await apiFetch(`${API_URL}/auth/guest`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(guestDetails)
            });
            const data = await res.json();

            if (!data.success) {
                throw new Error(data.message || 'Failed to create guest session.');
            }

            return acceptSession(data, true);
        } catch (error) {
            throw error;
        }
    };

    const logout = async () => {
        clearSession();
    };

    const updateUser = async (newData) => {
        if (!user) return;
        try {
            const res = await apiFetch(`${API_URL}/users/save-user-data`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId: user._id, profileData: newData })
            });

            if (!res.ok) {
                throw new Error(`Update failed: ${res.status}`);
            }

            let data;
            try {
                data = await res.json();
            } catch (err) {
                throw new Error("Invalid response from server");
            }

            if (!data.success) {
                throw new Error(data.message);
            }

            if (data.data?._id !== user._id) throw new Error('Invalid account update response.');
            const profile = { ...data.data, token: user.token };
            setUser(profile);
            return profile;
        } catch (error) {
            throw error;
        }
    };

    const value = {
        user,
        loading,
        isGuest,
        login,
        signup,
        loginAsGuest,
        logout,
        updateUser
    };

    return (
        <AuthContext.Provider value={value}>
            {!loading && children}
        </AuthContext.Provider>
    );
}
