import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverEnvPath = path.resolve(__dirname, '../.env');
if (fs.existsSync(serverEnvPath)) {
  dotenv.config({ path: serverEnvPath });
} else {
  dotenv.config();
}

// Usage: node scripts/promoteAdmin.js <college_email>
const emailArg = process.argv[2]?.trim().toLowerCase();

if (!emailArg) {
  console.error('Usage: node scripts/promoteAdmin.js <college_email>');
  process.exit(1);
}

const { default: pool, withTransaction } = await import('../config/db.js');
const { promoteExistingAdmin } = await import('../services/adminSetupService.js');

try {
  const updated = await withTransaction((client) =>
    promoteExistingAdmin({ client, collegeEmail: emailArg })
  );

  console.log('Administrator role assigned successfully:', updated);
} catch (error) {
  console.error('Failed to assign admin role:', error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
