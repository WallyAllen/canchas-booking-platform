// Route segment config solo es válido en un Server Component: la lógica de
// perfil vive en un Client Component aparte (createClient() y useUser()
// crean el cliente de Supabase en el cuerpo del componente, y esta página
// muestra estado de sesión, así que no debe prerenderse en build).
export const dynamic = 'force-dynamic'

import { ProfilePageClient } from "@/components/profile/profile-page-client"
import { createClient } from '@/lib/supabase/server'

export default async function ProfilePage() {
  const db = await createClient()
  const { data: { user } } = await db.auth.getUser()
  if (!user) return <ProfilePageClient />
  const { data, error } = await db.rpc('front_desk_venues')
  if (error) console.error('Acceso a mostrador en perfil', error.code)
  return <ProfilePageClient hasFrontDesk={!!data?.length} />
}
