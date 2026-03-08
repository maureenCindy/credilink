export interface ApiResponse<T> {
  data: T
  message: string
  status: number
  errors?: Record<string, string[]>
}

export interface PaginatedResponse<T> {
  data: T[]
  message: string
  status: number
  pagination: {
    page: number
    size: number
    totalElements: number
    totalPages: number
    isFirst: boolean
    isLast: boolean
  }
}

export interface PaginationParams {
  page?: number
  size?: number
  sort?: string
}
