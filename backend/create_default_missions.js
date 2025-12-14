import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

const db = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASS || '',
    database: process.env.DB_NAME || 'EcoTrack',
});

async function createDefaultMissions() {
    try {
        console.log('🎯 Creating default missions for all users...');

        // Get all users
        const [users] = await db.query('SELECT id FROM users');

        const defaultMissions = [
            {
                title: 'Carbon Beginner',
                description: 'Log 50kg of carbon emissions',
                reward_coins: 100,
                target_value: 50
            },
            {
                title: 'Eco Warrior',
                description: 'Log 100kg of carbon emissions',
                reward_coins: 200,
                target_value: 100
            },
            {
                title: 'Climate Champion',
                description: 'Log 200kg of carbon emissions',
                reward_coins: 500,
                target_value: 200
            }
        ];

        for (const user of users) {
            for (const mission of defaultMissions) {
                // Check if mission already exists
                const [existing] = await db.query(
                    'SELECT id FROM missions WHERE user_id = ? AND title = ?',
                    [user.id, mission.title]
                );

                if (existing.length === 0) {
                    await db.query(
                        'INSERT INTO missions (user_id, title, description, reward_coins, target_value) VALUES (?, ?, ?, ?, ?)',
                        [user.id, mission.title, mission.description, mission.reward_coins, mission.target_value]
                    );
                    console.log(`  ✅ Added "${mission.title}" for user ${user.id}`);
                }
            }
        }

        console.log('✅ Default missions created successfully!');
        process.exit(0);
    } catch (err) {
        console.error('❌ Error creating default missions:', err);
        process.exit(1);
    }
}

createDefaultMissions();
