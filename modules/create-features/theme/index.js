import fs from 'fs-extra'
import path from 'path'
import { fileURLToPath } from 'url'
import { addImport, addStatementBefore } from '../../../utils/tsMorphHelpers.js'

/**
 * 获取模板目录路径
 * @returns {string} 模板目录路径
 */
function getTemplateDir() {
  const currentDir = path.dirname(fileURLToPath(import.meta.url))
  return path.join(currentDir, 'template')
}

/**
 * Theme 主题切换功能处理器
 * @param {boolean} selected - 是否选择启用此功能
 * @param {string} targetDir - 目标项目目录
 */
export async function featureHandler(selected, targetDir) {
  if (!selected) {
    // 如果未选择，删除 theme 目录（如果存在）
    fs.removeSync(path.join(targetDir, 'src/theme'))
    // 删除 theme.css（如果存在）
    fs.removeSync(path.join(targetDir, 'src/assets/styles/theme.css'))
    return
  }

  const templateDir = getTemplateDir()
  const themeTargetDir = path.join(targetDir, 'src/theme')

  // 1. 复制模板文件到目标项目（排除 theme.css）
  const filesToCopy = ['index.ts', 'useTheme.ts', 'ThemeProvider.vue', 'theme.d.ts']
  fs.ensureDirSync(themeTargetDir)
  for (const file of filesToCopy) {
    fs.copySync(path.join(templateDir, file), path.join(themeTargetDir, file))
  }

  // 2. 复制 theme.css 到 src/assets/styles/theme.css
  const themeCssPath = path.join(templateDir, 'theme.css')
  const themeCssTargetPath = path.join(targetDir, 'src/assets/styles/theme.css')
  fs.copySync(themeCssPath, themeCssTargetPath)

  // 3. 在 main.css 顶部添加 @import './theme.css';
  const mainCssPath = path.join(targetDir, 'src/assets/styles/main.css')
  if (fs.existsSync(mainCssPath)) {
    let mainCssContent = fs.readFileSync(mainCssPath, 'utf-8')

    // 检查是否已经导入了 theme.css
    if (!mainCssContent.includes("@import './theme.css'")) {
      // 在文件顶部添加 import
      mainCssContent = `@import './theme.css';\n\n${mainCssContent}`
      fs.writeFileSync(mainCssPath, mainCssContent)
    }
  }

  // 4. 修改 main.ts - 使用插件方式注册
  const mainTsPath = path.join(targetDir, 'src/main.ts')
  if (fs.existsSync(mainTsPath)) {
    // 添加导入
    addImport(mainTsPath, {
      defaultImport: 'theme',
      moduleSpecifier: '@/theme',
    })

    // 在 app.mount 之前添加 app.use(theme)
    addStatementBefore(mainTsPath, {
      targetPattern: 'app.mount(',
      newStatement: 'app.use(theme)',
      targetType: 'call',
    })
  }
}

export default featureHandler
