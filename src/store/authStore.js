import { create } from 'zustand'
import { supabase } from '../lib/supabase'
import { translateAuthError } from '../utils/validation'

export const useAuthStore = create((set, get) => ({
  session: null,
  profile: null,
  loading: true,
  error: null,
  lockUntil: null,
  attemptsRemaining: null,

  init: async () => {
    const { data } = await supabase.auth.getSession()
    set({ session: data.session, loading: false })
    if (data.session) get().fetchProfile()

    supabase.auth.onAuthStateChange((_event, session) => {
      set({ session })
      if (session) get().fetchProfile()
      else set({ profile: null })
    })
  },

  fetchProfile: async () => {
    const userId = get().session?.user?.id
    if (!userId) return
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle()
    set({ profile: data })
  },

  signUp: async ({ email, password, firstName, mode }) => {
    set({ error: null })
    // La ligne profiles (first_name, mode, trial_ends_at) est créée par un trigger côté base
    // (handle_new_user, sur auth.users) à partir de ces métadonnées — jamais insérée ici côté
    // client : quand la confirmation d'email est active, aucune session n'existe encore à ce
    // stade, un insert client tombait sous le rôle anonyme et était rejeté silencieusement par
    // RLS (aucune ligne profiles créée, first_name vide pour toujours pour ce compte).
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { first_name: firstName, mode } },
    })
    if (error) {
      set({ error: translateAuthError(error.message) })
      return { error }
    }
    set({ session: data.session })
    await get().fetchProfile()
    return { data }
  },

  signIn: async ({ email, password }) => {
    set({ error: null })
    const normalizedEmail = email.trim().toLowerCase()

    // BASSIL vérifie d'abord côté base si ce compte est déjà bloqué, avant même
    // de tenter le mot de passe (évite de multiplier les essais sur un compte verrouillé).
    const { data: lockRows, error: lockError } = await supabase.rpc('check_login_lockout', {
      p_email: normalizedEmail,
    })
    if (!lockError && lockRows?.[0]?.locked) {
      const retryAt = lockRows[0].retry_at
      set({
        error: `Trop de tentatives échouées. Compte bloqué par BASSIL jusqu'à ${new Date(retryAt).toLocaleTimeString('fr-FR')}.`,
        lockUntil: retryAt,
        attemptsRemaining: 0,
      })
      return { error: { locked: true, retryAt } }
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: normalizedEmail,
      password,
    })

    const { data: recordRows } = await supabase.rpc('record_login_attempt', {
      p_email: normalizedEmail,
      p_success: !error,
    })
    const status = recordRows?.[0]

    if (error) {
      if (status?.locked) {
        set({
          error: `Trop de tentatives échouées. BASSIL a bloqué ce compte jusqu'à ${new Date(status.retry_at).toLocaleTimeString('fr-FR')}.`,
          lockUntil: status.retry_at,
          attemptsRemaining: 0,
        })
      } else {
        set({
          error: 'Email ou mot de passe incorrect.',
          attemptsRemaining: Math.max(0, 3 - (status?.recent_failures ?? 1)),
          lockUntil: null,
        })
      }
      return { error }
    }

    set({ session: data.session, lockUntil: null, attemptsRemaining: null, error: null })
    await get().fetchProfile()
    return { data }
  },

  signOut: async () => {
    await supabase.auth.signOut()
    set({ session: null, profile: null, lockUntil: null, attemptsRemaining: null })
  },
}))
