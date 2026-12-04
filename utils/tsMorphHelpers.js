import { parse as parseTemplate } from '@vue/compiler-dom'
import { parse } from '@vue/compiler-sfc'
import fs from 'fs-extra'
import path from 'path'
import { Project, QuoteKind, SyntaxKind } from 'ts-morph'

/**
 * 创建统一配置的 ts-morph Project 实例
 * 使用单引号 + 尾逗号，与项目 prettier/oxfmt 格式化规则保持一致
 * @param {object} [options] - 额外的 Project 配置
 * @returns {Project}
 */
export function createProject(options = {}) {
  return new Project({
    manipulationSettings: {
      // 单引号 + 尾逗号与项目 prettier/oxfmt 风格一致；
      // 注：ts-morph 27 的 AST 插入固定带分号（formatCodeSettings 不透传 semicolons），
      // 分号差异由生成项目的 lint:fix/oxfmt 归一
      quoteKind: QuoteKind.Single,
      useTrailingCommas: true,
    },
    ...options,
  })
}

/**
 * 原子写入：先写入同目录临时文件，再 rename 覆盖目标文件
 * @param {string} filePath - 目标文件路径
 * @param {string} content - 要写入的内容
 */
export function atomicWriteFileSync(filePath, content) {
  const dir = path.dirname(filePath)
  const tmpPath = path.join(dir, `.${path.basename(filePath)}.vue-install-tmp`)
  fs.writeFileSync(tmpPath, content)
  fs.renameSync(tmpPath, filePath)
}

/**
 * 使用ts-morph添加import语句的辅助函数
 * @param {string} filePath - 文件路径
 * @param {object} importDeclaration - import声明对象
 * @param {string} [importDeclaration.defaultImport] - 默认导入名称
 * @param {string[]} [importDeclaration.namedImports] - 命名导入数组
 * @param {string} [importDeclaration.namespaceImport] - 命名空间导入名称
 * @param {string} importDeclaration.moduleSpecifier - 模块路径
 */
export function addImport(filePath, importDeclaration) {
  const project = createProject()
  const sourceFile = project.addSourceFileAtPath(filePath)

  // 检查是否已经存在相同的import
  const existingImport = sourceFile.getImportDeclarations().find((imp) => {
    const moduleSpecifier = imp.getModuleSpecifierValue()
    return moduleSpecifier === importDeclaration.moduleSpecifier
  })

  if (existingImport) {
    // type-only import 不能合并值导入（编译报错），需新建普通 import
    if (existingImport.isTypeOnly()) {
      sourceFile.addImportDeclaration({
        moduleSpecifier: importDeclaration.moduleSpecifier,
        ...(importDeclaration.defaultImport
          ? { defaultImport: importDeclaration.defaultImport }
          : {}),
        ...(importDeclaration.namedImports ? { namedImports: importDeclaration.namedImports } : {}),
        ...(importDeclaration.namespaceImport
          ? { namespaceImport: importDeclaration.namespaceImport }
          : {}),
      })
    } else if (importDeclaration.namedImports) {
      // 如果存在相同的import，合并命名导入
      const existingNamedImports = existingImport.getNamedImports().map((ni) => ni.getName())
      const newNamedImports = importDeclaration.namedImports.filter(
        (ni) => !existingNamedImports.includes(ni),
      )

      if (newNamedImports.length > 0) {
        existingImport.addNamedImports(newNamedImports)
      }
    }
    // 如果是默认导入或命名空间导入，不重复添加
  } else {
    // 构建import选项
    const importOptions = {
      moduleSpecifier: importDeclaration.moduleSpecifier,
    }

    if (importDeclaration.defaultImport) {
      importOptions.defaultImport = importDeclaration.defaultImport
    } else if (importDeclaration.namedImports) {
      importOptions.namedImports = importDeclaration.namedImports
    } else if (importDeclaration.namespaceImport) {
      importOptions.namespaceImport = importDeclaration.namespaceImport
    }

    // ts-morph会自动放在合适位置
    sourceFile.addImportDeclaration(importOptions)
  }

  // 保存文件
  sourceFile.saveSync()
}

