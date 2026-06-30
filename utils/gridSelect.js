import chalk from 'chalk'
import readline from 'readline'

/**
 * 网格式选择器
 *
 * 将选项按分类分组、每行展示多列，支持方向键导航和 Enter 确认。
 *
 * @param {object} options - 配置项
 * @param {string} options.message - 提示消息
 * @param {Array} options.groups - 分组数据，每组包含 title、subtitle(可选) 和 items
 *   - title: 分类标题（可选）
 *   - subtitle: 二级标题（可选）
 *   - items: 选项数组，每项包含 name、value、description(可选)、disabled(可选)
 * @param {number} [options.columns=3] - 每行显示的列数
 * @param {object} [options.theme] - 主题配置
 * @returns {Promise<string>} 用户选择的 value
 */
export async function gridSelect({ message, groups, columns = 3, theme = {} }) {
  const prefix = theme.prefix || chalk.green('◆')
  const highlightFn = theme.highlight || ((text) => chalk.greenBright.bold(text))
  const descriptionFn = theme.description || ((text) => chalk.magenta.italic(text))

  // 构建扁平化的可选项列表（带坐标信息）
  const allItems = []
  const layout = [] // 用于渲染的布局结构

  for (const group of groups) {
    if (group.title) {
      layout.push({ type: 'title', text: group.title })
    }

    if (group.subtitle) {
      layout.push({ type: 'subtitle', text: group.subtitle })
    }

    // 按 columns 分行
    const enabledItems = group.items.filter((item) => !item.disabled)
    const disabledItems = group.items.filter((item) => item.disabled)

    if (enabledItems.length === 0 && disabledItems.length > 0) {
      layout.push({
        type: 'row',
        items: disabledItems.map((item) => ({
          ...item,
          _index: -1,
        })),
      })
      continue
    }

    const rows = []
    for (let i = 0; i < enabledItems.length; i += columns) {
      const rowItems = enabledItems.slice(i, i + columns)
      const row = rowItems.map((item) => {
        const idx = allItems.length
        allItems.push(item)
        return { ...item, _index: idx }
      })
      rows.push(row)
    }

    for (const row of rows) {
      layout.push({ type: 'row', items: row })
    }
  }

  if (allItems.length === 0) {
    throw new Error('没有可用的选项')
  }

  // 当前选中索引
  let selectedIndex = 0

  // 计算每个选项在网格中的行列位置（仅可选项）
  function getGridPosition(index) {
    let row = 0
    let col = 0
    let count = 0
    for (const entry of layout) {
      if (entry.type === 'row') {
        for (let c = 0; c < entry.items.length; c++) {
          if (entry.items[c]._index === index) {
            return { row, col: c, rowItems: entry.items }
          }
        }
        row++
      }
    }
    return { row: 0, col: 0, rowItems: [] }
  }

  // 获取所有数据行（type === 'row' 且包含可选项）
  function getSelectableRows() {
    return layout
      .filter((entry) => entry.type === 'row' && entry.items.some((item) => item._index >= 0))
      .map((entry) => entry.items.filter((item) => item._index >= 0))
  }

  /**
   * 计算选项的显示宽度（去除 ANSI 转义序列后的纯文本宽度）
   */
  function stripAnsi(str) {
    // eslint-disable-next-line no-control-regex
    return str.replace(/\u001B\[[0-9;]*m/g, '')
  }

  /**
   * 计算字符串的显示宽度（考虑中文等宽字符）
   */
  function displayWidth(str) {
    const plain = stripAnsi(str)
    let width = 0
    for (const char of plain) {
      const code = char.codePointAt(0)
      // CJK 统一汉字、全角字符等占 2 格
      if (
        (code >= 0x4e00 && code <= 0x9fff) ||
        (code >= 0x3000 && code <= 0x303f) ||
        (code >= 0xff00 && code <= 0xffef) ||
        (code >= 0x3400 && code <= 0x4dbf) ||
        (code >= 0x20000 && code <= 0x2a6df) ||
        (code >= 0xf900 && code <= 0xfaff)
      ) {
        width += 2
      } else {
        width += 1
      }
    }
    return width
  }

  /**
   * 右补齐到指定显示宽度
   */
  function padEnd(str, targetWidth) {
    const currentWidth = displayWidth(str)
    const padding = Math.max(0, targetWidth - currentWidth)
    return str + ' '.repeat(padding)
  }

  // 计算列宽（根据所有选项的最大名称宽度）
  const COL_WIDTH = Math.max(
    ...allItems.map((item) => displayWidth(item.name) + 4), // 4 = 选中标记 + 间距
    20,
  )
  // 限制列宽不超过终端宽度的合理范围
  const termWidth = process.stdout.columns || 80
  const maxColWidth = Math.floor((termWidth - 6) / columns) // 6 = 左边距
  const finalColWidth = Math.min(COL_WIDTH, maxColWidth)

  /**
   * 渲染整个选择界面
   */
  function render() {
    const lines = []

    // 提示消息
    lines.push(`${prefix} ${message}`)
    lines.push('')

    for (let i = 0; i < layout.length; i++) {
      const entry = layout[i]
      if (entry.type === 'title') {
        // 非第一个分组前添加空行间隔
        if (i > 0) {
          lines.push('')
        }
        lines.push(`  ${chalk.bold.cyan(entry.text)}`)
        lines.push('')
      } else if (entry.type === 'subtitle') {
        if (i > 0) {
          lines.push('')
        }
        lines.push(`      ${chalk.cyan(entry.text)}`)
      } else if (entry.type === 'row') {
        let rowStr = '    '
        for (const item of entry.items) {
          if (item._index < 0) {
            // disabled 项
            rowStr += chalk.dim(padEnd(item.name, finalColWidth))
          } else if (item._index === selectedIndex) {
            // 当前选中项：用高亮标记
            const marker = chalk.green('❯')
            const name = highlightFn(item.name)
            rowStr += `${marker} ${padEnd(name, finalColWidth - 2)}`
          } else {
            rowStr += `  ${padEnd(item.name, finalColWidth - 2)}`
          }
        }
        lines.push(rowStr)
      }
    }

    // 底部显示当前选中项的描述
    const currentItem = allItems[selectedIndex]
    lines.push('')
    if (currentItem?.description) {
      lines.push(`  ${descriptionFn(currentItem.description)}`)
    } else {
      lines.push('')
    }
    lines.push('')
    lines.push(chalk.dim('  ← → ↑ ↓ 切换选项，Enter 确认，Ctrl+C 取消'))

    return lines.join('\n')
  }

  return new Promise((resolve, reject) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      terminal: true,
    })

    // 隐藏光标
    process.stdout.write('\x1B[?25l')

    // 进入 raw 模式以捕获方向键
    if (process.stdin.isTTY) {
      readline.emitKeypressEvents(process.stdin, rl)
      process.stdin.setRawMode(true)
    }

    let renderedLines = 0

    function clearAndRender() {
      // 清除之前渲染的行
      if (renderedLines > 0) {
        process.stdout.write(`\x1B[${renderedLines}A`)
        process.stdout.write('\x1B[0J')
      }
      const output = render()
      process.stdout.write(output)
      renderedLines = output.split('\n').length
    }

    let keypressHandler

    function cleanup() {
      // 移除监听器，防止影响后续交互（如 @inquirer/prompts）
      if (keypressHandler) {
        process.stdin.removeListener('keypress', keypressHandler)
      }
      // 恢复光标
      process.stdout.write('\x1B[?25h')
      if (process.stdin.isTTY) {
        process.stdin.setRawMode(false)
      }
      rl.close()
    }

    // 初始渲染
    clearAndRender()

    keypressHandler = (str, key) => {
      if (!key) return

      // Ctrl+C 退出
      if (key.ctrl && key.name === 'c') {
        cleanup()
        reject(new Error('User force closed the prompt'))
        return
      }

      // Enter 确认
      if (key.name === 'return') {
        cleanup()
        // 清除选择界面并显示最终结果
        if (renderedLines > 0) {
          process.stdout.write(`\x1B[${renderedLines}A`)
          process.stdout.write('\x1B[0J')
        }
        const chosen = allItems[selectedIndex]
        console.log(`${prefix} ${message} ${chalk.cyan(chosen.name)}`)
        resolve(chosen.value)
        return
      }

      const selectableRows = getSelectableRows()
      const { row: curRow, col: curCol } = getGridPosition(selectedIndex)

      // 在 selectableRows 中找到当前行索引
      let currentRowIdx = -1
      for (let r = 0; r < selectableRows.length; r++) {
        if (selectableRows[r].some((item) => item._index === selectedIndex)) {
          currentRowIdx = r
          break
        }
      }
      if (currentRowIdx === -1) return

      if (key.name === 'right') {
        // 同一行向右移动
        const row = selectableRows[currentRowIdx]
        const colIdx = row.findIndex((item) => item._index === selectedIndex)
        if (colIdx < row.length - 1) {
          selectedIndex = row[colIdx + 1]._index
        } else if (currentRowIdx < selectableRows.length - 1) {
          // 到行尾了，跳到下一行第一个
          selectedIndex = selectableRows[currentRowIdx + 1][0]._index
        }
        clearAndRender()
      } else if (key.name === 'left') {
        // 同一行向左移动
        const row = selectableRows[currentRowIdx]
        const colIdx = row.findIndex((item) => item._index === selectedIndex)
        if (colIdx > 0) {
          selectedIndex = row[colIdx - 1]._index
        } else if (currentRowIdx > 0) {
          // 到行首了，跳到上一行最后一个
          const prevRow = selectableRows[currentRowIdx - 1]
          selectedIndex = prevRow[prevRow.length - 1]._index
        }
        clearAndRender()
      } else if (key.name === 'down') {
        // 向下一行，保持列索引
        const row = selectableRows[currentRowIdx]
        const colIdx = row.findIndex((item) => item._index === selectedIndex)
        if (currentRowIdx < selectableRows.length - 1) {
          const nextRow = selectableRows[currentRowIdx + 1]
          const targetCol = Math.min(colIdx, nextRow.length - 1)
          selectedIndex = nextRow[targetCol]._index
        }
        clearAndRender()
      } else if (key.name === 'up') {
        // 向上一行，保持列索引
        const row = selectableRows[currentRowIdx]
        const colIdx = row.findIndex((item) => item._index === selectedIndex)
        if (currentRowIdx > 0) {
          const prevRow = selectableRows[currentRowIdx - 1]
          const targetCol = Math.min(colIdx, prevRow.length - 1)
          selectedIndex = prevRow[targetCol]._index
        }
        clearAndRender()
      }
    }

    process.stdin.on('keypress', keypressHandler)
  })
}
