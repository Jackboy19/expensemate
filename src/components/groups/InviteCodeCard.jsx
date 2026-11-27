import { useState } from 'react';
import { Check, Copy, RefreshCw, Share2 } from 'lucide-react';
import { Button } from '../common/Button';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { useToast } from '../../contexts/ToastContext';

export function InviteCodeCard({
  code,
  groupName,
  isOwner = false,
  onRegenerate = null,
}) {
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [regenerating, setRegenerating] = useState(false);

  const handleCopy = async () => {
    if (!code) return;
    await navigator.clipboard.writeText(code);
    setCopied(true);
    toast.success('Invite code copied!');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShare = async () => {
    if (!code) return;
    const shareUrl = `${window.location.origin}/dashboard?invite=${code}`;
    const text = `Join "${groupName}" on ExpenseMate using invite code: ${code} (${shareUrl})`;
    if (navigator.share) {
      try {
        await navigator.share({ title: `Join ${groupName}`, text, url: shareUrl });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    await navigator.clipboard.writeText(text);
    toast.info('Share link copied to clipboard.');
  };

  const handleConfirmRegen = async () => {
    if (!onRegenerate) return;
    setRegenerating(true);
    try {
      await onRegenerate();
      setConfirmOpen(false);
    } finally {
      setRegenerating(false);
    }
  };

  return (
    <div className="rounded-2xl border border-brand-200 bg-gradient-to-br from-brand-50/80 via-white to-violet-50/70 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">
            Group Invite Code
          </p>
          <p className="mt-1 font-mono text-2xl font-extrabold tracking-widest text-slate-900">
            {code || '—'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            icon={copied ? Check : Copy}
            onClick={handleCopy}
            disabled={!code}
          >
            {copied ? 'Copied' : 'Copy'}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            icon={Share2}
            onClick={handleShare}
            disabled={!code}
          >
            Share
          </Button>
          {isOwner && onRegenerate && (
            <Button
              variant="secondary"
              size="sm"
              icon={RefreshCw}
              onClick={() => setConfirmOpen(true)}
            >
              Regenerate
            </Button>
          )}
        </div>
      </div>

      <ConfirmDialog
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirmRegen}
        loading={regenerating}
        variant="warning"
        title="Regenerate Invitation Code?"
        message="The current invitation code will stop working immediately, and a new random code will be generated."
        details={[
          'Existing members will not be affected.',
          'Anyone holding the old code will need the new code to join.',
        ]}
        confirmLabel="Regenerate Code"
      />
    </div>
  );
}
