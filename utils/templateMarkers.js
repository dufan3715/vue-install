/**
 * @file 模板功能标记处理
 * @description
 * 模板中以注释形式写入功能命名空间标记：
 *
 * ```ts
 * // #pinia:if
 * ...
 * // #pinia:else
 * ...
 * // #pinia:end
 *
 * // #ui:if antdv-next
 * ...
 * // #ui:end
 *
 * // #style:if tailwindcss
 * // #theme:unless
 *
 * // #feature:if antd and i18n
 * // #feature:end antd and i18n
 * ```
 *
 * 旧语法 `#feature:if pinia` / `#feature:else pinia` / `#feature:end pinia` 继续兼容。
 * 生成项目时按最终启用的功能保留或删除对应代码，并清理所有标记，
 * 避免脚手架标记泄漏到生成项目。
 */

import fs from 'fs-extra'

/** 模板功能标记前缀（兼容旧语法） */
export const FEATURE_MARKER = '#feature:'

/** 功能命名空间标记：`#pinia:if`、`#ui:if antdv-next`、`#theme:unless` 等 */
const MARKER_PATTERN = /#(?:feature|[A-Za-z][\w-]*):(?:if|elseif|else|end|unless)\b/

/**
 * 由创建选项生成模板条件上下文
 * @param {object} options - 创建选项
 * @param {string[]} [options.features] - 已启用功能
 * @param {string[]} [options.styleTools] - 已启用样式工具
 * @param {string} [options.ui] - UI 库
 * @param {string} [options.linter] - 代码规范
 * @param {boolean} [options.pro] - 是否安装 Pro 组件
 * @returns {Record<string, boolean|string>} 模板条件上下文
 */
export function createFeatureContext({
  features = [],
  styleTools = [],
  ui = 'none',
  linter = 'oxc',
  pro = false,
} = {}) {
  const hasFeature = (name) => features.includes(name)
  const hasStyle = (name) => styleTools.includes(name)

  const hasLayout =
    hasFeature('vueRouter') &&
    ['ant-design-vue', 'antdv-next', 'antdv-next-mobile', 'vant'].includes(ui)
  const isAntd = ui === 'ant-design-vue' || ui === 'antdv-next'

  return {
    pinia: hasFeature('pinia'),
    vueRouter: hasFeature('vueRouter'),
    layout: hasLayout,
    antd: isAntd,
    axios: hasFeature('axios'),
    i18n: hasFeature('i18n'),
    theme: hasFeature('theme'),
    jsx: hasFeature('jsx'),
    tailwindcss: hasStyle('tailwindcss'),
    less: hasStyle('less'),
    sass: hasStyle('sass'),
    ui: Array.isArray(ui) ? (ui[0] ?? 'none') : ui || 'none',
    linter,
    pro: Boolean(pro),
  }
}

/**
 * 读取一行中的功能标记
 * @param {string} line - 源码行
 * @returns {{ keyword: string, condition: string } | null} 标记信息；非标记行返回 null
 * @description `end` 为 `endif` 的新写法；`else` / `end` 的 condition 可选，填写时必须与 if 条件一致
 */
