import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Flag, Heart, LoaderCircle, MapPin, MessageCircle, Send } from 'lucide-react';
import { api, type Comment, type PinDetail } from '@/lib/api';
import { useStore } from '@/lib/store';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';

interface ReportTarget {
  targetType: 'pin' | 'comment';
  targetId: string;
}

function CommentRow({
  comment,
  onLike,
  onReport,
}: {
  comment: Comment;
  onLike: () => void;
  onReport: () => void;
}) {
  return (
    <div className="rounded-xl bg-muted/60 px-3 py-2.5 text-sm">
      <p className="leading-snug">
        <span className="font-semibold">@{comment.author?.username ?? 'anonim'}</span>{' '}
        <span className="text-foreground/90">{comment.body}</span>
      </p>
      <div className="mt-1.5 flex items-center gap-1">
        <button
          onClick={onLike}
          className={cn(
            'inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs transition-colors hover:bg-background',
            comment.likedByMe ? 'font-semibold text-primary' : 'text-muted-foreground',
          )}
          aria-pressed={!!comment.likedByMe}
        >
          <Heart className={cn('h-3.5 w-3.5', comment.likedByMe && 'fill-current')} aria-hidden="true" />
          {comment.likeCount ?? 0}
        </button>
        <button
          onClick={onReport}
          className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs text-muted-foreground transition-colors hover:bg-background hover:text-destructive"
        >
          <Flag className="h-3.5 w-3.5" aria-hidden="true" /> Laporkan
        </button>
      </div>
    </div>
  );
}

