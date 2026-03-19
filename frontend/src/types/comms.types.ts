export interface EmailConfig {
  id: string
  provider: string
  smtpHost: string | null
  smtpPort: number | null
  smtpUsername: string | null
  fromAddress: string | null
  fromName: string | null
  resendFromAddress: string | null
  resendFromName: string | null
  enabled: boolean
  verified: boolean
  createdAt: string | null
  updatedAt: string | null
}

export interface SmsConfig {
  id: string
  webhookUrl: string | null
  httpMethod: string
  headers: string | null
  bodyTemplate: string | null
  fromName: string | null
  enabled: boolean
  verified: boolean
  createdAt: string | null
  updatedAt: string | null
}

export interface SaveEmailConfigRequest {
  provider?: string
  smtpHost?: string
  smtpPort?: number
  smtpUsername?: string
  smtpPassword?: string
  resendApiKey?: string
  resendFromAddress?: string
  resendFromName?: string
  fromAddress?: string
  fromName?: string
  enabled?: boolean
}

export interface SaveSmsConfigRequest {
  webhookUrl: string
  httpMethod?: string
  headers?: string
  bodyTemplate?: string
  fromName?: string
  enabled?: boolean
}
