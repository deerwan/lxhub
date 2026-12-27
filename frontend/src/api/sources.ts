import { request } from './request'
import type { Source, SourcesResp } from '@/types'

const rawOptions = { requestOptions: { raw: true, silent: true } }

export function fetchSources(): Promise<SourcesResp> {
  return request.get<SourcesResp>('/sources', rawOptions)
}

export function fetchSourceDetail(id: number): Promise<Source> {
  return request.get<Source>(`/sources/${id}`, rawOptions)
}

/** 后端直出的下载地址（导出 zip / 下载单个脚本），走原生跳转即可 */
export function downloadUrl(id: number): string {
  return `/api/sources/${id}/download`
}

export function exportZipUrl(ids: number[]): string {
  return ids.length ? `/api/export/zip?ids=${encodeURIComponent(ids.join(','))}` : '/api/export/zip'
}
