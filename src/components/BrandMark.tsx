// The one DM-GENIE mark: electric blue diagonal strokes & dot. Size via `size` or className.
export function BrandMark({ size, className }: { size?: number; className?: string }) {
  return (
    <img
      src="/brand-assets/dm-genie-icon-96.webp"
      alt=""
      aria-hidden="true"
      decoding="async"
      width={size}
      height={size}
      style={size ? { width: size, height: size } : undefined}
      className={`object-contain select-none ${className ?? ''}`}
    />
  )
}
