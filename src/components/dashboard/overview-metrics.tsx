import { Banknote, Calendar as CalendarIcon, CheckCircle, Clock, TrendingUp } from "lucide-react"
import { MetricCard } from "@/components/dashboard/metric-card"

interface OverviewMetricsProps {
  todayCount: number
  totalCount: number
  /** Seña cobrada en el mes actual, en pesos. */
  depositThisMonth: number
  /** Saldo a cobrar en el lugar por los turnos confirmados de hoy, en pesos. */
  balanceToday: number
  collectedToday: number
  activeCourts: number
}

const pesos = (amount: number) => `$${amount.toLocaleString('es-AR')}`

/** Fila de tarjetas del resumen del panel. */
export function OverviewMetrics({ todayCount, totalCount, depositThisMonth, balanceToday, collectedToday, activeCourts }: OverviewMetricsProps) {
  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      <MetricCard
        title="Saldos cobrados hoy"
        value={pesos(collectedToday)}
        icon={Banknote}
        description="Cobros de turnos registrados en caja"
      />
      <MetricCard
        title="Reservas de Hoy"
        value={todayCount.toString()}
        icon={CalendarIcon}
        description="Partidos programados para hoy"
      />
      <MetricCard
        title="Total Reservas"
        value={totalCount.toString()}
        icon={CheckCircle}
        description="Reservas históricas"
      />
      <MetricCard
        title="Seña cobrada este mes"
        value={pesos(depositThisMonth)}
        icon={TrendingUp}
        description="Señas pagadas online o por transferencia"
      />
      <MetricCard
        title="Saldo a cobrar hoy"
        value={pesos(balanceToday)}
        icon={Banknote}
        description="Lo que falta cobrar en el lugar por los turnos de hoy"
      />
      <MetricCard
        title="Canchas Activas"
        value={activeCourts.toString()}
        icon={Clock}
        description="Habilitadas para reservas online"
      />
    </div>
  )
}
