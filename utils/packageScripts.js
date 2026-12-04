/**
 * @file package.json scripts 排序工具
 * @description
 * 统一生成项目的 npm scripts 展示顺序，不改变脚本内容与执行行为。
 */

/**
 * 脚本展示顺序：开发 → 质量 → 维护
 */
export const SCRIPT_ORDER = [
  'dev',
  'build',
  'preview',
  'lint',
  'lint:fix',
  'lint:style',
  'format',
  'format:fix',
  'format:install',
  'sync:types',
  'prepare',
  'clean',
]

/**
 * 按固定顺序排列 scripts，未知脚本保持原始相对顺序并追加到末尾
 * @param {Record<string, string>} scripts - package.json scripts
 * @returns {Record<string, string>} 排序后的 scripts
 */
export function sortScripts(scripts = {}) {
  const ordered = {}

  for (const name of SCRIPT_ORDER) {
    if (Object.prototype.hasOwnProperty.call(scripts, name)) {
      ordered[name] = scripts[name]
    }
  }

  for (const [name, command] of Object.entries(scripts)) {
    if (!Object.prototype.hasOwnProperty.call(ordered, name)) {
      ordered[name] = command
    }
  }

  return ordered
}
