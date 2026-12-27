import { ApiError } from '@/utils/request'
import { request } from './request'
import type { ProgressSnapshot, StatusResp } from '@/types'

export type TaskKind = 'crawl' | 'check' | 'probe'
export type TaskTriggerResult = 'started' | 'busy' | 'failed'

const rawOptions = { requestOptions: { raw: true, silent: true } }

export function fetchStatus(): Promise<StatusResp> {
  return request.get<StatusResp>('/status', rawOptions)
}

export function fetchProgress(): Promise<ProgressSnapshot> {
  return request.get<ProgressSnapshot>('/progress', rawOptions)
}

/** 触发爬取 / 检测任务，409 表示已有任务在进行中 */
export async function startTask(kind: TaskKind): Promise<TaskTriggerResult> {
  try {
    await request.post(`/${kind}`, undefined, rawOptions)
    return 'started'
  } catch (e) {
    if (e instanceof ApiError && e.status === 409) return 'busy'
    return 'failed'
  }
}

/** 取消进行中的任务，409 表示当前没有可取消的任务 */
export async function cancelTask(): Promise<boolean> {
  try {
    await request.post('/cancel', undefined, rawOptions)
    return true
  } catch {
    return false
  }
}
