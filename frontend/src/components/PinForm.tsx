import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { reverseGeocode } from '@/lib/geocode';
import { useStore } from '@/lib/store';

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-4 w-4">
      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
    </svg>
  );
}

function CameraIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="h-7 w-7">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M6.827 6.175A2.31 2.31 0 015.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 00-1.134-.175 2.31 2.31 0 01-1.64-1.055l-.822-1.316a2.192 2.192 0 00-1.736-1.039 48.774 48.774 0 00-5.232 0 2.192 2.192 0 00-1.736 1.039l-.821 1.316z"
      />
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M16.5 12.75a4.5 4.5 0 11-9 0 4.5 4.5 0 019 0zM18.75 10.5h.008v.008h-.008V10.5z"
      />
    </svg>
  );
}

export function PinForm() {
  const draft = useStore((s) => s.draft);
  const setDraft = useStore((s) => s.setDraft);
  const user = useStore((s) => s.user);
  const setAuthOpen = useStore((s) => s.setAuthOpen);
  const bumpRefresh = useStore((s) => s.bumpRefresh);

  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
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

  useEffect(() => {
    if (!file) {
      setPreview('');
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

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
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <h3 className="font-semibold">Lapor Parkir Liar</h3>
          <p className="text-xs text-gray-500">
            {draft.lat.toFixed(5)}, {draft.lng.toFixed(5)}
          </p>
        </div>
        <button
          onClick={close}
          aria-label="Tutup"
          className="-mr-1 -mt-1 rounded-full p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
        >
          <CloseIcon />
        </button>
      </div>

      <label className="mb-3 block cursor-pointer overflow-hidden rounded-xl border-2 border-dashed border-gray-300 hover:border-orange-400">
        {preview ? (
          <img src={preview} alt="Pratinjau foto" className="max-h-44 w-full object-cover" />
        ) : (
          <div className="flex flex-col items-center justify-center gap-1 py-6 text-gray-500">
            <CameraIcon />
            <span className="text-sm">Ambil foto / pilih dari galeri</span>
          </div>
        )}
        <input
          type="file"
          accept="image/*"
          capture="environment"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="hidden"
        />
      </label>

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
