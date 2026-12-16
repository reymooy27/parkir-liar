import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { LogOut, MapPin, Plus, Shield, User, X } from 'lucide-react';
import { MapContainer } from '@/components/Map/MapContainer';
import { AuthModal } from '@/components/AuthModal';
import { PinForm } from '@/components/PinForm';
import { PinDetailPanel } from '@/components/PinDetailPanel';
import { AdminPanel } from '@/components/AdminPanel';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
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
    <div className="relative h-full w-full overflow-hidden">
      <MapContainer />

      {reportMode && (
        <div className="pointer-events-none absolute inset-0 z-[5] bg-slate-950/25" aria-hidden="true" />
      )}

      {reportMode && (
        <div className="pointer-events-none absolute inset-x-0 top-1/2 z-[6] flex -translate-y-1/2 justify-center px-6">
          <p
            className="max-w-xs text-center text-lg font-semibold text-white [text-shadow:0_2px_12px_rgba(0,0,0,0.85)] sm:text-xl"
            style={{ WebkitTextStroke: '0.3px rgba(0,0,0,0.35)' }}
          >
            Ketuk peta untuk memilih lokasi parkir liar
          </p>
        </div>
      )}

      <header className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-2 p-3 sm:p-4">
        <div className="glass pointer-events-auto flex items-center gap-2.5 rounded-2xl px-3 py-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
            <MapPin className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="leading-tight">
            <p className="text-sm font-semibold tracking-tight">ParkirLiar</p>
            <p className="text-[11px] text-muted-foreground">Kota Kupang</p>
          </div>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="icon"
              className="glass pointer-events-auto h-10 w-10 rounded-xl border-white/60"
              aria-label="Menu akun"
            >
              <User className="h-4 w-4" aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            {user ? (
              <>
                <DropdownMenuLabel className="truncate">@{user.username}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem destructive onSelect={() => void logout()}>
                  <LogOut className="h-4 w-4" aria-hidden="true" /> Keluar
                </DropdownMenuItem>
              </>
            ) : (
              <>
                <DropdownMenuLabel>Belum masuk</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => setAuthOpen(true)}>
                  <User className="h-4 w-4" aria-hidden="true" /> Masuk / Daftar
                </DropdownMenuItem>
              </>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => setAdminOpen(true)}>
              <Shield className="h-4 w-4" aria-hidden="true" /> Moderasi admin
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

      <p className="pointer-events-none absolute inset-x-0 bottom-4 z-10 mx-auto w-fit rounded-full bg-slate-950/70 px-3 py-1.5 text-[11px] font-medium text-white/90 backdrop-blur">
        {reportMode ? 'Ketuk peta untuk memilih lokasi' : 'Ketuk pin untuk melihat detail'}
      </p>

      <Button
        onClick={() => setReportMode(!reportMode)}
        aria-label={reportMode ? 'Batal lapor' : 'Lapor parkir liar'}
        aria-pressed={reportMode}
        size="icon"
        variant={reportMode ? 'secondary' : 'default'}
        className="absolute bottom-20 right-4 z-10 h-14 w-14 rounded-2xl shadow-xl shadow-primary/25 sm:bottom-6"
      >
        {reportMode ? <X className="h-6 w-6" aria-hidden="true" /> : <Plus className="h-6 w-6" aria-hidden="true" />}
      </Button>

      <AuthModal />
      <PinForm />
      <PinDetailPanel />
      <AdminPanel />
    </div>
  );
}
