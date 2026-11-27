import { Component } from 'react';
import { AlertOctagon, RefreshCw } from 'lucide-react';
import { Button } from './Button';

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
          <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-card">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
              <AlertOctagon className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-bold text-slate-900">Something unexpected occurred</h1>
            <p className="mt-2 text-sm text-slate-600">
              We hit an unexpected interface error. Reload the page to restore your session safely.
            </p>
            <Button
              className="mt-6 w-full"
              icon={RefreshCw}
              onClick={() => window.location.reload()}
            >
              Reload ExpenseMate
            </Button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
