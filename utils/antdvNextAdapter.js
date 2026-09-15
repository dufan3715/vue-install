/**
 * @file antdv-next 兼容适配工具
 * @description
 * antdv-next 是 ant-design-vue 的衍生版，组件 API 与 antd v4 兼容，
 * 但包名不同。复用 ant-design-vue 的组件模板安装到 antdv-next 项目时，
 * 需要将模板内的包引用改写为 antdv-next 对应的包名。
 */

import fs from 'fs-extra'

/**
 * 改写目录下所有 .vue/.ts 文件中的 ant-design-vue 包引用为 antdv-next
 * - `ant-design-vue` → `antdv-next`
 * - `@ant-design/icons-vue` → `@antdv-next/icons`
 * - 类型名差异：v4 的 `ItemType` 在 antdv-next 中导出为 `MenuItemType`
 * - 插槽名差异：v4 Dropdown 的 `#overlay` 在 antdv-next 中改为 `#popupRender`
 * - notification 参数差异由 axios 安装器单独处理（ArgsProps 用 title 而非 message）
 * @param {string} dir - 组件目标目录
 */
export function rewriteAntdvImportsForAntdvNext(dir) {
  if (!fs.existsSync(dir)) return

  const rewriteFile = (filePath) => {
    let content = fs.readFileSync(filePath, 'utf-8')
    const modified = content
      .replace(/from\s+(['"])ant-design-vue\1/g, 'from $1antdv-next$1')
      .replace(/from\s+(['"])@ant-design\/icons-vue\1/g, 'from $1@antdv-next/icons$1')
      .replace(/\bItemType\b/g, 'MenuItemType')
      .replace(/#overlay/g, '#popupRender')
    if (modified !== content) {
      fs.writeFileSync(filePath, modified)
    }
  }

  const walk = (currentDir) => {
    for (const entry of fs.readdirSync(currentDir, { withFileTypes: true })) {
      const entryPath = `${currentDir}/${entry.name}`
      if (entry.isDirectory()) {
        walk(entryPath)
      } else if (entry.name.endsWith('.vue') || entry.name.endsWith('.ts')) {
        rewriteFile(entryPath)
      }
    }
  }

  walk(dir)
}
