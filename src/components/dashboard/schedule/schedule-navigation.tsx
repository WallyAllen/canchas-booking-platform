
"use client"
import { useRouter, useSearchParams, usePathname } from "next/navigation"
import { addDays, todayArgentina } from "@/lib/utils/dates"
import { Button } from "@/components/ui/button"
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from "lucide-react"

export function ScheduleNavigation({ currentDate, weekly }: { currentDate: string; weekly: boolean }) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const goTo = (date: string) => {
    const params = new URLSearchParams(searchParams.toString())
    params.set('date', date)
    router.push(`${pathname}?${params.toString()}`)
  }

  // B5: las fechas se calculan sobre la cadena aaaa-mm-dd y "hoy" en hora
  // argentina. Antes "Hoy" usaba toISOString() y desde las 21 h iba a mañana.
  const navigateDays = (days: number) => goTo(addDays(currentDate, days))
  const goToday = () => goTo(todayArgentina())

  return (
    <div className="flex items-center gap-2">
      <Button variant="outline" size="icon" aria-label={weekly ? "Semana anterior" : "Día anterior"} onClick={() => navigateDays(weekly ? -7 : -1)}>
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
      </Button>
      {/* Muestra el día elegido pero lleva a hoy: el nombre accesible lo dice. */}
      <Button variant="outline" className="min-w-[140px] justify-center" aria-label={`${currentDate}, ir a hoy`} onClick={goToday}>
        <CalendarIcon className="mr-2 h-4 w-4" aria-hidden="true" />
        {currentDate}
      </Button>
      <Button variant="outline" size="icon" aria-label={weekly ? "Semana siguiente" : "Día siguiente"} onClick={() => navigateDays(weekly ? 7 : 1)}>
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </Button>
    </div>
  )
}
