import { useRef, useState } from 'react'
import { motion } from 'framer-motion'

export default function MagneticButton({ children, onClick, className = '', type = 'button', disabled = false }) {
  const ref = useRef(null)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [pulse, setPulse] = useState(false)

  const handleMouseMove = (event) => {
    if (disabled) return
    const rect = ref.current.getBoundingClientRect()
    const x = event.clientX - (rect.left + rect.width / 2)
    const y = event.clientY - (rect.top + rect.height / 2)
    setOffset({ x: x * 0.25, y: y * 0.25 })
  }

  const handleMouseLeave = () => setOffset({ x: 0, y: 0 })

  const handleClick = (event) => {
    if (disabled) return
    setPulse(true)
    setTimeout(() => setPulse(false), 500)
    onClick?.(event)
  }

  return (
    <motion.button
      ref={ref}
      type={type}
      disabled={disabled}
      className={`magnetic-button ${className}`}
      animate={{ x: offset.x, y: offset.y }}
      transition={{ type: 'spring', stiffness: 150, damping: 12 }}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onClick={handleClick}
    >
      <span>{children}</span>
      {pulse && (
        <motion.span
          className="button-pulse"
          initial={{ opacity: 0.6, scale: 0 }}
          animate={{ opacity: 0, scale: 2.6 }}
          transition={{ duration: 0.5 }}
        />
      )}
    </motion.button>
  )
}
