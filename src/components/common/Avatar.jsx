function getInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function Avatar({ name = '', color = '#4f46e5', size = 'md', className = '' }) {
  const sizes = {
    xs: 'h-6 w-6 text-[10px]',
    sm: 'h-8 w-8 text-xs',
    md: 'h-10 w-10 text-sm',
    lg: 'h-12 w-12 text-base',
    xl: 'h-16 w-16 text-xl',
  };

  return (
    <div
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white shadow-sm ${
        sizes[size] || sizes.md
      } ${className}`}
      style={{ backgroundColor: color || '#4f46e5' }}
      title={name}
    >
      {getInitials(name)}
    </div>
  );
}
