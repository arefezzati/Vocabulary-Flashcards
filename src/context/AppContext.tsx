import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { Collection, UserSettings, SessionState } from '../types';
import { getSettings, updateSettings, getAllCollections, getCollection } from '../services/database';

interface AppContextType {
  // Settings
  settings: UserSettings | null;
  updateUserSettings: (settings: Partial<UserSettings>) => Promise<void>;
  
  // Collections
  collections: Collection[];
  selectedCollectionId: string | null;
  selectedCollection: Collection | null;
  setSelectedCollectionId: (id: string | null) => void;
  refreshCollections: () => Promise<void>;
  
  // Session
  session: SessionState | null;
  setSession: (session: SessionState | null) => void;
  
  // Loading
  isLoading: boolean;
}

const AppContext = createContext<AppContextType | null>(null);

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within AppProvider');
  }
  return context;
}

interface AppProviderProps {
  children: ReactNode;
}

export function AppProvider({ children }: AppProviderProps) {
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [selectedCollectionId, setSelectedCollectionId] = useState<string | null>(null);
  const [selectedCollection, setSelectedCollection] = useState<Collection | null>(null);
  const [session, setSession] = useState<SessionState | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Initialize app data
  useEffect(() => {
    async function init() {
      try {
        const [loadedSettings, loadedCollections] = await Promise.all([
          getSettings(),
          getAllCollections(),
        ]);
        setSettings(loadedSettings);
        setCollections(loadedCollections);
      } catch (error) {
        console.error('Failed to initialize app:', error);
      } finally {
        setIsLoading(false);
      }
    }
    init();
  }, []);

  // Load selected collection
  useEffect(() => {
    async function loadCollection() {
      if (selectedCollectionId) {
        const collection = await getCollection(selectedCollectionId);
        setSelectedCollection(collection || null);
      } else {
        setSelectedCollection(null);
      }
    }
    loadCollection();
  }, [selectedCollectionId]);

  const updateUserSettings = async (partial: Partial<UserSettings>) => {
    const updated = await updateSettings(partial);
    setSettings(updated);
  };

  const refreshCollections = async () => {
    const loadedCollections = await getAllCollections();
    setCollections(loadedCollections);
    
    // Refresh selected collection if it exists
    if (selectedCollectionId) {
      const collection = await getCollection(selectedCollectionId);
      setSelectedCollection(collection || null);
    }
  };

  const value: AppContextType = {
    settings,
    updateUserSettings,
    collections,
    selectedCollectionId,
    selectedCollection,
    setSelectedCollectionId,
    refreshCollections,
    session,
    setSession,
    isLoading,
  };

  return (
    <AppContext.Provider value={value}>
      {children}
    </AppContext.Provider>
  );
}
