import { randomUUID } from 'node:crypto'
import { updateFrontDesk } from '@/app/dashboard/mostrador/actions'
import { CASH_METHOD_KEYS, CASH_METHODS } from '@/lib/booking/dailyOperations'
import { formatPrice } from '@/lib/utils/currency'
import type { Database } from '@/types/database'
import { ScheduleForm } from '@/components/dashboard/schedule/schedule-form'
import { OPERATION_FIELD } from './operation-filters'

type Product = Database['public']['Tables']['venue_buffet_products']['Row']
type Slot = Database['public']['Functions']['front_desk_slots']['Returns'][number]
type Employee = Database['public']['Functions']['front_desk_team']['Returns'][number]

function Fields({ venue, operation }: { venue: string; operation: string }) {
  return (
    <>
      <input type="hidden" name="venue" value={venue} />
      <input type="hidden" name="operation" value={operation} />
    </>
  )
}

export function FrontDeskBookingForm({ venue, day, slots }: { venue: string; day: string; slots: Slot[] }) {
  if (!slots.length) return <p>No hay turnos disponibles para la fecha elegida.</p>
  return (
    <ScheduleForm action={updateFrontDesk} label="Guardar turno" resetOnSuccess>
      <Fields venue={venue} operation="book" />
      <input type="hidden" name="day" value={day} />
      <label className="grid gap-1 text-sm">Horario y cancha
        <select className={OPERATION_FIELD} name="slot" defaultValue="" required>
          <option value="">Elegí un turno</option>
          {slots.map((slot) => {
            const key = `${slot.court_id}|${slot.start_time}`
            return <option key={key} value={key}>
              {slot.start_time.slice(0, 5)} a {slot.end_time.slice(0, 5)} · {slot.court_name}
            </option>
          })}
        </select>
      </label>
      <label className="grid gap-1 text-sm">Nombre del cliente
        <input className={OPERATION_FIELD} name="customer" maxLength={100} required />
      </label>
      <label className="grid gap-1 text-sm">Precio del turno (ARS)
        <input className={OPERATION_FIELD} name="price" type="number" min="0" max="99999999.99" step="0.01" required />
      </label>
    </ScheduleForm>
  )
}

export function FrontDeskTeam({ venue, employees }: { venue: string; employees: Employee[] }) {
  return (
    <>
      <p className="text-sm text-muted-foreground">El encargado accede a los turnos del mostrador, los saldos del día y las ventas del buffet.</p>
      <ScheduleForm action={updateFrontDesk} label="Dar acceso" resetOnSuccess>
        <Fields venue={venue} operation="addStaff" />
        <label className="grid gap-1 text-sm">Correo de la cuenta del empleado
          <input className={OPERATION_FIELD} autoComplete="off" type="email" name="email" maxLength={254} required />
        </label>
      </ScheduleForm>
      {employees.length > 0 && <ul className="divide-y">
        {employees.map((employee) => (
          <li key={employee.user_id} className="space-y-2 py-3">
            <p className="break-all text-sm">{employee.email}</p>
            <ScheduleForm action={updateFrontDesk} label={`Quitar acceso a ${employee.email}`}>
              <Fields venue={venue} operation="removeStaff" />
              <input type="hidden" name="employee" value={employee.user_id} />
            </ScheduleForm>
          </li>
        ))}
      </ul>}
    </>
  )
}

export function BuffetProductForm({ venue, product }: { venue: string; product?: Product }) {
  return (
    <ScheduleForm action={updateFrontDesk} label={product ? 'Guardar cambios' : 'Crear producto'} resetOnSuccess>
      <Fields venue={venue} operation="product" />
      {product && <input type="hidden" name="product" value={product.id} />}
      {product && <input type="hidden" name="expected" value={product.stock} />}
      <label className="grid gap-1 text-sm">Producto
        <input className={OPERATION_FIELD} name="name" defaultValue={product?.name} maxLength={100} required />
      </label>
      <label className="grid gap-1 text-sm">Precio unitario (ARS)
        <input className={OPERATION_FIELD} name="price" defaultValue={product?.unit_price} type="number"
          min="0.01" max="99999999.99" step="0.01" required />
      </label>
      <label className="grid gap-1 text-sm">{product ? 'Ajuste de stock (positivo o negativo)' : 'Stock inicial'}
        <input className={OPERATION_FIELD} name="stock" type="number" defaultValue={0}
          min={product ? -1000000 : 0} max={1000000} step="1" required />
      </label>
      <label className="grid gap-1 text-sm">Estado
        <select className={OPERATION_FIELD} name="active" defaultValue={String(product?.active ?? true)}>
          <option value="true">A la venta</option>
          <option value="false">Archivado</option>
        </select>
      </label>
    </ScheduleForm>
  )
}

export function BuffetSaleForm({ venue, day, product }: { venue: string; day: string; product: Product }) {
  return (
    <details className="space-y-3">
      <summary className="cursor-pointer py-1 text-sm font-medium text-primary">Vender {product.name}</summary>
      <ScheduleForm action={updateFrontDesk} label="Registrar venta" resetOnSuccess>
        <Fields venue={venue} operation="sell" />
        <input type="hidden" name="day" value={day} />
        <input type="hidden" name="product" value={product.id} />
        <input type="hidden" name="price" value={product.unit_price} />
        <input type="hidden" name="request" value={randomUUID()} />
        <p className="text-sm">{formatPrice(product.unit_price)} por unidad</p>
        <label className="grid gap-1 text-sm">Cantidad
          <input className={OPERATION_FIELD} name="quantity" type="number" defaultValue={1}
            min="1" max={Math.min(product.stock, 1000)} step="1" required />
        </label>
        <label className="grid gap-1 text-sm">Medio de pago
          <select className={OPERATION_FIELD} name="method" required defaultValue="">
            <option value="">Elegí un medio</option>
            {CASH_METHOD_KEYS.map((key) => <option key={key} value={key}>{CASH_METHODS[key]}</option>)}
          </select>
        </label>
      </ScheduleForm>
    </details>
  )
}
