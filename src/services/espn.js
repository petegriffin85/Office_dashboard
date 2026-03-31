/**
 * ESPN API service
 *
 * Wraps the unofficial ESPN API with in-memory caching to avoid hammering
 * their servers. All data is fetched server-side so the frontend never
 * calls ESPN directly.
 *
 * Cache TTLs (configurable via ENV):
 *   SCORES_TTL_MS  — live scoreboard  (default 60 s)
 *   NEWS_TTL_MS    — news articles    (default 10 min)
 *   FIXTURE_TTL_MS — team schedules   (default 15 min)
 */

const fetch = require('node-fetch');

const BASE = 'https://site.api.espn.com/apis/site/v2/sports';

const TTL = {
  scores:   parseInt(process.env.SCORES_TTL_MS)  || 60_000,
  news:     parseInt(process.env.NEWS_TTL_MS)    || 600_000,
  fixtures: parseInt(process.env.FIXTURE_TTL_MS) || 900_000,
};

// Simple in-memory cache: key → { data, expiresAt }
const cache = new Map();

async function espnFetch(url) {
  const cached = cache.get(url);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.data;
  }

  const res = await fetch(url, {
    headers: {
      'User-Agent': 'OfficeDashboard/1.0',
      'Accept': 'application/json',
    },
    timeout: 8000,
  });

  if (!res.ok) {
    throw new Error(`ESPN API error ${res.status} for ${url}`);
  }

  const data = await res.json();
  return data;
}

function cacheSet(url, data, ttl) {
  cache.set(url, { data, expiresAt: Date.now() + ttl });
  return data;
}

// ─── Scoreboard ──────────────────────────────────────────────────────────────

/**
 * Fetch today's scoreboard for a given sport/league, then optionally filter
 * to a specific team by ID.
 *
 * @param {string} sport   - ESPN sport slug (e.g. "football")
 * @param {string} league  - ESPN league slug (e.g. "nfl")
 * @param {number|null} teamId - filter events to those involving this team, or
 *                               null to return all events
 * @param {string} [date]  - optional YYYYMMDD date string (defaults to today)
 * @returns {object[]} array of normalised event objects
 */
async function getScores(sport, league, teamId, date) {
  const url = buildScoreboardUrl(sport, league, date);
  let data = cache.get(url);

  if (!data || Date.now() >= data.expiresAt) {
    const raw = await espnFetch(url);
    data = cacheSet(url, raw, TTL.scores);
  } else {
    data = data.data;
  }

  const events = data.events || [];
  const filtered = teamId
    ? events.filter(ev => eventIncludesTeam(ev, teamId))
    : events;

  return filtered.map(normaliseEvent);
}

function buildScoreboardUrl(sport, league, date) {
  let url = `${BASE}/${sport}/${league}/scoreboard`;
  if (date) url += `?dates=${date}`;
  return url;
}

function eventIncludesTeam(event, teamId) {
  const competitors = event.competitions?.[0]?.competitors || [];
  return competitors.some(c => String(c.team?.id) === String(teamId));
}

function normaliseEvent(event) {
  const comp = event.competitions?.[0] || {};
  const competitors = comp.competitors || [];
  const status = comp.status || {};

  return {
    id: event.id,
    name: event.name,
    shortName: event.shortName,
    date: event.date,
    venue: comp.venue ? {
      name: comp.venue.fullName,
      city: comp.venue.address?.city,
      state: comp.venue.address?.state,
    } : null,
    status: {
      state: status.type?.state,           // "pre" | "in" | "post"
      detail: status.type?.detail,         // e.g. "4:18 - 4th Quarter"
      shortDetail: status.type?.shortDetail, // e.g. "4:18 - 4th"
      completed: status.type?.completed,
    },
    competitors: competitors.map(c => ({
      id: c.team?.id,
      name: c.team?.displayName,
      abbreviation: c.team?.abbreviation,
      logo: c.team?.logo,
      homeAway: c.homeAway,
      score: c.score,
      winner: c.winner,
      record: c.records?.[0]?.summary,
    })),
    broadcasts: comp.broadcasts?.flatMap(b => b.names) || [],
  };
}

// ─── News ─────────────────────────────────────────────────────────────────────

/**
 * Fetch news headlines for a sport/league, optionally scoped to a team.
 *
 * @param {string} sport
 * @param {string} league
 * @param {number|null} teamId
 * @param {number} [limit=10]
 * @returns {object[]} array of normalised article objects
 */
async function getNews(sport, league, teamId, limit = 10) {
  let url = `${BASE}/${sport}/${league}/news`;
  if (teamId) url += `?team=${teamId}`;

  let data = cache.get(url);
  if (!data || Date.now() >= data.expiresAt) {
    const raw = await espnFetch(url);
    data = cacheSet(url, raw, TTL.news);
  } else {
    data = data.data;
  }

  const articles = (data.articles || []).slice(0, limit);
  return articles.map(normaliseArticle);
}

function normaliseArticle(article) {
  const image = article.images?.[0];
  return {
    headline: article.headline,
    description: article.description,
    published: article.published,
    type: article.type,
    image: image ? { url: image.url, width: image.width, height: image.height } : null,
    link: article.links?.web?.href,
    teams: (article.categories || [])
      .filter(c => c.type === 'team')
      .map(c => ({ id: c.id, name: c.description })),
  };
}

// ─── Fixtures / Schedule ──────────────────────────────────────────────────────

/**
 * Fetch upcoming fixtures for a specific team.
 * For competition-wide leagues (teamId: null), falls back to the scoreboard
 * with a date range covering the next 30 days.
 *
 * @param {string} sport
 * @param {string} league
 * @param {number|null} teamId
 * @param {number} [season]  - optional season year (e.g. 2025)
 * @returns {object[]} array of normalised event objects
 */
async function getFixtures(sport, league, teamId, season) {
  let url;

  if (teamId) {
    url = `${BASE}/${sport}/${league}/teams/${teamId}/schedule`;
    if (season) url += `?season=${season}`;
  } else {
    // Competition-wide (e.g. Six Nations, Rugby World Cup) — use date range
    const today = formatDate(new Date());
    const future = formatDate(addDays(new Date(), 30));
    url = `${BASE}/${sport}/${league}/scoreboard?dates=${today}-${future}`;
  }

  let data = cache.get(url);
  if (!data || Date.now() >= data.expiresAt) {
    const raw = await espnFetch(url);
    data = cacheSet(url, raw, TTL.fixtures);
  } else {
    data = data.data;
  }

  // Team schedule endpoint returns { events: [] }
  // Scoreboard endpoint returns { events: [] }
  const events = data.events || [];
  return events
    .filter(ev => {
      // Only return upcoming (pre) and in-progress (in) events
      const state = ev.competitions?.[0]?.status?.type?.state;
      return state === 'pre' || state === 'in';
    })
    .map(normaliseEvent);
}

// ─── Team verification ────────────────────────────────────────────────────────

/**
 * Verify that a team ID exists in a given league. Used at startup to flag
 * any IDs marked verifyId: true in the config.
 *
 * @param {string} sport
 * @param {string} league
 * @param {number} teamId
 * @returns {boolean}
 */
async function verifyTeamId(sport, league, teamId) {
  try {
    const url = `${BASE}/${sport}/${league}/teams/${teamId}`;
    await espnFetch(url);
    return true;
  } catch {
    return false;
  }
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatDate(d) {
  return d.toISOString().slice(0, 10).replace(/-/g, '');
}

function addDays(d, n) {
  const result = new Date(d);
  result.setDate(result.getDate() + n);
  return result;
}

module.exports = { getScores, getNews, getFixtures, verifyTeamId };
