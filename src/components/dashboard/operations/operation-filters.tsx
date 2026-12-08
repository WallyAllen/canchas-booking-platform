import { Button } from '@/components/ui/button'

export const OPERATION_FIELD = 'max-w-full rounded-md border bg-background px-3 py-2 text-sm'

export function OperationFilters({
  venue, venues, children,
}: {
  venue: string
  venues: { id: string; name: string }[]
  children?: React.ReactNode
}) {
  return (
    <form className="flex flex-wrap items-end gap-3">
      {venues.length > 1 ? (
        <label className="grid gap-1 text-sm">Complejo
          <select name="venue" defaultValue={venue} className={OPERATION_FIELD}>
            {venues.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
          </select>
        </label>
      ) : <input type="hidden" name="venue" value={venue} />}
      {children}
      <Button type="submit" variant="outline">Ver</Button>
    </form>
  )
}
