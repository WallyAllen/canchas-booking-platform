export default function Loading() {
  return (
    <div className="space-y-4 py-3" role="status">
      <p className="text-sm text-muted-foreground">Cargando sección del complejo…</p>
      <div aria-hidden="true" className="h-24 rounded-xl border bg-muted motion-safe:animate-pulse" />
    </div>
  )
}