export function PinDetailPanel() {
  const selectedPinId = useStore((s) => s.selectedPinId);
  const setSelectedPinId = useStore((s) => s.setSelectedPinId);
  const user = useStore((s) => s.user);
  const setAuthOpen = useStore((s) => s.setAuthOpen);
  const bumpRefresh = useStore((s) => s.bumpRefresh);
  const qc = useQueryClient();

  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [reportReason, setReportReason] = useState('');

  const pinKey = ['pin', selectedPinId] as const;
  const commentsKey = ['comments', selectedPinId] as const;

  const pinQuery = useQuery({
    queryKey: pinKey,
    queryFn: () => api.getPin(selectedPinId!),
    enabled: !!selectedPinId,
  });
  const commentsQuery = useQuery({
    queryKey: commentsKey,
    queryFn: () => api.getComments(selectedPinId!),
    enabled: !!selectedPinId,
  });

  const pin = pinQuery.data ?? null;
  const comments = commentsQuery.data ?? [];
  const liked = pin?.likedByMe ?? false;
  const likeCount = pin?.likeCount ?? 0;

  useEffect(() => {
    setError('');
    setReportTarget(null);
    setText('');
  }, [selectedPinId]);

  const likePin = useMutation({
    mutationFn: () => api.toggleLike('pin', selectedPinId!),
    onMutate: async () => {
      await qc.cancelQueries({ queryKey: pinKey });
      const prev = qc.getQueryData<PinDetail>(pinKey);
      if (prev) {
        qc.setQueryData<PinDetail>(pinKey, {
          ...prev,
          likedByMe: !prev.likedByMe,
          likeCount: prev.likeCount + (prev.likedByMe ? -1 : 1),
        });
      }
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(pinKey, ctx.prev);
    },
    onSuccess: (res) => {
      qc.setQueryData<PinDetail>(pinKey, (p) => (p ? { ...p, likedByMe: res.liked, likeCount: res.count } : p));
    },
  });

  const likeComment = useMutation({
    mutationFn: (comment: Comment) => api.toggleLike('comment', comment.id),
    onMutate: async (comment) => {
      await qc.cancelQueries({ queryKey: commentsKey });
      const prev = qc.getQueryData<Comment[]>(commentsKey);
      const baseLiked = comment.likedByMe ?? false;
      const baseCount = comment.likeCount ?? 0;
      qc.setQueryData<Comment[]>(commentsKey, (old = []) =>
        old.map((c) => (c.id === comment.id ? { ...c, likedByMe: !baseLiked, likeCount: baseCount + (baseLiked ? -1 : 1) } : c)),
      );
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(commentsKey, ctx.prev);
    },
    onSuccess: (res, comment) => {
      qc.setQueryData<Comment[]>(commentsKey, (old = []) =>
        old.map((c) => (c.id === comment.id ? { ...c, likedByMe: res.liked, likeCount: res.count } : c)),
      );
    },
  });

  const addComment = useMutation({
    mutationFn: (body: string) => api.addComment(selectedPinId!, body),
    onSuccess: (created) => {
      qc.setQueryData<Comment[]>(commentsKey, (old = []) => [...old, created]);
    },
    onError: (e) => setError((e as Error).message),
  });

  const report = useMutation({
    mutationFn: (target: ReportTarget) =>
      api.report(target.targetType, target.targetId, reportReason.trim() || undefined),
    onSuccess: (_res, target) => {
      bumpRefresh();
      if (target.targetType === 'pin') {
        setSelectedPinId(null);
      } else {
        qc.setQueryData<Comment[]>(commentsKey, (old = []) =>
          old.map((c) => (c.id === target.targetId ? { ...c, hiddenAt: new Date().toISOString() } : c)),
        );
      }
      setReportTarget(null);
      setReportReason('');
    },
    onError: (e) => setError((e as Error).message),
  });

  function requireLogin(): boolean {
    if (!user) {
      setAuthOpen(true);
      return false;
    }
    return true;
  }

  function sendComment() {
    if (!requireLogin() || !text.trim()) return;
    addComment.mutate(text.trim());
    setText('');
  }

  const visibleComments = comments.filter((c) => !c.hiddenAt);
  const errorMsg = error || (pinQuery.error as Error | null)?.message || '';

  return (
    <Sheet open={!!selectedPinId} onOpenChange={(open) => !open && setSelectedPinId(null)}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>Detail laporan</SheetTitle>
          <SheetDescription className="sr-only">Foto, deskripsi, dan diskusi laporan parkir liar.</SheetDescription>
        </SheetHeader>

        {pin ? (
          <>
            <img
              src={`/api/files/${pin.photoKey}`}
              alt="Foto bukti parkir liar"
              decoding="async"
              className="mb-3 max-h-64 w-full rounded-xl bg-muted object-cover"
            />
            {pin.description && <p className="mb-1 text-sm font-medium leading-snug">{pin.description}</p>}
            {pin.address && (
              <p className="mb-2 flex items-start gap-1.5 text-xs text-muted-foreground">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {pin.address}
              </p>
            )}
            <p className="mb-3 text-xs text-muted-foreground">
              oleh <span className="font-medium text-foreground/80">@{pin.author?.username ?? 'anonim'}</span> ·{' '}
              {new Date(pin.createdAt).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}
            </p>

            <div className="mb-4 flex gap-2">
              <Button
                variant={liked ? 'default' : 'secondary'}
                size="sm"
                onClick={() => requireLogin() && likePin.mutate()}
                aria-pressed={liked}
              >
                <Heart className={cn('h-4 w-4', liked && 'fill-current')} aria-hidden="true" />
                {likeCount}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => (requireLogin() ? setReportTarget({ targetType: 'pin', targetId: pin.id }) : null)}
              >
                <Flag className="h-4 w-4" aria-hidden="true" /> Laporkan
              </Button>
            </div>

            <div className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
              <MessageCircle className="h-4 w-4" aria-hidden="true" /> Komentar
              <Badge variant="secondary">{visibleComments.length}</Badge>
            </div>

            <div className="mb-3 space-y-1.5">
              {visibleComments.map((c) => (
                <CommentRow
                  key={c.id}
                  comment={c}
                  onLike={() => requireLogin() && likeComment.mutate(c)}
                  onReport={() => requireLogin() && setReportTarget({ targetType: 'comment', targetId: c.id })}
                />
              ))}
              {visibleComments.length === 0 && (
                <p className="rounded-xl border border-dashed py-4 text-center text-xs text-muted-foreground">
                  Belum ada komentar. Jadilah yang pertama.
                </p>
              )}
            </div>

            {reportTarget && (
              <div className="mb-3 rounded-xl border border-destructive/20 bg-destructive/5 p-3">
                <p className="mb-2 text-xs font-medium text-destructive">
                  Laporkan {reportTarget.targetType === 'pin' ? 'laporan' : 'komentar'} ini
                </p>
                <Input
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  maxLength={200}
                  placeholder="Alasan (opsional), mis. bukan parkir liar"
                  className="mb-2"
                />
                <div className="flex gap-2">
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => requireLogin() && report.mutate(reportTarget)}
                    disabled={report.isPending}
                  >
                    Kirim laporan
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setReportTarget(null);
                      setReportReason('');
                    }}
                  >
                    Batal
                  </Button>
                </div>
              </div>
            )}

            {errorMsg && (
              <p role="alert" className="mb-3 rounded-lg bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
                {errorMsg}
              </p>
            )}

            {user ? (
              <div className="flex gap-2">
                <Input
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  maxLength={500}
                  placeholder="Tulis komentar…"
                  aria-label="Tulis komentar"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      sendComment();
                    }
                  }}
                />
                <Button
                  onClick={sendComment}
                  disabled={addComment.isPending || !text.trim()}
                  size="icon"
                  aria-label="Kirim komentar"
                >
                  {addComment.isPending ? (
                    <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Send className="h-4 w-4" aria-hidden="true" />
                  )}
                </Button>
              </div>
            ) : (
              <Button variant="secondary" className="w-full" onClick={() => setAuthOpen(true)}>
                Masuk untuk berkomentar
              </Button>
            )}
          </>
        ) : (
          <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
            {errorMsg ? errorMsg : (<><LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> Memuat…</>)}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