/**
 * 使用ts-morph移除import语句的辅助函数
 * @param {string} filePath - 文件路径
 * @param {object} importDeclaration - import声明对象
 * @param {string} [importDeclaration.defaultImport] - 默认导入名称
 * @param {string[]} [importDeclaration.namedImports] - 要移除的命名导入数组
 * @param {string} [importDeclaration.namespaceImport] - 命名空间导入名称
 * @param {string} importDeclaration.moduleSpecifier - 模块路径
 * @param {boolean} [importDeclaration.sideEffect] - 是否为side effect import
 */
export function removeImport(filePath, importDeclaration) {
  const project = createProject()
  const sourceFile = project.addSourceFileAtPath(filePath)

  const importDeclarations = sourceFile.getImportDeclarations()

  for (const imp of importDeclarations) {
    const moduleSpecifier = imp.getModuleSpecifierValue()

    // 找到匹配的模块（包括类型导入）
    if (moduleSpecifier === importDeclaration.moduleSpecifier) {
      let shouldRemoveImport = false

      if (importDeclaration.sideEffect) {
        // 移除side effect import - 检查是否没有任何导入项
        if (
          !imp.getDefaultImport() &&
          imp.getNamedImports().length === 0 &&
          !imp.getNamespaceImport()
        ) {
          shouldRemoveImport = true
        }
      } else if (importDeclaration.defaultImport) {
        // 移除默认导入
        if (imp.getDefaultImport()?.getText() === importDeclaration.defaultImport) {
          if (imp.getNamedImports().length === 0 && !imp.getNamespaceImport()) {
            // 如果只有默认导入，移除整个import声明
            shouldRemoveImport = true
          } else {
            // 移除默认导入部分
            imp.removeDefaultImport()
          }
        }
      } else if (importDeclaration.namedImports) {
        // 移除命名导入 - 批量获取当前节点下的所有导入名称
        const namedImports = imp.getNamedImports()
        const importsToRemove = importDeclaration.namedImports

        // 收集要移除的导入名称
        const namesToRemove = new Set(importsToRemove)

        // 移除匹配的命名导入（包括类型导入）
        let hasRemoved = false
        const remainingNamedImports = namedImports.filter((namedImport) => {
          const name = namedImport.getName()
          if (namesToRemove.has(name)) {
            namedImport.remove()
            hasRemoved = true
            return false
          }
          return true
        })

        // 如果移除了命名导入
        if (hasRemoved) {
          // 如果移除后没有命名导入且没有默认导入和命名空间导入，移除整个import声明
          if (
            remainingNamedImports.length === 0 &&
            !imp.getDefaultImport() &&
            !imp.getNamespaceImport()
          ) {
            shouldRemoveImport = true
          }
        }
      } else if (importDeclaration.namespaceImport) {
        // 移除命名空间导入（getName 返回命名空间名，不含 "import * as" 前缀）
        if (imp.getNamespaceImport()?.getName() === importDeclaration.namespaceImport) {
          if (!imp.getDefaultImport() && imp.getNamedImports().length === 0) {
            // 如果只有命名空间导入，移除整个import声明
            shouldRemoveImport = true
          } else {
            // 移除命名空间导入部分
            imp.removeNamespaceImport()
          }
        }
      }

      if (shouldRemoveImport) {
        imp.remove()
      }
    }
  }

  // 保存文件
  sourceFile.saveSync()
}

/**
 * 在指定语句之前插入新语句
 * @param {string} filePath - 文件路径
 * @param {object} options - 选项对象
 * @param {string} options.targetPattern - 目标语句的模式（用于查找目标语句）
 * @param {string} options.newStatement - 要插入的新语句代码
 * @param {string} [options.targetType] - 目标语句类型：'call'（函数调用）、'statement'（语句）
 */
