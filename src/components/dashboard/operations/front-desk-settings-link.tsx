'use client'

import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'

export function FrontDeskSettingsLink({ managing }: { managing: boolean }) {
  const pathname = usePathname()
  const query = new URLSearchParams(useSearchParams().toString())
  if (managing) query.delete('manage')
  else query.set('manage', '1')

  return (
    <Link href={{ pathname, search: query.toString() }} prefetch={false} scroll={false}
      className="text-sm font-medium text-primary underline">
      {managing ? 'Cerrar administración' : 'Abrir empleados y enlace del complejo'}
    </Link>
  )
}
