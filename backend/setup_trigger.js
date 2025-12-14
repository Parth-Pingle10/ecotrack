import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

const db = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASS || '',
    database: process.env.DB_NAME || 'EcoTrack',
});

async function createTrigger() {
    try {
        console.log('📋 Creating database trigger...');

        // Drop existing trigger if exists
        try {
            await db.query('DROP TRIGGER IF EXISTS prevent_already_reached_goals');
        } catch (err) {
            // Ignore if doesn't exist
        }

        // Create trigger
        const triggerSQL = `
      CREATE TRIGGER prevent_already_reached_goals
      BEFORE INSERT ON goals
      FOR EACH ROW
      BEGIN
          DECLARE current_emissions DECIMAL(10,2);
          
          SELECT COALESCE(SUM(carbon_emission), 0) INTO current_emissions
          FROM activities
          WHERE user_id = NEW.user_id;
          
          IF current_emissions >= NEW.target_value THEN
              SIGNAL SQLSTATE '45000'
              SET MESSAGE_TEXT = 'Cannot create goal: Current emissions already exceed target value';
          END IF;
      END
    `;

        await db.query(triggerSQL);

        console.log('✅ Trigger created successfully!');
        console.log('   Name: prevent_already_reached_goals');
        console.log('   Action: Prevents creating goals with targets already exceeded');
        process.exit(0);
    } catch (err) {
        console.error('❌ Error:', err.message);
        process.exit(1);
    }
}

createTrigger();
