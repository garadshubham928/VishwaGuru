import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export default function ToastHost({ toasts = [], onDismiss }) {
  if (!toasts.length) return null;
  return (
    <div className="toast-host" role="region" aria-label="Notifications" aria-live="polite">
      {toasts.map((t) => {
        const Icon = t.type === 'error' ? AlertCircle : t.type === 'info' ? Info : CheckCircle2;
        return (
          <div key={t.id} className={`toast-item toast-${t.type || 'success'}`} role="status">
            <Icon size={16} className="toast-icon" />
            <span className="toast-msg">{t.message}</span>
            <button
              type="button"
              className="toast-close"
              onClick={() => onDismiss(t.id)}
              aria-label="Dismiss notification"
            >
              <X size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
