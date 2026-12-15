const paddingClasses = {
  none: '',
  sm: 'p-4',
  md: 'p-6',
  lg: 'p-8',
};

export default function Card({
  children,
  title,
  subtitle,
  headerAction,
  footer,
  padding = 'md',
  hoverable = false,
  className = '',
  bodyClassName = '',
  ...props
}) {
  const hasHeader = title || subtitle || headerAction;

  return (
    <section
      className={`rounded-2xl border border-slate-200/90 bg-white shadow-xs ${
        hoverable
          ? 'transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md'
          : ''
      } ${className}`}
      {...props}
    >
      {hasHeader && (
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-6 py-4">
          <div className="min-w-0">
            {title && (
              <h3 className="text-base font-semibold text-slate-900">{title}</h3>
            )}
            {subtitle && (
              <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>
            )}
          </div>
          {headerAction && <div className="shrink-0">{headerAction}</div>}
        </div>
      )}

      <div className={`${paddingClasses[padding] ?? paddingClasses.md} ${bodyClassName}`}>
        {children}
      </div>

      {footer && (
        <div className="border-t border-slate-100 bg-slate-50/60 px-6 py-3.5 rounded-b-2xl">
          {footer}
        </div>
      )}
    </section>
  );
}
