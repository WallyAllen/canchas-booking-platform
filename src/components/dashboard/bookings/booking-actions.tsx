
"use client"
import { complexHref } from '@/lib/dashboard/venue-paths'
import { useState } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { MoreHorizontal, Check, X, CreditCard, Receipt, UserX } from "lucide-react"
import {
  updateBookingStatus,
  confirmTransferPayment,
  rejectTransferPayment,
} from "@/app/dashboard/bookings/actions"

export function BookingActions({ bookingId, date, status, paymentStatus, venueId, canRecordAbsence, canCollect }: {
  bookingId: string
  date: string
  status: string
  paymentStatus: string
  venueId: string
  canRecordAbsence: boolean
  canCollect: boolean
}) {
  const [loading, setLoading] = useState(false)

  const runAction = async (action: () => Promise<void>) => {
    setLoading(true)
    try {
      await action()
    } catch (error: unknown) {
      alert("Error: " + (error instanceof Error ? error.message : "Desconocido"))
    } finally {
      setLoading(false)
    }
  }

  const handleStatusChange = async (newStatus: Parameters<typeof updateBookingStatus>[1]) => {
    setLoading(true)
    try {
      await updateBookingStatus(bookingId, newStatus)
    } catch (error: unknown) {
      alert("Error: " + (error instanceof Error ? error.message : "Desconocido"))
    } finally {
      setLoading(false)
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={
        <Button variant="ghost" className="h-8 w-8 p-0" disabled={loading}>
          <span className="sr-only">Abrir menú</span>
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      } />
      <DropdownMenuContent align="end">
        {paymentStatus === 'awaiting_verification' && status !== 'cancelled' && (
          <>
            <DropdownMenuItem onClick={() => runAction(() => confirmTransferPayment(bookingId))}>
              <Receipt className="mr-2 h-4 w-4" />
              Confirmar transferencia
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => runAction(() => rejectTransferPayment(bookingId))}
              className="text-red-600"
            >
              <X className="mr-2 h-4 w-4" />
              Rechazar comprobante
            </DropdownMenuItem>
          </>
        )}
        {status !== 'cancelled' && (
          <DropdownMenuItem onClick={() => handleStatusChange('cancelled')} className="text-red-600">
            <X className="mr-2 h-4 w-4" />
            Cancelar Reserva
          </DropdownMenuItem>
        )}
        {status !== 'completed' && status !== 'cancelled' && (
          <DropdownMenuItem onClick={() => handleStatusChange('completed')}>
            <Check className="mr-2 h-4 w-4" />
            Marcar Completada
          </DropdownMenuItem>
        )}
        {canRecordAbsence && (
          <DropdownMenuItem onClick={() => handleStatusChange('no_show')} className="text-amber-600">
            <UserX className="mr-2 h-4 w-4" />
            Marcar que no se presentó
          </DropdownMenuItem>
        )}
        {canCollect && (
          <DropdownMenuItem render={<Link href={`${complexHref(venueId, 'caja')}?date=${date}&turn=${bookingId}#${bookingId}`} />}>
            <CreditCard className="mr-2 h-4 w-4" />
            Cobrar en caja
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
