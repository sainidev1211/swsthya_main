import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { useAuth } from './AuthContext';
import { API_BASE_URL, apiFetch } from '../api/config';

const MedicalContext = createContext();

export function useMedical() {
    return useContext(MedicalContext);
}

const API_URL = API_BASE_URL;

export function MedicalProvider({ children }) {
    const { user, isGuest } = useAuth();
    const [records, setRecords] = useState([]);
    const [recordsIdentity, setRecordsIdentity] = useState(null);
    const [analysis, setAnalysis] = useState(null);
    const [loading, setLoading] = useState(true);

    const sessionRef = useRef(null);
    const identity = user?.token && user?._id ? user._id + ':' + user.token : null;
    sessionRef.current = identity;
    const isRestricted = isGuest || !user?.token;

    useEffect(() => {
        setRecords([]);
        setAnalysis(null);
        if (!isRestricted) {
            fetchRecords();
            fetchLatestAnalysis();
        } else {
            setRecords([]);
            setAnalysis(null);
            setLoading(false);
        }
    }, [isRestricted, user?._id]);

    const getUserId = () => user?.uuid || user?._id || user?.id || 'guest';

    const fetchRecords = async () => {
        const requestIdentity = identity;
        if (isRestricted || !requestIdentity) return;
        try {
            setLoading(true);
            const userId = getUserId();
            if (userId === 'guest') {
                setRecords([]);
                setLoading(false);
                return;
            }
            
            const res = await apiFetch(`${API_URL}/users/${userId}`);
            if (!res.ok) throw new Error(`Fetch records failed: ${res.status}`);
            
            let result;
            try {
                result = await res.json();
            } catch (e) {
                throw new Error("Invalid JSON from server");
            }
            
            if (!result.success) throw new Error(result.message);
            if (sessionRef.current !== requestIdentity || result.data?._id !== user._id) return;
            setRecordsIdentity(requestIdentity);
            const data = Array.isArray(result.data.uploads) ? result.data.uploads : [];
            
            if (data && data.length > 0) {
                const parsedData = data.map(record => {
                    return {
                        _id: record._id,
                        file_url: record.file_url,
                        file_name: record.file_name,
                        file_type: record.file_type,
                        uploaded_at: record.uploaded_at,
                        ...(record.metadata || {}),
                        ai_result: record.ai_result
                    };
                });

                const sortOrder = { 'Active': 1, 'Recent': 2, 'Past': 3, 'Recovered': 4, 'Recurring': 5 };
                const sortedRecords = parsedData.sort((a, b) => {
                    const statusDiff = (sortOrder[a.status] || 99) - (sortOrder[b.status] || 99);
                    if (statusDiff !== 0) return statusDiff;
                    // Provide fallback dates just in case
                    const dateA = a.diagnosedAt ? new Date(a.diagnosedAt) : new Date(0);
                    const dateB = b.diagnosedAt ? new Date(b.diagnosedAt) : new Date(0);
                    return dateB - dateA;
                });
                setRecords(sortedRecords);
            } else {
                setRecords([]);
            }
        } catch (error) {
            console.error('Error fetching records from MongoDB API:', error);
            if (sessionRef.current === requestIdentity) setRecords([]);
        } finally {
            if (sessionRef.current === requestIdentity) setLoading(false);
        }
    };

    // Generated medical analysis is session-memory only, and is not a confirmed record.
    const fetchLatestAnalysis = async () => setAnalysis(null);
    const saveAnalysisLocally = (newAnalysis) => {
        if (isRestricted || sessionRef.current !== identity) return false;
        setAnalysis(newAnalysis);
        return true;
    };

    const addRecord = async (newRecordData) => {
        if (isRestricted) return {success: false, error: "Sign in first"};
        try {
            const userId = getUserId();
            let fileUrl = null;
            let finalFileName = null;
            let finalFileType = null;

            // Handle API File Upload
            if (newRecordData.rawFile) {
                const formData = new FormData();
                formData.append('file', newRecordData.rawFile);

                const res = await apiFetch(`${API_URL}/uploads/file`, {
                    method: 'POST',
                    body: formData
                });

                if (!res.ok) throw new Error(`Upload failed: ${res.status}`);

                let data;
                try {
                   data = await res.json();
                } catch (e) {
                   throw new Error("Invalid JSON from server during upload");
                }

                if (!data.success) {
                    console.error("Upload could not be confirmed.");
                    throw new Error(data.message);
                }
                
                fileUrl = new URL(data.data.file_url, API_URL + "/").href;
                finalFileName = newRecordData.rawFile.name;
                finalFileType = newRecordData.rawFile.type;
            }

            // Clean up non-database fields before inserting
            const { rawFile, attachments, ...cleanRecordData } = newRecordData;
            
            const uploadData = {
                file_name: finalFileName || 'Manual Entry',
                file_type: finalFileType || 'Manual',
                file_url: fileUrl,
                metadata: cleanRecordData
            };

            const res = await apiFetch(`${API_URL}/users/save-user-data`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId, uploadData })
            });
                
            if (!res.ok) throw new Error(`Save data failed: ${res.status}`);

            let result;
            try {
                result = await res.json();
            } catch (e) {
                throw new Error("Invalid JSON from server during save");
            }
            if (!result.success) throw new Error(result.message);

            await fetchRecords(); // Refresh state
            return { success: true, data: result.data };
        } catch (error) {
            console.error('Error adding record to API:', error);
            return { success: false, error: 'Failed to save record' };
        }
    };

    const deleteRecord = async (id) => {
        if (isRestricted) return {success: false, error: "Sign in first"};
        try {
            const userId = getUserId();
            const res = await apiFetch(`${API_URL}/users/${userId}/uploads/${id}`, {
                method: 'DELETE'
            });
            
            if (!res.ok) throw new Error(`Delete failed: ${res.status}`);

            let result;
            try {
                result = await res.json();
            } catch (e) {
                throw new Error("Invalid JSON from server during delete");
            }
            if (!result.success) throw new Error(result.message);

            await fetchRecords(); // Refresh state
            return { success: true };
        } catch (error) {
            console.error('Error deleting record:', error);
            return { success: false, error: 'Failed to delete' };
        }
    };
    
    const updateRecord = async (id, updatedData) => {
        try {
            console.warn("Update Record API not implemented.");
            return { success: false, error: 'Not implemented' };
        } catch (error) {
            console.error('Error updating record:', error);
            return { success: false, error: 'Failed to update' };
        }
    };

    const value = {
        records: isRestricted || recordsIdentity !== identity ? [] : records,
        analysis: isRestricted || recordsIdentity !== identity ? null : analysis,
        setAnalysis: saveAnalysisLocally, 
        loading,
        fetchRecords,
        fetchLatestAnalysis,
        addRecord,
        deleteRecord,
        updateRecord 
    };

    return (
        <MedicalContext.Provider value={value}>
            {children}
        </MedicalContext.Provider>
    );
}
