export type Player = 'X' | 'O'
export type CellValue = Player | null
export type GameMode = 'ai' | 'pvp'
export type RuleVariant = 'classic' | 'infinite'
export type Difficulty = 'casual' | 'tactical' | 'unbeatable'

export interface WinResult {
  winner: Player
  line: [number, number, number]
  lineIndex: number
}

export interface MoveRecord {
  moveNumber: number
  player: Player
  cellIndex: number
  coordinate: string
  vanishedIndex?: number
}

export const CELL_COORDINATES = ['A1', 'B1', 'C1', 'A2', 'B2', 'C2', 'A3', 'B3', 'C3'] as const

export const WIN_LINES: [number, number, number][] = [
  [0, 1, 2], // Top row
  [3, 4, 5], // Middle row
  [6, 7, 8], // Bottom row
  [0, 3, 6], // Left col
  [1, 4, 7], // Middle col
  [2, 5, 8], // Right col
  [0, 4, 8], // Main diagonal
  [2, 4, 6], // Anti-diagonal
]

// Coordinates in a 300x300 SVG viewBox matching the 3x3 board
export const WIN_LINE_COORDS: { x1: number; y1: number; x2: number; y2: number }[] = [
  { x1: 24, y1: 50, x2: 276, y2: 50 },   // Row 0
  { x1: 24, y1: 150, x2: 276, y2: 150 }, // Row 1
  { x1: 24, y1: 250, x2: 276, y2: 250 }, // Row 2
  { x1: 50, y1: 24, x2: 50, y2: 276 },   // Col 0
  { x1: 150, y1: 24, x2: 150, y2: 276 }, // Col 1
  { x1: 250, y1: 24, x2: 250, y2: 276 }, // Col 2
  { x1: 28, y1: 28, x2: 272, y2: 272 },  // Diag \
  { x1: 272, y1: 28, x2: 28, y2: 272 },  // Diag /
]

export function checkWinner(board: CellValue[]): WinResult | null {
  for (let i = 0; i < WIN_LINES.length; i++) {
    const [a, b, c] = WIN_LINES[i]
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return {
        winner: board[a] as Player,
        line: [a, b, c],
        lineIndex: i,
      }
    }
  }
  return null
}

export function isBoardFull(board: CellValue[]): boolean {
  return board.every((cell) => cell !== null)
}

export function getAvailableCells(board: CellValue[]): number[] {
  const indices: number[] = []
  for (let i = 0; i < board.length; i++) {
    if (board[i] === null) indices.push(i)
  }
  return indices
}

/**
 * Applies a move for either Classic or Infinite (3-Piece) Tic Tac Toe.
 * Returns updated board, per-player placement queues, and optional vanished index.
 */
export function applyMoveState(
  board: CellValue[],
  queues: Record<Player, number[]>,
  index: number,
  player: Player,
  variant: RuleVariant
): {
  nextBoard: CellValue[]
  nextQueues: Record<Player, number[]>
  vanishedIndex?: number
} {
  const nextBoard = [...board]
  const nextQueues: Record<Player, number[]> = {
    X: [...queues.X],
    O: [...queues.O],
  }

  let vanishedIndex: number | undefined

  if (variant === 'infinite' && nextQueues[player].length >= 3) {
    vanishedIndex = nextQueues[player].shift()
    if (vanishedIndex !== undefined) {
      nextBoard[vanishedIndex] = null
    }
  }

  nextBoard[index] = player
  nextQueues[player].push(index)

  return { nextBoard, nextQueues, vanishedIndex }
}

function getOpponent(player: Player): Player {
  return player === 'X' ? 'O' : 'X'
}

// Minimax for Classic 3x3 with alpha-beta pruning and depth preference
function minimaxClassic(
  board: CellValue[],
  depth: number,
  isMaximizing: boolean,
  aiPlayer: Player,
  alpha: number,
  beta: number
): number {
  const result = checkWinner(board)
  if (result) {
    return result.winner === aiPlayer ? 100 - depth : depth - 100
  }
  if (isBoardFull(board)) return 0

  const humanPlayer = getOpponent(aiPlayer)

  if (isMaximizing) {
    let best = -Infinity
    for (let i = 0; i < 9; i++) {
      if (board[i] === null) {
        board[i] = aiPlayer
        const score = minimaxClassic(board, depth + 1, false, aiPlayer, alpha, beta)
        board[i] = null
        best = Math.max(best, score)
        alpha = Math.max(alpha, best)
        if (beta <= alpha) break
      }
    }
    return best
  } else {
    let best = Infinity
    for (let i = 0; i < 9; i++) {
      if (board[i] === null) {
        board[i] = humanPlayer
        const score = minimaxClassic(board, depth + 1, true, aiPlayer, alpha, beta)
        board[i] = null
        best = Math.min(best, score)
        beta = Math.min(beta, best)
        if (beta <= alpha) break
      }
    }
    return best
  }
}

