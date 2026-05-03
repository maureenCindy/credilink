-- Allow tasks to be assigned to a group without an individual assignee
ALTER TABLE tasks ALTER COLUMN assigned_to DROP NOT NULL;
