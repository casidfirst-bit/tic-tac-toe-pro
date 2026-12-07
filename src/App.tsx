import confetti from 'canvas-confetti'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowLeftRight,
  Bot,
  Cpu,
  Flame,
  Grid3X3,
  History,
  Infinity as InfinityIcon,
  Layers,
  Moon,
  RotateCcw,
  Sparkles,
  Sun,
  Trophy,
  Undo2,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { GameBoard } from './components/GameBoard'
import { MarkIcon } from './components/MarkIcon'
import { StackModal } from './components/StackModal'
import {
  applyMoveState,
  CELL_COORDINATES,
  checkWinner,
  getBestMove,
  isBoardFull,
  type CellValue,
  type Difficulty,
  type GameMode,
  type MoveRecord,
  type Player,
  type RuleVariant,
  type WinResult,
} from './lib/gameEngine'
import { sound } from './lib/sound'
import { cn } from './lib/utils'

interface ScoreBoard {
  X: number
  O: number
  draws: number
  streakPlayer: Player | null
  streakCount: number
}

interface Snapshot {
  board: CellValue[]
  queues: Record<Player, number[]>
  currentTurn: Player
  moveHistory: MoveRecord[]
}

const EMPTY_BOARD: CellValue[] = Array(9).fill(null)
const INITIAL_QUEUES: Record<Player, number[]> = { X: [], O: [] }

const STORAGE_KEY_SCORES = 'ox_arena_scores_v1'
const STORAGE_KEY_THEME = 'ox_arena_theme_v1'

function loadScores(): ScoreBoard {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SCORES)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ScoreBoard>
      return {
        X: parsed.X ?? 0,
        O: parsed.O ?? 0,
        draws: parsed.draws ?? 0,
        streakPlayer: parsed.streakPlayer ?? null,
        streakCount: parsed.streakCount ?? 0,
      }
    }
  } catch {
    // ignore storage errors
  }
  return { X: 0, O: 0, draws: 0, streakPlayer: null, streakCount: 0 }
}

