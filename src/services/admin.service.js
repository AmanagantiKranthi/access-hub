const { query } = require('../config/db');

async function getStats() {
  const result = await query(
    `SELECT
       COUNT(*)::int                                                          AS "totalUsers",
       COUNT(*) FILTER (WHERE is_active)::int                                 AS "activeUsers",
       COUNT(*) FILTER (WHERE NOT is_active)::int                             AS "disabledUsers",
       COUNT(*) FILTER (WHERE role = 'admin')::int                            AS "admins",
       COUNT(*) FILTER (WHERE last_login_at > NOW() - INTERVAL '24 hours')::int AS "activeLast24h"
     FROM users`
  );
  return result.rows[0];
}

module.exports = { getStats };
