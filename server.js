/**
 * Office Dashboard — main server
 *
 * Start:
 *   node server.js          (production)
 *   npm run dev             (nodemon auto-reload)
 *
 * Environment variables:
 *   PORT            — HTTP port (default 3000)
 *   SCORES_TTL_MS   — scoreboard cache TTL in ms (default 60000)
 *   NEWS_TTL_MS     — news cache TTL in ms (default 600000)
 *   FIXTURE_TTL_MS  — fixtures cache TTL in ms (default 900000)
 */

const express = require('express');
const path = require('path');
const { SPORTS_CONFIG } = require('./src/config/teams');
const { verifyTeamId } = require('./src/services/espn');
const sportsRouter = require('./src/routes/sports');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Mount sports API
app.use('/api', sportsRouter);

// Health check
app.get('/health', (_req, res) => res.json({ ok: true }));

// ─── Startup ID verification ──────────────────────────────────────────────────
// Teams flagged with verifyId: true have IDs that need live confirmation
// (mainly lacrosse, where IDs were estimated from community docs).

async function verifyConfig() {
  const toVerify = SPORTS_CONFIG.filter(e => e.verifyId && e.teamId);
  if (toVerify.length === 0) return;

  console.log('\n[startup] Verifying estimated team IDs...');
  await Promise.all(
    toVerify.map(async ({ sport, league, teamId, name }) => {
      const ok = await verifyTeamId(sport, league, teamId);
      const status = ok ? '✓' : '✗ INVALID — update src/config/teams.js';
      console.log(`  [${status}] ${name} (${sport}/${league} id=${teamId})`);
    })
  );
  console.log('[startup] Verification complete.\n');
}

// ─── Start ────────────────────────────────────────────────────────────────────

app.listen(PORT, async () => {
  console.log(`Office Dashboard running at http://localhost:${PORT}`);
  console.log(`  GET /api/scores    — live scores`);
  console.log(`  GET /api/news      — headlines`);
  console.log(`  GET /api/fixtures  — upcoming games`);
  await verifyConfig();
});
