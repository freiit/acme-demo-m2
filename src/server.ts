import express from 'express'
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs'
import { join } from 'path'

interface ScoreEntry {
  name: string
  score: number
}

const app = express()
const PORT = 3000
const SCORES_PATH = join(import.meta.dirname, 'data/scores.json')

function readScores(): ScoreEntry[] {
  if (!existsSync(SCORES_PATH)) return []
  return JSON.parse(readFileSync(SCORES_PATH, 'utf-8'))
}

function writeScores(scores: ScoreEntry[]): void {
  const dir = join(import.meta.dirname, 'data')
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  writeFileSync(SCORES_PATH, JSON.stringify(scores, null, 2))
}

app.use(express.json())
app.use(express.static(join(import.meta.dirname, 'public')))

// GET /api/questions
app.get('/api/questions', (req, res) => {
  const data = JSON.parse(readFileSync(join(import.meta.dirname, 'data/questions.json'), 'utf-8'))
  res.json(data)
})

// POST /api/scores
app.post('/api/scores', (req, res) => {
  const { name, score } = req.body as { name: string; score: number }
  if (!name || typeof score !== 'number') {
    res.status(400).json({ error: 'name (string) and score (number) are required' })
    return
  }
  const scores = readScores()
  scores.push({ name, score })
  scores.sort((a, b) => b.score - a.score)
  const top10 = scores.slice(0, 10)
  writeScores(top10)
  res.json({ ok: true })
})

// GET /api/leaderboard
app.get('/api/leaderboard', (_req, res) => {
  const scores = readScores()
  res.json(scores)
})

app.listen(PORT, () => {
  console.log(`ACME Trivia running on http://localhost:${PORT}`)
})
