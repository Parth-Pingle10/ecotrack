
// server.js (Fixed with all endpoints)
import express from "express";
import cors from "cors";
import mysql from "mysql2/promise";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { Parser } from "json2csv";

dotenv.config();

const PORT = process.env.PORT || 4000;
const app = express();
app.use(cors());
app.use(express.json());

// ====== DB pool ======
// ====== DB pool ======
const db = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASS || "",
  database: process.env.DB_NAME || "EcoTrack",
  waitForConnections: true,
  connectionLimit: 10,
});

// Test DB connection
db.getConnection()
  .then((conn) => {
    console.log("✅ Database connected successfully");
    conn.release();
  })
  .catch((err) => {
    console.error("❌ Database connection failed:", err);
    process.exit(1);
  });


// ====== Gemini client ======
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "");
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-pro";

// ====== Helper: auth middleware ======
const auth = (req, res, next) => {
  const header = req.headers["authorization"] || req.headers["Authorization"];
  if (!header) return res.status(401).json({ message: "No token provided" });
  const parts = header.split(" ");
  if (parts.length !== 2) return res.status(401).json({ message: "Token malformed" });
  const token = parts[1];
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || "your-secret-key");
    req.user = { id: decoded.id };
    next();
  } catch (err) {
    return res.status(401).json({ message: "Invalid token" });
  }
};



// ====== USERS: register/login (with aliases) ======
const registerHandler = async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) return res.status(400).json({ message: "Missing fields" });

    const safeEmail = email.trim();
    const safePassword = password.trim();

    const [exists] = await db.query("SELECT id FROM users WHERE email = ?", [safeEmail]);
    if (exists.length) return res.status(400).json({ message: "Email already registered" });

    const hash = await bcrypt.hash(safePassword, 10);
    const [result] = await db.query(
      "INSERT INTO users (name, email, password, created_at) VALUES (?, ?, ?, NOW())",
      [name, safeEmail, hash]
    );
    res.status(201).json({ id: result.insertId, name, email: safeEmail });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

const loginHandler = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ message: "Missing fields" });

    const safeEmail = email.trim();
    const safePassword = password.trim();

    console.log(`🔑 Login attempt for: ${safeEmail}`);

    const [rows] = await db.query("SELECT * FROM users WHERE email = ?", [safeEmail]);
    if (!rows.length) {
      console.log("❌ User not found");
      return res.status(400).json({ message: "Invalid credentials" });
    }

    const user = rows[0];
    const match = await bcrypt.compare(safePassword, user.password);
    if (!match) {
      console.log("❌ Password mismatch");
      return res.status(400).json({ message: "Invalid credentials" });
    }

    console.log("✅ Login successful");
    const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET || "your-secret-key", { expiresIn: "7d" });
    res.json({ token, id: user.id, name: user.name, email: user.email });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

app.post("/api/users/register", registerHandler);
app.post("/api/signup", registerHandler);
app.post("/api/users/login", loginHandler);
app.post("/api/login", loginHandler);

// ====== ACTIVITIES CRUD ======
app.get("/api/activities", auth, async (req, res) => {
  try {
    const [rows] = await db.query("SELECT * FROM activities WHERE user_id = ? ORDER BY date DESC", [req.user.id]);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "DB error" });
  }
});

app.post("/api/activities", auth, async (req, res) => {
  try {
    console.log("📝 POST /api/activities body:", req.body);
    const { type, carbon_emission, emission, date, show_on_dashboard } = req.body;
    const finalEmission = carbon_emission || emission || 0;
    const dashboardFlag = show_on_dashboard ? 1 : 0;

    console.log(`Inserting activity: User ${req.user.id}, Type ${type}, Emission ${finalEmission}, Date ${date}, Dashboard ${dashboardFlag}`);

    const [result] = await db.query(
      "INSERT INTO activities (user_id, type, carbon_emission, date, show_on_dashboard) VALUES (?, ?, ?, ?, ?)",
      [req.user.id, type, finalEmission, date, dashboardFlag]
    );
    await updateGoalsAndRewards(req.user.id);
    res.json({ message: "Activity added", id: result.insertId });
  } catch (err) {
    console.error("❌ POST /api/activities error:", err);
    res.status(500).json({ message: "DB error" });
  }
});

