import { createPinia, setActivePinia } from 'pinia'
import { mount } from '@vue/test-utils'
import { defineComponent, h, withDirectives } from 'vue'
import { beforeEach, describe, expect, it } from 'vitest'

import { useAccessStore } from '@/stores/access'
import { permission, type PermissionValue } from '../permission'

function renderButton(required: PermissionValue) {
  // 外面套一层容器：被移除的是按钮本身，如果按钮就是组件根节点，测试工具仍然能找到它
  return mount(
    defineComponent({
      render: () =>
        h('div', [
          withDirectives(h('button', { class: 'target' }, '新增'), [[permission, required]]),
        ]),
    }),
  )
}

describe('v-permission', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('没有权限时元素不会出现在页面上', () => {
    useAccessStore().permissions = []

    const wrapper = renderButton('examples:user:add')

    expect(wrapper.find('.target').exists()).toBe(false)
  })

  it('有权限时保留元素', () => {
    useAccessStore().permissions = ['examples:user:add']

    const wrapper = renderButton('examples:user:add')

    expect(wrapper.find('.target').exists()).toBe(true)
  })

  it('传多个权限码时任一满足即可', () => {
    useAccessStore().permissions = ['examples:user:edit']

    expect(renderButton(['examples:user:add', 'examples:user:edit']).find('.target').exists()).toBe(
      true,
    )
    expect(
      renderButton(['examples:user:add', 'examples:user:delete']).find('.target').exists(),
    ).toBe(false)
  })

  it('拥有通配权限码时全部保留', () => {
    useAccessStore().permissions = ['*']

    expect(renderButton('anything').find('.target').exists()).toBe(true)
  })
})
