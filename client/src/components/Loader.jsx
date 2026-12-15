import { Loader2 } from 'lucide-react';

const sizeClasses = {
  xs: 'h-3.5 w-3.5',
  sm: 'h-4 w-4',
  md: 'h-6 w-6',
  lg: 'h-10 w-10',
};

const dotSizeClasses = {
  xs: 'h-1.5 w-1.5',
  sm: 'h-2 w-2',
  md: 'h-2.5 w-2.5',
  lg: 'h-3.5 w-3.5',
};

export default function Loader({
  size = 'md',
  variant = 'spinner',
  label = 'Loading...',
  showLabel = false,
  fullScreen = false,
  className = '',
}) {
  const indicator =
    variant === 'dots' ? (
      <span className="inline-flex items-center gap-1.5">
        {[0, 1, 2].map((index) => (
          <span
            key={index}
            className={`animate-bounce rounded-full bg-indigo-600 ${dotSizeClasses[size] || dotSizeClasses.md}`}
            style={{ animationDelay: `${index * 120}ms` }}
          />
        ))}
      </span>
    ) : (
      <Loader2
        className={`animate-spin text-indigo-600 ${sizeClasses[size] || sizeClasses.md}`}
        aria-hidden="true"
      />
    );

  const content = (
    <div
      role="status"
      aria-live="polite"
      aria-label={label}
      className={`inline-flex items-center justify-center gap-2.5 ${className}`}
    >
      {indicator}
      {showLabel ? (
        <span className="text-sm font-medium text-slate-600">{label}</span>
      ) : (
        <span className="sr-only">{label}</span>
      )}
    </div>
  );

  if (fullScreen) {
    return (
      <div className="flex min-h-[60vh] w-full items-center justify-center p-6">
        {content}
      </div>
    );
  }

  return content;
}
