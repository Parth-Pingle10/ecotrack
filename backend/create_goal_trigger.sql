-- Create trigger to prevent creating goals with already-reached targets
DELIMITER $$

DROP TRIGGER IF EXISTS prevent_already_reached_goals$$

CREATE TRIGGER prevent_already_reached_goals
BEFORE INSERT ON goals
FOR EACH ROW
BEGIN
    DECLARE current_emissions DECIMAL(10,2);
    
    -- Get user's current total emissions
    SELECT COALESCE(SUM(carbon_emission), 0) INTO current_emissions
    FROM activities
    WHERE user_id = NEW.user_id;
    
    -- Check if target is already reached
    IF current_emissions >= NEW.target_value THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Cannot create goal: Current emissions already exceed target value';
    END IF;
END$$

DELIMITER ;
