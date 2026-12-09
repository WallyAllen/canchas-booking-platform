import { describe, expect, it } from 'vitest'
import { complexHref, complexSection, dashboardLocation, isDashboardSection } from './venue-paths'

describe('rutas del panel por complejo', () => {
  it('conserva la sección al cambiar de predio con rol de dueño', () => {
    const source = dashboardLocation(complexHref('predio-a', 'schedule'))
    expect(source).toEqual({ id: 'predio-a', section: 'schedule' })
    expect(complexHref('predio-b', complexSection(source!.section, true)))
      .toBe('/dashboard/complejos/predio-b/schedule')
  })

  it('lleva a mostrador al cambiar a un predio donde se trabaja como empleado', () => {
    expect(complexSection('caja', false)).toBe('mostrador')
    expect(complexSection('', false)).toBe('mostrador')
  })

  it('distingue el resumen de las rutas antiguas y de secciones desconocidas', () => {
    expect(dashboardLocation(complexHref('predio-a'))).toEqual({ id: 'predio-a', section: '' })
    expect(dashboardLocation('/dashboard/caja')).toBeNull()
    expect(dashboardLocation('/dashboard/complejos/predio-a/caja/extra')).toBeNull()
    expect(isDashboardSection('admin')).toBe(false)
  })
})
