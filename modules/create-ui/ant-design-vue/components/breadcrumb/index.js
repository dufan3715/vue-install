import fs from 'fs-extra'
import path from 'path'
import { fileURLToPath } from 'url'
import { requireComponentDeps } from '../../../index.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

/**
 * 组件信息
 */
export const featureInfo = {
  name: 'Breadcrumb 面包屑',
  value: 'breadcrumb',
  description: '创建基于路由的面包屑导航组件',
}

/**
 * Breadcrumb 组件处理器
 * @param {string} targetDir - 目标项目目录
 */
export async function featureHandler(targetDir) {
  // 组件依赖 vue-router（useRoute/useRouter），缺失时明确报错而非静默复制
  requireComponentDeps(targetDir, {
    packagesAny: ['vue-router'],
  })

  const breadcrumbTargetDir = path.join(targetDir, 'src/components/Breadcrumb')

  // 复制当前目录下的 .vue 文件
  fs.ensureDirSync(breadcrumbTargetDir)
  const files = fs.readdirSync(__dirname).filter((f) => f.endsWith('.vue'))
  for (const file of files) {
    fs.copySync(path.join(__dirname, file), path.join(breadcrumbTargetDir, file))
  }
}

export default featureHandler
