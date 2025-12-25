import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext';
import { ThemeProvider } from './context/ThemeContext';
import { Onboarding } from './pages/Onboarding';
import { AddPage } from './pages/AddPage';
import { LearnPage } from './pages/LearnPage';
import { SetsPage } from './pages/SetsPage';
import { ResultsPage } from './pages/ResultsPage';
import { SettingsPage } from './pages/SettingsPage';
import { Loader2 } from 'lucide-react';

function AppContent() {
  const { settings, isLoading } = useApp();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-dark-950 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-primary-500 animate-spin" />
      </div>
    );
  }

  if (!settings?.onboardingComplete) {
    return <Onboarding />;
  }

  return (
    <Routes>
      <Route path="/" element={<Navigate to="/learn" replace />} />
      <Route path="/add" element={<AddPage />} />
      <Route path="/learn" element={<LearnPage />} />
      <Route path="/sets" element={<SetsPage />} />
      <Route path="/results" element={<ResultsPage />} />
      <Route path="/settings" element={<SettingsPage />} />
      <Route path="*" element={<Navigate to="/learn" replace />} />
    </Routes>
  );
}

function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <AppProvider>
          <AppContent />
        </AppProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}

export default App;
