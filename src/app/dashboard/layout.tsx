import { Header } from "@/components/layout/Header"
import { Sidebar } from "@/components/layout/Sidebar"
import { dashboardVenues } from "@/lib/dashboard/venue-access"
import type { Metadata } from 'next'

export const metadata: Metadata = { manifest: '/front-desk.webmanifest' }

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const venues = await dashboardVenues()

  return (
    <div className="relative flex min-h-screen flex-col">
      <Header />
      <div className="flex flex-1 flex-col md:flex-row">
        <aside className="w-full md:w-64">
          <Sidebar venues={venues} />
        </aside>
        {/* min-w-0: sin esto el main crece al ancho de la grilla del calendario
            y estira toda la página, en vez de que la grilla se deslice adentro. */}
        <main className="min-w-0 flex-1 p-4 md:p-8">
          {children}
        </main>
      </div>
    </div>
  )
}
