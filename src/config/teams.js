/**
 * Sports & teams configuration for the Office Dashboard.
 *
 * Structure per entry:
 *   sport   - ESPN sport slug  (e.g. "football")
 *   league  - ESPN league slug (e.g. "nfl")
 *   teamId  - numeric ESPN team ID, or null for competition-wide feeds
 *   name    - human-readable label used in API responses
 *
 * IDs sourced from community ESPN API documentation and confirmed ESPN URLs.
 * To verify any ID: GET https://site.api.espn.com/apis/site/v2/sports/{sport}/{league}/teams
 */

const SPORTS_CONFIG = [
  // ─── NFL ──────────────────────────────────────────────────────────────────
  {
    sport: 'football',
    league: 'nfl',
    teamId: 2,
    name: 'Buffalo Bills',
  },
  {
    sport: 'football',
    league: 'nfl',
    teamId: 19,
    name: 'New York Giants',
  },

  // ─── College Football ─────────────────────────────────────────────────────
  {
    sport: 'football',
    league: 'college-football',
    teamId: 135,
    name: 'Minnesota Golden Gophers',
  },
  {
    sport: 'football',
    league: 'college-football',
    teamId: 2305,
    name: 'Kansas Jayhawks',
  },
  {
    sport: 'football',
    league: 'college-football',
    teamId: 9,
    name: 'Arizona State Sun Devils',
  },
  {
    sport: 'football',
    league: 'college-football',
    teamId: 194,
    name: 'Ohio State Buckeyes',
  },
  {
    sport: 'football',
    league: 'college-football',
    teamId: 238,
    name: 'Vanderbilt Commodores',
  },
  {
    sport: 'football',
    league: 'college-football',
    teamId: 87,
    name: 'Notre Dame Fighting Irish',
  },
  {
    sport: 'football',
    league: 'college-football',
    teamId: 2,
    name: 'Auburn Tigers',
  },

  // ─── Men's College Lacrosse ───────────────────────────────────────────────
  // league slug: "llc" (NCAA Lacrosse)
  // Note: team IDs below are standard ESPN institution IDs — verify at launch
  {
    sport: 'lacrosse',
    league: 'llc',
    teamId: 150,
    name: 'Cornell Big Red (M Lacrosse)',
    verifyId: true,
  },
  {
    sport: 'lacrosse',
    league: 'llc',
    teamId: 87,
    name: 'Notre Dame Fighting Irish (M Lacrosse)',
    verifyId: true,
  },

  // ─── Women's College Lacrosse ─────────────────────────────────────────────
  // league slug TBC — "womens.college.lacrosse" is the best-guess slug.
  // Set verifyId: true so the startup check will confirm these are correct.
  {
    sport: 'lacrosse',
    league: 'womens.college.lacrosse',
    teamId: 150,
    name: "Cornell Big Red (W Lacrosse)",
    verifyId: true,
  },
  {
    sport: 'lacrosse',
    league: 'womens.college.lacrosse',
    teamId: 120,
    name: 'Maryland Terrapins (W Lacrosse)',
    verifyId: true,
  },
  {
    sport: 'lacrosse',
    league: 'womens.college.lacrosse',
    teamId: 256,
    name: 'JMU Dukes (W Lacrosse)',
    verifyId: true,
  },

  // ─── Rugby — International ────────────────────────────────────────────────
  // No team filter for competition-wide feeds; teamId: null fetches all teams.
  {
    sport: 'rugby',
    league: 'six.nations',
    teamId: null,
    name: 'Six Nations',
  },
  {
    sport: 'rugby',
    league: 'irb.rwc',
    teamId: null,
    name: 'Rugby World Cup',
  },

  // ─── Rugby — Gallagher Premiership ────────────────────────────────────────
  {
    sport: 'rugby',
    league: 'eng.premrugby',
    teamId: 25901,
    name: 'Harlequins',
  },
];

/**
 * Returns unique league identifiers (sport + league pairs) from the config,
 * used to fetch scoreboard data for all relevant leagues at once.
 */
function getUniqueLeagues() {
  const seen = new Set();
  return SPORTS_CONFIG.filter(({ sport, league }) => {
    const key = `${sport}/${league}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).map(({ sport, league }) => ({ sport, league }));
}

module.exports = { SPORTS_CONFIG, getUniqueLeagues };
