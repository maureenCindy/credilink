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
 * Problem: Both RepayIntel (V1–V50) and the IAM plugin (V1–V22) place
 * migrations at classpath:db/migration with overlapping version numbers.
 * Spring Boot's default Flyway would see both and fail on checksum mismatches.
 *
 * Solution: RepayIntel migrations live at classpath:db/repayintel (configured
 * via spring.flyway.locations). This bean creates a second Flyway instance
 * that reads IAM migrations from classpath:db/migration (inside the IAM JAR)
 * and tracks them in a separate history table (iam_flyway_schema_history).
 *
 * This runs before Spring's default Flyway via FlywayMigrationStrategy,
 * ensuring IAM tables exist before RepayIntel migrations that might reference them.
 */
@Configuration
@ConditionalOnProperty(prefix = "iam", name = ["enabled"], havingValue = "true")
class IamFlywayConfig {

    @Bean
    fun iamFlywayMigrationStrategy(dataSource: DataSource): FlywayMigrationStrategy {
        return FlywayMigrationStrategy { defaultFlyway ->
            // Step 1: Run IAM migrations with separate history table
            val iamFlyway = Flyway.configure()
                .dataSource(dataSource)
                .locations("classpath:db/migration")
                .table("iam_flyway_schema_history")
                .baselineOnMigrate(false)
                .load()
            iamFlyway.migrate()

            // Step 2: Run RepayIntel migrations (default Flyway)
            defaultFlyway.migrate()
        }
    }
}
