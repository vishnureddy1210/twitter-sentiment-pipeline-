import { useRef, useState } from 'react'
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'motion/react'

/**
 * Wraps a card or panel with smooth 3D perspective tilt and subtle cursor glare.
 */
export default function TiltCard({
  children,
  className = '',
  maxTilt = 6,
  disabled = false,
  ...rest
}) {
  const cardRef = useRef(null)
  const prefersReducedMotion = useReducedMotion()
  const isDisabled = disabled || prefersReducedMotion
  const [glarePos, setGlarePos] = useState({ x: 50, y: 50, active: false })

  const mouseX = useMotionValue(0)
  const mouseY = useMotionValue(0)

  const springConfig = { stiffness: 260, damping: 24, mass: 0.5 }
  const smoothX = useSpring(mouseX, springConfig)
  const smoothY = useSpring(mouseY, springConfig)

  const rotateX = useTransform(smoothY, [-0.5, 0.5], [maxTilt, -maxTilt])
  const rotateY = useTransform(smoothX, [-0.5, 0.5], [-maxTilt, maxTilt])

  const handleMouseMove = (event) => {
    if (isDisabled || !cardRef.current) return
    const rect = cardRef.current.getBoundingClientRect()
    const xPct = (event.clientX - rect.left) / rect.width
    const yPct = (event.clientY - rect.top) / rect.height

    mouseX.set(xPct - 0.5)
    mouseY.set(yPct - 0.5)
    setGlarePos({
      x: Math.round(xPct * 100),
      y: Math.round(yPct * 100),
      active: true
    })
  }

  const handleMouseLeave = () => {
    mouseX.set(0)
    mouseY.set(0)
    setGlarePos(prev => ({ ...prev, active: false }))
  }

  return (
    <motion.div
      ref={cardRef}
      className={`tilt-card ${className}`.trim()}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={
        isDisabled
          ? undefined
          : {
              rotateX,
              rotateY,
              transformPerspective: 1000,
              transformStyle: 'preserve-3d'
            }
      }
      whileHover={isDisabled ? undefined : { y: -2 }}
      transition={{ duration: 0.2 }}
      {...rest}
    >
      {!isDisabled && (
        <div
          className="tilt-glare"
          aria-hidden="true"
          style={{
            opacity: glarePos.active ? 1 : 0,
            background: `radial-gradient(circle at ${glarePos.x}% ${glarePos.y}%, rgba(101, 116, 215, 0.10), transparent 60%)`
          }}
        />
      )}
      {children}
    </motion.div>
  )
}
