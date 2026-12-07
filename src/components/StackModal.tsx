import { AnimatePresence, motion } from 'framer-motion'
import { CheckCircle2, Layers, X } from 'lucide-react'
import { cn } from '../lib/utils'

interface StackModalProps {
  open: boolean
  dark: boolean
  onClose: () => void
}

const YOUTUBE_STACK = [
  {
    rank: '#1',
    name: 'React 19',
    pkg: 'react + react-dom',
    role: 'Component architecture, reactive game state & hooks',
  },
  {
    rank: '#2',
    name: 'Vite 8',
    pkg: 'vite + @vitejs/plugin-react',
    role: 'Ultra-fast dev server, HMR & production bundler',
  },
  {
    rank: '#3',
    name: 'Tailwind CSS v4',
    pkg: 'tailwindcss + @tailwindcss/vite',
    role: 'Utility-first responsive styling & studio dark/light themes',
  },
  {
    rank: '#4',
    name: 'Framer Motion',
    pkg: 'framer-motion',
    role: 'SVG stroke draw animations, spring transitions & layout pills',
  },
  {
    rank: '#5',
    name: 'Lucide React',
    pkg: 'lucide-react',
    role: 'Crisp vector icon system across controls and HUD',
  },
]

export function StackModal({ open, dark, onClose }: StackModalProps) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ duration: 0.2 }}
            onClick={(e) => e.stopPropagation()}
            className={cn(
              'w-full max-w-lg rounded-2xl border p-6 shadow-2xl',
              dark
                ? 'bg-slate-900 border-white/10 text-slate-100'
                : 'bg-white border-slate-200 text-slate-900'
            )}
          >
            <div className="flex items-start justify-between gap-4 mb-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400 border border-indigo-500/25">
                  <Layers className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold tracking-tight">
                    Top 5 YouTube-Recommended Stack
                  </h2>
                  <p className={cn('text-xs', dark ? 'text-slate-400' : 'text-slate-500')}>
                    Downloaded locally via npm and powering OX Arena
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className={cn(
                  'rounded-lg p-1.5 transition-colors cursor-pointer',
                  dark ? 'hover:bg-white/10 text-slate-400' : 'hover:bg-slate-100 text-slate-500'
                )}
                aria-label="Close tech stack modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2.5">
              {YOUTUBE_STACK.map((item) => (
                <div
                  key={item.name}
                  className={cn(
                    'flex items-start gap-3 rounded-xl border p-3',
                    dark
                      ? 'bg-slate-950/60 border-white/[0.07]'
                      : 'bg-slate-50 border-slate-200/80'
                  )}
                >
                  <span className="font-mono-code mt-0.5 rounded-md bg-indigo-500/15 px-2 py-0.5 text-xs font-semibold text-indigo-400">
                    {item.rank}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm">{item.name}</span>
                      <span
                        className={cn(
                          'font-mono-code text-[11px] truncate',
                          dark ? 'text-slate-400' : 'text-slate-500'
                        )}
                      >
                        {item.pkg}
                      </span>
                    </div>
                    <p className={cn('text-xs mt-0.5', dark ? 'text-slate-400' : 'text-slate-600')}>
                      {item.role}
                    </p>
                  </div>
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
                </div>
              ))}
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors cursor-pointer"
              >
                Back to Arena
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
