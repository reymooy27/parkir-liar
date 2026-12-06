import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { reverseGeocode } from '@/lib/geocode';
import { useStore } from '@/lib/store';

export function PinForm() {
  const draft = useStore((s) => s.draft);
  const setDraft = useStore((s) => s.setDraft);
  const user = useStore((s) => s.user);
  const setAuthOpen = useStore((s) => s.setAuthOpen);
  const bumpRefresh = useStore((s) => s.bumpRefresh);

  const [file, setFile] = useState<File | null>(null);
  const [description, setDescription] = useState('');
  const [address, setAddress] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!draft) return;
    let active = true;
    reverseGeocode(draft.lng, draft.lat).then((name) => {
      if (active && name) setAddress((prev) => (prev.trim() ? prev : name));
    });
    return () => {
      active = false;
    };
  }, [draft]);

  if (!draft) return null;

  function close() {
    setDraft(null);
    setFile(null);
    setDescription('');
    setAddress('');
    setError('');
  }

  async function submit() {
    if (!user) {
      setAuthOpen(true);
      return;
    }
    if (!file) {
      setError('Foto bukti wajib');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const { key } = await api.uploadPhoto(file);
      await api.createPin({
        lat: draft!.lat,
        lng: draft!.lng,
        photoKey: key,
        description: description.trim() || undefined,
        address: address.trim() || undefined,
      });
      bumpRefresh();
      close();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-x-0 bottom-0 z-20 rounded-t-2xl bg-white p-4 shadow-2xl sm:bottom-6 sm:left-1/2 sm:w-96 sm:-translate-x-1/2 sm:rounded-2xl">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="font-semibold">Lapor parkir liar</h3>
        <button onClick={close} className="text-sm text-gray-400">
          Tutup
        </button>
      </div>
      <p className="mb-2 text-xs text-gray-500">
        {draft.lat.toFixed(5)}, {draft.lng.toFixed(5)}
      </p>
      <input
        type="file"
        accept="image/*"
        capture="environment"
        onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        className="mb-2 w-full text-sm"
      />
      <textarea
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        maxLength={280}
        rows={2}
        placeholder="Deskripsi (opsional)"
        className="mb-2 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
      />
      <input
        value={address}
        onChange={(e) => setAddress(e.target.value)}
        maxLength={200}
        placeholder="Alamat / patokan (opsional)"
        className="mb-2 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
      />
      {error && <p className="mb-2 text-xs text-red-600">{error}</p>}
      <button
        disabled={busy}
        onClick={submit}
        className="w-full rounded-lg bg-orange-600 py-2 text-sm font-medium text-white hover:bg-orange-700 disabled:opacity-50"
      >
        {busy ? 'Mengirim...' : user ? 'Kirim laporan' : 'Masuk untuk kirim'}
      </button>
    </div>
  );
}
