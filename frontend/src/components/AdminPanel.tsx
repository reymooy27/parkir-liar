import { useEffect, useState } from 'react';
import { Eye, LoaderCircle, Shield } from 'lucide-react';
import { api, type Comment, type Pin } from '@/lib/api';
import { useStore } from '@/lib/store';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';

const TOKEN_KEY = 'parkir-liar-admin-token';

export function AdminPanel() {
  const adminOpen = useStore((s) => s.adminOpen);
  const setAdminOpen = useStore((s) => s.setAdminOpen);
  const bumpRefresh = useStore((s) => s.bumpRefresh);

  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY) ?? '');
  const [pins, setPins] = useState<Pin[]>([]);
  const [comments, setComments] = useState<Comment[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function load(current = token) {
    if (!current) return;
    setBusy(true);
    setError('');
    try {
      const data = await api.listHidden(current);
      setPins(data.pins);
      setComments(data.comments);
      localStorage.setItem(TOKEN_KEY, current);
    } catch (e) {
      setError((e as Error).message);
      setPins([]);
      setComments([]);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (adminOpen) void load();
  }, [adminOpen]);

  async function unhide(targetType: 'pin' | 'comment', id: string) {
    try {
      await api.setHidden(token, targetType, id, false);
      if (targetType === 'pin') setPins((prev) => prev.filter((p) => p.id !== id));
      else setComments((prev) => prev.filter((c) => c.id !== id));
      bumpRefresh();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <Dialog open={adminOpen} onOpenChange={setAdminOpen}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <span className="mb-1 flex h-11 w-11 items-center justify-center rounded-xl bg-secondary text-foreground">
            <Shield className="h-5 w-5" aria-hidden="true" />
          </span>
          <DialogTitle>Moderasi</DialogTitle>
          <DialogDescription>Tinjau konten yang disembunyikan otomatis lalu tampilkan kembali bila perlu.</DialogDescription>
        </DialogHeader>

        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void load();
          }}
        >
          <div className="grid flex-1 gap-1.5">
            <Label htmlFor="admin-token" className="sr-only">
              Token admin
            </Label>
            <Input
              id="admin-token"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              type="password"
              placeholder="Token admin"
              autoComplete="off"
            />
          </div>
          <Button type="submit" disabled={busy} variant="secondary">
            {busy && <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />}
            Muat
          </Button>
        </form>

        {error && (
          <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
            {error}
          </p>
        )}

        <section className="space-y-1.5">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            Pin tersembunyi <Badge variant="secondary">{pins.length}</Badge>
          </h3>
          {pins.map((p) => (
            <div key={p.id} className="flex items-center gap-2 rounded-xl bg-muted/60 p-2 text-sm">
              <img src={`/api/files/${p.photoKey}`} alt="" className="h-10 w-10 rounded-lg object-cover" />
              <span className="flex-1 truncate">
                {p.description || p.address || `${p.lat.toFixed(4)}, ${p.lng.toFixed(4)}`}
              </span>
              <Button size="sm" variant="outline" onClick={() => unhide('pin', p.id)}>
                <Eye className="h-3.5 w-3.5" aria-hidden="true" /> Tampilkan
              </Button>
            </div>
          ))}
          {pins.length === 0 && <p className="text-xs text-muted-foreground">Tidak ada pin tersembunyi.</p>}
        </section>

        <section className="space-y-1.5">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            Komentar tersembunyi <Badge variant="secondary">{comments.length}</Badge>
          </h3>
          {comments.map((c) => (
            <div key={c.id} className="flex items-center gap-2 rounded-xl bg-muted/60 p-2 text-sm">
              <span className="flex-1 truncate">{c.body}</span>
              <Button size="sm" variant="outline" onClick={() => unhide('comment', c.id)}>
                <Eye className="h-3.5 w-3.5" aria-hidden="true" /> Tampilkan
              </Button>
            </div>
          ))}
          {comments.length === 0 && <p className="text-xs text-muted-foreground">Tidak ada komentar tersembunyi.</p>}
        </section>
      </DialogContent>
    </Dialog>
  );
}
