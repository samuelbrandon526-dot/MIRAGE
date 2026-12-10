/** Logo MIRAGE : un carré bleu, un triangle (le « mirage ») et son reflet décalé. */
export function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="6" fill="rgb(var(--brand))" />
      <polygon points="32,12 52,38 12,38" fill="#fff" />
      <polygon points="32,52 46,40 18,40" fill="#fff" fillOpacity=".4" />
    </svg>
  );
}
