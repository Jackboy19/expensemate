import { useEffect, useState } from 'react';
import { KeyRound, Users, ShieldCheck, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { joinGroupByInvite, previewGroupByInvite } from '../../services/groupService';
import { useToast } from '../../contexts/ToastContext';

export function JoinGroupModal({ isOpen, onClose, onJoined, initialCode = '' }) {
  const navigate = useNavigate();
  const toast = useToast();

  const [code, setCode] = useState(initialCode);
  const [preview, setPreview] = useState(null);
  const [validating, setValidating] = useState(false);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen && initialCode) {
      setCode(initialCode.toUpperCase());
    }
  }, [isOpen, initialCode]);

  const resetAndClose = () => {
    setCode('');
    setPreview(null);
    setError('');
    onClose();
  };

  const handleValidate = async (e) => {
    e.preventDefault();
    setError('');
    setValidating(true);
    try {
      const data = await previewGroupByInvite(code);
      setPreview(data);
    } catch (err) {
      setError(err.message);
      setPreview(null);
    } finally {
      setValidating(false);
    }
  };

  const handleConfirmJoin = async () => {
    if (!preview) return;
    setError('');
    setJoining(true);
    try {
      const result = await joinGroupByInvite(preview.code);
      toast.success(
        result.rejoined
          ? `Welcome back to "${result.group_name}"!`
          : `You joined "${result.group_name}"!`
      );
      onJoined?.();
      resetAndClose();
      navigate(`/groups/${result.group_id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setJoining(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={resetAndClose}
      title="Join a Group"
      subtitle="Enter the invitation code shared by your group owner or teammate."
    >
      <div className="space-y-4">
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
            {error}
          </div>
        )}

        {!preview ? (
          <form onSubmit={handleValidate} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Invitation Code
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="EXM-7K9P2Q"
                  className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-4 font-mono text-sm uppercase tracking-wider focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={resetAndClose}>
                Cancel
              </Button>
              <Button type="submit" loading={validating}>
                Verify Code
              </Button>
            </div>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-brand-600">
                    Group Found
                  </p>
                  <h3 className="mt-1 text-lg font-bold text-slate-900">{preview.name}</h3>
                </div>
                <Badge tone="brand">{preview.currency}</Badge>
              </div>
              {preview.description && (
                <p className="mt-1.5 text-sm text-slate-600">{preview.description}</p>
              )}
              <div className="mt-3 flex flex-wrap gap-4 border-t border-slate-200 pt-3 text-xs text-slate-600">
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-brand-600" />
                  Owner: <strong>{preview.owner_name}</strong>
                </span>
                <span className="flex items-center gap-1.5">
                  <Users className="h-4 w-4 text-brand-600" />
                  {preview.member_count} active {preview.member_count === 1 ? 'member' : 'members'}
                </span>
              </div>
            </div>

            {preview.existing_status === 'active' ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                You are already an active member of this group.
              </div>
            ) : preview.existing_status ? (
              <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-3 text-xs text-indigo-800">
                You were previously in this group. Rejoining will restore your active membership and keep your past history intact.
              </div>
            ) : null}

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button variant="secondary" onClick={() => setPreview(null)}>
                Try Another Code
              </Button>
              {preview.existing_status === 'active' ? (
                <Button
                  icon={ArrowRight}
                  onClick={() => {
                    const gid = preview.group_id;
                    resetAndClose();
                    navigate(`/groups/${gid}`);
                  }}
                >
                  Open Group
                </Button>
              ) : (
                <Button onClick={handleConfirmJoin} loading={joining}>
                  Confirm & Join Group
                </Button>
              )}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