export function addStatementBefore(filePath, options) {
  const project = createProject()
  const sourceFile = project.addSourceFileAtPath(filePath)

  const { targetPattern, newStatement, targetType = 'call' } = options

  // 查找目标语句
  let targetStatement = null

  if (targetType === 'call') {
    // 查找函数调用表达式
    const callExpressions = sourceFile.getDescendantsOfKind(SyntaxKind.CallExpression)

    const targetCall = callExpressions.find((node) => {
      const text = node.getText()
      return text.includes(targetPattern)
    })

    if (targetCall) {
      // 找到包含该调用的语句
      let parent = targetCall.getParent()
      while (parent && !parent.getKindName().includes('Statement')) {
        parent = parent.getParent()
      }
      targetStatement = parent
    }
  } else {
    // 查找语句
    const statements = sourceFile.getStatements()
    targetStatement = statements.find((stmt) => {
      const text = stmt.getText()
      return text.includes(targetPattern)
    })
  }

  // 幂等守卫：newStatement 已存在时跳过插入
  const normalizedStatement = newStatement.trim().replace(/;$/, '')
  const alreadyExists = sourceFile.getFullText().includes(normalizedStatement)
  if (alreadyExists) {
    return
  }

  if (targetStatement) {
    // 在目标语句之前插入新语句
    const statements = sourceFile.getStatements()
    const targetIndex = statements.indexOf(targetStatement)
    if (targetIndex !== -1) {
      sourceFile.insertStatements(targetIndex, newStatement)
    }
  } else {
    // 如果找不到目标，尝试使用正则匹配
    const fileText = sourceFile.getFullText()
    const lines = fileText.split('\n')
    const targetLineIndex = lines.findIndex((line) => line.includes(targetPattern))
    if (targetLineIndex !== -1) {
      // 找到包含目标的行，在该行之前插入
      lines.splice(targetLineIndex, 0, newStatement)
      sourceFile.replaceWithText(lines.join('\n'))
    }
  }

  sourceFile.saveSync()
}

/**
 * 查找函数调用参数中的对象字面量
 * @param {SourceFile} sourceFile - 源文件
 * @param {string} functionName - 函数名称，如 'AutoImport' 或 'defineConfig'
 * @returns {ObjectLiteralExpression | null} 找到的对象字面量
 */
function findCallArgumentObject(sourceFile, functionName) {
  const callExpressions = sourceFile.getDescendantsOfKind(SyntaxKind.CallExpression)

  for (const callExpr of callExpressions) {
    const expression = callExpr.getExpression()
    if (expression.getText() === functionName) {
      const args = callExpr.getArguments()
      if (args.length > 0 && args[0].getKind() === SyntaxKind.ObjectLiteralExpression) {
        return args[0]
      }
    }
  }

  return null
}

/**
 * 通过路径查找嵌套属性（支持点号分隔的路径，如 'AutoImport.imports'、'defineConfig'）
 * @param {SourceFile} sourceFile - 源文件
 * @param {string} propertyPath - 属性路径，支持嵌套路径，如 'plugins'、'AutoImport.imports'、'defineConfig'
 * @returns {{ property: PropertyAssignment | ArrayLiteralExpression, parent: ObjectLiteralExpression | CallExpression } | null}
 */
function findNestedProperty(sourceFile, propertyPath) {
  const parts = propertyPath.split('.')
  const isNested = parts.length > 1

  if (isNested) {
    // 处理嵌套路径，如 'AutoImport.imports'
    const functionName = parts[0]
    const propertyName = parts[1]

    const callArgObj = findCallArgumentObject(sourceFile, functionName)
    if (callArgObj) {
      const property = callArgObj.getProperty(propertyName)
      if (property) {
        return { property, parent: callArgObj }
      }
    }
  } else {
    // 处理普通路径
    // 首先检查是否是函数调用的数组参数（如 defineConfig([...])）
    const callExpressions = sourceFile.getDescendantsOfKind(SyntaxKind.CallExpression)
    for (const callExpr of callExpressions) {
      const expression = callExpr.getExpression()
      if (expression.getText() === propertyPath) {
        const args = callExpr.getArguments()
        if (args.length > 0 && args[0].getKind() === SyntaxKind.ArrayLiteralExpression) {
          // 返回数组字面量本身作为 property
          return { property: args[0], parent: callExpr }
        }
      }
    }

    // 然后查找所有对象字面量
    const objectLiterals = sourceFile.getDescendantsOfKind(SyntaxKind.ObjectLiteralExpression)

    for (const obj of objectLiterals) {
      const property = obj.getProperty(propertyPath)
      if (property) {
        return { property, parent: obj }
      }
    }
  }

  return null
}

/**
 * 修改对象属性值（支持数组元素和嵌套属性）
 * @param {string} filePath - 文件路径
 * @param {object} options - 选项对象
 * @param {string} options.propertyPath - 属性路径，支持嵌套路径，如 'plugins'、'AutoImport.imports'
 * @param {string|function} options.value - 新值或修改函数
 * @param {string} [options.position] - 对于数组：'start' 或 'end'，用于添加元素
 */
