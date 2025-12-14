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

        // Check if column exists
        const [columns] = await db.query(`
      SELECT COLUMN_NAME 
      FROM INFORMATION_SCHEMA.COLUMNS 
      WHERE TABLE_SCHEMA = 'EcoTrack' 
        AND TABLE_NAME = 'goals' 
        AND COLUMN_NAME = 'claimed'
    `);

        if (columns.length > 0) {
            console.log('✅ Column already exists!');
        } else {
            await db.query(`
        ALTER TABLE goals 
        ADD COLUMN claimed BOOLEAN DEFAULT FALSE
      `);
            console.log('✅ Claimed column added successfully!');
        }

        process.exit(0);
    } catch (err) {
        console.error('❌ Error:', err.message);
        process.exit(1);
    }
}

addClaimedColumn();
