import { useState } from 'react'
import { LUNA_AVATAR_SRC } from '../../config/avatar'

let warned = false

/**
 * Avatar officiel de LUNA, utilisé partout où elle est représentée. Si l'image officielle n'est pas
 * (encore) présente dans public/, un repère neutre bleu/cyan s'affiche à la place — volontairement
 * reconnaissable comme provisoire, et jamais l'ancien avatar.
 */
export default function LunaAvatar({ alt = 'LUNA', className = '', style, ...rest }) {
  const [failed, setFailed] = useState(false)

  if (failed) {
    return (
      <span className={`luna-avatar-fallback ${className}`} style={style} role="img" aria-label={alt} {...rest}>
        <span aria-hidden="true">L</span>
      </span>
    )
  }

  return (
    <img
      src={LUNA_AVATAR_SRC}
      alt={alt}
      className={`luna-avatar-img ${className}`}
      style={style}
      decoding="async"
      onError={() => {
        if (import.meta.env.DEV && !warned) {
          warned = true
          console.warn(`[LunaAvatar] ${LUNA_AVATAR_SRC} est introuvable : placer l'avatar officiel dans public/. Repère provisoire affiché.`)
        }
        setFailed(true)
      }}
      {...rest}
    />
  )
}
