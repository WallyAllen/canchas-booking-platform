import { Button } from '@/components/ui/button'

export const OPERATION_FIELD = 'max-w-full rounded-md border bg-background px-3 py-2 text-sm'

export function OperationFilters({
  children,
}: {
  children?: React.ReactNode
}) {
  return (
    <form className="flex flex-wrap items-end gap-3">
      {children}
      <Button type="submit" variant="outline">Ver</Button>
    </form>
  )
}
