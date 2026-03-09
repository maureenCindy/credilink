export interface ExchangeRate {
  id: string
  fromCurrency: string
  toCurrency: string
  rate: string
  source?: string
  effectiveDate: string
  createdAt: string
}

export interface CreateExchangeRateRequest {
  fromCurrency: string
  toCurrency: string
  rate: number
  source?: string
  effectiveDate: string
}

export interface CurrencyLimits {
  maxCurrencies: number
  currentCurrencies: string[]
  canAddMore: boolean
}
