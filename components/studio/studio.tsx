'use client'

import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import haircut from '@/assets/urban-cuts-1254.webp'
import shears from '@/assets/studio-shears.webp'

export function BarberStudio() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce), (hover: none), (pointer: coarse)').matches)
      return

    const element = canvas.current!
    const host = stage.current!
    let disposed = false
    let started = false
    let cleanup = () => {}

    // The still image is immediately available. Load 3D only when someone explores the hero.
    const start = () => {
      if (started) return
      started = true
      void import('./scene')
        .then(({ createStudio }) => {
          if (disposed) return
          let studio: ReturnType<typeof createStudio>
          try {
            studio = createStudio(element)
          } catch {
            return
          }

          let frame = 0
          let x = 0,
            y = 0,
            targetX = 0,
            targetY = 0
          const draw = () => {
            const { width, height } = element.parentElement!.getBoundingClientRect()
            studio.render(width, height, x, y)
          }
          const animate = () => {
            x += (targetX - x) * 0.12
            y += (targetY - y) * 0.12
            draw()
            if (Math.abs(targetX - x) + Math.abs(targetY - y) > 0.002)
              frame = requestAnimationFrame(animate)
            else frame = 0
          }
          const move = (event: PointerEvent) => {
            const rect = host.getBoundingClientRect()
            targetX = ((event.clientX - rect.left) / rect.width - 0.5) * 2
            targetY = ((event.clientY - rect.top) / rect.height - 0.5) * 2
            if (!frame) frame = requestAnimationFrame(animate)
          }
          const reset = () => {
            targetX = 0
            targetY = 0
            if (!frame) frame = requestAnimationFrame(animate)
          }
          const observer = new ResizeObserver(draw)
          observer.observe(element.parentElement!)
          draw()
          setReady(true)
          host.addEventListener('pointermove', move)
          host.addEventListener('pointerleave', reset)
          cleanup = () => {
            cancelAnimationFrame(frame)
            observer.disconnect()
            host.removeEventListener('pointermove', move)
            host.removeEventListener('pointerleave', reset)
            studio.dispose()
          }
        })
        .catch(() => {})
    }
    host.addEventListener('pointerenter', start)
    return () => {
      disposed = true
      host.removeEventListener('pointerenter', start)
      cleanup()
    }
  }, [])

  return (
    <div className="studio-stage" ref={stage}>
      <Image
        className="studio-photo"
        src={haircut}
        alt="A barber combing a textured haircut"
        fill
        priority
        sizes="(max-width: 760px) 100vw, 55vw"
      />
      <div className="studio-photo-shade" aria-hidden="true" />
      <div className="studio-tool" aria-hidden="true">
        <div className="studio-tool-art">
          <Image
            src={shears}
            alt=""
            fill
            sizes="110px"
            unoptimized
            className={ready ? 'studio-still is-hidden' : 'studio-still'}
          />
          <canvas ref={canvas} className={ready ? 'studio-canvas ready' : 'studio-canvas'} />
        </div>
        <span>Studio tools</span>
      </div>
      <span className="studio-photo-label" aria-hidden="true">
        01 / Texture study
      </span>
    </div>
  )
}
