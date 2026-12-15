import Loader from './Loader.jsx';

const variantClasses = {
  primary:
    'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-sm hover:from-indigo-700 hover:to-violet-700 focus-visible:outline-indigo-600',
  secondary:
    'bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 focus-visible:outline-indigo-600',
  outline:
    'bg-white text-slate-700 border border-slate-200 shadow-xs hover:bg-slate-50 hover:border-slate-300 focus-visible:outline-indigo-600',
  ghost:
    'bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-indigo-600',
  danger:
    'bg-rose-600 text-white shadow-sm hover:bg-rose-700 focus-visible:outline-rose-600',
};

const sizeClasses = {
  sm: 'h-8 px-3 text-xs gap-1.5 rounded-lg',
  md: 'h-10 px-4 text-sm gap-2 rounded-xl',
  lg: 'h-11 px-6 text-sm gap-2 rounded-xl',
  icon: 'h-10 w-10 rounded-xl justify-center',
};

export default function Button({
  children,
  type = 'button',
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  fullWidth = false,
  leftIcon: LeftIcon,
  rightIcon: RightIcon,
  loadingText,
  className = '',
  ...props
}) {
  const isDisabled = disabled || loading;

  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={`inline-flex items-center justify-center font-semibold transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer ${
        variantClasses[variant] || variantClasses.primary
      } ${sizeClasses[size] || sizeClasses.md} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...props}
    >
      {loading ? (
        <>
          <Loader size="sm" label={loadingText || 'Loading'} className="[&_svg]:text-current" />
          {loadingText ? <span>{loadingText}</span> : size !== 'icon' && children}
        </>
      ) : (
        <>
          {LeftIcon && <LeftIcon className="h-4 w-4 shrink-0" aria-hidden="true" />}
          {children}
          {RightIcon && <RightIcon className="h-4 w-4 shrink-0" aria-hidden="true" />}
        </>
      )}
    </button>
  );
}
