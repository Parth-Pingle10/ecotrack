nimport mysql from "mysql2/promise";
import dotenv from "dotenv";

dotenv.config();

const dbConfig = {
    host: process.env.DB_HOST || "localhost",
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASS || "",
    database: process.env.DB_NAME || "EcoTrack",
};

async function migrate() {
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        console.log("✅ Connected to database");

        // Check if column exists
        const [columns] = await connection.query(
            "SHOW COLUMNS FROM activities LIKE 'show_on_dashboard'"
        );

        if (columns.length === 0) {
            console.log("⚠️ Column 'show_on_dashboard' does not exist. Adding it...");
            await connection.query(
                "ALTER TABLE activities ADD COLUMN show_on_dashboard BOOLEAN DEFAULT FALSE"
            );
            console.log("✅ Column added successfully.");
        } else {
            console.log("ℹ️ Column 'show_on_dashboard' already exists.");
        }

        process.exit(0);
    } catch (err) {
        console.error("❌ Migration failed:", err);
        process.exit(1);
    }
}

migrate();
