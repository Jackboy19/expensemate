export function Card({ children, className = '', hover = false, padding = 'p-5', ...props }) {
  return (
    <div
      className={`rounded-2xl border border-slate-200/80 bg-white shadow-card ${
        hover ? 'transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-card-hover' : ''
      } ${padding} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
