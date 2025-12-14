import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

const db = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASS || '',
    database: process.env.DB_NAME || 'EcoTrack',
});

async function addClaimedColumn() {
    try {
        console.log('📋 Adding claimed column to goals table...');

        await db.query(`
      ALTER TABLE goals 
      ADD COLUMN IF NOT EXISTS claimed BOOLEAN DEFAULT FALSE
    `);

        console.log('✅ Claimed column added successfully!');
        process.exit(0);
    } catch (err) {
        console.error('❌ Error:', err);
        process.exit(1);
    }
}

addClaimedColumn();
