import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, type Comment, type PinDetail } from '@/lib/api';
import { useStore } from '@/lib/store';

interface ReportTarget {
  targetType: 'pin' | 'comment';
  targetId: string;
}

function CommentRow({ comment, onLike, onReport }: { comment: Comment; onLike: () => void; onReport: () => void }) {
  return (
    <div className="rounded-lg bg-gray-50 px-3 py-2 text-sm">
      <p>
        <span className="font-medium">@{comment.author?.username ?? 'anonim'}</span> {comment.body}
      </p>
      <div className="mt-1 flex gap-3 text-xs text-gray-500">
        <button onClick={onLike} className={comment.likedByMe ? 'font-medium text-orange-600' : ''}>
          ♥ {comment.likeCount ?? 0}
        </button>
        <button onClick={onReport}>Report</button>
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

  if (!selectedPinId) return null;

  function requireLogin(): boolean {
    if (!user) {
      setAuthOpen(true);
      return false;
    }
    return true;
  }

  const visibleComments = comments.filter((c) => !c.hiddenAt);
  const errorMsg = error || (pinQuery.error as Error | null)?.message || '';

  return (
    <div className="fixed inset-x-0 bottom-0 z-20 max-h-[75vh] overflow-y-auto rounded-t-2xl bg-white p-4 shadow-2xl sm:bottom-6 sm:left-1/2 sm:w-96 sm:-translate-x-1/2 sm:rounded-2xl">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="font-semibold">Laporan</h3>
        <button
          onClick={() => setSelectedPinId(null)}
          aria-label="Tutup"
          className="-mr-1 rounded-full p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-4 w-4">
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
      {pin ? (
        <>
          <img
            src={`/api/files/${pin.photoKey}`}
            alt="Bukti parkir liar"
            decoding="async"
            className="mb-2 max-h-64 w-full rounded-lg bg-gray-100 object-cover"
          />
          {pin.description && <p className="mb-1 text-sm">{pin.description}</p>}
          {pin.address && <p className="mb-1 text-xs text-gray-500">{pin.address}</p>}
          <p className="mb-2 text-xs text-gray-500">
            oleh @{pin.author?.username ?? 'anonim'} · {new Date(pin.createdAt).toLocaleString('id-ID')}
          </p>
          <div className="mb-3 flex gap-2">
            <button
              onClick={() => requireLogin() && likePin.mutate()}
              className={`rounded-lg px-3 py-1 text-sm ${liked ? 'bg-orange-600 text-white' : 'bg-gray-100'}`}
            >
              ♥ {likeCount}
            </button>
            <button
              onClick={() => setReportTarget({ targetType: 'pin', targetId: pin.id })}
              className="rounded-lg bg-gray-100 px-3 py-1 text-sm text-gray-600"
            >
              Report
            </button>
          </div>

          <div className="mb-2 space-y-1">
            {visibleComments.map((c) => (
              <CommentRow
                key={c.id}
                comment={c}
                onLike={() => requireLogin() && likeComment.mutate(c)}
                onReport={() => setReportTarget({ targetType: 'comment', targetId: c.id })}
              />
            ))}
            {visibleComments.length === 0 && <p className="text-xs text-gray-400">Belum ada komentar.</p>}
          </div>

          {reportTarget && (
            <div className="mb-2 rounded-lg border border-gray-200 bg-gray-50 p-2">
              <p className="mb-1 text-xs text-gray-600">
                Alasan report {reportTarget.targetType === 'pin' ? 'laporan' : 'komentar'} (opsional)
              </p>
              <input
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                maxLength={200}
                placeholder="mis. bukan parkir liar"
                className="mb-2 w-full rounded-lg border border-gray-300 px-2 py-1 text-sm"
              />
              <div className="flex gap-2">
                <button
                  onClick={() => requireLogin() && report.mutate(reportTarget)}
                  className="rounded-lg bg-red-600 px-3 py-1 text-xs text-white"
                >
                  Kirim report
                </button>
                <button
                  onClick={() => {
                    setReportTarget(null);
                    setReportReason('');
                  }}
                  className="rounded-lg bg-gray-200 px-3 py-1 text-xs"
                >
                  Batal
                </button>
              </div>
            </div>
          )}

          {errorMsg && <p className="mb-2 text-xs text-red-600">{errorMsg}</p>}

          {user ? (
            <div className="flex gap-2">
              <input
                value={text}
                onChange={(e) => setText(e.target.value)}
                maxLength={500}
                placeholder="Komentar..."
                className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
              <button
                onClick={() => {
                  if (requireLogin() && text.trim()) {
                    addComment.mutate(text.trim());
                    setText('');
                  }
                }}
                className="rounded-lg bg-orange-600 px-3 text-sm text-white"
              >
                Kirim
              </button>
            </div>
          ) : (
            <button onClick={() => setAuthOpen(true)} className="w-full rounded-lg bg-gray-100 py-2 text-sm">
              Masuk untuk komentar
            </button>
          )}
        </>
      ) : (
        <p className="text-sm text-gray-500">{errorMsg || 'Memuat...'}</p>
      )}
    </div>
  );
}
