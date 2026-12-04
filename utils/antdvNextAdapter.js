/**
 * @file antdv-next 兼容适配工具
 * @description
 * antdv-next 是 ant-design-vue 的衍生版，组件 API 与 antd v4 兼容，
 * 但包名不同。复用 ant-design-vue 的组件模板安装到 antdv-next 项目时，
 * 需要将模板内的包引用改写为 antdv-next 对应的包名。
 *
 * 只改写有明确依据的内容：
 * - 包路径：仅匹配 import/export 的 from 语句
 * - ItemType：仅当文件确实从 ant-design-vue 导入该类型时才改名
 * - #overlay：仅当文件包含 Dropdown 组件时替换为 popupRender
 */

import fs from 'fs-extra'

/** 匹配从 ant-design-vue 导入的语句（含 type import） */
const ANTD_IMPORT_PATTERN = /import\s+(?:type\s+)?\{[^}]*\}\s+from\s+(['"])ant-design-vue\1/g

/** 文件是否包含 Dropdown 组件 */
const DROPDOWN_PATTERN = /<(?:a-)?dropdown(?:\s|>)/i

/**
 * 仅在文件确实导入 ItemType 时改名为 MenuItemType。
 * 有别名时只改 import specifier（本地引用仍用别名）；无别名时同步改正文引用。
 * @param {string} content - 文件内容
 * @returns {string} 处理后的内容
 */
function rewriteItemType(content) {
  return content.replace(ANTD_IMPORT_PATTERN, (declaration) => {
    if (!/\bItemType\b/.test(declaration)) return declaration

    // 已带别名：只改导出名，本地别名不变
    if (/\bItemType\s+as\s+[A-Za-z_$][\w$]*/.test(declaration)) {
      return declaration.replace(/\bItemType\b/g, 'MenuItemType')
    }

    // 未带别名：保留本地类型名 ItemType，仅把导出名映射为 MenuItemType
    return declaration.replace(/\bItemType\b/g, 'MenuItemType as ItemType')
  })
}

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
    let modified = rewriteItemType(content)

    // 只有 Dropdown 的 overlay 插槽需要改名，普通文本/其他组件的 #overlay 不动
    if (DROPDOWN_PATTERN.test(modified)) {
      modified = modified.replace(/#overlay\b/g, '#popupRender')
    }

    modified = modified
      // antdv-next 的 locale 产物位于 dist/locale（ant-design-vue 为 es/locale）
      .replace(
        /from\s+(['"])ant-design-vue\/es\/locale\/([^'"]+)\1/g,
        'from $1antdv-next/dist/locale/$2$1',
      )
      .replace(/from\s+(['"])ant-design-vue\1/g, 'from $1antdv-next$1')
      .replace(/from\s+(['"])@ant-design\/icons-vue\1/g, 'from $1@antdv-next/icons$1')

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
