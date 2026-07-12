import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'

export default function RouteLoadingScreen() {
  const location = useLocation()
  const [visible, setVisible] = useState(false)
  const firstRender = useRef(true)

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    setVisible(true)
    const timer = setTimeout(() => setVisible(false), 500)
    return () => clearTimeout(timer)
  }, [location.pathname])

  if (!visible) return null

  return (
    <div className="route-loading-screen">
      <img src="/logo.webp" alt="" className="route-loading-logo" />
      <p className="route-loading-text">LUNA se prépare…</p>
    </div>
  )
}
