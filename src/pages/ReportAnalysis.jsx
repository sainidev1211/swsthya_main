import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, Activity, AlertTriangle, Loader2 } from 'lucide-react';
import FileUpload from '../components/ui/FileUpload';
import Card from '../components/ui/Card';
import { extractTextFromImage } from '../services/aiService';
import { useAuth } from '../contexts/AuthContext';

export default function ReportAnalysis() {
    const { user, isGuest } = useAuth();
    const [text, setText] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [activeTab, setActiveTab] = useState('lab');

    const handleUploadSuccess = async (file) => {
        if (!user?.token || isGuest) { setError('Sign in first.'); return; }
        setLoading(true);
        setError('');
        setText('');
        try {
            const extracted = await extractTextFromImage(file);
            if (typeof extracted !== 'string' || extracted.trim().length < 30) {
                throw new Error('The document text is unclear or too short. Please select a clearer image.');
            }
            setText(extracted.trim());
        } catch {
            setError('Could not read enough text. Please choose a clear image of the complete original document.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="max-w-5xl mx-auto p-6 space-y-8 pb-20">
            <div className="text-center">
                <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Medical Report Reader</h1>
                <p className="text-gray-500 dark:text-gray-400">Extract text from your report or prescription for review. The image is processed locally in your browser and is not uploaded to the medical server.</p>
            </div>
            <Card className="p-4 bg-amber-50 dark:bg-gray-800 border-amber-200">
                <p className="text-sm text-gray-700 dark:text-gray-200 flex gap-2"><AlertTriangle className="w-5 h-5 shrink-0" /> OCR may misread values, medicines and instructions. Compare all text with the original and ask your clinician before acting. Automated diagnosis and prescription advice are unavailable pending clinical review. Nothing is saved automatically.</p>
            </Card>
            <div className="flex justify-center gap-3">
                {[['lab', 'Lab Report', Activity], ['prescription', 'Prescription', FileText]].map(([id, label, Icon]) => (
                    <button key={id} disabled={loading} onClick={() => { setActiveTab(id); setText(''); setError(''); }} className={`flex items-center gap-2 px-6 py-3 rounded-full font-medium ${activeTab === id ? 'bg-gray-900 text-white' : 'bg-white dark:bg-gray-800 text-gray-500'}`}>
                        <Icon className="w-4 h-4" />{label}
                    </button>
                ))}
            </div>
            <div className="grid md:grid-cols-2 gap-6">
                <Card className="p-6">
                    <h2 className="font-bold text-lg mb-4">Select {activeTab === 'lab' ? 'Lab Report' : 'Prescription'}</h2>
                    <FileUpload key={activeTab} localOnly onUploadSuccess={handleUploadSuccess} label="Select image" accept="image/*" />
                    {error && <p role="alert" className="mt-4 p-3 bg-red-100 text-red-700 rounded-lg text-sm">{error}</p>}
                </Card>
                <Card className="p-6">
                    <h2 className="font-bold text-lg mb-4">Extracted text (unverified)</h2>
                    {loading ? <div role="status" className="flex gap-2 items-center"><Loader2 className="w-5 h-5 animate-spin" /> Reading document…</div> :
                      text ? <><pre className="whitespace-pre-wrap break-words text-sm bg-gray-50 dark:bg-gray-800 rounded-xl p-4 max-h-[32rem] overflow-auto">{text}</pre><Link to="/doctors" className="inline-block text-teal-700 font-semibold mt-4">Find a clinician to review your original report</Link></> :
                      <p className="text-sm text-gray-500">Extracted text will appear here. Only choose an image you have permission to read.</p>}
                </Card>
            </div>
        </div>
    );
}
