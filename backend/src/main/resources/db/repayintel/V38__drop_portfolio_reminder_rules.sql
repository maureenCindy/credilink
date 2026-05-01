-- V38: drop legacy portfolio_reminder_rules table.
--
-- Replaced by notification_subscriptions (V34) + dynamic recipient types (V37). The legacy
-- dispatch path in RuleBasedScheduler and its supporting Kotlin classes (ReminderRuleSeeder,
-- ReminderRuleService, ReminderRuleController, EventAlertService, AudienceResolver) are gone;
-- the table itself is no longer referenced.

DROP TABLE IF EXISTS portfolio_reminder_rules;
