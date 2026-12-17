/** Logotipo: botón de costura + wordmark redondeado (colores = hilos Ciruela y Frambuesa). */
export function Logo() {
  return (
    <span className="flex items-center gap-2">
      <svg viewBox="0 0 40 40" className="h-8 w-8" aria-hidden="true">
        <circle cx="20" cy="20" r="18" fill="#F9D3DC" />
        <circle cx="20" cy="20" r="13" fill="none" stroke="#C2416B" strokeWidth="2" strokeDasharray="3 3" />
        {[[15, 15], [25, 15], [15, 25], [25, 25]].map(([x, y]) => (
          <circle key={`${x}${y}`} cx={x} cy={y} r="2.6" fill="#3B2E4A" />
        ))}
        <path d="M15 15 L25 25 M25 15 L15 25" stroke="#C2416B" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
      <span className="font-display text-xl font-semibold tracking-tight">
        ian<span className="text-brand">store</span>
      </span>
    </span>
  );
}
