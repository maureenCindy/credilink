package com.credilink.config

import org.flywaydb.core.Flyway
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty
import org.springframework.boot.autoconfigure.flyway.FlywayMigrationStrategy
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import javax.sql.DataSource

/**
 * Configures a separate Flyway instance for IAM plugin migrations.
 *
 * RepayIntel migrations live at classpath:db/repayintel (configured via
 * spring.flyway.locations). IAM plugin v1.2.1 stores its migrations at
 * classpath:db/iam/migration. All IAM migrations are idempotent
 * (IF NOT EXISTS / ON CONFLICT DO NOTHING) so they safely coexist with
 * RepayIntel's pre-existing tenants/users tables.
 *
 * Ordering: RepayIntel runs first (creates domain tables), then IAM runs
 * second (creates IAM-specific tables, skips existing ones gracefully).
 */
@Configuration
@ConditionalOnProperty(prefix = "iam", name = ["enabled"], havingValue = "true")
class IamFlywayConfig {

    @Bean
    fun iamFlywayMigrationStrategy(dataSource: DataSource): FlywayMigrationStrategy {
        return FlywayMigrationStrategy { defaultFlyway ->
            // Step 1: Run RepayIntel migrations (creates tenants, users, domain tables)
            defaultFlyway.migrate()

            // Step 2: Run IAM migrations with separate history table.
            // v1.2.1 uses IF NOT EXISTS throughout, so CREATE TABLE tenants/users
            // are no-ops when those tables already exist from step 1.
            val iamFlyway = Flyway.configure()
                .dataSource(dataSource)
                .locations("classpath:db/iam/migration")
                .table("iam_flyway_schema_history")
                .baselineOnMigrate(true)
                .baselineVersion("0")
                .load()
            iamFlyway.migrate()
        }
    }
}
