import { useEffect, useState } from 'react';
import { api, type Comment, type Pin } from '@/lib/api';
import { useStore } from '@/lib/store';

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

  if (!adminOpen) return null;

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
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4" onClick={() => setAdminOpen(false)}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-h-[80vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-5 shadow-xl"
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Admin — moderasi</h2>
          <button onClick={() => setAdminOpen(false)} className="text-sm text-gray-400">
            Tutup
          </button>
        </div>
        <div className="mb-3 flex gap-2">
          <input
            value={token}
            onChange={(e) => setToken(e.target.value)}
            type="password"
            placeholder="ADMIN_TOKEN"
            className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm"
          />
          <button
            onClick={() => void load()}
            disabled={busy}
            className="rounded-lg bg-gray-800 px-3 py-2 text-sm text-white disabled:opacity-50"
          >
            {busy ? '...' : 'Muat'}
          </button>
        </div>
        {error && <p className="mb-2 text-xs text-red-600">{error}</p>}

        <h3 className="mb-1 mt-3 text-sm font-medium">Pin tersembunyi ({pins.length})</h3>
        <div className="mb-3 space-y-1">
          {pins.map((p) => (
            <div key={p.id} className="flex items-center gap-2 rounded-lg bg-gray-50 p-2 text-sm">
              <img src={`/api/files/${p.photoKey}`} alt="" className="h-10 w-10 rounded object-cover" />
              <span className="flex-1 truncate">
                {p.description || p.address || `${p.lat.toFixed(4)}, ${p.lng.toFixed(4)}`}
              </span>
              <button onClick={() => unhide('pin', p.id)} className="rounded bg-green-600 px-2 py-1 text-xs text-white">
                Tampilkan
              </button>
            </div>
          ))}
          {pins.length === 0 && <p className="text-xs text-gray-400">Tidak ada.</p>}
        </div>

        <h3 className="mb-1 text-sm font-medium">Komentar tersembunyi ({comments.length})</h3>
        <div className="space-y-1">
          {comments.map((c) => (
            <div key={c.id} className="flex items-center gap-2 rounded-lg bg-gray-50 p-2 text-sm">
              <span className="flex-1 truncate">{c.body}</span>
              <button onClick={() => unhide('comment', c.id)} className="rounded bg-green-600 px-2 py-1 text-xs text-white">
                Tampilkan
              </button>
            </div>
          ))}
          {comments.length === 0 && <p className="text-xs text-gray-400">Tidak ada.</p>}
        </div>
      </div>
    </div>
  );
}
