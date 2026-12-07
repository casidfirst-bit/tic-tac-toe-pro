# OX Arena — Tic Tac Toe Pro

**Live Demo:** [https://casidfirst-bit.github.io/tic-tac-toe-pro/](https://casidfirst-bit.github.io/tic-tac-toe-pro/)

A modern, animated Tic Tac Toe web application built with React, TypeScript, Vite, Tailwind CSS, and Framer Motion.

## Features

- **Game Modes:** Play against the AI or Local Pass & Play (2-player).
- **Rule Variants:**
  - **Classic:** Standard 3×3 Tic Tac Toe.
  - **Infinite (3-Piece):** Each player can have at most 3 marks on the board—placing a 4th vanishes the oldest mark.
- **AI Difficulty Levels:** `Casual`, `Tactical`, and `Unbeatable`.
- **Player Tools:** Move hints, undo move, coordinate move history (`A1`–`C3`), persistent scoreboard & win streak, dark/light theme toggle, sound effects, and confetti on win.

## Tech Stack

- **React 19** + **TypeScript**
- **Vite 8**
- **Tailwind CSS v4**
- **Framer Motion** & **Lucide React**
- **Canvas Confetti**

## Local Development

```bash
npm install
npm run dev
```

To create a production build:

```bash
npm run build
```

## Deployment

Automatically built and deployed to GitHub Pages via [GitHub Actions](.github/workflows/deploy.yml) on every push to `main`.

- **Repository:** [https://github.com/casidfirst-bit/tic-tac-toe-pro](https://github.com/casidfirst-bit/tic-tac-toe-pro)
- **Hosted App:** [https://casidfirst-bit.github.io/tic-tac-toe-pro/](https://casidfirst-bit.github.io/tic-tac-toe-pro/)