// Alias endpoint for /api/activities/add
app.post("/api/activities/add", auth, async (req, res) => {
  try {
    console.log("📝 POST /api/activities/add body:", req.body);
    const { type, carbon_emission, emission, date, show_on_dashboard } = req.body;
    const finalEmission = carbon_emission || emission || 0;
    const dashboardFlag = show_on_dashboard ? 1 : 0;

    const [result] = await db.query(
      "INSERT INTO activities (user_id, type, carbon_emission, date, show_on_dashboard) VALUES (?, ?, ?, ?, ?)",
      [req.user.id, type, finalEmission, date, dashboardFlag]
    );
    await updateGoalsAndRewards(req.user.id);
    res.json({ message: "Activity added", id: result.insertId });
  } catch (err) {
    console.error("❌ POST /api/activities/add error:", err);
    res.status(500).json({ message: "DB error" });
  }
});

app.put("/api/activities/:id", auth, async (req, res) => {
  try {
    console.log(`📝 PUT /api/activities/${req.params.id} body:`, req.body);
    const { type, carbon_emission, date, show_on_dashboard } = req.body;

    // Build dynamic query based on provided fields
    let fields = [];
    let values = [];

    if (type !== undefined) { fields.push("type=?"); values.push(type); }
    if (carbon_emission !== undefined) { fields.push("carbon_emission=?"); values.push(carbon_emission); }
    if (date !== undefined) { fields.push("date=?"); values.push(date); }
    if (show_on_dashboard !== undefined) { fields.push("show_on_dashboard=?"); values.push(show_on_dashboard ? 1 : 0); }

    if (fields.length === 0) return res.json({ message: "Nothing to update" });

    values.push(req.params.id, req.user.id);

    const sql = `UPDATE activities SET ${fields.join(", ")} WHERE id=? AND user_id=?`;

    const [result] = await db.query(sql, values);

    console.log("Update result:", result);

    if (result.affectedRows === 0) {
      console.log("❌ No rows updated. ID might be wrong or user mismatch.");
      return res.status(404).json({ message: "Activity not found or not authorized" });
    }

    await updateGoalsAndRewards(req.user.id);
    res.json({ message: "Activity updated" });
  } catch (err) {
    console.error("❌ PUT /api/activities/:id error:", err);
    res.status(500).json({ message: "DB error" });
  }
});

app.delete("/api/activities/:id", auth, async (req, res) => {
  try {
    console.log(`🗑️ DELETE /api/activities/${req.params.id}`);
    await db.query("DELETE FROM activities WHERE id=? AND user_id=?", [req.params.id, req.user.id]);
    await updateGoalsAndRewards(req.user.id);
    res.json({ message: "Activity deleted" });
  } catch (err) {
    console.error("❌ DELETE /api/activities/:id error:", err);
    res.status(500).json({ message: "DB error" });
  }
});

// ====== RECENT & HISTORY endpoints ======
app.get("/api/activities/recent", auth, async (req, res) => {
  try {
    // Only show activities marked for dashboard, limit 3
    const [rows] = await db.query(
      "SELECT * FROM activities WHERE user_id = ? AND show_on_dashboard = 1 ORDER BY date DESC LIMIT 3",
      [req.user.id]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "DB error" });
  }
});

app.get("/api/activities/history/:range", auth, async (req, res) => {
  try {
    const { range } = req.params;
    let where = "";
    if (range === "day") where = "AND date >= NOW() - INTERVAL 1 DAY";
    if (range === "week") where = "AND date >= NOW() - INTERVAL 7 DAY";
    if (range === "month") where = "AND date >= NOW() - INTERVAL 30 DAY";

    const [rows] = await db.query(
      `SELECT * FROM activities WHERE user_id = ? ${where} ORDER BY date DESC`,
      [req.user.id]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "DB error" });
  }
});

