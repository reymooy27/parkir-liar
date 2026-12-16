import { useEffect, useRef, useState } from 'react';
import { Camera, ImageIcon, LoaderCircle, MapPin } from 'lucide-react';
import { api } from '@/lib/api';
import { reverseGeocode } from '@/lib/geocode';
import { useStore } from '@/lib/store';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';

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
  const cameraInput = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);

  function pick(e: React.ChangeEvent<HTMLInputElement>) {
    setFile(e.target.files?.[0] ?? null);
    setError('');
    e.target.value = '';
  }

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

  function reset() {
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
      setError('Foto bukti wajib diunggah');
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
      reset();
      setDraft(null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet
      open={!!draft}
      onOpenChange={(open) => {
        if (!open) {
          reset();
          setDraft(null);
        }
      }}
    >
      <SheetContent aria-describedby="pinform-desc">
        <SheetHeader>
          <SheetTitle>Lapor parkir liar</SheetTitle>
          <SheetDescription id="pinform-desc">
            Lampirkan foto bukti. Lokasi otomatis terisi dari pin peta.
          </SheetDescription>
          {draft && (
            <Badge variant="outline" className="mt-1 w-fit">
              <MapPin className="h-3 w-3" aria-hidden="true" />
              {draft.lat.toFixed(5)}, {draft.lng.toFixed(5)}
            </Badge>
          )}
        </SheetHeader>

        {preview ? (
          <div className="mb-3 grid gap-2">
            <img
              src={preview}
              alt="Pratinjau foto bukti"
              className="max-h-48 w-full rounded-xl border object-cover"
            />
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" onClick={() => cameraInput.current?.click()}>
                <Camera className="h-4 w-4" aria-hidden="true" />
                Ambil ulang
              </Button>
              <Button variant="outline" onClick={() => galleryInput.current?.click()}>
                <ImageIcon className="h-4 w-4" aria-hidden="true" />
                Ganti dari galeri
              </Button>
            </div>
          </div>
        ) : (
          <div className="mb-3 grid grid-cols-2 gap-2">
            <Button variant="outline" size="lg" className="h-auto flex-col gap-1 py-5" onClick={() => cameraInput.current?.click()}>
              <Camera className="h-6 w-6" aria-hidden="true" />
              <span className="text-sm font-medium">Kamera</span>
            </Button>
            <Button variant="outline" size="lg" className="h-auto flex-col gap-1 py-5" onClick={() => galleryInput.current?.click()}>
              <ImageIcon className="h-6 w-6" aria-hidden="true" />
              <span className="text-sm font-medium">Galeri</span>
            </Button>
            <span className="col-span-2 text-center text-xs text-muted-foreground">JPG/PNG · wajib</span>
          </div>
        )}
        <input
          ref={cameraInput}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={pick}
          className="hidden"
        />
        <input
          ref={galleryInput}
          type="file"
          accept="image/*"
          onChange={pick}
          className="hidden"
        />

        <div className="grid gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor="pin-desc">Deskripsi</Label>
            <Textarea
              id="pin-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={280}
              rows={2}
              placeholder="mis. parkir di trotoar depan pasar"
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="pin-address">Alamat / patokan</Label>
            <Input
              id="pin-address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              maxLength={200}
              placeholder="Alamat otomatis, bisa diubah"
            />
          </div>

          {error && (
            <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
              {error}
            </p>
          )}

          <Button onClick={submit} disabled={busy} size="lg">
            {busy && <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {busy ? 'Mengirim…' : user ? 'Kirim laporan' : 'Masuk untuk kirim'}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