export function App() {
  const [dark, setDark] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_THEME)
      return saved ? saved === 'dark' : true
    } catch {
      return true
    }
  })

  const [soundEnabled, setSoundEnabled] = useState(true)
  const [stackModalOpen, setStackModalOpen] = useState(false)

  // Game settings
  const [mode, setMode] = useState<GameMode>('ai')
  const [variant, setVariant] = useState<RuleVariant>('classic')
  const [difficulty, setDifficulty] = useState<Difficulty>('unbeatable')
  const [humanMark, setHumanMark] = useState<Player>('X')

  // Board & turn state
  const [board, setBoard] = useState<CellValue[]>(EMPTY_BOARD)
  const [queues, setQueues] = useState<Record<Player, number[]>>(INITIAL_QUEUES)
  const [currentTurn, setCurrentTurn] = useState<Player>('X')
  const [moveHistory, setMoveHistory] = useState<MoveRecord[]>([])
  const [snapshots, setSnapshots] = useState<Snapshot[]>([])
  const [winResult, setWinResult] = useState<WinResult | null>(null)
  const [isDraw, setIsDraw] = useState(false)
  const [hintCell, setHintCell] = useState<number | null>(null)
  const [isAiThinking, setIsAiThinking] = useState(false)

  const [scores, setScores] = useState<ScoreBoard>(loadScores)

  const aiMark: Player = humanMark === 'X' ? 'O' : 'X'
  const gameOver = Boolean(winResult) || isDraw

  // Refs to keep timeouts safe from stale closures
  const aiTimerRef = useRef<number | null>(null)
  const hintTimerRef = useRef<number | null>(null)

  useEffect(() => {
    sound.enabled = soundEnabled
  }, [soundEnabled])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_THEME, dark ? 'dark' : 'light')
    } catch {
      // ignore
    }
  }, [dark])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_SCORES, JSON.stringify(scores))
    } catch {
      // ignore
    }
  }, [scores])

  const clearTimers = useCallback(() => {
    if (aiTimerRef.current !== null) {
      window.clearTimeout(aiTimerRef.current)
      aiTimerRef.current = null
    }
    if (hintTimerRef.current !== null) {
      window.clearTimeout(hintTimerRef.current)
      hintTimerRef.current = null
    }
  }, [])

  const startNewRound = useCallback(
    (playSound = false) => {
      clearTimers()
      if (playSound) sound.playClick()
      setBoard(EMPTY_BOARD)
      setQueues({ X: [], O: [] })
      setCurrentTurn('X')
      setMoveHistory([])
      setSnapshots([])
      setWinResult(null)
      setIsDraw(false)
      setHintCell(null)
      setIsAiThinking(false)
    },
    [clearTimers]
  )

  const triggerWinCelebration = useCallback((winner: Player) => {
    sound.playWin()
    try {
      confetti({
        particleCount: 55,
        spread: 68,
        origin: { y: 0.62 },
        colors:
          winner === 'X'
            ? ['#6366f1', '#38bdf8', '#a5b4fc']
            : ['#f43f5e', '#fb923c', '#fda4af'],
        disableForReducedMotion: true,
      })
    } catch {
      // ignore confetti failures in headless environments
    }
  }, [])

  const commitMove = useCallback(
    (index: number, player: Player) => {
      setHintCell(null)

      // Save undo snapshot before applying move
      setSnapshots((prev) => [
        ...prev,
        {
          board: [...board],
          queues: { X: [...queues.X], O: [...queues.O] },
          currentTurn,
          moveHistory: [...moveHistory],
        },
      ])

      const { nextBoard, nextQueues, vanishedIndex } = applyMoveState(
        board,
        queues,
        index,
        player,
        variant
      )

      const nextRecord: MoveRecord = {
        moveNumber: moveHistory.length + 1,
        player,
        cellIndex: index,
        coordinate: CELL_COORDINATES[index],
        vanishedIndex,
      }

      setBoard(nextBoard)
      setQueues(nextQueues)
      setMoveHistory((prev) => [...prev, nextRecord])

      const result = checkWinner(nextBoard)
      if (result) {
        setWinResult(result)
        setIsAiThinking(false)
        setScores((prev) => ({
          ...prev,
          [result.winner]: prev[result.winner] + 1,
          streakPlayer: result.winner,
          streakCount:
            prev.streakPlayer === result.winner ? prev.streakCount + 1 : 1,
        }))
        triggerWinCelebration(result.winner)
        return
      }

      if (variant === 'classic' && isBoardFull(nextBoard)) {
        setIsDraw(true)
        setIsAiThinking(false)
        setScores((prev) => ({
          ...prev,
          draws: prev.draws + 1,
          streakPlayer: null,
          streakCount: 0,
        }))
        sound.playDraw()
        return
      }

      sound.playMove(player)
      setCurrentTurn(player === 'X' ? 'O' : 'X')
    },
    [board, queues, currentTurn, moveHistory, variant, triggerWinCelebration]
  )

  // Handle AI turn automatically when it's AI's turn
  useEffect(() => {
    if (mode !== 'ai' || gameOver || currentTurn !== aiMark) {
      setIsAiThinking(false)
      return
    }

    setIsAiThinking(true)
    aiTimerRef.current = window.setTimeout(() => {
      const moveIdx = getBestMove(board, queues, aiMark, variant, difficulty)
      setIsAiThinking(false)
      if (moveIdx !== -1) {
        commitMove(moveIdx, aiMark)
      }
    }, 340)

    return () => {
      if (aiTimerRef.current !== null) {
        window.clearTimeout(aiTimerRef.current)
        aiTimerRef.current = null
      }
    }
  }, [mode, gameOver, currentTurn, aiMark, board, queues, variant, difficulty, commitMove])

  const handleCellClick = useCallback(
    (index: number) => {
      if (gameOver || board[index] !== null || isAiThinking) return
      if (mode === 'ai' && currentTurn !== humanMark) return
      commitMove(index, currentTurn)
    },
    [gameOver, board, isAiThinking, mode, currentTurn, humanMark, commitMove]
  )

  const handleUndo = useCallback(() => {
    if (gameOver || isAiThinking || snapshots.length === 0) return

    // In AI mode, revert back to the human's previous decision point
    let targetSteps = 1
    if (mode === 'ai') {
      if (snapshots.length < 2 && currentTurn === humanMark) {
        // AI opened first and human hasn't moved yet
        return
      }
      targetSteps = currentTurn === humanMark ? 2 : 1
    }

    if (snapshots.length < targetSteps) return

    sound.playClick()
    const targetIndex = snapshots.length - targetSteps
    const snap = snapshots[targetIndex]

    setBoard(snap.board)
    setQueues(snap.queues)
    setCurrentTurn(snap.currentTurn)
    setMoveHistory(snap.moveHistory)
    setSnapshots(snapshots.slice(0, targetIndex))
    setHintCell(null)
  }, [gameOver, isAiThinking, snapshots, mode, currentTurn, humanMark])

  const handleHint = useCallback(() => {
    if (gameOver || isAiThinking) return
    if (mode === 'ai' && currentTurn !== humanMark) return

    sound.playClick()
    const best = getBestMove(board, queues, currentTurn, variant, 'unbeatable')
    if (best !== -1) {
      setHintCell(best)
      if (hintTimerRef.current !== null) {
        window.clearTimeout(hintTimerRef.current)
      }
      hintTimerRef.current = window.setTimeout(() => {
        setHintCell(null)
      }, 2200)
    }
  }, [gameOver, isAiThinking, mode, currentTurn, humanMark, board, queues, variant])

  const handleResetScores = () => {
    sound.playClick()
    setScores({ X: 0, O: 0, draws: 0, streakPlayer: null, streakCount: 0 })
    startNewRound(false)
  }

  const handleModeChange = (nextMode: GameMode) => {
    if (nextMode === mode) return
    setMode(nextMode)
    startNewRound(true)
  }

  const handleVariantChange = (nextVariant: RuleVariant) => {
    if (nextVariant === variant) return
    setVariant(nextVariant)
    startNewRound(true)
  }

  const handleDifficultyChange = (nextDiff: Difficulty) => {
    if (nextDiff === difficulty) return
    setDifficulty(nextDiff)
    startNewRound(true)
  }

  const handleSwapSides = () => {
    setHumanMark((prev) => (prev === 'X' ? 'O' : 'X'))
    startNewRound(true)
  }

  // Keyboard shortcuts: 1-9 to place mark, R new round, Z undo, H hint
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (stackModalOpen) {
        if (e.key === 'Escape') setStackModalOpen(false)
        return
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return

      if (e.key >= '1' && e.key <= '9') {
        const idx = Number(e.key) - 1
        handleCellClick(idx)
      } else if (e.key.toLowerCase() === 'r') {
        startNewRound(true)
      } else if (e.key.toLowerCase() === 'z') {
        handleUndo()
      } else if (e.key.toLowerCase() === 'h') {
        handleHint()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [stackModalOpen, handleCellClick, startNewRound, handleUndo, handleHint])

  const expiringCell = useMemo(() => {
    if (variant !== 'infinite' || gameOver) return null
    return queues[currentTurn].length >= 3 ? queues[currentTurn][0] : null
  }, [variant, gameOver, queues, currentTurn])

  const lastMoveCell =
    moveHistory.length > 0 ? moveHistory[moveHistory.length - 1].cellIndex : null

  const canUndo =
    !gameOver &&
    !isAiThinking &&
    (mode === 'pvp'
      ? snapshots.length >= 1
      : currentTurn === humanMark
        ? snapshots.length >= 2
        : snapshots.length >= 1)

  const playerLabel = (p: Player) => {
    if (mode === 'pvp') return `Player ${p}`
    return p === humanMark ? `You (${p})` : `AI (${p})`
  }

  const surfaceCard = cn(
    'rounded-2xl border transition-colors duration-300',
    dark
      ? 'bg-slate-900/65 border-white/10 backdrop-blur-xl'
      : 'bg-white/85 border-slate-200/90 shadow-sm backdrop-blur-xl'
  )

  return (
    <div
      className={cn(
        'min-h-screen flex flex-col transition-colors duration-300',
        dark ? 'bg-studio-grid-dark text-slate-100' : 'bg-studio-grid-light text-slate-900'
      )}
    >
      {/* Top Studio Header */}
      <header
        className={cn(
          'sticky top-0 z-30 border-b backdrop-blur-xl transition-colors duration-300',
          dark ? 'bg-slate-950/75 border-white/[0.08]' : 'bg-white/75 border-slate-200/80'
        )}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-rose-500 text-white shadow-md shadow-indigo-500/20">
              <Grid3X3 className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-bold tracking-tight">OX Arena</h1>
                <span
                  className={cn(
                    'hidden sm:inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider border',
                    dark
                      ? 'bg-indigo-500/15 border-indigo-400/25 text-indigo-300'
                      : 'bg-indigo-50 border-indigo-200 text-indigo-700'
                  )}
                >
                  Pro Studio
                </span>
              </div>
              <p className={cn('text-[11px]', dark ? 'text-slate-400' : 'text-slate-500')}>
                {variant === 'classic' ? 'Classic 3×3 Rules' : 'Infinite 3-Piece Mode'} •{' '}
                {mode === 'ai' ? `vs AI (${difficulty})` : 'Local Pass & Play'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                sound.playClick()
                setStackModalOpen(true)
              }}
              className={cn(
                'flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                dark
                  ? 'border-white/10 bg-white/5 hover:bg-white/10 text-slate-200'
                  : 'border-slate-200 bg-slate-100/80 hover:bg-slate-200/70 text-slate-700'
              )}
            >
              <Layers className="h-3.5 w-3.5 text-indigo-400" />
              <span className="hidden sm:inline">5-Tool Stack</span>
              <span className="sm:hidden">Stack</span>
            </button>

            <button
              type="button"
              onClick={() => setSoundEnabled((s) => !s)}
              aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
              className={cn(
                'flex h-8 w-8 items-center justify-center rounded-xl border transition-colors cursor-pointer',
                dark
                  ? 'border-white/10 bg-white/5 hover:bg-white/10 text-slate-300'
                  : 'border-slate-200 bg-white hover:bg-slate-100 text-slate-600'
              )}
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => {
                sound.playClick()
                setDark((d) => !d)
              }}
              aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
              className={cn(
                'flex h-8 w-8 items-center justify-center rounded-xl border transition-colors cursor-pointer',
                dark
                  ? 'border-white/10 bg-white/5 hover:bg-white/10 text-amber-300'
                  : 'border-slate-200 bg-white hover:bg-slate-100 text-slate-700'
              )}
            >
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Studio Workspace */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:py-8">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          {/* Left Panel: Match Setup */}
          <section className={cn(surfaceCard, 'p-4 sm:p-5 lg:col-span-3 space-y-5 order-2 lg:order-1')}>
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Match Setup
              </h2>
              <Cpu className="h-4 w-4 text-indigo-400" />
            </div>

            {/* Opponent Mode */}
            <div className="space-y-2">
              <label className={cn('text-xs font-medium', dark ? 'text-slate-300' : 'text-slate-700')}>
                Opponent
              </label>
              <div
                className={cn(
                  'grid grid-cols-2 gap-1 rounded-xl p-1 border',
                  dark ? 'bg-slate-950/70 border-white/[0.06]' : 'bg-slate-100 border-slate-200'
                )}
              >
                {([
                  { id: 'ai', label: 'vs AI', Icon: Bot },
                  { id: 'pvp', label: '2 Players', Icon: Users },
                ] as const).map(({ id, label, Icon }) => {
                  const active = mode === id
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => handleModeChange(id)}
                      className={cn(
                        'relative flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer z-10',
                        active
                          ? 'text-white'
                          : dark
                            ? 'text-slate-400 hover:text-slate-200'
                            : 'text-slate-600 hover:text-slate-900'
                      )}
                    >
                      {active && (
                        <motion.span
                          layoutId="modePill"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 -z-10 rounded-lg bg-indigo-600 shadow-sm"
                        />
                      )}
                      <Icon className="h-3.5 w-3.5" />
                      {label}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Rule Variant */}
            <div className="space-y-2">
              <label className={cn('text-xs font-medium', dark ? 'text-slate-300' : 'text-slate-700')}>
                Game Rules
              </label>
              <div
                className={cn(
                  'grid grid-cols-2 gap-1 rounded-xl p-1 border',
                  dark ? 'bg-slate-950/70 border-white/[0.06]' : 'bg-slate-100 border-slate-200'
                )}
              >
                {([
                  { id: 'classic', label: 'Classic', Icon: Grid3X3 },
                  { id: 'infinite', label: 'Infinite 3', Icon: InfinityIcon },
                ] as const).map(({ id, label, Icon }) => {
                  const active = variant === id
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => handleVariantChange(id)}
                      className={cn(
                        'relative flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer z-10',
                        active
                          ? 'text-white'
                          : dark
                            ? 'text-slate-400 hover:text-slate-200'
                            : 'text-slate-600 hover:text-slate-900'
                      )}
                    >
                      {active && (
                        <motion.span
                          layoutId="variantPill"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 -z-10 rounded-lg bg-indigo-600 shadow-sm"
                        />
                      )}
                      <Icon className="h-3.5 w-3.5" />
                      {label}
                    </button>
                  )
                })}
              </div>
              <p className={cn('text-[11px] leading-relaxed', dark ? 'text-slate-400' : 'text-slate-500')}>
                {variant === 'classic'
                  ? 'Standard 3-in-a-row win condition.'
                  : 'Max 3 marks per player — your 4th move removes your oldest mark!'}
              </p>
            </div>

            {/* AI Difficulty & Side */}
            <AnimatePresence initial={false}>
              {mode === 'ai' && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="space-y-4 overflow-hidden"
                >
                  <div className="space-y-2">
                    <label
                      className={cn(
                        'text-xs font-medium',
                        dark ? 'text-slate-300' : 'text-slate-700'
                      )}
                    >
                      AI Difficulty
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['casual', 'tactical', 'unbeatable'] as const).map((level) => {
                        const active = difficulty === level
                        return (
                          <button
                            key={level}
                            type="button"
                            onClick={() => handleDifficultyChange(level)}
                            className={cn(
                              'rounded-xl border py-1.5 px-2 text-[11px] font-semibold capitalize transition-all cursor-pointer',
                              active
                                ? 'border-indigo-500 bg-indigo-500/15 text-indigo-400'
                                : dark
                                  ? 'border-white/10 bg-slate-950/50 text-slate-400 hover:text-slate-200'
                                  : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                            )}
                          >
                            {level}
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label
                        className={cn(
                          'text-xs font-medium',
                          dark ? 'text-slate-300' : 'text-slate-700'
                        )}
                      >
                        Your Mark
                      </label>
                      <span className="text-[10px] text-slate-400">X moves first</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleSwapSides}
                      className={cn(
                        'w-full flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer',
                        dark
                          ? 'border-white/10 bg-slate-950/60 hover:bg-slate-800/80 text-slate-200'
                          : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800'
                      )}
                    >
                      <span className="flex items-center gap-2">
                        <MarkIcon player={humanMark} size="sm" />
                        Playing as {humanMark} ({humanMark === 'X' ? '1st' : '2nd'})
                      </span>
                      <ArrowLeftRight className="h-3.5 w-3.5 text-slate-400" />
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>

          {/* Center Stage: Scoreboard + Board + Result Banner */}
          <section className="lg:col-span-6 space-y-4 order-1 lg:order-2">
            {/* Scoreboard */}
            <div className="mx-auto grid max-w-[390px] grid-cols-3 gap-2.5">
              {/* Player X Card */}
              <div
                className={cn(
                  'relative rounded-2xl border p-3 transition-all duration-200',
                  dark ? 'bg-slate-900/75 border-white/10' : 'bg-white/90 border-slate-200 shadow-sm',
                  !gameOver &&
                    currentTurn === 'X' &&
                    'ring-2 ring-indigo-500/70 border-indigo-400/50'
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-indigo-400">
                    <MarkIcon player="X" size="sm" />
                    {playerLabel('X')}
                  </span>
                  {!gameOver && currentTurn === 'X' && (
                    <span className="h-2 w-2 rounded-full bg-indigo-400 animate-pulse" />
                  )}
                </div>
                <div className="mt-1.5 font-mono-code text-2xl font-bold">{scores.X}</div>
              </div>

              {/* Draws / Streak Card */}
              <div
                className={cn(
                  'rounded-2xl border p-3 text-center flex flex-col justify-between',
                  dark ? 'bg-slate-900/55 border-white/10' : 'bg-white/80 border-slate-200 shadow-sm'
                )}
              >
                <span className={cn('text-[11px] font-semibold uppercase tracking-wider', dark ? 'text-slate-400' : 'text-slate-500')}>
                  {variant === 'classic' ? 'Draws' : 'Streak'}
                </span>
                {variant === 'classic' ? (
                  <div className="mt-1 font-mono-code text-2xl font-bold text-slate-400">
                    {scores.draws}
                  </div>
                ) : (
                  <div className="mt-1 flex items-center justify-center gap-1 font-mono-code text-xl font-bold text-amber-400">
                    <Flame className="h-4 w-4" />
                    {scores.streakCount}
                  </div>
                )}
              </div>

              {/* Player O Card */}
              <div
                className={cn(
                  'relative rounded-2xl border p-3 transition-all duration-200',
                  dark ? 'bg-slate-900/75 border-white/10' : 'bg-white/90 border-slate-200 shadow-sm',
                  !gameOver &&
                    currentTurn === 'O' &&
                    'ring-2 ring-rose-500/70 border-rose-400/50'
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-rose-400">
                    <MarkIcon player="O" size="sm" />
                    {playerLabel('O')}
                  </span>
                  {!gameOver && currentTurn === 'O' && (
                    <span className="h-2 w-2 rounded-full bg-rose-400 animate-pulse" />
                  )}
                </div>
                <div className="mt-1.5 font-mono-code text-2xl font-bold">{scores.O}</div>
              </div>
            </div>

            {/* Center 3x3 Board */}
            <GameBoard
              board={board}
              currentTurn={currentTurn}
              winResult={winResult}
              isDraw={isDraw}
              isAiThinking={isAiThinking}
              expiringCell={expiringCell}
              hintCell={hintCell}
              lastMoveCell={lastMoveCell}
              dark={dark}
              onCellClick={handleCellClick}
            />

            {/* Status / Result Banner */}
            <div className="mx-auto max-w-[390px]">
              <AnimatePresence mode="wait">
                {gameOver ? (
                  <motion.div
                    key="result"
                    initial={{ opacity: 0, y: 8, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6 }}
                    className={cn(
                      'flex items-center justify-between gap-3 rounded-2xl border px-4 py-3',
                      winResult
                        ? winResult.winner === 'X'
                          ? dark
                            ? 'bg-indigo-500/15 border-indigo-400/35'
                            : 'bg-indigo-50 border-indigo-300'
                          : dark
                            ? 'bg-rose-500/15 border-rose-400/35'
                            : 'bg-rose-50 border-rose-300'
                        : dark
                          ? 'bg-slate-800/80 border-white/10'
                          : 'bg-slate-100 border-slate-300'
                    )}
                  >
                    <div className="flex items-center gap-2.5">
                      <div
                        className={cn(
                          'flex h-8 w-8 items-center justify-center rounded-xl',
                          winResult ? 'bg-amber-400/20 text-amber-400' : 'bg-slate-500/20 text-slate-400'
                        )}
                      >
                        <Trophy className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="text-sm font-bold">
                          {winResult
                            ? mode === 'ai'
                              ? winResult.winner === humanMark
                                ? 'Victory! You won!'
                                : 'AI Wins This Round'
                              : `Player ${winResult.winner} Wins!`
                            : 'Stalemate — Draw!'}
                        </p>
                        <p className={cn('text-[11px]', dark ? 'text-slate-400' : 'text-slate-600')}>
                          Completed in {moveHistory.length} moves
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => startNewRound(true)}
                      className="rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors cursor-pointer shrink-0"
                    >
                      Play Again
                    </button>
                  </motion.div>
                ) : (
                  <motion.div
                    key="turn"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className={cn(
                      'flex items-center justify-between rounded-2xl border px-4 py-2.5 text-xs',
                      dark
                        ? 'bg-slate-900/55 border-white/[0.07] text-slate-300'
                        : 'bg-white/80 border-slate-200 text-slate-600'
                    )}
                  >
                    <span className="flex items-center gap-2 font-medium">
                      <MarkIcon player={currentTurn} size="sm" />
                      {mode === 'ai'
                        ? currentTurn === humanMark
                          ? 'Your turn — choose a square'
                          : 'AI is analyzing the board...'
                        : `Player ${currentTurn}'s turn`}
                    </span>
                    {scores.streakCount >= 2 && scores.streakPlayer && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-400">
                        <Flame className="h-3 w-3" />
                        {scores.streakPlayer} ×{scores.streakCount}
                      </span>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </section>

          {/* Right Panel: Tactical Controls & Move Timeline */}
          <section className={cn(surfaceCard, 'p-4 sm:p-5 lg:col-span-3 space-y-5 order-3')}>
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Controls & Log
              </h2>
              <History className="h-4 w-4 text-slate-400" />
            </div>

            {/* Action Grid */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!canUndo}
                onClick={handleUndo}
                className={cn(
                  'flex items-center justify-center gap-1.5 rounded-xl border py-2 px-3 text-xs font-semibold transition-all',
                  canUndo
                    ? dark
                      ? 'border-white/10 bg-slate-950/60 hover:bg-slate-800 text-slate-200 cursor-pointer'
                      : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 cursor-pointer'
                    : 'opacity-40 cursor-not-allowed border-transparent bg-slate-500/10 text-slate-400'
                )}
              >
                <Undo2 className="h-3.5 w-3.5" />
                Undo
              </button>

              <button
                type="button"
                disabled={gameOver || isAiThinking || (mode === 'ai' && currentTurn !== humanMark)}
                onClick={handleHint}
                className={cn(
                  'flex items-center justify-center gap-1.5 rounded-xl border py-2 px-3 text-xs font-semibold transition-all',
                  !gameOver && !isAiThinking && (mode === 'pvp' || currentTurn === humanMark)
                    ? dark
                      ? 'border-amber-400/25 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 cursor-pointer'
                      : 'border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-700 cursor-pointer'
                    : 'opacity-40 cursor-not-allowed border-transparent bg-slate-500/10 text-slate-400'
                )}
              >
                <Sparkles className="h-3.5 w-3.5" />
                Hint
              </button>

              <button
                type="button"
                onClick={() => startNewRound(true)}
                className={cn(
                  'flex items-center justify-center gap-1.5 rounded-xl border py-2 px-3 text-xs font-semibold transition-colors cursor-pointer',
                  dark
                    ? 'border-white/10 bg-slate-950/60 hover:bg-slate-800 text-slate-200'
                    : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800'
                )}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                New Round
              </button>

              <button
                type="button"
                onClick={handleResetScores}
                className={cn(
                  'flex items-center justify-center gap-1.5 rounded-xl border py-2 px-3 text-xs font-semibold transition-colors cursor-pointer',
                  dark
                    ? 'border-rose-500/20 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300'
                    : 'border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700'
                )}
              >
                Reset Stats
              </button>
            </div>

            {/* Live Move Timeline */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className={cn('font-medium', dark ? 'text-slate-300' : 'text-slate-700')}>
                  Move Timeline
                </span>
                <span className="font-mono-code text-[11px] text-slate-400">
                  {moveHistory.length} moves
                </span>
              </div>

              <div
                className={cn(
                  'h-44 overflow-y-auto rounded-xl border p-2 space-y-1.5',
                  dark ? 'bg-slate-950/60 border-white/[0.06]' : 'bg-slate-50 border-slate-200/80'
                )}
              >
                {moveHistory.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-xs text-slate-400">
                    Make a move to start logging
                  </div>
                ) : (
                  [...moveHistory].reverse().map((m) => (
                    <div
                      key={m.moveNumber}
                      className={cn(
                        'flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs',
                        dark ? 'bg-slate-900/80' : 'bg-white border border-slate-200/60'
                      )}
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-mono-code text-[10px] text-slate-400">
                          #{m.moveNumber}
                        </span>
                        <MarkIcon player={m.player} size="sm" />
                        <span className="font-medium">
                          {m.player} →{' '}
                          <span className="font-mono-code text-indigo-400">{m.coordinate}</span>
                        </span>
                      </div>
                      {m.vanishedIndex !== undefined && (
                        <span className="font-mono-code text-[10px] text-amber-400">
                          -{CELL_COORDINATES[m.vanishedIndex]}
                        </span>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Keyboard Shortcuts */}
            <div
              className={cn(
                'rounded-xl border p-3 text-[11px] space-y-1.5',
                dark
                  ? 'bg-slate-950/40 border-white/[0.06] text-slate-400'
                  : 'bg-slate-50 border-slate-200/80 text-slate-500'
              )}
            >
              <p className={cn('font-semibold', dark ? 'text-slate-300' : 'text-slate-700')}>
                Keyboard Shortcuts
              </p>
              <div className="grid grid-cols-2 gap-y-1 font-mono-code text-[10px]">
                <span>1–9 : Place mark</span>
                <span>H : Smart hint</span>
                <span>Z : Undo move</span>
                <span>R : New round</span>
              </div>
            </div>
          </section>
        </div>
      </main>

      <StackModal open={stackModalOpen} dark={dark} onClose={() => setStackModalOpen(false)} />
    </div>
  )
}

export default App
