-- Unscheduled work remains undated until a planner chooses a real start.
ALTER TABLE tasks ADD COLUMN start_on TEXT;
