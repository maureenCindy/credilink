package com.credilink.exception

class TwoFactorRequiredException(message: String = "Two-factor authentication required") : RuntimeException(message)
