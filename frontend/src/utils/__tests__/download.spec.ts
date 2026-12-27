import { describe, expect, it } from 'vitest'

import { getFilename } from '../download'

describe('getFilename', () => {
  it('优先使用 RFC 5987 的 filename*', () => {
    const header = 'attachment; filename="report.pdf"; filename*=UTF-8\'\'%E6%8A%A5%E8%A1%A8.xlsx'

    expect(getFilename(header, '/api/export')).toBe('报表.xlsx')
  })

  it('其次使用 filename，带不带引号都可以', () => {
    expect(getFilename('attachment; filename="report.pdf"', '/api/export')).toBe('report.pdf')
    expect(getFilename('attachment; filename=report.pdf', '/api/export')).toBe('report.pdf')
  })

  it('响应头缺失或不是字符串时，取地址的最后一段', () => {
    expect(getFilename(undefined, '/api/export/report.zip')).toBe('report.zip')
    expect(getFilename(null, '/api/export/report.zip')).toBe('report.zip')
    expect(getFilename(['a'], '/api/export/report.zip')).toBe('report.zip')
  })

  it('都没有时使用兜底文件名', () => {
    expect(getFilename(undefined, '/api/')).toBe('download')
  })
})
