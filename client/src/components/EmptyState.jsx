import { Link } from 'react-router-dom';

export default function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  actionTo,
  tone = 'neutral',
}) {
  const borderClass = tone === 'error' ? 'border-red-200 bg-red-50/40' : 'border-slate-200 bg-white';
  const titleClass = tone === 'error' ? 'text-red-900' : 'text-slate-900';
  const buttonClass =
    'mt-5 inline-flex items-center justify-center px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors';

  return (
    <div className={`border ${borderClass} rounded-xl px-6 py-12 text-center max-w-xl mx-auto`}>
      <h2 className={`font-display text-lg font-semibold ${titleClass}`}>{title}</h2>
      <p className="mt-2 text-sm text-slate-600 leading-relaxed">{description}</p>
      {actionLabel && onAction && (
        <button type="button" onClick={onAction} className={buttonClass}>
          {actionLabel}
        </button>
      )}
      {actionLabel && !onAction && actionTo && (
        <Link to={actionTo} className={buttonClass}>
          {actionLabel}
        </Link>
      )}
    </div>
  );
}
