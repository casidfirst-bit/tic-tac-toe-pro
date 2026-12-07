import { motion } from 'framer-motion'
import type { Player } from '../lib/gameEngine'

interface MarkIconProps {
  player: Player
  ghost?: boolean
  expiring?: boolean
  winning?: boolean
  size?: 'sm' | 'lg'
}

export function MarkIcon({
  player,
  ghost = false,
  expiring = false,
  winning = false,
  size = 'lg',
}: MarkIconProps) {
  const strokeWidth = size === 'sm' ? 3 : 10

  if (player === 'X') {
    return (
      <svg
        viewBox="0 0 100 100"
        className={
          size === 'sm'
            ? 'h-4 w-4 overflow-visible'
            : `h-12 w-12 sm:h-14 sm:w-14 overflow-visible transition-opacity duration-200 ${
                ghost ? 'opacity-25' : expiring ? 'opacity-50' : 'opacity-100'
              }`
        }
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="xGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#6366f1" />
            <stop offset="100%" stopColor="#38bdf8" />
          </linearGradient>
        </defs>
        <motion.path
          d="M 22 22 L 78 78"
          stroke={winning ? '#818cf8' : 'url(#xGrad)'}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          initial={ghost ? false : { pathLength: 0, opacity: 0.4 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 0.22, ease: 'easeOut' }}
        />
        <motion.path
          d="M 78 22 L 22 78"
          stroke={winning ? '#818cf8' : 'url(#xGrad)'}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          initial={ghost ? false : { pathLength: 0, opacity: 0.4 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 0.22, delay: ghost ? 0 : 0.08, ease: 'easeOut' }}
        />
      </svg>
    )
  }

  return (
    <svg
      viewBox="0 0 100 100"
      className={
        size === 'sm'
          ? 'h-4 w-4 overflow-visible'
          : `h-12 w-12 sm:h-14 sm:w-14 overflow-visible transition-opacity duration-200 ${
              ghost ? 'opacity-25' : expiring ? 'opacity-50' : 'opacity-100'
            }`
      }
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="oGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#f43f5e" />
          <stop offset="100%" stopColor="#fb923c" />
        </linearGradient>
      </defs>
      <motion.circle
        cx="50"
        cy="50"
        r="29"
        stroke={winning ? '#fb7185' : 'url(#oGrad)'}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        initial={ghost ? false : { pathLength: 0, opacity: 0.4 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.28, ease: 'easeOut' }}
      />
    </svg>
  )
}
