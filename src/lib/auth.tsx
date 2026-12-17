import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from './supabase'
import type { StaffRole } from './types'

interface AuthCtx {
  user: User | null
  session: Session | null
  roles: StaffRole[]
  loading: boolean
  isStaff: boolean
  can: (...roles: StaffRole[]) => boolean
  signOut: () => Promise<void>
}

const Ctx = createContext<AuthCtx | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [roles, setRoles] = useState<StaffRole[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setLoading(false) })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!session?.user) { setRoles([]); return }
    // RLS only returns the caller's own roles; the server re-checks roles on every write.
    supabase.from('staff_roles').select('role').eq('user_id', session.user.id)
      .then(({ data }) => setRoles((data ?? []).map((r) => r.role as StaffRole)))
  }, [session?.user])

  const value = useMemo<AuthCtx>(() => ({
    user: session?.user ?? null,
    session,
    roles,
    loading,
    isStaff: roles.length > 0,
    can: (...want) => roles.includes('owner') || want.some((r) => roles.includes(r)),
    signOut: async () => { await supabase.auth.signOut() },
  }), [session, roles, loading])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAuth() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
