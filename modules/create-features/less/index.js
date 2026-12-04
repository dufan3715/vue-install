/**
 * @file Less CSS 预处理器安装器
 * @description
 * 负责在目标工程安装 less 依赖，并配置 stylelint-config-standard-less。
 */

import fs from 'fs-extra'
import path from 'path'
import { getPackageVersion } from '../../../utils/packageHelpers.js'
import { addArrayElement } from '../../../utils/tsMorphHelpers.js'

/**
 * Less 功能处理器
 * @param {boolean} selected - 是否选择启用此功能
 * @param {string} targetDir - 目标项目目录
 */
export async function featureHandler(selected, targetDir) {
  if (!selected) return

  const packageJsonPath = path.join(targetDir, 'package.json')
  const packageJson = fs.readJsonSync(packageJsonPath)
  packageJson.devDependencies['less'] = `^${await getPackageVersion('less', '4.9.1')}`
  packageJson.devDependencies['stylelint-config-standard-less'] =
    `^${await getPackageVersion('stylelint-config-standard-less', '5.0.0')}`
  fs.writeJsonSync(packageJsonPath, packageJson, { spaces: 2 })

  // 添加 stylelint 配置
  const stylelintConfigPath = path.join(targetDir, 'stylelint.config.js')
  if (fs.existsSync(stylelintConfigPath)) {
    addArrayElement(stylelintConfigPath, {
      arrayPath: 'extends',
      element: "'stylelint-config-standard-less'",
      position: 'before:stylelint-config-standard',
      checkDuplicate: (text) => text.includes('stylelint-config-standard-less'),
    })
  }
}

export default featureHandler
