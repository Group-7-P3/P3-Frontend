// scripts/reset-db.ts
import postgres from 'postgres';
import * as dotenv from 'dotenv';

dotenv.config();

const isDemo = process.env.DB_TARGET === 'demo';
const connectionString = isDemo ? process.env.DEMO_DATABASE_URL : process.env.DATABASE_URL;

if (!connectionString) {
	console.error(
		`❌ ${isDemo ? 'DEMO_DATABASE_URL' : 'DATABASE_URL'} is not set in environment variables.`
	);
	process.exit(1);
}

const sql = postgres(connectionString);
const preserveStaff = process.argv.includes('--preserve-staff');

async function reset() {
	if (!preserveStaff) {
		console.log('🗑️ Dropping public schema, including staff...');
		await sql`DROP SCHEMA public CASCADE;`;
		await sql`CREATE SCHEMA public;`;
	} else {
		console.log(`🗑️ Resetting ${isDemo ? 'DEMO' : 'LIVE'} app data while preserving staff...`);
		await sql`TRUNCATE TABLE "invoice", "log", "activity", "subscription_to_product", "subscription", "product", "user", "group", "product_type" RESTART IDENTITY CASCADE;`;
		await sql`ALTER TABLE "invoice" ALTER COLUMN "status" DROP DEFAULT;`;
	}
	console.log('✅ Database reset successfully!');
	await sql.end();
}

reset().catch((err) => {
	console.error('❌ Failed to reset database:', err);
	process.exit(1);
});
