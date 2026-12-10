import { useEffect } from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import { ArenaTab } from './components/ArenaTab';
import { MasterTab } from './components/MasterTab';
import { Navbar } from './components/Navbar';
import { WelcomeRoleScreen } from './components/WelcomeRoleScreen';
import { TeamTab } from './components/TeamTab';
import { useGameData } from './hooks/useGameData';
import { useGameStore } from './store/useGameStore';
import { useRoomStore } from './store/useRoomStore';

export function App() {
  const storedTab = useGameStore((s) => s.activeTab);
  const uiRole = useGameStore((s) => s.uiRole);
  const activeTab = uiRole === 'player' && storedTab === 'master' ? 'team' : storedTab;
  const roomCode = useRoomStore((s) => s.roomCode);
  const roomStatus = useRoomStore((s) => s.status);
  const { data, loading, error } = useGameData();

  useEffect(() => {
    void useRoomStore.getState().reconnectSavedRoom();

    const handleOnline = () => {
      useRoomStore.getState().setOnlineStatus(true);
    };
    const handleOffline = () => {
      useRoomStore.getState().setOnlineStatus(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return (
    <div className="min-h-dvh overflow-x-clip bg-[#0d1015] text-slate-100 flex flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-amber-400 focus:px-3 focus:py-2 focus:text-sm focus:font-bold focus:text-slate-950"
      >
        Vai al contenuto principale
      </a>

      <Navbar data={data} />

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-7xl flex-1 px-4 py-6"
      >
        {loading && (
          <div className="flex min-h-[40dvh] flex-col items-center justify-center gap-3 text-slate-300">
            <Loader2 className="h-7 w-7 animate-spin text-[#e5484d]" aria-hidden="true" />
            <p className="text-sm font-medium">
              Caricamento dati ufficiali Pokérole 3.0...
            </p>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mx-auto max-w-xl rounded-xl border border-red-500/40 bg-red-500/10 p-5 text-sm text-red-200"
          >
            <div className="flex items-center gap-2 font-bold">
              <AlertCircle className="h-5 w-5" aria-hidden="true" />
              <span>Errore nel caricamento del database Pokérole</span>
            </div>
            <p className="mt-2 text-xs text-red-200/90">{error}</p>
          </div>
        )}

        {data && uiRole === null && <WelcomeRoleScreen />}

        {data && uiRole !== null && (
          <div role="tabpanel" aria-labelledby={`tab-${activeTab}`}>
            {activeTab === 'team' && <TeamTab data={data} />}
            {activeTab === 'arena' && <ArenaTab data={data} />}
            {activeTab === 'master' && <MasterTab data={data} />}
          </div>
        )}
      </main>

      <footer className="border-t border-[#283142] bg-[#151922] px-4 py-3 text-center text-xs text-slate-400">
        Pokérole 3.0 Companion GdR (alpha-1.0.S) • Salvataggio automatico su localStorage •{' '}
        {roomCode && (roomStatus === 'connected' || roomStatus === 'reconnecting')
          ? `Stanza Live ${roomCode} (${roomStatus === 'connected' ? 'Connesso' : 'Riconnessione...'})`
          : 'Formule conformi al Corebook v3'}
      </footer>
    </div>
  );
}

export default App;
