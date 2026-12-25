import { BrowserRouter } from 'react-router-dom';
import PublicPreview from './pages/PublicPreview';

// Public preview intentionally does not mount AuthProvider, MedicalProvider,
// NotificationProvider, or any application routes that read private records.
// Their authenticated implementations remain in the source for a reviewed
// backend integration. No login bypass or guest medical account is created.
export default function App() {
  return <BrowserRouter><PublicPreview /></BrowserRouter>;
}
