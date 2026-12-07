import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { MapContainer } from '@/components/Map/MapContainer';
import { AuthModal } from '@/components/AuthModal';
import { PinForm } from '@/components/PinForm';
import { PinDetailPanel } from '@/components/PinDetailPanel';
import { AdminPanel } from '@/components/AdminPanel';
import { api } from '@/lib/api';
import { useStore } from '@/lib/store';

export default function App() {
  const user = useStore((s) => s.user);
  const setUser = useStore((s) => s.setUser);
  const setAuthOpen = useStore((s) => s.setAuthOpen);
  const setAdminOpen = useStore((s) => s.setAdminOpen);
  const reportMode = useStore((s) => s.reportMode);
  const setReportMode = useStore((s) => s.setReportMode);
  const qc = useQueryClient();

  useEffect(() => {
    api
      .me()
      .then(setUser)
      .catch(() => setUser(null));
  }, [setUser]);

  useEffect(() => {
    qc.invalidateQueries();
  }, [user, qc]);

  async function logout() {
    await api.logout();
    setUser(null);
  }

  return (
    <div className="relative h-full w-full">
      <MapContainer />

      <header className="absolute left-3 top-3 z-10 flex items-center gap-2 rounded-xl bg-white/95 px-3 py-2 shadow-lg backdrop-blur">
        <span className="text-sm font-bold text-orange-600">ParkirLiar</span>
        <span className="hidden text-xs text-gray-500 sm:inline">Kota Kupang</span>
        {user ? (
          <button onClick={logout} className="rounded-lg bg-gray-100 px-2 py-1 text-xs hover:bg-gray-200">
            @{user.username} · keluar
          </button>
        ) : (
          <button
            onClick={() => setAuthOpen(true)}
            className="rounded-lg bg-orange-600 px-3 py-1 text-xs font-medium text-white hover:bg-orange-700"
          >
            Masuk
          </button>
        )}
        <button
          onClick={() => setAdminOpen(true)}
          className="rounded-lg px-2 py-1 text-xs text-gray-400 hover:bg-gray-100"
        >
          Admin
        </button>
      </header>

      <p className="absolute bottom-3 left-3 z-10 rounded-lg bg-black/60 px-2 py-1 text-[11px] text-white">
        {reportMode ? 'Tap peta untuk pilih lokasi' : 'Tap pin untuk detail'}
      </p>

      <button
        onClick={() => setReportMode(!reportMode)}
        aria-label={reportMode ? 'Batal lapor' : 'Lapor parkir liar'}
        className={`absolute bottom-5 right-4 z-10 flex h-14 w-14 items-center justify-center rounded-full text-2xl font-bold text-white shadow-lg ${
          reportMode ? 'bg-gray-700 hover:bg-gray-800' : 'bg-orange-600 hover:bg-orange-700'
        }`}
      >
        {reportMode ? '×' : '+'}
      </button>

      <AuthModal />
      <PinForm />
      <PinDetailPanel />
      <AdminPanel />
    </div>
  );
}