export function modifyObjectProperty(filePath, options) {
  const project = createProject()
  const sourceFile = project.addSourceFileAtPath(filePath)

  const { propertyPath, value, position } = options

  const result = findNestedProperty(sourceFile, propertyPath)

  if (result) {
    const { property } = result

    // property 可能是 MethodDeclaration/GetAccessorDeclaration/ShorthandPropertyAssignment 等类型，
    // 它们没有 getInitializer；PropertyAssignment/ArrayLiteralExpression 可安全取值，
    // ShorthandPropertyAssignment（如 createRouter({ routes })）需先展开为完整属性赋值
    const isPropertyAssignment = property.getKind() === SyntaxKind.PropertyAssignment
    const isArrayLiteral = property.getKind() === SyntaxKind.ArrayLiteralExpression
    const isShorthand = property.getKind() === SyntaxKind.ShorthandPropertyAssignment
    if (!isPropertyAssignment && !isArrayLiteral && !isShorthand) {
      return // 目标属性类型不支持修改，静默跳过避免 TypeError
    }

    // 简写属性没有 initializer，直接跳过会让修改静默丢失（曾导致根路由 redirect 未注入），
    // 先展开成「name: 新值」再写入；函数形态以标识符文本作为当前值传入
    if (isShorthand) {
      const name = property.getName()
      const nextValue =
        typeof value === 'function'
          ? value(name)
          : position === 'start'
            ? `[${value}, ${name}]`
            : position === 'end'
              ? `[${name}, ${value}]`
              : String(value)

      property.replaceWithText(`${name}: ${nextValue}`)
      sourceFile.saveSync()
      return
    }

    const initializer = isPropertyAssignment ? property.getInitializer() : property

    if (initializer && initializer.getKind() === SyntaxKind.ArrayLiteralExpression) {
      // 处理数组属性
      const arrayLiteral = initializer

      if (typeof value === 'function') {
        // 使用函数修改数组
        const elements = arrayLiteral.getElements()
        const newElements = value(elements.map((el) => el.getText()))

        // 替换整个数组
        arrayLiteral.replaceWithText(`[${newElements.join(', ')}]`)
      } else if (position === 'start') {
        // 在数组开头添加元素
        arrayLiteral.insertElements(0, [value])
      } else if (position === 'end') {
        // 在数组末尾添加元素
        arrayLiteral.addElements([value])
      } else {
        // 替换整个数组
        arrayLiteral.replaceWithText(`[${value}]`)
      }
    } else {
      // 处理非数组属性
      if (typeof value === 'function') {
        const currentValue = initializer ? initializer.getText() : ''
        const newValue = value(currentValue)
        if (initializer) {
          initializer.replaceWithText(newValue)
        } else {
          property.setInitializer(newValue)
        }
      } else {
        if (initializer) {
          initializer.replaceWithText(value)
        } else {
          property.setInitializer(value)
        }
      }
    }

    sourceFile.saveSync()
    return
  }

  // 如果找不到属性，尝试创建它
  // JSON.stringify 对函数返回 undefined（会导致 ts-morph 抛错），非字符串值统一转 String
  const fallbackInitializer = (val) => {
    if (typeof val === 'string') return position ? `[${val}]` : val
    const stringified = JSON.stringify(val)
    return stringified === undefined ? String(val) : stringified
  }

  const parts = propertyPath.split('.')
  if (parts.length > 1) {
    // 嵌套路径，需要在函数调用参数中创建
    const functionName = parts[0]
    const propertyName = parts[1]
    const callArgObj = findCallArgumentObject(sourceFile, functionName)

    if (callArgObj) {
      callArgObj.addPropertyAssignment({
        name: propertyName,
        initializer: fallbackInitializer(value),
      })
      sourceFile.saveSync()
    }
  } else {
    // 普通路径，在第一个对象字面量中创建
    const objectLiterals = sourceFile.getDescendantsOfKind(SyntaxKind.ObjectLiteralExpression)
    const firstObjectLiteral = objectLiterals[0]
    if (firstObjectLiteral) {
      firstObjectLiteral.addPropertyAssignment({
        name: propertyPath,
        initializer: fallbackInitializer(value),
      })
      sourceFile.saveSync()
    }
  }
}

/**
 * 删除变量或函数声明
 * @param {string} filePath - 文件路径
 * @param {object} options - 选项对象
 * @param {string} options.name - 变量名或函数名
 * @param {string} [options.type] - 类型：'variable' | 'function'，不指定则两者都匹配
 * @param {boolean} [options.exportedOnly=false] - 是否只删除导出的
 */