// Depth-limited Minimax for Infinite (3-Piece) Tic Tac Toe
function evaluateInfiniteBoard(board: CellValue[], aiPlayer: Player): number {
  const humanPlayer = getOpponent(aiPlayer)
  let score = 0
  for (const [a, b, c] of WIN_LINES) {
    const cells = [board[a], board[b], board[c]]
    const aiCount = cells.filter((v) => v === aiPlayer).length
    const humanCount = cells.filter((v) => v === humanPlayer).length
    if (aiCount > 0 && humanCount === 0) {
      score += aiCount === 2 ? 12 : 3
    } else if (humanCount > 0 && aiCount === 0) {
      score -= humanCount === 2 ? 14 : 3
    }
  }
  if (board[4] === aiPlayer) score += 2
  if (board[4] === humanPlayer) score -= 2
  return score
}

function minimaxInfinite(
  board: CellValue[],
  queues: Record<Player, number[]>,
  depth: number,
  maxDepth: number,
  isMaximizing: boolean,
  aiPlayer: Player,
  alpha: number,
  beta: number
): number {
  const result = checkWinner(board)
  if (result) {
    return result.winner === aiPlayer ? 100 - depth : depth - 100
  }
  if (depth >= maxDepth) {
    return evaluateInfiniteBoard(board, aiPlayer)
  }

  const currentPlayer = isMaximizing ? aiPlayer : getOpponent(aiPlayer)
  const available = getAvailableCells(board)

  if (isMaximizing) {
    let best = -Infinity
    for (const idx of available) {
      const { nextBoard, nextQueues } = applyMoveState(
        board,
        queues,
        idx,
        currentPlayer,
        'infinite'
      )
      const score = minimaxInfinite(
        nextBoard,
        nextQueues,
        depth + 1,
        maxDepth,
        false,
        aiPlayer,
        alpha,
        beta
      )
      best = Math.max(best, score)
      alpha = Math.max(alpha, best)
      if (beta <= alpha) break
    }
    return best
  } else {
    let best = Infinity
    for (const idx of available) {
      const { nextBoard, nextQueues } = applyMoveState(
        board,
        queues,
        idx,
        currentPlayer,
        'infinite'
      )
      const score = minimaxInfinite(
        nextBoard,
        nextQueues,
        depth + 1,
        maxDepth,
        true,
        aiPlayer,
        alpha,
        beta
      )
      best = Math.min(best, score)
      beta = Math.min(beta, best)
      if (beta <= alpha) break
    }
    return best
  }
}

export function getBestMove(
  board: CellValue[],
  queues: Record<Player, number[]>,
  player: Player,
  variant: RuleVariant,
  difficulty: Difficulty = 'unbeatable'
): number {
  const available = getAvailableCells(board)
  if (available.length === 0) return -1

  // Casual: 35% chance to take immediate win/block, otherwise random
  if (difficulty === 'casual') {
    if (Math.random() < 0.35) {
      for (const idx of available) {
        const { nextBoard } = applyMoveState(board, queues, idx, player, variant)
        if (checkWinner(nextBoard)?.winner === player) return idx
      }
    }
    return available[Math.floor(Math.random() * available.length)]
  }

  // Tactical: always wins/blocks immediately, 65% optimal minimax, 35% random
  if (difficulty === 'tactical') {
    for (const idx of available) {
      const { nextBoard } = applyMoveState(board, queues, idx, player, variant)
      if (checkWinner(nextBoard)?.winner === player) return idx
    }
    const opponent = getOpponent(player)
    for (const idx of available) {
      const { nextBoard } = applyMoveState(board, queues, idx, opponent, variant)
      if (checkWinner(nextBoard)?.winner === opponent) return idx
    }
    if (Math.random() < 0.35) {
      return available[Math.floor(Math.random() * available.length)]
    }
  }

  // Unbeatable (full Minimax)
  // Fast opening optimization on completely empty classic board
  if (variant === 'classic' && available.length === 9) {
    const openings = [0, 2, 4, 6, 8]
    return openings[Math.floor(Math.random() * openings.length)]
  }

  let bestScore = -Infinity
  let bestMoves: number[] = []

  for (const idx of available) {
    const { nextBoard, nextQueues } = applyMoveState(board, queues, idx, player, variant)
    const score =
      variant === 'classic'
        ? minimaxClassic(nextBoard, 0, false, player, -Infinity, Infinity)
        : minimaxInfinite(nextBoard, nextQueues, 0, 5, false, player, -Infinity, Infinity)

    if (score > bestScore) {
      bestScore = score
      bestMoves = [idx]
    } else if (score === bestScore) {
      bestMoves.push(idx)
    }
  }

  return bestMoves[Math.floor(Math.random() * bestMoves.length)]
}
