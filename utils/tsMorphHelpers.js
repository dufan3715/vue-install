import { Project } from 'ts-morph'

/**
 * 使用ts-morph添加import语句的辅助函数
 * @param {string} filePath - 文件路径
 * @param {object} importDeclaration - import声明对象
 * @param {string} [importDeclaration.defaultImport] - 默认导入名称
 * @param {string[]} [importDeclaration.namedImports] - 命名导入数组
 * @param {string} [importDeclaration.namespaceImport] - 命名空间导入名称
 * @param {string} importDeclaration.moduleSpecifier - 模块路径
 * @param {string} [importDeclaration.referenceImport] - 参考导入的模块路径，用于定位插入位置
 * @param {string} [importDeclaration.position] - 插入位置：'before' 或 'after'，默认为 'after'，仅在指定 referenceImport 时有效
 */
export function addImport(filePath, importDeclaration) {
  const project = new Project()
  const sourceFile = project.addSourceFileAtPath(filePath)

  // 检查是否已经存在相同的import
  const existingImport = sourceFile.getImportDeclarations().find((imp) => {
    const moduleSpecifier = imp.getModuleSpecifierValue()
    return moduleSpecifier === importDeclaration.moduleSpecifier
  })

  if (existingImport) {
    // 如果存在相同的import，检查是否需要合并命名导入
    if (importDeclaration.namedImports && existingImport.getNamedImports) {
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

    // 如果指定了参考导入，则在参考导入的位置插入
    if (importDeclaration.referenceImport) {
      const referenceImportDecl = sourceFile.getImportDeclarations().find((imp) => {
        const moduleSpecifier = imp.getModuleSpecifierValue()
        return moduleSpecifier === importDeclaration.referenceImport
      })

      if (referenceImportDecl) {
        const position = importDeclaration.position || 'after'
        // 获取所有导入声明的索引
        const allImports = sourceFile.getImportDeclarations()
        const referenceIndex = allImports.indexOf(referenceImportDecl)

        if (referenceIndex !== -1) {
          if (position === 'before') {
            // 在参考导入之前插入
            sourceFile.insertImportDeclaration(referenceIndex, importOptions)
          } else {
            // 在参考导入之后插入
            sourceFile.insertImportDeclaration(referenceIndex + 1, importOptions)
          }
        } else {
          // 如果找不到索引，使用默认方式添加
          sourceFile.addImportDeclaration(importOptions)
        }
      } else {
        // 如果找不到参考导入，使用默认方式添加
        sourceFile.addImportDeclaration(importOptions)
      }
    } else {
      // 没有指定参考导入，使用默认方式添加（ts-morph会自动放在合适位置）
      sourceFile.addImportDeclaration(importOptions)
    }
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
  const project = new Project()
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
        // 移除命名导入 - 获取所有导入名称，避免在循环中调用getName()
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
        // 移除命名空间导入
        if (
          imp.getNamespaceImport()?.getText() === `import * as ${importDeclaration.namespaceImport}`
        ) {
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
