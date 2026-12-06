import { useEffect } from 'react';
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

  useEffect(() => {
    api
      .me()
      .then(setUser)
      .catch(() => setUser(null));
  }, [setUser]);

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
        Tap peta untuk lapor · tap pin untuk detail
      </p>

      <AuthModal />
      <PinForm />
      <PinDetailPanel />
      <AdminPanel />
    </div>
  );
}
