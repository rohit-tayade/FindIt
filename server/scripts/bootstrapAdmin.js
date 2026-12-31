import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import readline from 'readline';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverEnvPath = path.resolve(__dirname, '../.env');
if (fs.existsSync(serverEnvPath)) {
  dotenv.config({ path: serverEnvPath });
} else {
  dotenv.config();
}

function parseCliArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--help' || token === '-h') {
      args.help = true;
      continue;
    }
    if (!token.startsWith('--')) continue;
    const eqIndex = token.indexOf('=');
    if (eqIndex !== -1) {
      args[token.slice(2, eqIndex)] = token.slice(eqIndex + 1);
    } else if (i + 1 < argv.length && !argv[i + 1].startsWith('--')) {
      args[token.slice(2)] = argv[i + 1];
      i += 1;
    }
  }
  return args;
}

function promptLine(rl, question) {
  return new Promise((resolve) => {
    rl.question(question, (answer) => resolve(answer.trim()));
  });
}

function promptPassword(question) {
  return new Promise((resolve) => {
    if (!process.stdin.isTTY) {
      const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
      rl.question(question, (answer) => {
        rl.close();
        resolve(answer);
      });
      return;
    }

    process.stdout.write(question);
    const stdin = process.stdin;
    const wasRaw = Boolean(stdin.isRaw);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');

    let value = '';
    const onData = (ch) => {
      if (ch === '\r' || ch === '\n' || ch === '\u0004') {
        stdin.setRawMode(wasRaw);
        stdin.pause();
        stdin.removeListener('data', onData);
        process.stdout.write('\n');
        resolve(value);
      } else if (ch === '\u0003') {
        stdin.setRawMode(wasRaw);
        stdin.pause();
        stdin.removeListener('data', onData);
        process.stdout.write('\n');
        process.exit(130);
      } else if (ch === '\u007f' || ch === '\b') {
        if (value.length > 0) {
          value = value.slice(0, -1);
          process.stdout.write('\b \b');
        }
      } else {
        value += ch;
        process.stdout.write('*');
      }
    };

    stdin.on('data', onData);
  });
}

function printUsage() {
  console.log(`
FindIt — One-Time Initial Administrator Bootstrap CLI

Usage:
  npm run bootstrap-admin
  node scripts/bootstrapAdmin.js --name "<Full Name>" --college-id "<ID>" --staff-id "<Staff ID>" --department "<Department>" --email "<Email>" --mobile "<Mobile>" --password "<Password>"

Notes:
  - Runs only once on a fresh setup when zero ADMIN accounts exist in PostgreSQL.
  - Creates/links the Firebase Auth account and inserts an ACTIVE ADMIN user in PostgreSQL.
  - Permanently locks initial bootstrap in PostgreSQL after first completion.
  - To grant Admin access to additional users later, use: npm run promote-admin -- <college_email>
`);
}

async function run() {
  const args = parseCliArgs(process.argv.slice(2));
  if (args.help) {
    printUsage();
    return;
  }

  const { default: pool, withTransaction } = await import('../config/db.js');
  const { getFirebaseAdminAuth } = await import('../config/firebaseAdmin.js');
  const { assertBootstrapAllowed, bootstrapInitialAdmin } = await import('../services/adminSetupService.js');

  try {
    // 1. Pre-flight check: verify Firebase Admin SDK and ensure no Admin exists yet
    const firebaseAuth = getFirebaseAdminAuth();
    await withTransaction(assertBootstrapAllowed);

    // 2. Collect operator-provided details (never hardcoded)
    let input = {
      full_name: args.name || '',
      college_id: args['college-id'] || '',
      enrollment_number: args['staff-id'] || args['enrollment-number'] || '',
      department: args.department || '',
      academic_year: args.designation || 'Administrator',
      college_email: args.email || '',
      mobile: args.mobile || '',
      password: args.password || '',
    };

    const needsPrompts =
      !input.full_name ||
      !input.college_id ||
      !input.enrollment_number ||
      !input.department ||
      !input.college_email ||
      !input.mobile;

    if (needsPrompts) {
      if (!process.stdin.isTTY) {
        throw new Error(
          'Missing required arguments for non-interactive run. Pass --name, --college-id, --staff-id, --department, --email, --mobile, and --password (min 8 chars).'
        );
      }

      console.log('\n=== FindIt One-Time Initial Administrator Setup ===');
      console.log('This script creates the first ACTIVE ADMIN user and permanently disables initial bootstrap.\n');

      const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
      try {
        if (!input.full_name) input.full_name = await promptLine(rl, 'Full Name: ');
        if (!input.college_id) input.college_id = await promptLine(rl, 'Admin College ID (e.g. ADMIN-001): ');
        if (!input.enrollment_number) {
          input.enrollment_number = await promptLine(rl, 'Admin Staff / Employee ID (e.g. EMP-ADMIN-001): ');
        }
        if (!input.department) input.department = await promptLine(rl, 'Department / Office (e.g. Campus Administration): ');
        if (!args.designation) {
          const desig = await promptLine(rl, 'Designation [Administrator]: ');
          if (desig) input.academic_year = desig;
        }
        if (!input.college_email) input.college_email = await promptLine(rl, 'Administrator Email: ');
        if (!input.mobile) input.mobile = await promptLine(rl, 'Mobile Number: ');
      } finally {
        rl.close();
      }
    }

    // Only prompt for password if the email is not already registered in Firebase Auth
    if (!input.password) {
      let existsInFirebase = false;
      try {
        await firebaseAuth.getUserByEmail(input.college_email.trim().toLowerCase());
        existsInFirebase = true;
      } catch (err) {
        if (err?.code !== 'auth/user-not-found') {
          throw err;
        }
      }

      if (!existsInFirebase) {
        if (!process.stdin.isTTY) {
          throw new Error(
            'Administrator --password (min 8 characters) is required when creating a new Firebase Auth account.'
          );
        }
        const pwd = await promptPassword('Firebase Password (min 8 characters): ');
        const confirmPwd = await promptPassword('Confirm Password: ');
        if (pwd !== confirmPwd) {
          throw new Error('Passwords do not match.');
        }
        input.password = pwd;
      }
    }

    // 3. Execute atomic PostgreSQL + Firebase bootstrap and permanent lock
    const result = await withTransaction((client) =>
      bootstrapInitialAdmin({ client, firebaseAuth, input })
    );

    console.log('\nInitial Administrator created successfully:');
    console.log({
      user_id: result.admin.user_id,
      full_name: result.admin.full_name,
      college_id: result.admin.college_id,
      college_email: result.admin.college_email,
      role: result.admin.role,
      account_status: result.admin.account_status,
      firebase_uid: result.admin.firebase_uid,
      firebase_user_created: result.firebaseCreated,
    });
    console.log(
      '\nInitial bootstrap is now PERMANENTLY DISABLED. Sign in through /admin/login to access the Admin Dashboard.'
    );
  } catch (error) {
    console.error('\nInitial Admin Bootstrap Failed:', error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

run();
