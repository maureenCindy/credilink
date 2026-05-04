-- Delete portfolio_document_templates rows for the three document types that the v1
-- documents-tab cleanup dropped. These types had UI surface + DB rows + merge-field
-- catalogs but no service ever generated them — `DocumentTemplateService.syncLoanAgreementState`
-- explicitly returned early for any non-LOAN_AGREEMENT type.
--
-- Tenants who toggled these to EXTERNAL/PLATFORM or uploaded a file would lose that config,
-- but since the rows weren't actually consumed by anything, "config" is purely vestigial here.
-- Logged via Postgres NOTICE so audit trails capture the row count before the delete.
DO $$
DECLARE
    affected_rows integer;
BEGIN
    DELETE FROM portfolio_document_templates
    WHERE document_type IN ('REPAYMENT_RECEIPT', 'LENDER_STATEMENT', 'LENDER_ONBOARDING_FORM');

    GET DIAGNOSTICS affected_rows = ROW_COUNT;
    RAISE NOTICE 'V43: removed % portfolio_document_templates rows for unused types', affected_rows;
END $$;
