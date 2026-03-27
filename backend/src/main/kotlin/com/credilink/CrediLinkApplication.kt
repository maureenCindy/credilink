package com.credilink

import org.springframework.boot.autoconfigure.SpringBootApplication
import org.springframework.boot.autoconfigure.domain.EntityScan
import org.springframework.boot.context.properties.ConfigurationPropertiesScan
import org.springframework.boot.runApplication
import org.springframework.data.jpa.repository.config.EnableJpaRepositories
import org.springframework.scheduling.annotation.EnableScheduling

@SpringBootApplication
@EnableScheduling
@ConfigurationPropertiesScan
@EntityScan(basePackages = ["com.credilink.entity", "dev.mpofusindie.iam.model"])
@EnableJpaRepositories(basePackages = ["com.credilink.repository", "dev.mpofusindie.iam.repository"])
class RepayIntelApplication

fun main(args: Array<String>) {
    runApplication<RepayIntelApplication>(*args)
}
