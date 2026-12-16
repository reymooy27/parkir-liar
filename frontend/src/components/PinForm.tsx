import { useEffect, useState } from 'react';
import { Camera, LoaderCircle, MapPin } from 'lucide-react';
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

        <label className="mb-3 block cursor-pointer">
          <span className="sr-only">Foto bukti</span>
          {preview ? (
            <img
              src={preview}
              alt="Pratinjau foto bukti"
              className="max-h-48 w-full rounded-xl border object-cover"
            />
          ) : (
            <span className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-input bg-muted/40 py-8 text-muted-foreground transition-colors hover:border-primary/50 hover:bg-accent/50">
              <Camera className="h-6 w-6" aria-hidden="true" />
              <span className="text-sm font-medium">Ambil foto atau pilih dari galeri</span>
              <span className="text-xs">JPG/PNG · wajib</span>
            </span>
          )}
          <input
            type="file"
            accept="image/*"
            capture="environment"
            onChange={(e) => {
              setFile(e.target.files?.[0] ?? null);
              setError('');
            }}
            className="hidden"
          />
        </label>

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
