import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

const db = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASS || '',
    database: process.env.DB_NAME || 'EcoTrack',
});

async function checkGoalsData() {
    try {
        console.log('🔍 Checking goals and activities data...\n');

        // Get all users
        const [users] = await db.query('SELECT id, name, email FROM users LIMIT 5');

        for (const user of users) {
            console.log(`\n👤 User: ${user.name} (ID: ${user.id})`);

            // Get total emissions
            const [[{ total }]] = await db.query(
                'SELECT COALESCE(SUM(carbon_emission), 0) AS total FROM activities WHERE user_id = ?',
                [user.id]
            );
            console.log(`   📊 Total Emissions: ${total}kg`);

            // Get goals
            const [goals] = await db.query(
                'SELECT id, title, target_value, progress, completed, claimed FROM goals WHERE user_id = ?',
                [user.id]
            );

            if (goals.length > 0) {
                console.log(`   🎯 Goals:`);
                goals.forEach(g => {
                    console.log(`      - "${g.title}"`);
                    console.log(`        Target: ${g.target_value}kg`);
                    console.log(`        Progress: ${g.progress}kg`);
                    console.log(`        Completed: ${g.completed} (${g.completed ? 'YES' : 'NO'})`);
                    console.log(`        Claimed: ${g.claimed || 0}`);
                    console.log(`        Status: ${total <= g.target_value ? '✅ Under target' : '❌ Exceeded target'}`);
                });
            } else {
                console.log(`   No goals found`);
            }
        }

        process.exit(0);
    } catch (err) {
        console.error('❌ Error:', err);
        process.exit(1);
    }
}

checkGoalsData();