// ====== STATS endpoint ======
app.get("/api/stats", auth, async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT COALESCE(SUM(carbon_emission),0) AS month_total
       FROM activities
       WHERE user_id = ? AND DATE_FORMAT(date, '%Y-%m') = DATE_FORMAT(NOW(), '%Y-%m')`,
      [req.user.id]
    );
    res.json({ month_total: rows[0].month_total });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "DB error" });
  }
});

// ====== GOALS endpoints ======
app.get("/api/goals", auth, async (req, res) => {
  try {
    const [rows] = await db.query("SELECT * FROM goals WHERE user_id = ?", [req.user.id]);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "DB error" });
  }
});

// (Auth middleware consolidated to 'auth' defined above)
app.post("/api/goals", auth, async (req, res) => {
  try {
    const { title, target_value, deadline } = req.body;
    const userId = req.user.id;

    // Sanitize data
    const safeTitle = title?.trim() || "Untitled Goal";
    const safeTarget = parseFloat(target_value) || 0;
    const safeDeadline = deadline && deadline !== "" ? new Date(deadline) : null;

    // Check current total emissions
    const [[{ total }]] = await db.query(
      "SELECT COALESCE(SUM(carbon_emission),0) AS total FROM activities WHERE user_id = ?",
      [userId]
    );

    // Prevent creating goal if target is already reached
    if (total >= safeTarget) {
      return res.status(400).json({
        error: `Cannot create goal. Your current emissions (${total.toFixed(1)}kg) already exceed the target (${safeTarget}kg). Please set a higher target.`
      });
    }

    const [result] = await db.query(
      "INSERT INTO goals (user_id, title, target_value, progress, completed, deadline) VALUES (?, ?, ?, ?, ?, ?)",
      [userId, safeTitle, safeTarget, 0, false, safeDeadline]
    );

    res.json({ message: "Goal added successfully", id: result.insertId });
  } catch (err) {
    console.error("❌ Goal creation failed:", err);
    res.status(500).json({ error: "Failed to add goal" });
  }
});

app.put("/api/goals/:id", auth, async (req, res) => {
  try {
    const { title, target_value } = req.body;
    const userId = req.user.id;
    const goalId = req.params.id;

    const safeTitle = title?.trim();
    const safeTarget = parseFloat(target_value);

    if (!safeTitle || isNaN(safeTarget)) {
      return res.status(400).json({ message: "Invalid input" });
    }

    const [result] = await db.query(
      "UPDATE goals SET title = ?, target_value = ? WHERE id = ? AND user_id = ?",
      [safeTitle, safeTarget, goalId, userId]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Goal not found or unauthorized" });
    }

    res.json({ message: "Goal updated successfully" });
  } catch (err) {
    console.error("❌ Goal update failed:", err);
    res.status(500).json({ error: "Failed to update goal" });
  }
});

app.get("/api/goals/progress", auth, async (req, res) => {
  try {
    const [totalRows] = await db.query(
      `SELECT COALESCE(SUM(carbon_emission),0) AS total FROM activities WHERE user_id = ?`,
      [req.user.id]
    );
    const total = totalRows[0].total || 0;
    const [goals] = await db.query("SELECT * FROM goals WHERE user_id = ?", [req.user.id]);

    // Use the completed value from database (set by trigger)
    // Don't recalculate to avoid conflicts with database trigger logic
    const progress = goals.map(g => ({
      id: g.id,
      title: g.title,
      target_value: g.target_value,
      progress: total,
      completed: g.completed, // Use DB value directly
      claimed: g.claimed || 0
    }));
    res.json({ total, goals: progress });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "DB error" });
  }
});

// ====== REWARDS & RECOMMENDATIONS ======
app.get("/api/rewards", auth, async (req, res) => {
  try {
    const [rows] = await db.query("SELECT * FROM rewards WHERE user_id = ?", [req.user.id]);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "DB error" });
  }
});

app.get("/api/recommendations", auth, async (req, res) => {
  try {
    // 1. Fetch last 4 activities
    const [activities] = await db.query(
      "SELECT type, carbon_emission, date FROM activities WHERE user_id = ? ORDER BY date DESC LIMIT 4",
      [req.user.id]
    );

    if (activities.length === 0) {
      return res.json([{ suggestion: "Start logging activities to get personalized eco-tips!" }]);
    }

    // 2. Check if we have a recent recommendation (from today)
    const [existingRecs] = await db.query(
      "SELECT * FROM recommendations WHERE user_id = ? AND DATE(created_at) = CURDATE() ORDER BY created_at DESC LIMIT 1",
      [req.user.id]
    );

    if (existingRecs.length > 0) {
      return res.json(existingRecs);
    }

    // 3. Generate new recommendation with Gemini AI
    const activitySummary = activities.map(a => `${a.type}: ${a.carbon_emission}kg CO₂`).join(", ");
    const prompt = `Based on these recent carbon footprint activities: ${activitySummary}. Give ONE specific, actionable, and encouraging tip to reduce emissions. Keep it under 25 words and make it personal.`;

    const model = genAI.getGenerativeModel({ model: process.env.GEMINI_MODEL || "gemini-pro" });
    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text().trim();

    // 4. Save to DB
    await db.query(
      "INSERT INTO recommendations (user_id, suggestion, created_at) VALUES (?, ?, NOW())",
      [req.user.id, text]
    );

    res.json([{ suggestion: text, created_at: new Date() }]);
  } catch (err) {
    console.error("AI Recommendation Error:", err);
    // Fallback if AI fails
    res.json([{ suggestion: "Try walking or biking for short trips to save carbon!" }]);
  }
});

// ====== MISSIONS endpoints ======
app.get("/api/missions", auth, async (req, res) => {
  try {
    const [missions] = await db.query(
      "SELECT * FROM missions WHERE user_id = ? ORDER BY completed ASC, created_at DESC",
      [req.user.id]
    );
    res.json(missions);
  } catch (err) {
    console.error("Missions fetch error:", err);
    res.status(500).json({ error: "Failed to fetch missions" });
  }
});

app.post("/api/missions", auth, async (req, res) => {
  try {
    const { title, description, reward_coins, target_value } = req.body;

    const [result] = await db.query(
      "INSERT INTO missions (user_id, title, description, reward_coins, target_value) VALUES (?, ?, ?, ?, ?)",
      [req.user.id, title, description || "", reward_coins || 50, target_value || 1]
    );

    res.json({ message: "Mission created", id: result.insertId });
  } catch (err) {
    console.error("Mission creation error:", err);
    res.status(500).json({ error: "Failed to create mission" });
  }
});

app.put("/api/missions/:id/complete", auth, async (req, res) => {
  try {
    const missionId = req.params.id;

    // Get mission details
    const [missions] = await db.query(
      "SELECT * FROM missions WHERE id = ? AND user_id = ?",
      [missionId, req.user.id]
    );

    if (missions.length === 0) {
      return res.status(404).json({ error: "Mission not found" });
    }

    const mission = missions[0];

    if (mission.completed) {
      return res.status(400).json({ error: "Mission already completed" });
    }

    // Mark as completed
    await db.query(
      "UPDATE missions SET completed = 1 WHERE id = ?",
      [missionId]
    );

    // Award coins as reward
    await db.query(
      "INSERT INTO rewards (user_id, title, points) VALUES (?, ?, ?)",
      [req.user.id, `🎯 ${mission.title}`, mission.reward_coins]
    );

    res.json({
      message: "Mission completed!",
      coins_earned: mission.reward_coins
    });
  } catch (err) {
    console.error("Mission completion error:", err);
    res.status(500).json({ error: "Failed to complete mission" });
  }
});

app.delete("/api/missions/:id", auth, async (req, res) => {
  try {
    await db.query(
      "DELETE FROM missions WHERE id = ? AND user_id = ?",
      [req.params.id, req.user.id]
    );
    res.json({ message: "Mission deleted" });
  } catch (err) {
    console.error("Mission deletion error:", err);
    res.status(500).json({ error: "Failed to delete mission" });
  }
});

// ====== USER COINS endpoint ======
app.get("/api/users/coins", auth, async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT COALESCE(SUM(points), 0) AS total_coins FROM rewards WHERE user_id = ?",
      [req.user.id]
    );
    res.json({ coins: rows[0].total_coins });
  } catch (err) {
    console.error("Coins fetch error:", err);
    res.status(500).json({ error: "Failed to fetch coins" });
  }
});

// ====== AI CHATBOT ======
app.post("/api/chat", auth, async (req, res) => {
  try {
    const { message, conversationHistory } = req.body;

    if (!message || !message.trim()) {
      return res.status(400).json({ error: "Message is required" });
    }

    // Build context for AI - general eco-friendly assistant
    const context = `
You are EcoBot, a friendly and knowledgeable carbon footprint and sustainability assistant. 

Your role is to:
- Help users understand carbon emissions and climate change
- Provide practical tips for reducing carbon footprint
- Answer questions about sustainable living
- Offer encouragement and positive reinforcement
- Explain environmental concepts in simple terms
- Suggest eco-friendly alternatives for daily activities

Be conversational, helpful, and encouraging. Keep responses concise (under 150 words).
If asked about specific calculations, provide estimates and explain the reasoning.
`;

    // Build conversation for Gemini
    const conversationText = conversationHistory && conversationHistory.length > 0
      ? conversationHistory.map((msg) => `${msg.sender === 'user' ? 'User' : 'EcoBot'}: ${msg.message}`).join("\n")
      : "";

    const fullPrompt = `${context}\n\nConversation so far:\n${conversationText}\n\nUser: ${message}\nEcoBot:`;

    // Call Gemini AI
    const model = genAI.getGenerativeModel({ model: process.env.GEMINI_MODEL || "gemini-pro" });
    const result = await model.generateContent(fullPrompt);
    const response = await result.response;
    const botReply = response.text().trim();

    res.json({
      message: botReply,
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    console.error("Chatbot error:", err);
    res.json({
      message: "I'm having trouble right now. Try asking about ways to reduce your carbon footprint, sustainable living tips, or environmental questions!",
      timestamp: new Date().toISOString()
    });
  }
});


// DELETE a goal by ID (protected)
app.delete("/api/goals/:id", auth, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id; // this will now be available

    const [result] = await db.execute(
      "DELETE FROM goals WHERE id = ? AND user_id = ?",
      [id, userId]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Goal not found" });
    }

    res.json({ message: "Goal deleted successfully" });
  } catch (err) {
    console.error("Error deleting goal:", err);
    res.status(500).json({ error: "Failed to delete goal" });
  }
});

// CLAIM a goal (mark as claimed and award coins)
app.post("/api/goals/:id/claim", auth, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    // Get goal details
    const [goals] = await db.execute(
      "SELECT * FROM goals WHERE id = ? AND user_id = ?",
      [id, userId]
    );

    if (goals.length === 0) {
      return res.status(404).json({ error: "Goal not found" });
    }

    const goal = goals[0];

    // Check if goal is completed
    if (!goal.completed) {
      return res.status(400).json({ error: "Goal not completed yet" });
    }

    // Check if already claimed
    if (goal.claimed) {
      return res.status(400).json({ error: "Goal already claimed" });
    }

    // Mark as claimed
    await db.execute(
      "UPDATE goals SET claimed = 1 WHERE id = ?",
      [id]
    );

    // Add 100 coins to rewards
    await db.execute(
      "INSERT INTO rewards (user_id, title, points) VALUES (?, ?, ?)",
      [userId, `🎯 ${goal.title}`, 100]
    );

    res.json({ message: "Goal claimed successfully", coins_earned: 100 });
  } catch (err) {
    console.error("Error claiming goal:", err);
    res.status(500).json({ error: "Failed to claim goal" });
  }
});

// CLAIM a goal (mark as claimed and award coins)
app.post("/api/goals/:id/claim", auth, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    // Get goal details
    const [goals] = await db.execute(
      "SELECT * FROM goals WHERE id = ? AND user_id = ?",
      [id, userId]
    );

    if (goals.length === 0) {
      return res.status(404).json({ error: "Goal not found" });
    }

    const goal = goals[0];

    // Check if goal is completed
    if (!goal.completed) {
      return res.status(400).json({ error: "Goal not completed yet" });
    }

    // Check if already claimed (if column exists)
    if (goal.claimed) {
      return res.status(400).json({ error: "Goal already claimed" });
    }

    // Mark as claimed (if column exists, otherwise skip)
    try {
      await db.execute(
        "UPDATE goals SET claimed = 1 WHERE id = ?",
        [id]
      );
    } catch (err) {
      console.log("Claimed column doesn't exist yet, skipping...");
    }

    // Add 100 coins to rewards
    await db.execute(
      "INSERT INTO rewards (user_id, title, points) VALUES (?, ?, ?)",
      [userId, `🎯 ${goal.title}`, 100]
    );

    res.json({ message: "Goal claimed successfully", coins_earned: 100 });
  } catch (err) {
    console.error("Error claiming goal:", err);
    res.status(500).json({ error: "Failed to claim goal" });
  }
});

app.get("/api/activities/download", auth, async (req, res) => {
  try {
    const userId = req.user.id;
    console.log("📊 Download request for user:", userId);

    const [rows] = await db.execute(
      "SELECT id, type, carbon_emission, date FROM activities WHERE user_id = ? ORDER BY date DESC",
      [userId]
    );

    console.log("✅ Activities found:", rows.length);

    if (!rows || rows.length === 0) {
      return res.status(200).send("No data to export");
    }

    const parser = new Parser({
      fields: ["id", "type", "carbon_emission", "date"],
    });
    const csv = parser.parse(rows);

    res.setHeader("Content-Type", "text/csv");
    res.setHeader(
      "Content-Disposition",
      "attachment; filename=activities.csv"
    );
    res.status(200).send(csv);
  } catch (err) {
    console.error("❌ CSV Download Error:", err);
    res.status(500).json({ error: "Failed to generate CSV" });
  }
});


// ====== Helper: updateGoalsAndRewards ======
async function updateGoalsAndRewards(user_id) {
  try {
    const [[{ total }]] = await db.query(
      "SELECT COALESCE(SUM(carbon_emission),0) AS total FROM activities WHERE user_id = ?",
      [user_id]
    );

    // Update Goals
    const [goals] = await db.query("SELECT * FROM goals WHERE user_id = ?", [user_id]);
    for (const g of goals) {
      const completed = total <= g.target_value;
      await db.query("UPDATE goals SET progress = ?, completed = ? WHERE id = ?", [total, completed ? 1 : 0, g.id]);

      if (completed) {
        const [existing] = await db.query("SELECT id FROM rewards WHERE user_id = ? AND title = ?", [user_id, `🎯 ${g.title}`]);
        if (!existing.length) {
          await db.query("INSERT INTO rewards (user_id, title, points) VALUES (?, ?, ?)", [user_id, `🎯 ${g.title}`, 100]);
        }
      }
    }

    // Update Missions (auto-complete based on emissions)
    const [missions] = await db.query("SELECT * FROM missions WHERE user_id = ? AND completed = 0", [user_id]);
    for (const m of missions) {
      // Mission completes when total emissions reach target_value
      if (total >= m.target_value) {
        await db.query(
          "UPDATE missions SET current_progress = ?, completed = 1 WHERE id = ?",
          [total, m.id]
        );
      } else {
        // Update progress
        await db.query(
          "UPDATE missions SET current_progress = ? WHERE id = ?",
          [total, m.id]
        );
      }
    }

    // Add first activity reward
    const [activityCount] = await db.query("SELECT COUNT(*) as count FROM activities WHERE user_id = ?", [user_id]);
    if (activityCount[0].count === 1) {
      const [existing] = await db.query("SELECT id FROM rewards WHERE user_id = ? AND title LIKE '%First Step%'", [user_id]);
      if (!existing.length) {
        await db.query("INSERT INTO rewards (user_id, title, points) VALUES (?, ?, ?)", [user_id, "🌱 First Step - Logged your first activity!", 50]);
      }
    }
  } catch (err) {
    console.error("updateGoalsAndRewards error", err);
  }
}

// ====== CLAIM A REWARD ======
// (Duplicate claim route removed)

// ====== REDEEM POINTS ======
app.post("/api/rewards/redeem", auth, async (req, res) => {
  try {
    const { points } = req.body;
    const redeemPoints = parseInt(points) || 0;

    if (redeemPoints <= 0) {
      return res.status(400).json({ error: "Invalid points" });
    }

    // Calculate total points
    const [[{ totalPoints }]] = await db.query(
      "SELECT COALESCE(SUM(points), 0) AS totalPoints FROM rewards WHERE user_id = ?",
      [req.user.id]
    );

    if (redeemPoints > totalPoints) {
      return res.status(400).json({ error: "Not enough points" });
    }

    // Add redemption entry (optional log)
    await db.query(
      "INSERT INTO rewards (user_id, title, points) VALUES (?, ?, ?)",
      [req.user.id, `💸 Redeemed ${redeemPoints} points`, -redeemPoints]
    );

    res.json({ message: `Redeemed ${redeemPoints} points successfully!` });
  } catch (err) {
    console.error("❌ Redeem error:", err);
    res.status(500).json({ error: "Failed to redeem points" });
  }
});

app.post("/api/rewards/claim/:id", auth, async (req, res) => {
  const rewardId = req.params.id;
  const userId = req.user.id;

  try {
    const [rewardRows] = await db.query(
      "SELECT * FROM rewards WHERE id = ? AND user_id = ?",
      [rewardId, userId]
    );

    if (!rewardRows.length)
      return res.status(404).json({ error: "Reward not found" });

    const reward = rewardRows[0];

    if (reward.claimed)
      return res.status(400).json({ error: "Reward already claimed" });

    // Mark reward as claimed
    await db.query("UPDATE rewards SET claimed = 1 WHERE id = ?", [rewardId]);

    // Add coins to user's wallet
    const [existing] = await db.query(
      "SELECT coins FROM users WHERE id = ?",
      [userId]
    );

    const currentCoins = existing[0]?.coins || 0;
    const newTotal = currentCoins + reward.points;

    await db.query("UPDATE users SET coins = ? WHERE id = ?", [
      newTotal,
      userId,
    ]);

    res.json({
      message: `🎉 Reward claimed successfully! +${reward.points} coins added`,
      newTotal,
    });
  } catch (err) {
    console.error("Error claiming reward:", err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

app.get("/api/rewards", auth, async (req, res) => {
  try {
    const [rewards] = await db.query(
      "SELECT * FROM rewards WHERE user_id = ? ORDER BY id ASC",
      [req.user.id]
    );

    // Send empty array if none — frontend has dummy fallback
    res.json(rewards.length ? rewards : []);
  } catch (err) {
    console.error("Error fetching rewards:", err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

app.get("/api/rewards/coins", auth, async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT COALESCE(SUM(points), 0) AS coins FROM rewards WHERE user_id = ? AND claimed = 1",
      [req.user.id]
    );
    res.json({ coins: rows[0].coins });
  } catch (err) {
    console.error("Error fetching user coins:", err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});


// (Duplicate claim route removed)

// (Duplicate delete activity route removed)

// ====== Start server ======
app.listen(PORT, () => {
  console.log(` Server running on http://localhost:${PORT}`);
});

