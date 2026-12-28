import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export interface ToastItem {
  id: string;
  tone: 'success' | 'error' | 'info';
  message: string;
}

export function ToastStack({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}) {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-20 lg:bottom-6 right-4 left-4 sm:left-auto z-50 flex flex-col gap-2 max-w-sm ml-auto pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.tone === 'success' ? CheckCircle2 : toast.tone === 'error' ? AlertCircle : Info;
        const accentClass =
          toast.tone === 'success'
            ? 'text-[#00A884] border-[#00A884]/35'
            : toast.tone === 'error'
              ? 'text-[#F25C54] border-[#F25C54]/35'
              : 'text-[#F59E0B] border-[#F59E0B]/35';

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-2.5 rounded-xl bg-[#182229] border ${accentClass} px-3.5 py-3 shadow-lg`}
          >
            <Icon className="w-4 h-4 shrink-0 mt-0.5" />
            <p className="text-sm text-[#E9EDEF] leading-snug flex-1">{toast.message}</p>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="text-[#8696A0] hover:text-[#E9EDEF] p-0.5 -m-0.5"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
