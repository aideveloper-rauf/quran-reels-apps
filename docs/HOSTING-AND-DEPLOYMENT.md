# Hosting, Deployment & Backup Runbook

## 1. Stage A / B Deployment Checklist
1. **Frontend (`apps/web`):** Build with `npm --workspace=@quran-reels/web run build` and deploy `apps/web/dist/` to cPanel `public_html/` or static CDN.
2. **API (`apps/api`):** Build with `npm run build` and run `node apps/api/dist/server.js` via cPanel Node.js Application Manager (if supported) or a small Node PaaS.
3. **Database (MySQL 8.x):**
   - Run `npm --workspace=@quran-reels/api run db:migrate`
   - Run `npm --workspace=@quran-reels/api run db:seed` (for initial roles, 114 Surahs, and templates; replace dev-sample Quran edition with full verified edition before public launch).
4. **Object Storage (Cloudflare R2):** Configure private bucket (`uploads/`, `renders/`), CORS for web origin, and set `R2_*` env vars on API & Render Worker.
5. **Workers (Separate VPS / Worker Host):**
   - Python Alignment Worker: `python workers/alignment-worker/server.py`
   - FFmpeg Render Worker: `npx tsx workers/render-worker/src/worker.ts` (requires `ffmpeg` + Arabic font such as `Amiri` installed).
6. **Cron Cleanup (Hourly):**
   - `npx tsx infrastructure/cron/cleanup-expired.ts`

## 2. MySQL Backup & Restore Test Procedure
```bash
# Backup (UTC, single-transaction for InnoDB consistency)
mysqldump --single-transaction --routines --triggers -u root -p quran_reels > backup_quran_reels.sql

# Restore verification into a test database
mysql -u root -p -e "CREATE DATABASE IF NOT EXISTS quran_reels_restore_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
mysql -u root -p quran_reels_restore_test < backup_quran_reels.sql
```
