import Icon from './Icon.jsx';

export default function Chip({ selected, onClick, children, disabled, icon, color }) {
  const style = selected && color ? { backgroundColor: color, borderColor: color, color: '#fff' } : undefined;
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
      style={style}
      className={
        'inline-flex min-h-[44px] items-center gap-2 rounded-full border-2 px-4 py-2 text-sm font-semibold transition focus:outline-none focus-visible:ring-4 focus-visible:ring-sky/50 ' +
        (selected
          ? color ? '' : 'border-sky-dark bg-sky-dark text-white'
          : 'border-ink/20 bg-white text-ink hover:border-sky-dark hover:bg-sky-soft disabled:opacity-40 disabled:hover:bg-white')
      }
    >
      {icon && <Icon name={icon} className="h-4 w-4" />}
      {children}
    </button>
  );
}
