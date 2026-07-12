import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuthStore } from '../store/authStore'

/** CRUD générique sur une table Supabase filtrée par user_id, pour les sections du dashboard. */
export function useSupabaseTable(table, { orderBy = 'created_at', ascending = false } = {}) {
  const userId = useAuthStore((s) => s.session?.user?.id)
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)

  const fetchItems = useCallback(async () => {
    if (!userId) return
    setLoading(true)
    const { data } = await supabase
      .from(table)
      .select('*')
      .eq('user_id', userId)
      .order(orderBy, { ascending })
    setItems(data ?? [])
    setLoading(false)
  }, [table, userId, orderBy, ascending])

  useEffect(() => {
    fetchItems()
  }, [fetchItems])

  const addItem = async (fields) => {
    if (!userId) return {}
    const { data, error } = await supabase
      .from(table)
      .insert({ ...fields, user_id: userId })
      .select()
      .single()
    if (data) setItems((prev) => [data, ...prev])
    return { data, error }
  }

  const updateItem = async (id, fields) => {
    const { data } = await supabase.from(table).update(fields).eq('id', id).select().single()
    if (data) setItems((prev) => prev.map((item) => (item.id === id ? data : item)))
  }

  const removeItem = async (id) => {
    await supabase.from(table).delete().eq('id', id)
    setItems((prev) => prev.filter((item) => item.id !== id))
  }

  return { items, loading, addItem, updateItem, removeItem, refresh: fetchItems }
}
