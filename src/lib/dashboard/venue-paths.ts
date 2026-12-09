export const dashboardSections = ['', 'courts', 'bookings', 'schedule', 'mostrador', 'caja',
  'clientes', 'estadisticas', 'inbox', 'reviews', 'venue'] as const

export type DashboardSection = typeof dashboardSections[number]
export const LAST_COMPLEX = 'dashboard-last-complex'

export function isDashboardSection(value: string): value is DashboardSection {
  return dashboardSections.some((section) => section === value)
}

export function complexHref(id: string, section: DashboardSection = '') {
  return `/dashboard/complejos/${encodeURIComponent(id)}${section ? `/${section}` : ''}`
}

export function dashboardLocation(pathname: string) {
  const [, dashboard, scope, id, section = '', ...extra] = pathname.split('/')
  if (dashboard !== 'dashboard' || scope !== 'complejos' || !id || extra.length || !isDashboardSection(section)) return null
  return { id, section }
}

export function complexSection(section: DashboardSection, isOwner: boolean): DashboardSection {
  return isOwner ? section : 'mostrador'
}