function parseMarkerLine(line) {
  const commentMatch = line.match(/^\s*(?:\/\/|\/\*|<!--|#)([\s\S]*)$/)
  if (!commentMatch) return null

  // 去掉块注释/HTML 注释的结束符，保留中间内容
  const body = commentMatch[1].replace(/\s*(?:\*\/|-->)\s*$/, '').trim()

  // 旧语法：#feature:if pinia
  if (body.startsWith(FEATURE_MARKER)) {
    const markerMatch = body.match(/^#feature:(if|elseif|else|endif|end)\b(.*)$/)
    if (!markerMatch) {
      throw new Error(`无法识别的功能标记：${line.trim()}`)
    }
    return {
      keyword: markerMatch[1],
      condition: markerMatch[2].trim(),
      token: null,
    }
  }

  // 新语法：#pinia:if / #ui:if antdv-next / #theme:unless
  const namespacedMatch = body.match(/^#([A-Za-z][\w-]*):(if|elseif|else|end|unless)\b(.*)$/)
  if (!namespacedMatch) {
    if (body.startsWith('#') && /:(if|elseif|else|end|unless)\b/.test(body)) {
      throw new Error(`无法识别的功能标记：${line.trim()}`)
    }
    return null
  }

  const [, token, keyword, rest] = namespacedMatch
  const argument = rest.trim()

  if (keyword === 'else' || keyword === 'end') {
    if (argument) {
      throw new Error(`#${token}:${keyword} 不接受参数：${argument}`)
    }
    return { keyword, condition: '', token }
  }

  if (!argument && (token === 'ui' || token === 'style' || token === 'linter')) {
    throw new Error(`#${token}:${keyword} 缺少参数`)
  }

  let condition
  if (token === 'ui' || token === 'linter') {
    condition = `${token}=${argument}`
  } else if (token === 'style') {
    condition = argument
  } else {
    if (argument) {
      throw new Error(`#${token}:${keyword} 不接受参数：${argument}`)
    }
    condition = token
  }

  if (keyword === 'unless') {
    return { keyword: 'if', condition: `not:${condition}`, token }
  }

  return { keyword, condition, token }
}

/**
 * 求值一个功能条件
 * @param {string} condition - 条件，如 pinia / not:pinia / ui=antdv-next
 * @param {Record<string, boolean|string>} context - 当前项目能力
 * @param {string} filePath - 文件路径（用于报错）
 * @param {number} lineNumber - 行号（用于报错）
 * @returns {boolean} 条件结果
 */
function evaluateCondition(condition, context, filePath, lineNumber) {
  const expression = condition.trim()
  if (!expression) {
    throw new Error(`${filePath}:${lineNumber} 功能标记缺少条件`)
  }

  // 仅支持扁平 and，不支持 or / 括号；每个片段必须是单个功能条件
  const terms = expression.split(/\s+and\s+/i)
  if (terms.some((term) => !term.trim())) {
    throw new Error(`${filePath}:${lineNumber} and 连接的每个条件不能为空：${expression}`)
  }

  return terms.every((term) => evaluateTerm(term.trim(), context, filePath, lineNumber))
}

/**
 * 求值单个功能条件
 * @param {string} term - pinia / not:theme / ui=antdv-next
 * @param {Record<string, boolean|string>} context - 当前项目能力
 * @param {string} filePath - 文件路径
 * @param {number} lineNumber - 行号
 * @returns {boolean} 条件结果
 */
function evaluateTerm(term, context, filePath, lineNumber) {
  const negate = term.startsWith('not:')
  const token = (negate ? term.slice(4) : term).trim()
  if (!token) {
    throw new Error(`${filePath}:${lineNumber} 功能标记条件无效`)
  }

  const equalsIndex = token.indexOf('=')
  let value

  if (equalsIndex !== -1) {
    const key = token.slice(0, equalsIndex).trim()
    const expected = token.slice(equalsIndex + 1).trim()
    if (!key || !expected) {
      throw new Error(`${filePath}:${lineNumber} 功能标记条件无效：${term}`)
    }
    if (!Object.prototype.hasOwnProperty.call(context, key)) {
      throw new Error(`${filePath}:${lineNumber} 未定义的功能条件：${key}`)
    }
    value = String(context[key]) === expected
  } else {
    if (!Object.prototype.hasOwnProperty.call(context, token)) {
      throw new Error(`${filePath}:${lineNumber} 未定义的功能条件：${token}`)
    }
    value = Boolean(context[token])
  }

  return negate ? !value : value
}

/**
 * 对单个文件求值并清理功能标记
 * @param {string} filePath - 文件路径
 * @param {Record<string, boolean|string>} context - 当前项目能力
 * @returns {boolean} 文件是否存在并被处理
 */
export function renderFeatureMarkers(filePath, context) {
  if (!fs.existsSync(filePath)) return false

  const original = fs.readFileSync(filePath, 'utf-8')
  const newline = original.includes('\r\n') ? '\r\n' : '\n'
  const lines = original.split(/\r?\n/)
  const output = []
  /** @type {Array<{ condition: string, token: string|null, parentActive: boolean, active: boolean, branchTaken: boolean, elseSeen: boolean, lineNumber: number }>} */
  const stack = []

  const isActive = () => stack.length === 0 || stack[stack.length - 1].active

  lines.forEach((line, index) => {
    const lineNumber = index + 1
    let marker

    try {
      marker = parseMarkerLine(line)
    } catch (error) {
      throw new Error(`${filePath}:${lineNumber} ${error.message}`, { cause: error })
    }

    if (!marker) {
      if (MARKER_PATTERN.test(line)) {
        throw new Error(`${filePath}:${lineNumber} 功能标记必须写在注释中`)
      }
      if (isActive()) output.push(line)
      return
    }

    const { keyword, condition, token } = marker

    if (keyword === 'if') {
      const conditionValue = evaluateCondition(condition, context, filePath, lineNumber)
      const parentActive = isActive()
      stack.push({
        condition,
        token,
        parentActive,
        active: parentActive && conditionValue,
        branchTaken: conditionValue,
        elseSeen: false,
        lineNumber,
      })
      return
    }

    if (keyword === 'elseif') {
      const frame = stack[stack.length - 1]
      if (!frame) {
        throw new Error(`${filePath}:${lineNumber} #feature:elseif 缺少对应的 #feature:if`)
      }
      if (frame.elseSeen) {
        throw new Error(`${filePath}:${lineNumber} #feature:elseif 不能出现在 #feature:else 之后`)
      }
      if (frame.token && token !== frame.token) {
        throw new Error(
          `${filePath}:${lineNumber} #${token}:elseif 与 #${frame.token}:if 不属于同一功能块`,
        )
      }
      const conditionValue = evaluateCondition(condition, context, filePath, lineNumber)
      frame.active = frame.parentActive && !frame.branchTaken && conditionValue
      frame.branchTaken = frame.branchTaken || conditionValue
      return
    }

    if (keyword === 'else') {
      const frame = stack[stack.length - 1]
      if (!frame) {
        throw new Error(`${filePath}:${lineNumber} #feature:else 缺少对应的 #feature:if`)
      }
      if (frame.elseSeen) {
        throw new Error(`${filePath}:${lineNumber} 重复的 #feature:else`)
      }
      if (frame.token) {
        if (token !== frame.token) {
          throw new Error(`${filePath}:${lineNumber} #${token}:else 与 #${frame.token}:if 不匹配`)
        }
      } else if (condition && condition !== frame.condition) {
        throw new Error(
          `${filePath}:${lineNumber} #feature:else "${condition}" 与 #feature:if "${frame.condition}" 不匹配`,
        )
      }
      frame.active = frame.parentActive && !frame.branchTaken
      frame.branchTaken = true
      frame.elseSeen = true
      return
    }

    // endif / end
    const frame = stack[stack.length - 1]
    if (!frame) {
      throw new Error(`${filePath}:${lineNumber} #feature:${keyword} 缺少对应的 #feature:if`)
    }
    if (frame.token) {
      if (token !== frame.token) {
        throw new Error(
          `${filePath}:${lineNumber} #${token}:${keyword} 与 #${frame.token}:if 不匹配`,
        )
      }
    } else if (condition && condition !== frame.condition) {
      throw new Error(
        `${filePath}:${lineNumber} #feature:${keyword} "${condition}" 与 #feature:if "${frame.condition}" 不匹配`,
      )
    }
    stack.pop()
  })

  if (stack.length > 0) {
    const frame = stack[stack.length - 1]
    throw new Error(`${filePath}:${frame.lineNumber} #feature:if 缺少对应的 #feature:endif`)
  }

  // 删除条件块后可能留下连续空行；生成代码最多保留一个空行
  const rendered = output.join(newline).replace(/(?:\r?\n){3,}/g, `${newline}${newline}`)
  if (rendered !== original) {
    fs.writeFileSync(filePath, rendered)
  }

  assertNoFeatureMarkers(filePath)
  return true
}

/**
 * 文件是否仍包含模板功能标记
 * @param {string} filePath - 文件路径
 * @returns {boolean} 是否包含标记
 */
export function hasFeatureMarker(filePath) {
  return fs.existsSync(filePath) && MARKER_PATTERN.test(fs.readFileSync(filePath, 'utf-8'))
}

/**
 * 断言文件中不存在功能标记
 * @param {string} filePath - 文件路径
 */
export function assertNoFeatureMarkers(filePath) {
  if (!fs.existsSync(filePath)) return

  const lines = fs.readFileSync(filePath, 'utf-8').split(/\r?\n/)
  const hits = lines
    .map((line, index) => (MARKER_PATTERN.test(line) ? index + 1 : null))
    .filter(Boolean)

  if (hits.length > 0) {
    throw new Error(`${filePath} 仍存在功能标记：第 ${hits.join('、')} 行`)
  }
}

/**
 * 批量断言文件中不存在功能标记
 * @param {string[]} filePaths - 文件路径列表
 */
export function assertNoFeatureMarkersInFiles(filePaths) {
  for (const filePath of filePaths) {
    assertNoFeatureMarkers(filePath)
  }
}
