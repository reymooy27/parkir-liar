import { useEffect, useState } from 'react';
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

  const [pin, setPin] = useState<PinDetail | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [likeCount, setLikeCount] = useState(0);
  const [liked, setLiked] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [reportReason, setReportReason] = useState('');

  useEffect(() => {
    if (!selectedPinId) {
      setPin(null);
      return;
    }
    setError('');
    setReportTarget(null);
    api
      .getPin(selectedPinId)
      .then((p) => {
        setPin(p);
        setComments(p.comments);
        setLikeCount(p.likeCount);
        setLiked(p.likedByMe);
      })
      .catch((e) => setError((e as Error).message));
  }, [selectedPinId]);

  if (!selectedPinId) return null;

  async function requireLogin(): Promise<boolean> {
    if (!user) {
      setAuthOpen(true);
      return false;
    }
    return true;
  }

  function patchComment(id: string, patch: Partial<Comment>) {
    setComments((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  }

  async function likePin() {
    if (!(await requireLogin()) || !selectedPinId) return;
    const res = await api.toggleLike('pin', selectedPinId);
    setLiked(res.liked);
    setLikeCount(res.count);
  }

  async function likeComment(comment: Comment) {
    if (!(await requireLogin())) return;
    const res = await api.toggleLike('comment', comment.id);
    patchComment(comment.id, { likeCount: res.count, likedByMe: res.liked });
  }

  async function submitReport() {
    if (!reportTarget || !(await requireLogin())) return;
    try {
      await api.report(reportTarget.targetType, reportTarget.targetId, reportReason.trim() || undefined);
      bumpRefresh();
      if (reportTarget.targetType === 'pin') setSelectedPinId(null);
      else patchComment(reportTarget.targetId, { hiddenAt: new Date().toISOString() });
      setReportTarget(null);
      setReportReason('');
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function comment() {
    if (!(await requireLogin()) || !selectedPinId || !text.trim()) return;
    const created = await api.addComment(selectedPinId, text.trim());
    setComments((prev) => [...prev, created]);
    setText('');
  }

  const visibleComments = comments.filter((c) => !c.hiddenAt);

  return (
    <div className="fixed inset-x-0 bottom-0 z-20 max-h-[75vh] overflow-y-auto rounded-t-2xl bg-white p-4 shadow-2xl sm:bottom-6 sm:left-1/2 sm:w-96 sm:-translate-x-1/2 sm:rounded-2xl">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="font-semibold">Laporan</h3>
        <button onClick={() => setSelectedPinId(null)} className="text-sm text-gray-400">
          Tutup
        </button>
      </div>
      {pin ? (
        <>
          <img src={`/api/files/${pin.photoKey}`} alt="Bukti parkir liar" className="mb-2 max-h-64 w-full rounded-lg object-cover" />
          {pin.description && <p className="mb-1 text-sm">{pin.description}</p>}
          {pin.address && <p className="mb-1 text-xs text-gray-500">{pin.address}</p>}
          <p className="mb-2 text-xs text-gray-500">
            oleh @{pin.author?.username ?? 'anonim'} · {new Date(pin.createdAt).toLocaleString('id-ID')}
          </p>
          <div className="mb-3 flex gap-2">
            <button
              onClick={likePin}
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
                onLike={() => likeComment(c)}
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
                <button onClick={submitReport} className="rounded-lg bg-red-600 px-3 py-1 text-xs text-white">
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

          {error && <p className="mb-2 text-xs text-red-600">{error}</p>}

          {user ? (
            <div className="flex gap-2">
              <input
                value={text}
                onChange={(e) => setText(e.target.value)}
                maxLength={500}
                placeholder="Komentar..."
                className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
              <button onClick={comment} className="rounded-lg bg-orange-600 px-3 text-sm text-white">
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
        <p className="text-sm text-gray-500">{error || 'Memuat...'}</p>
      )}
    </div>
  );
}
