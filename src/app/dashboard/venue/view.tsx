
import { createClient } from "@/lib/supabase/server"
import { notFound, redirect } from "next/navigation"
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { OpeningHoursForm } from "@/components/dashboard/venue/opening-hours-form"
import { VenuePhotosForm } from "@/components/dashboard/venue/venue-photos-form"
import { VenueProfileForm, VenueLocationForm, VenuePaymentSettingsForm, VenueTransferDetailsForm } from "@/components/dashboard/venue/venue-forms"
import { VenueMpConnectCard } from "@/components/dashboard/venue/venue-mp-connect-card"

export const dynamic = 'force-dynamic'

export default async function VenueProfilePage({
  searchParams,
}: {
  searchParams: { venue: string; mp?: string; mp_error?: string }
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect("/login")

  const { data: venue } = await (supabase.from("venues"))
    .select("*")
    .eq("owner_id", user.id)
    .eq('id', searchParams.venue)
    .maybeSingle()

  if (!venue) notFound()

  const { data: transferDetails } = await supabase
    .from("venue_payment_details")
    .select("alias, cbu, holder_name, bank_name")
    .eq("venue_id", venue.id)
    .maybeSingle()

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Perfil del Complejo</h1>
        <p className="text-muted-foreground">Configura la información pública de tu predio deportivo.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Información General</CardTitle>
          <CardDescription>Datos básicos que verán los jugadores al buscar canchas.</CardDescription>
        </CardHeader>
        <VenueProfileForm venue={venue} />
      </Card>

      <OpeningHoursForm venue={venue} />
      <VenuePhotosForm venueId={venue.id} initialPhotos={venue.photos || []} />

      <Card>
        <CardHeader>
          <CardTitle>Ubicación y Mapa</CardTitle>
          <CardDescription>Dirección exacta para que los jugadores puedan llegar.</CardDescription>
        </CardHeader>
        <VenueLocationForm venue={venue} />
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Pagos y Señas</CardTitle>
          <CardDescription>Configura cómo los jugadores abonan sus reservas.</CardDescription>
        </CardHeader>
        <VenuePaymentSettingsForm venue={venue} />
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Mercado Pago y QR Dinámico</CardTitle>
          <CardDescription>
            Vinculá tu cuenta de Mercado Pago para cobrar señas con QR automático y acreditación directa en tu cuenta.
          </CardDescription>
        </CardHeader>
        <VenueMpConnectCard
          venueId={venue.id}
          mpEnabled={Boolean(venue.mp_enabled)}
          mpStatus={searchParams?.mp ?? null}
          mpError={searchParams?.mp_error ?? null}
        />
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Datos para Transferencia</CardTitle>
          <CardDescription>
            Alias o CBU para jugadores que prefieran transferir manualmente y enviar el comprobante.
          </CardDescription>
        </CardHeader>
        <VenueTransferDetailsForm venueId={venue.id} details={transferDetails ?? null} />
      </Card>
    </div>
  )
}
