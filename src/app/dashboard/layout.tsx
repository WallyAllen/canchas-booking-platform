import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { Header } from "@/components/layout/Header"
import { Sidebar } from "@/components/layout/Sidebar"
import { LiveEvents } from "@/components/dashboard/operations/live-events"
import type { Metadata } from 'next'

export const metadata: Metadata = { manifest: '/front-desk.webmanifest' }

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = await createClient()
  
  const { data: { user } } = await supabase.auth.getUser()
  
  if (!user) {
    redirect('/login?next=/dashboard')
  }
  const [{ data: venues, error }, desk] = await Promise.all([
    supabase.from('venues').select('id,name').eq('owner_id', user.id).order('id'),
    supabase.rpc('front_desk_venues'),
  ])
  if (error) throw error
  if (desk.error) throw desk.error
  const staffOnly = !venues?.length && desk.data.some((venue) => !venue.is_owner)

  return (
    <div className="relative flex min-h-screen flex-col">
      <Header />
      <div className="flex flex-1 flex-col md:flex-row">
        <aside className="w-full md:w-64">
          <Sidebar staffOnly={staffOnly} />
        </aside>
        {/* min-w-0: sin esto el main crece al ancho de la grilla del calendario
            y estira toda la página, en vez de que la grilla se deslice adentro. */}
        <main className="min-w-0 flex-1 p-4 md:p-8">
          {!!venues?.length && <LiveEvents venues={venues} />}
          {children}
        </main>
      </div>
    </div>
  )
}
