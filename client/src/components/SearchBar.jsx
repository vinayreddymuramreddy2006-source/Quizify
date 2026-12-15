import { useId } from 'react';
import { Search, X } from 'lucide-react';
import Loader from './Loader.jsx';

export default function SearchBar({
  value = '',
  onChange,
  onClear,
  onSubmit,
  placeholder = 'Search...',
  label = 'Search',
  disabled = false,
  loading = false,
  className = '',
  ...props
}) {
  const inputId = useId();

  const handleClear = () => {
    if (onClear) {
      onClear();
    } else if (onChange) {
      onChange({ target: { value: '' } });
    }
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Escape' && value) {
      event.preventDefault();
      handleClear();
    }
    if (event.key === 'Enter' && onSubmit) {
      event.preventDefault();
      onSubmit(value);
    }
  };

  return (
    <div className={`relative w-full ${className}`}>
      <label htmlFor={inputId} className="sr-only">
        {label}
      </label>

      <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
        <Search className="h-4 w-4" aria-hidden="true" />
      </span>

      <input
        id={inputId}
        type="search"
        value={value}
        onChange={onChange}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        disabled={disabled}
        aria-label={label}
        className="block w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-10 text-sm text-slate-900 placeholder:text-slate-400 transition-colors hover:border-slate-300 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500 [&::-webkit-search-cancel-button]:appearance-none"
        {...props}
      />

      <div className="absolute inset-y-0 right-0 flex items-center pr-2.5">
        {loading ? (
          <Loader size="xs" label="Searching" />
        ) : (
          value &&
          !disabled && (
            <button
              type="button"
              onClick={handleClear}
              aria-label="Clear search"
              className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-indigo-600 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )
        )}
      </div>
    </div>
  );
}
