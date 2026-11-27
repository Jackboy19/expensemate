import { useState } from 'react';
import { Check, Copy, Share2, Settings, ArrowRight, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { CURRENCIES } from '../../lib/constants';
import { createGroup } from '../../services/groupService';
import { rupeesToPaise } from '../../utils/currency';
import { useToast } from '../../contexts/ToastContext';

export function CreateGroupModal({ isOpen, onClose, onCreated }) {
  const navigate = useNavigate();
  const toast = useToast();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [currency, setCurrency] = useState('INR');
  const [monthlyBudget, setMonthlyBudget] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdResult, setCreatedResult] = useState(null);
  const [copied, setCopied] = useState(false);

  const resetAndClose = () => {
    setName('');
    setDescription('');
    setCurrency('INR');
    setMonthlyBudget('');
    setError('');
    setCreatedResult(null);
    setCopied(false);
    onClose();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const cleanName = name.trim();
    if (cleanName.length < 2) {
      setError('Group name must be at least 2 characters.');
      return;
    }

    let budgetPaise = null;
    if (monthlyBudget.trim() !== '') {
      budgetPaise = rupeesToPaise(monthlyBudget);
      if (budgetPaise <= 0) {
        setError('Monthly budget limit must be greater than zero.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const result = await createGroup({
        name: cleanName,
        description: description.trim(),
        currency,
        monthlyBudgetPaise: budgetPaise,
      });
      setCreatedResult({ ...result, name: cleanName });
      toast.success(`Group "${cleanName}" created!`);
      onCreated?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyCode = async () => {
    if (!createdResult?.invite_code) return;
    await navigator.clipboard.writeText(createdResult.invite_code);
    setCopied(true);
    toast.success('Invitation code copied to clipboard.');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShareCode = async () => {
    if (!createdResult?.invite_code) return;
    const shareUrl = `${window.location.origin}/dashboard?invite=${createdResult.invite_code}`;
    const shareText = `Join "${createdResult.name}" on ExpenseMate! Use invite code: ${createdResult.invite_code} or open ${shareUrl}`;

    if (navigator.share) {
      try {
        await navigator.share({
          title: `Join ${createdResult.name} on ExpenseMate`,
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    await navigator.clipboard.writeText(shareText);
    toast.info('Invite message & link copied to clipboard.');
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={resetAndClose}
      title={createdResult ? 'Group Created!' : 'Create a New Group'}
      subtitle={
        createdResult
          ? 'Share this unique invitation code with your members.'
          : 'Set up a shared space for splitting expenses.'
      }
    >
      {createdResult ? (
        <div className="space-y-5">
          <div className="rounded-2xl border border-brand-200 bg-gradient-to-br from-brand-50 to-violet-50 p-5 text-center">
            <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600 text-white">
              <Sparkles className="h-5 w-5" />
            </div>
            <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">
              Group Invitation Code
            </p>
            <p className="mt-2 font-mono text-3xl font-extrabold tracking-widest text-slate-900">
              {createdResult.invite_code}
            </p>
            <p className="mt-1 text-xs text-slate-600">
              Anyone with this code can join <strong>{createdResult.name}</strong>.
            </p>

            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                icon={copied ? Check : Copy}
                onClick={handleCopyCode}
              >
                {copied ? 'Copied' : 'Copy Invite Code'}
              </Button>
              <Button variant="secondary" size="sm" icon={Share2} onClick={handleShareCode}>
                Share Invite Code
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Button
              variant="secondary"
              icon={Settings}
              onClick={() => {
                const gid = createdResult.group_id;
                resetAndClose();
                navigate(`/groups/${gid}?tab=manage`);
              }}
            >
              Manage Group
            </Button>
            <Button
              icon={ArrowRight}
              onClick={() => {
                const gid = createdResult.group_id;
                resetAndClose();
                navigate(`/groups/${gid}`);
              }}
            >
              Group Dashboard
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
              {error}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Group Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Goa Trip 2026, Room 304 Hostel"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Description <span className="text-xs font-normal text-slate-400">(optional)</span>
            </label>
            <textarea
              rows={2}
              maxLength={250}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What expenses will this group track?"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">Currency</label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.symbol} — {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Monthly Budget Alert{' '}
                <span className="text-xs font-normal text-slate-400">(optional)</span>
              </label>
              <input
                type="number"
                min="1"
                step="0.01"
                value={monthlyBudget}
                onChange={(e) => setMonthlyBudget(e.target.value)}
                placeholder="e.g., 15000"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={resetAndClose}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Create Group
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
