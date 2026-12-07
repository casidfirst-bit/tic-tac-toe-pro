import { AnimatePresence, motion } from 'framer-motion'
import { Sparkles } from 'lucide-react'
import { useState } from 'react'
import {
  CELL_COORDINATES,
  WIN_LINE_COORDS,
  type CellValue,
  type Player,
  type WinResult,
} from '../lib/gameEngine'
import { cn } from '../lib/utils'
import { MarkIcon } from './MarkIcon'

interface GameBoardProps {
  board: CellValue[]
  currentTurn: Player
  winResult: WinResult | null
  isDraw: boolean
  isAiThinking: boolean
  expiringCell: number | null
  hintCell: number | null
  lastMoveCell: number | null
  dark: boolean
  onCellClick: (index: number) => void
}

export function GameBoard({
  board,
  currentTurn,
  winResult,
  isDraw,
  isAiThinking,
  expiringCell,
  hintCell,
  lastMoveCell,
  dark,
  onCellClick,
}: GameBoardProps) {
  const [hoveredCell, setHoveredCell] = useState<number | null>(null)
  const gameOver = Boolean(winResult) || isDraw
  const lineCoords = winResult ? WIN_LINE_COORDS[winResult.lineIndex] : null

  return (
    <div
      className={cn(
        'relative mx-auto w-full max-w-[360px] sm:max-w-[390px] rounded-3xl p-3.5 sm:p-4 transition-colors duration-300',
        dark
          ? 'bg-slate-900/75 border border-white/10 shadow-[0_20px_60px_-15px_rgba(0,0,0,0.7)] backdrop-blur-xl'
          : 'bg-white/90 border border-slate-200/90 shadow-[0_20px_50px_-15px_rgba(15,23,42,0.12)] backdrop-blur-xl'
      )}
    >
      {/* Subtle AI Thinking Overlay Pulse */}
      <AnimatePresence>
        {isAiThinking && !gameOver && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className={cn(
              'absolute -top-3.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium shadow-md border',
              dark
                ? 'bg-slate-800 border-indigo-400/30 text-indigo-200'
                : 'bg-white border-indigo-200 text-indigo-700'
            )}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-indigo-400 animate-ping" />
            AI calculating...
          </motion.div>
        )}
      </AnimatePresence>

      <div className="relative grid grid-cols-3 gap-2.5 sm:gap-3 aspect-square">
        {board.map((cell, idx) => {
          const isWinningCell = winResult?.line.includes(idx) ?? false
          const isExpiring = expiringCell === idx && !gameOver
          const isHint = hintCell === idx && !gameOver && cell === null
          const isLastMove = lastMoveCell === idx && !gameOver
          const canInteract = cell === null && !gameOver && !isAiThinking
          const showGhost = canInteract && hoveredCell === idx

          return (
            <motion.button
              key={idx}
              type="button"
              disabled={!canInteract}
              onClick={() => canInteract && onCellClick(idx)}
              onMouseEnter={() => canInteract && setHoveredCell(idx)}
              onMouseLeave={() => setHoveredCell((prev) => (prev === idx ? null : prev))}
              whileTap={canInteract ? { scale: 0.95 } : undefined}
              aria-label={`Square ${CELL_COORDINATES[idx]}${cell ? `, occupied by ${cell}` : ', empty'}`}
              className={cn(
                'group relative flex items-center justify-center rounded-2xl border transition-all duration-200 select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500',
                dark
                  ? 'bg-slate-950/70 border-white/[0.07]'
                  : 'bg-slate-50/90 border-slate-200/80',
                canInteract &&
                  (dark
                    ? 'cursor-pointer hover:bg-slate-800/75 hover:border-white/20'
                    : 'cursor-pointer hover:bg-white hover:border-indigo-300/70 hover:shadow-sm'),
                !canInteract && 'cursor-default',
                isWinningCell &&
                  (winResult?.winner === 'X'
                    ? dark
                      ? 'bg-indigo-500/15 border-indigo-400/50 shadow-[inset_0_0_24px_rgba(99,102,241,0.22)]'
                      : 'bg-indigo-50 border-indigo-400/70'
                    : dark
                      ? 'bg-rose-500/15 border-rose-400/50 shadow-[inset_0_0_24px_rgba(244,63,94,0.22)]'
                      : 'bg-rose-50 border-rose-400/70'),
                isHint &&
                  (dark
                    ? 'border-amber-400/80 bg-amber-500/10 ring-2 ring-amber-400/35'
                    : 'border-amber-400 bg-amber-50 ring-2 ring-amber-400/40'),
                isExpiring &&
                  (dark
                    ? 'border-dashed border-amber-400/45'
                    : 'border-dashed border-amber-500/60')
              )}
            >
              {/* Coordinate micro-label */}
              <span
                className={cn(
                  'pointer-events-none absolute top-1.5 left-2 font-mono-code text-[10px] font-medium transition-opacity',
                  dark ? 'text-slate-600 group-hover:text-slate-400' : 'text-slate-400 group-hover:text-slate-500'
                )}
              >
                {CELL_COORDINATES[idx]}
              </span>

              {/* Last move subtle dot */}
              {isLastMove && !isExpiring && (
                <span
                  className={cn(
                    'pointer-events-none absolute top-2 right-2 h-1.5 w-1.5 rounded-full',
                    cell === 'X' ? 'bg-indigo-400' : 'bg-rose-400'
                  )}
                />
              )}

              {/* Infinite Mode expiring warning tag */}
              {isExpiring && (
                <motion.span
                  animate={{ opacity: [0.45, 1, 0.45] }}
                  transition={{ duration: 1.4, repeat: Infinity }}
                  className="pointer-events-none absolute bottom-1.5 right-2 font-mono-code text-[9px] uppercase tracking-wider text-amber-400 font-semibold"
                >
                  next out
                </motion.span>
              )}

              {/* Smart Hint indicator */}
              {isHint && (
                <motion.div
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: [1, 1.12, 1], opacity: 1 }}
                  transition={{ duration: 1.1, repeat: Infinity }}
                  className="pointer-events-none absolute inset-0 flex items-center justify-center"
                >
                  <Sparkles className="h-5 w-5 text-amber-400" />
                </motion.div>
              )}

              {/* Placed Mark or Ghost Hover Mark */}
              {cell ? (
                <MarkIcon
                  player={cell}
                  expiring={isExpiring}
                  winning={isWinningCell}
                />
              ) : showGhost ? (
                <MarkIcon player={currentTurn} ghost />
              ) : null}
            </motion.button>
          )
        })}

        {/* Animated Winning Strike Line Overlay */}
        {winResult && lineCoords && (
          <svg
            viewBox="0 0 300 300"
            className="pointer-events-none absolute inset-0 h-full w-full z-10"
          >
            <defs>
              <filter id="winGlow" x="-30%" y="-30%" width="160%" height="160%">
                <feGaussianBlur stdDeviation="4" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>
            <motion.line
              x1={lineCoords.x1}
              y1={lineCoords.y1}
              x2={lineCoords.x2}
              y2={lineCoords.y2}
              stroke={winResult.winner === 'X' ? '#818cf8' : '#fb7185'}
              strokeWidth="8"
              strokeLinecap="round"
              filter="url(#winGlow)"
              initial={{ pathLength: 0, opacity: 0.4 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 0.38, ease: 'easeOut' }}
            />
          </svg>
        )}
      </div>
    </div>
  )
}
