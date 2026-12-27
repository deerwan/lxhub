/** 拼接菜单路径：子级以 / 开头时视为绝对路径，否则接在父级后面 */
export function joinPath(parent: string, child: string) {
  if (child.startsWith('/')) return child
  return `${parent.replace(/\/+$/, '')}/${child}`
}