export function removeDeclaration(filePath, options) {
  const project = createProject()
  const sourceFile = project.addSourceFileAtPath(filePath)

  const { name, type, exportedOnly = false } = options

  // 删除变量声明
  if (!type || type === 'variable') {
    const variableStatements = sourceFile.getVariableStatements()
    for (const stmt of variableStatements) {
      if (exportedOnly && !stmt.hasExportKeyword()) continue

      const declarations = stmt.getDeclarationList().getDeclarations()
      for (const decl of declarations) {
        if (decl.getName() === name) {
          if (declarations.length === 1) {
            stmt.remove()
          } else {
            decl.remove()
          }
          break
        }
      }
    }
  }

  // 删除函数声明
  if (!type || type === 'function') {
    const functions = sourceFile.getFunctions()
    for (const func of functions) {
      if (func.getName() === name) {
        if (exportedOnly && !func.hasExportKeyword()) continue
        func.remove()
      }
    }
  }

  sourceFile.saveSync()
}

/**
 * 在数组中添加元素
 * @param {string} filePath - 文件路径
 * @param {object} options - 选项对象
 * @param {string} options.arrayPath - 数组的路径，支持嵌套路径，如 'plugins'、'AutoImport.imports'
 * @param {string} options.element - 要添加的元素代码
 * @param {string|number} [options.position='end'] - 位置：'start'、'end'、'before:element'、'after:element' 或数字索引
 * @param {string} [options.checkDuplicate] - 检查重复的函数，接收元素文本，返回是否匹配
 */
export function addArrayElement(filePath, options) {
  const project = createProject()
  const sourceFile = project.addSourceFileAtPath(filePath)

  const { arrayPath, element, position = 'end', checkDuplicate } = options

  const result = findNestedProperty(sourceFile, arrayPath)
  if (!result) {
    throw new Error(`Array property "${arrayPath}" not found`)
  }

  const { property } = result

  // property 可能是 PropertyAssignment 或 ArrayLiteralExpression
  let arrayLiteral
  if (property.getKind() === SyntaxKind.ArrayLiteralExpression) {
    arrayLiteral = property
  } else {
    const initializer = property.getInitializer()
    if (!initializer || initializer.getKind() !== SyntaxKind.ArrayLiteralExpression) {
      throw new Error(`Property "${arrayPath}" is not an array`)
    }
    arrayLiteral = initializer
  }
  const elements = arrayLiteral.getElements()

  // 检查重复
  if (checkDuplicate) {
    const existingText = elements.map((el) => el.getText())
    if (existingText.some((text) => checkDuplicate(text))) {
      return // 已存在，不添加
    }
  }

  // 处理位置
  if (position === 'start') {
    arrayLiteral.insertElements(0, [element])
  } else if (position === 'end') {
    arrayLiteral.addElements([element])
  } else if (typeof position === 'number') {
    // 越界索引会让 ts-morph 抛 InvalidOperationError 中断整个安装，钳制到合法范围
    const safeIndex = Math.max(0, Math.min(position, elements.length))
    arrayLiteral.insertElements(safeIndex, [element])
  } else if (typeof position === 'string' && position.startsWith('before:')) {
    const targetElement = position.substring(7)
    const index = elements.findIndex((el) => el.getText().includes(targetElement))
    if (index !== -1) {
      arrayLiteral.insertElements(index, [element])
    } else {
      arrayLiteral.addElements([element]) // 找不到目标，添加到末尾
    }
  } else if (typeof position === 'string' && position.startsWith('after:')) {
    const targetElement = position.substring(6)
    const index = elements.findIndex((el) => el.getText().includes(targetElement))
    if (index !== -1) {
      arrayLiteral.insertElements(index + 1, [element])
    } else {
      arrayLiteral.addElements([element]) // 找不到目标，添加到末尾
    }
  } else {
    arrayLiteral.addElements([element])
  }

  sourceFile.saveSync()
}

/**
 * 从数组中移除元素
 * @param {string} filePath - 文件路径
 * @param {object} options - 选项对象
 * @param {string} options.arrayPath - 数组的路径，支持嵌套路径，如 'plugins'、'AutoImport.imports'
 * @param {string|function} options.element - 要移除的元素代码或匹配函数
 * @param {boolean} [options.removeAll=false] - 是否移除所有匹配的元素
 */
