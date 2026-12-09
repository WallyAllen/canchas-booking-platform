import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"
import { InboxClient } from "@/components/dashboard/inbox/inbox-client"

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'Bandeja de entrada | Dashboard',
  description: 'Centro de mensajes con jugadores.',
}

export default async function InboxPage({ searchParams }: { searchParams: { venue: string } }) {
  const supabase = await createClient()

  // 1. Check auth and get venue
  const { data: { user }, error: authError } = await supabase.auth.getUser()

  if (authError || !user) {
    redirect("/login")
  }

  const { data: venueData } = await supabase
    .from("venues")
    .select("id")
    .eq("owner_id", user.id)
    .eq('id', searchParams.venue)
    .maybeSingle()

  const venue = venueData

  if (!venue) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-muted-foreground">No tienes ninguna cancha registrada.</p>
      </div>
    )
  }

  // 2. Load conversations
  // Sin avatar_url: la cláusula 4.1 no lo incluye entre lo que se le cede al
  // Complejo. Queda la inicial del nombre como respaldo visual (ver
  // conversation-list.tsx).
  const { data: conversationsData } = await supabase
    .from("conversations")
    .select("*, profiles!user_id(full_name)")
    .eq("venue_id", venue.id)
    .order("last_message_at", { ascending: false, nullsFirst: false })

  const conversations = conversationsData as unknown as Array<Record<string, unknown> & { id: string; profiles?: { full_name?: string }; last_message_at?: string; status?: string; unread_venue_count: number; created_at?: string }>

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Bandeja de entrada</h1>
        <p className="text-muted-foreground">
          Respondé rápidamente a los jugadores para asegurar más reservas.
        </p>
      </div>

      <InboxClient initialConversations={conversations || []} venueId={venue.id} />
    </div>
  )
}
