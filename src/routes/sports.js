/**
 * Sports API routes
 *
 * GET /api/scores      — live/today's scores for all configured teams
 * GET /api/news        — latest headlines for all configured teams
 * GET /api/fixtures    — upcoming fixtures for all configured teams
 *
 * All responses share the same envelope:
 * {
 *   "ok": true,
 *   "generatedAt": "<ISO timestamp>",
 *   "data": [ { "team": "Buffalo Bills", "sport": "...", "league": "...", "results": [...] } ]
 * }
 *
 * Optional query params:
 *   ?sport=football          — filter by sport slug
 *   ?league=nfl              — filter by league slug
 *   ?team=Buffalo+Bills      — filter by team name (partial, case-insensitive)
 */

const { Router } = require('express');
const { SPORTS_CONFIG } = require('../config/teams');
const { getScores, getNews, getFixtures } = require('../services/espn');

const router = Router();

// ─── Filter helper ────────────────────────────────────────────────────────────

function filterConfig(query) {
  let entries = SPORTS_CONFIG;
  if (query.sport)  entries = entries.filter(e => e.sport === query.sport);
  if (query.league) entries = entries.filter(e => e.league === query.league);
  if (query.team)   entries = entries.filter(e =>
    e.name.toLowerCase().includes(query.team.toLowerCase())
  );
  return entries;
}

// ─── Response envelope ────────────────────────────────────────────────────────

function respond(res, data) {
  res.json({ ok: true, generatedAt: new Date().toISOString(), data });
}

function respondError(res, err) {
  console.error('[sports route]', err.message);
  res.status(502).json({ ok: false, error: err.message });
}

// ─── Routes ───────────────────────────────────────────────────────────────────

/**
 * GET /api/scores
 *
 * Returns today's scores (live + completed) for all configured teams.
 * Each entry reports only events where that team is a participant.
 */
router.get('/scores', async (req, res) => {
  try {
    const entries = filterConfig(req.query);
    const results = await Promise.all(
      entries.map(async ({ sport, league, teamId, name }) => {
        try {
          const scores = await getScores(sport, league, teamId, req.query.date);
          return { team: name, sport, league, results: scores };
        } catch (err) {
          return { team: name, sport, league, error: err.message, results: [] };
        }
      })
    );
    respond(res, results);
  } catch (err) {
    respondError(res, err);
  }
});

/**
 * GET /api/news
 *
 * Returns latest news headlines for all configured teams.
 * Query param: ?limit=N  (default 5 articles per team)
 */
router.get('/news', async (req, res) => {
  try {
    const entries = filterConfig(req.query);
    const limit = Math.min(parseInt(req.query.limit) || 5, 20);

    const results = await Promise.all(
      entries.map(async ({ sport, league, teamId, name }) => {
        try {
          const articles = await getNews(sport, league, teamId, limit);
          return { team: name, sport, league, results: articles };
        } catch (err) {
          return { team: name, sport, league, error: err.message, results: [] };
        }
      })
    );
    respond(res, results);
  } catch (err) {
    respondError(res, err);
  }
});

/**
 * GET /api/fixtures
 *
 * Returns upcoming fixtures for all configured teams.
 * Query param: ?season=2025  (optional season year)
 */
router.get('/fixtures', async (req, res) => {
  try {
    const entries = filterConfig(req.query);
    const season = req.query.season ? parseInt(req.query.season) : undefined;

    const results = await Promise.all(
      entries.map(async ({ sport, league, teamId, name }) => {
        try {
          const fixtures = await getFixtures(sport, league, teamId, season);
          return { team: name, sport, league, results: fixtures };
        } catch (err) {
          return { team: name, sport, league, error: err.message, results: [] };
        }
      })
    );
    respond(res, results);
  } catch (err) {
    respondError(res, err);
  }
});

module.exports = router;
