import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

const db = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASS || '',
    database: process.env.DB_NAME || 'EcoTrack',
});

async function createMissionsTable() {
    try {
        console.log('📋 Creating missions table...');

        await db.query(`
      CREATE TABLE IF NOT EXISTS missions (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        title VARCHAR(255) NOT NULL,
        description TEXT,
        reward_coins INT DEFAULT 50,
        target_value INT DEFAULT 1,
        current_progress INT DEFAULT 0,
        completed BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `);

        console.log('✅ Missions table created successfully!');
        process.exit(0);
    } catch (err) {
        console.error('❌ Error creating missions table:', err);
        process.exit(1);
    }
}

createMissionsTable();
