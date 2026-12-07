/**
 * Promote an existing, registered account to the `admin` role.
 *
 * Usage (from repo root):
 *   npm --workspace=@quran-reels/api run db:create-admin -- you@example.com
 *
 * The user must first register through the public website. No passwords or keys
 * are ever hardcoded or printed by this script.
 */
import type mysql from 'mysql2/promise';
import { getMysqlPool } from './mysql.js';

async function main(): Promise<void> {
  const email = (process.argv[2] ?? '').trim().toLowerCase();
  if (!email || !email.includes('@')) {
    console.error('Usage: npm --workspace=@quran-reels/api run db:create-admin -- <email>');
    process.exit(1);
  }

  const pool = getMysqlPool();
  if (!pool) {
    console.error('MySQL is not configured (MYSQL_HOST / MYSQL_USER / MYSQL_DATABASE).');
    process.exit(1);
  }

  try {
    const [users] = await pool.query<mysql.RowDataPacket[]>('SELECT id FROM users WHERE email = ?', [email]);
    if (users.length === 0) {
      console.error(`No account found for ${email}. Register on the website first.`);
      process.exit(1);
    }
    const userId = String(users[0].id);

    await pool.query(
      "INSERT IGNORE INTO roles (name, description) VALUES ('admin', 'Full system administrator access')",
    );
    await pool.query(
      `INSERT IGNORE INTO user_roles (user_id, role_id)
       SELECT ?, id FROM roles WHERE name = 'admin' LIMIT 1`,
      [userId],
    );
    await pool.query('UPDATE users SET is_active = TRUE WHERE id = ?', [userId]);
    await pool.query(
      `INSERT INTO audit_logs (actor_user_id, action, target_type, target_id, metadata_json)
       VALUES (NULL, 'cli.admin.promote', 'user', ?, '{}')`,
      [userId],
    );
    console.log(`Granted admin role to ${email}. Sign out and back in to load the Admin Panel.`);
  } finally {
    await pool.end();
  }
}

void main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
