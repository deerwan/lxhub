/**
 * 后端统一响应结构。字段名和你的后端不一致时，改这里以及 utils/request.ts 里的拆包逻辑。
 */
export interface ApiResponse<T = unknown> {
  code: number
  message: string
  data: T
}

/** 分页查询参数，页码从 1 开始 */
export interface PageQuery {
  page: number
  pageSize: number
}

/** 分页结果 */
export interface PageResult<T> {
  list: T[]
  total: number
}
