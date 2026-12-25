import { Play } from 'lucide-react'
import { useState } from 'react'
import { DEMO } from '../ambiente.ts'

/** Vídeo oficial do canal da empresa. O YouTube só é carregado depois do clique. */
export function Video({ id, titulo }: { id: string; titulo: string }) {
  const [toca, setToca] = useState(false)
  if (!id) return null
  if (DEMO)
    return (
      <a className="bt bt-fio" href={`https://www.youtube.com/watch?v=${id}`} target="_blank" rel="noopener noreferrer">
        <Play aria-hidden="true" /> {titulo}, no YouTube
      </a>
    )
  return toca ? (
    <iframe className="video" src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&vq=hd1080`} title={titulo} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen />
  ) : (
    <button type="button" className="bt bt-fio" onClick={() => setToca(true)}>
      <Play aria-hidden="true" /> {titulo}
    </button>
  )
}
