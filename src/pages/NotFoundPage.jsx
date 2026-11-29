import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';
import { Button } from '../components/common/Button';

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
      <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-card">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
          <Compass className="h-6 w-6" />
        </div>
        <h1 className="text-2xl font-extrabold text-slate-900">Page Not Found</h1>
        <p className="mt-2 text-sm text-slate-500">
          The page or group you&apos;re looking for doesn&apos;t exist or may have been removed.
        </p>
        <Link to="/dashboard" className="mt-6 inline-block">
          <Button icon={ArrowLeft}>Back to Dashboard</Button>
        </Link>
      </div>
    </div>
  );
}
