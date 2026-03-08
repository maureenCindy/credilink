INSERT INTO subscription_plans (tier, max_investors, max_loans, max_users, features, monthly_price) VALUES
('STARTER', 5, 10, 2, '["email_notifications","basic_reports"]', 0.00),
('PROFESSIONAL', 25, 999999, 5, '["email_notifications","sms_notifications","pdf_reports","excel_reports","multi_currency_3","admin_2fa"]', 49.00),
('ENTERPRISE', 999999, 999999, 999999, '["email_notifications","sms_notifications","pdf_reports","excel_reports","multi_currency_unlimited","all_2fa","api_access","priority_support"]', 149.00);