export function removeArrayElement(filePath, options) {
  const project = createProject()
  const sourceFile = project.addSourceFileAtPath(filePath)

  const { arrayPath, element, removeAll = false } = options

  const result = findNestedProperty(sourceFile, arrayPath)
  if (!result) {
    return // 属性不存在，无需移除
  }

  const { property } = result

  // property 可能是 PropertyAssignment 或 ArrayLiteralExpression
  let arrayLiteral
  if (property.getKind() === SyntaxKind.ArrayLiteralExpression) {
    arrayLiteral = property
  } else {
    const initializer = property.getInitializer()
    if (!initializer || initializer.getKind() !== SyntaxKind.ArrayLiteralExpression) {
      return // 不是数组，无需移除
    }
    arrayLiteral = initializer
  }
  const elements = arrayLiteral.getElements()

  // 确定匹配函数
  const matcher =
    typeof element === 'function'
      ? element
      : (text) => {
          if (typeof element === 'string') {
            // 默认精确匹配（规范化引号与空白）；
            // 双向 includes 会把删 "'vue'" 误伤成 "'vue-router'"，故改为显式开启
            const normalized = text.trim().replace(/^['"]|['"]$/g, '')
            const target = element.trim().replace(/^['"]|['"]$/g, '')
            if (options?.partialMatch) {
              return normalized.includes(target) || target.includes(normalized)
            }
            return normalized === target
          }
          return text === element
        }

  // 收集要移除的元素
  const toRemove = []
  for (const el of elements) {
    const text = el.getText()
    if (matcher(text)) {
      toRemove.push(el)
      if (!removeAll) {
        break // 只移除第一个匹配的
      }
    }
  }

  // 移除元素（removeElement 可以接受元素对象）
  for (const el of toRemove) {
    arrayLiteral.removeElement(el)
  }

  sourceFile.saveSync()
}

/**
 * 修改 Vue 文件 script 中的代码（AST 方式）
 * @param {string} filePath - Vue 文件路径
 * @param {function} astModifier - AST 修改函数，接收 SourceFile 对象，直接修改
 */
export function modifyVueScriptAST(filePath, astModifier) {
  const content = fs.readFileSync(filePath, 'utf-8')
  const { descriptor } = parse(content, { filename: filePath })

  // 优先使用 scriptSetup，其次使用 script
  const scriptBlock = descriptor.scriptSetup || descriptor.script

  // 检查文件是否已有 script 标签（解析器可能对空内容返回 null）
  const openTagMatch = content.match(/<script[^>]*>/)
  const closeTagMatch = content.match(/<\/script>/)
  const hasScriptTag = openTagMatch && closeTagMatch

  if (!scriptBlock && !hasScriptTag) {
    // 文件确实没有 script 标签，在 <template 前插入新的
    const templateMatch = content.match(/<template/)
    if (templateMatch && templateMatch.index !== undefined) {
      const insertPos = templateMatch.index
      const project = createProject({ useInMemoryFileSystem: true })
      const sourceFile = project.createSourceFile('temp.ts', '')

      // 执行 AST 修改
      astModifier(sourceFile)

      const modifiedScript = sourceFile.getFullText()
      const newContent =
        content.substring(0, insertPos) +
        '<script setup lang="ts">\n' +
        modifiedScript +
        '\n</script>\n\n' +
        content.substring(insertPos)

      atomicWriteFileSync(filePath, newContent)
      return
    }
    throw new Error('Vue file does not have a script block and cannot add one')
  }

  // 计算内容替换范围
  let contentStart, contentEnd, scriptContent

  if (scriptBlock && scriptBlock.content && scriptBlock.content.trim()) {
    // 解析器返回了 scriptBlock 且有实际内容，使用 loc
    contentStart = scriptBlock.loc.start.offset
    contentEnd = scriptBlock.loc.end.offset
    scriptContent = scriptBlock.content
  } else {
    // 解析器未返回或内容为空，使用正则查找位置
    contentStart = openTagMatch.index + openTagMatch[0].length
    contentEnd = closeTagMatch.index
    scriptContent = content.substring(contentStart, contentEnd)
  }

  // 创建 ts-morph 项目处理 script 内容
  const project = createProject({ useInMemoryFileSystem: true })
  // 去掉 scriptContent 的首部换行再交给 ts-morph，保证回写时可做纯区间替换
  const sourceFile = project.createSourceFile('temp.ts', scriptContent.replace(/^\r?\n/, ''))

  // 执行 AST 修改
  astModifier(sourceFile)

  // 获取修改后的内容
  const modifiedScript = sourceFile.getFullText()

  // 纯区间替换：scriptContent 首部的换行在上方已剥离，这里统一以单个换行开头，
  // 修复此前「手动补 \n + 原文自带换行」导致每次调用累积一个空行的问题（幂等性）
  const newContent =
    content.substring(0, contentStart) + // 保留原有 <script...> 标签
    '\n' +
    modifiedScript + // 替换为修改后的内容
    content.substring(contentEnd) // 保留原有 </script> 标签及之后内容

  atomicWriteFileSync(filePath, newContent)
}

/**
 * 修改 Vue 文件 template 中的代码（AST 方式）
 * @param {string} filePath - Vue 文件路径
 * @param {function} astModifier - 修改函数，接收 (templateAst, templateContent)，返回修改后的 template 内容
 */
export function modifyVueTemplateAST(filePath, astModifier) {
  const content = fs.readFileSync(filePath, 'utf-8')
  const { descriptor } = parse(content, { filename: filePath })

  const templateBlock = descriptor.template
  if (!templateBlock) {
    throw new Error('Vue file does not have a template block')
  }

  // 使用 @vue/compiler-dom 解析 template 内容获取 AST
  const templateContent = templateBlock.content
  const templateAst = parseTemplate(templateContent)

  // 调用修改函数，返回修改后的 template 内容
  const modifiedTemplate = astModifier(templateAst, templateContent)

  // 如果没有修改，直接返回
  if (modifiedTemplate === templateContent) {
    return
  }

  // templateBlock.loc 指向内容位置（不包含标签）
  const contentStart = templateBlock.loc.start.offset
  const contentEnd = templateBlock.loc.end.offset

  const newContent =
    content.substring(0, contentStart) + // 保留原有 <template> 标签
    modifiedTemplate + // 替换为修改后的内容
    content.substring(contentEnd) // 保留原有 </template> 标签及之后内容

  fs.writeFileSync(filePath, newContent)
}

/**
 * 在 Vue template AST 中查找指定标签的节点
 * @param {object} node - AST 节点
 * @param {string} tagName - 要查找的标签名
 * @returns {object|null} 找到的节点或 null
 */
export function findTemplateNode(node, tagName) {
  if (node.tag === tagName) return node
  if (node.children) {
    for (const child of node.children) {
      const found = findTemplateNode(child, tagName)
      if (found) return found
    }
  }
  return null
}

/**
 * 生成占位符注释的正则表达式
 * @param {string} feature - 功能名称 (theme/i18n)
 * @param {string} component - 组件名称 (ThemeSwitcher/LocaleSwitcher)
 * @returns {RegExp} 匹配占位符的正则表达式
 */
function getSlotRegex(feature, component) {
  const marker = `<!--\\s*${feature}:${component}\\s*-->`
  const slotName = feature === 'i18n' ? 'locale-switcher' : 'theme-switcher'
  const slot = `<slot\\s+name=["']${slotName}["']\\s*/>`
  return new RegExp(`(?:${marker}|${slot})`, 'g')
}

/**
 * 检测文件是否包含指定占位符
 * @param {string} filePath - 文件路径
 * @param {string} feature - 功能名称 (theme/i18n)
 * @param {string} component - 组件名称 (ThemeSwitcher/LocaleSwitcher)
 * @returns {boolean} 是否包含占位符
 */
export function hasSlot(filePath, feature, component) {
  if (!fs.existsSync(filePath)) return false
  const content = fs.readFileSync(filePath, 'utf-8')
  return getSlotRegex(feature, component).test(content)
}

/**
 * 替换 Vue 文件中的占位符注释
 * @param {string} filePath - Vue 文件路径
 * @param {string} feature - 功能名称 (theme/i18n)
 * @param {string} component - 组件名称 (ThemeSwitcher/LocaleSwitcher)
 * @param {string} replacement - 替换内容 (<ThemeSwitcher />)
 */
export function replaceSlot(filePath, feature, component, replacement) {
  if (!fs.existsSync(filePath)) return
  let content = fs.readFileSync(filePath, 'utf-8')
  content = content.replace(getSlotRegex(feature, component), replacement)
  fs.writeFileSync(filePath, content)
}
