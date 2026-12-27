/**
 * 从 Content-Disposition 里取文件名。支持 filename 和 RFC 5987 的 filename*，取不到时用地址的最后一段。
 */
export function getFilename(disposition: unknown, url: string): string {
  const header = typeof disposition === 'string' ? disposition : ''
  const encoded = /filename\*=(?:UTF-8|utf-8)''([^;]+)/.exec(header)?.[1]
  if (encoded) {
    try {
      return decodeURIComponent(encoded)
    } catch {
      // 编码损坏时继续尝试其他来源
    }
  }
  const plain = /filename="?([^";]+)"?/.exec(header)?.[1]
  if (plain) return plain

  const lastSegment = new URL(url, 'http://localhost').pathname.split('/').pop()
  return lastSegment || 'download'
}

/** 触发浏览器保存文件 */
export function saveBlob(blob: Blob, fileName: string) {
  const objectUrl = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = objectUrl
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  // 立即回收会让部分浏览器下载失败
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
}
