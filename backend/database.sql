CREATE DATABASE IF NOT EXISTS carbon_tracker;
USE carbon_tracker;

CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    coins INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS activities (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    type VARCHAR(100) NOT NULL,
    carbon_emission DECIMAL(10,2) NOT NULL,
    date DATE NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS goals (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    title VARCHAR(150) NOT NULL,
    target_value DECIMAL(10,2) NOT NULL,
    progress DECIMAL(10,2) DEFAULT 0,
    completed BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS rewards (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    title VARCHAR(150) NOT NULL,
    points INT DEFAULT 0,
    claimed BOOLEAN DEFAULT 0,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS recommendations (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    suggestion TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS goals_backup (
    id INT AUTO_INCREMENT PRIMARY KEY,
    original_id INT,
    user_id INT,
    title VARCHAR(255),
    created_at DATETIME,
    deleted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS activities_backup (
    id INT AUTO_INCREMENT PRIMARY KEY,
    original_id INT,
    user_id INT,
    type VARCHAR(255),
    carbon_emission DECIMAL(10,2),
    date DATE,
    deleted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS login_history (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    login_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    ip_address VARCHAR(50),
    success BOOLEAN,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE OR REPLACE VIEW user_summary AS
SELECT 
    u.id AS user_id,
    u.name,
    COALESCE(SUM(a.carbon_emission), 0) AS total_emission,
    COALESCE(SUM(r.points), 0) AS total_points,
    u.coins
FROM users u
LEFT JOIN activities a ON a.user_id = u.id
LEFT JOIN rewards r ON r.user_id = u.id AND r.claimed = 1
GROUP BY u.id;

CREATE OR REPLACE VIEW goal_progress_view AS
SELECT 
    g.id AS goal_id,
    g.user_id,
    g.title,
    g.target_value,
    g.progress,
    g.completed,
    COALESCE(SUM(a.carbon_emission), 0) AS current_emission
FROM goals g
LEFT JOIN activities a ON a.user_id = g.user_id
GROUP BY g.id;

CREATE OR REPLACE VIEW emission_summary AS
SELECT
    a.id AS activity_id,
    a.user_id,
    a.type AS activity_type,
    a.carbon_emission,
    a.date
FROM activities a;

DELIMITER //

CREATE TRIGGER after_activity_insert
AFTER INSERT ON activities
FOR EACH ROW
BEGIN
    DECLARE total_emission DECIMAL(10,2);

    SELECT COALESCE(SUM(carbon_emission), 0)
    INTO total_emission
    FROM activities
    WHERE user_id = NEW.user_id;

    IF (SELECT COUNT(*) FROM activities WHERE user_id = NEW.user_id) = 1 THEN
        INSERT INTO rewards (user_id, title, points)
        VALUES (NEW.user_id, 'First Step - Logged your first activity!', 50);
    END IF;

    UPDATE goals 
    SET completed = 1
    WHERE user_id = NEW.user_id
      AND completed = 0
      AND total_emission <= target_value;
      
    IF ROW_COUNT() > 0 THEN
        INSERT INTO rewards (user_id, title, points)
        VALUES (NEW.user_id, 'Goal Achieved!', 100);
    END IF;
END;
//

CREATE TRIGGER after_goal_delete
AFTER DELETE ON goals
FOR EACH ROW
BEGIN
  INSERT INTO goals_backup (
    original_id, user_id, title, created_at, deleted_at
  )
  VALUES (
    OLD.id, OLD.user_id, OLD.title, NOW(), NOW()
  );
END;
//

CREATE TRIGGER after_activity_delete
AFTER DELETE ON activities
FOR EACH ROW
BEGIN
  INSERT INTO activities_backup (
    original_id, user_id, type, carbon_emission, date
  )
  VALUES (
    OLD.id, OLD.user_id, OLD.type, OLD.carbon_emission, OLD.date
  );
END;
//

CREATE TRIGGER after_user_login
AFTER INSERT ON login_history
FOR EACH ROW
BEGIN
    IF (
        SELECT COUNT(*) FROM login_history 
        WHERE user_id = NEW.user_id
    ) = 1 THEN
        INSERT INTO rewards (user_id, title, points)
        VALUES (NEW.user_id, 'First Login Reward', 20);
    END IF;

    IF NEW.success = 1 THEN
        UPDATE users 
        SET coins = coins + 1 
        WHERE id = NEW.user_id;
    END IF;
END;
//

DELIMITER ;
