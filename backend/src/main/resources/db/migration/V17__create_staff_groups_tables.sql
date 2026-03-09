CREATE TABLE staff_groups (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    name VARCHAR(100) NOT NULL,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
    UNIQUE(tenant_id, name)
);

CREATE TABLE staff_group_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id UUID NOT NULL REFERENCES staff_groups(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    joined_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
    UNIQUE(group_id, user_id)
);

CREATE INDEX idx_staff_groups_tenant ON staff_groups(tenant_id);
CREATE INDEX idx_staff_group_members_group ON staff_group_members(group_id);
CREATE INDEX idx_staff_group_members_user ON staff_group_members(user_id);

-- Add group assignment to loans
ALTER TABLE loans ADD COLUMN assigned_group_id UUID REFERENCES staff_groups(id);
-- Add group assignment to tasks
ALTER TABLE tasks ADD COLUMN assigned_group_id UUID REFERENCES staff_groups(id);
-- Add claimed_by to tasks for group task claiming
ALTER TABLE tasks ADD COLUMN claimed_by UUID REFERENCES users(id);
ALTER TABLE tasks ADD COLUMN claimed_at TIMESTAMP WITH TIME ZONE;
