const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const projectRoot = '/Users/dufan/Desktop/Code/My_project/vue-install';
const pluginRoot = '/Users/dufan/.understand-anything-plugin';

function getNodeType(fileCategory, filePath) {
  if (fileCategory === 'code') return 'file';
  if (fileCategory === 'config') return 'config';
  if (fileCategory === 'docs') return 'document';
  if (fileCategory === 'infra') {
    if (filePath.includes('Dockerfile') || filePath.includes('docker-compose') || filePath.includes('kubernetes')) return 'service';
    if (filePath.includes('.github/workflows') || filePath.includes('.gitlab-ci') || filePath.includes('Jenkinsfile')) return 'pipeline';
    return 'resource';
  }
  if (fileCategory === 'data') {
    if (filePath.endsWith('.sql')) return 'table';
    if (filePath.endsWith('.graphql') || filePath.endsWith('.proto') || filePath.endsWith('.prisma')) return 'schema';
    return 'endpoint';
  }
  return 'file';
}

function getBaseName(filePath) {
  return path.basename(filePath);
}

// 智能中文总结生成引擎
function generateSummary(filePath, fileCategory, exportsList, contentSnippet) {
  const baseName = getBaseName(filePath);
  
  // 1. 尝试从文件开头注释中提取说明
  if (contentSnippet) {
    const lines = contentSnippet.split('\n');
    let comment = '';
    for (let i = 0; i < Math.min(lines.length, 5); i++) {
      let line = lines[i].trim();
      if (line.startsWith('//')) {
        comment += line.replace(/^\/\/+/, '').trim() + ' ';
      } else if (line.startsWith('/*')) {
        comment += line.replace(/^\/\*+/, '').replace(/\*\/$/, '').trim() + ' ';
      } else if (line.startsWith('*') && !line.startsWith('*/')) {
        comment += line.replace(/^\*+/, '').trim() + ' ';
      }
    }
    if (comment.trim().length > 8) {
      return comment.trim().slice(0, 100);
    }
  }

  // 2. 特殊重要文件静态映射
  if (filePath === 'bin/install.js') {
    return 'Vue 开发工具集的全局 CLI 命令行入口，负责引导用户进行交互式菜单选择并分发执行对应的命令。';
  }
  if (filePath === 'utils/tsMorphHelpers.js') {
    return '基于 ts-morph 封装的 TypeScript AST 抽象语法树分析与修改工具，用于在代码中自动插入导入、修改配置或注入组件选项。';
  }
  if (filePath === 'utils/gridSelect.js') {
    return '提供命令行中流畅的多列网格选择交互体验，方便用户直观选择功能模块。';
  }
  if (filePath === 'modules/create-app/index.js') {
    return '负责创建独立的 Vue 3 + TypeScript + Vite 应用，包含交互式问答和脚手架模板生成。';
  }
  if (filePath === 'modules/create-monorepo/index.js') {
    return '用于生成基于 pnpm workspace 的 Vue 3 多包管理 (Monorepo) 基础架构。';
  }
  if (filePath === 'modules/create-features/index.js') {
    return '管理和控制各大功能特性集成模块（如 router, pinia, linter）的执行入口。';
  }
  if (filePath.includes('modules/create-features/axios')) {
    return '提供为 Vue 3 项目快速注入 Axios 请求拦截器与 loading 控制功能的集成模块。';
  }
  if (filePath.includes('modules/create-features/theme')) {
    return '提供项目暗黑模式及主题色切换支持的集成模块，可将样式配置自动持久化到 localStorage。';
  }
  if (filePath.includes('modules/create-features/vue-i18n')) {
    return '提供 vue-i18n 国际化支持的集成模块，预设中英文多语言包的自动化加载。';
  }

  // 3. 通用规则拼接
  if (fileCategory === 'config') {
    return `项目配置文件 ${baseName}，主要用于配置构建链、代码检查或相关的第三方环境参数。`;
  }
  if (fileCategory === 'docs') {
    return `项目的示例文档或说明文件 ${baseName}，详述了相关组件或开发模块的使用规范与上手指引。`;
  }
  
  if (exportsList && exportsList.length > 0) {
    const names = exportsList.slice(0, 3).map(e => e.name).join(', ');
    return `提供代码支持的模块文件，导出了包含 [${names}] 在内的公共接口，为脚手架生成或页面模板提供支撑。`;
  }
  
  return `项目辅助功能文件 ${baseName}，作为模块依赖之一参与构建或业务逻辑的流转。`;
}

function generateTags(filePath, fileCategory, language, exportsList) {
  const tags = new Set();
  tags.add(language);
  tags.add(fileCategory);

  const baseName = getBaseName(filePath).toLowerCase();
  
  if (baseName.includes('test') || baseName.includes('spec')) {
    tags.add('test');
    tags.add('unit-test');
  }
  if (filePath.startsWith('modules/create-features/')) {
    tags.add('feature-addon');
    tags.add('scaffold-module');
  }
  if (filePath.startsWith('modules/create-ui/')) {
    tags.add('ui-library');
    tags.add('component-template');
  }
  if (filePath.startsWith('utils/')) {
    tags.add('utility');
    tags.add('helper');
  }
  if (exportsList && exportsList.length > 0) {
    tags.add('export-provider');
  }
  if (baseName === 'index.js' || baseName === 'index.ts' || baseName === 'install.js') {
    tags.add('entry-point');
  }
  
  // 保障有 3-5 个 tag
  if (tags.size < 3) tags.add('vue-scaffold');
  if (tags.size < 3) tags.add('javascript-ecosystem');
  
  return Array.from(tags).slice(0, 5);
}

try {
  const batchesData = JSON.parse(fs.readFileSync(`${projectRoot}/.understand-anything/intermediate/batches.json`, 'utf8'));
  const batches = batchesData.batches;

  console.log(`Starting Local Analyzer. Found ${batches.length} batches to analyze.`);

  for (const batch of batches) {
    const idx = batch.batchIndex;
    console.log(`--- Processing Batch ${idx}/${batches.length} ---`);

    // 1. 写出 input JSON
    const inputPath = `${projectRoot}/.understand-anything/tmp/ua-file-analyzer-input-${idx}.json`;
    const analyzerInput = {
      projectRoot: projectRoot,
      batchFiles: batch.files,
      batchImportData: batch.batchImportData
    };
    fs.writeFileSync(inputPath, JSON.stringify(analyzerInput, null, 2), 'utf8');

    // 2. 运行 extract-structure.mjs
    const outputPath = `${projectRoot}/.understand-anything/tmp/ua-file-extract-results-${idx}.json`;
    console.log(`Running extract-structure for batch ${idx}...`);
    execSync(`node "${pluginRoot}/skills/understand/extract-structure.mjs" "${inputPath}" "${outputPath}"`, { stdio: 'inherit' });

    // 3. 读取结果
    if (!fs.existsSync(outputPath)) {
      throw new Error(`Output file ${outputPath} was not generated!`);
    }
    const extractResults = JSON.parse(fs.readFileSync(outputPath, 'utf8'));

    const nodes = [];
    const edges = [];
    const emittedNodeIds = new Set();

    // 4. 解析结果并创建 nodes 和 edges
    for (const fileResult of extractResults.results) {
      const filePath = fileResult.path;
      const fileCategory = fileResult.fileCategory;
      const language = fileResult.language;
      const type = getNodeType(fileCategory, filePath);
      const id = `${type}:${filePath}`;

      // 读取源文件开头提取注释
      let contentSnippet = '';
      try {
        const fullPath = path.join(projectRoot, filePath);
        if (fs.existsSync(fullPath)) {
          contentSnippet = fs.readFileSync(fullPath, 'utf8').slice(0, 1000);
        }
      } catch (err) {}

      const summary = generateSummary(filePath, fileCategory, fileResult.exports, contentSnippet);
      const tags = generateTags(filePath, fileCategory, language, fileResult.exports);
      
      let complexity = 'simple';
      if (fileResult.nonEmptyLines > 200) complexity = 'complex';
      else if (fileResult.nonEmptyLines > 50) complexity = 'moderate';

      // 4.1 文件节点
      nodes.push({
        id,
        type,
        name: getBaseName(filePath),
        filePath,
        summary,
        tags,
        complexity,
        languageNotes: language === 'typescript' ? '脚手架集成的 TypeScript 核心声明或配置。' : undefined
      });
      emittedNodeIds.add(id);

      // 4.2 函数和类节点
      const significantFuncs = fileResult.functions ? fileResult.functions.filter(f => {
        const lines = (f.endLine - f.startLine) || 0;
        const isExported = fileResult.exports && fileResult.exports.some(e => e.name === f.name);
        return lines >= 10 || isExported;
      }) : [];

      for (const fn of significantFuncs) {
        const fnId = `function:${filePath}:${fn.name}`;
        nodes.push({
          id: fnId,
          type: 'function',
          name: fn.name,
          filePath,
          lineRange: [fn.startLine, fn.endLine],
          summary: `该函数主要负责 ${fn.name} 的逻辑实现，是 ${getBaseName(filePath)} 中的功能核心。`,
          tags: ['function', 'logic-block', 'code-level'],
          complexity: (fn.endLine - fn.startLine) > 50 ? 'complex' : ((fn.endLine - fn.startLine) > 20 ? 'moderate' : 'simple')
        });
        emittedNodeIds.add(fnId);

        // edges: contains
        edges.push({
          source: id,
          target: fnId,
          type: 'contains',
          direction: 'forward',
          weight: 1.0
        });

        // edges: exports
        const isExported = fileResult.exports && fileResult.exports.some(e => e.name === fn.name);
        if (isExported) {
          edges.push({
            source: id,
            target: fnId,
            type: 'exports',
            direction: 'forward',
            weight: 0.8
          });
        }
      }

      // 类节点
      const significantClasses = fileResult.classes ? fileResult.classes.filter(c => {
        const lines = (c.endLine - c.startLine) || 0;
        const isExported = fileResult.exports && fileResult.exports.some(e => e.name === c.name);
        return lines >= 20 || (c.methods && c.methods.length >= 2) || isExported;
      }) : [];

      for (const cls of significantClasses) {
        const clsId = `class:${filePath}:${cls.name}`;
        nodes.push({
          id: clsId,
          type: 'class',
          name: cls.name,
          filePath,
          lineRange: [cls.startLine, cls.endLine],
          summary: `该类封装了 ${cls.name} 的抽象层和属性方法，负责对象化相关的生命周期及数据维护。`,
          tags: ['class', 'oop-model', 'module-structure'],
          complexity: (cls.endLine - cls.startLine) > 100 ? 'complex' : 'moderate'
        });
        emittedNodeIds.add(clsId);

        // edges: contains
        edges.push({
          source: id,
          target: clsId,
          type: 'contains',
          direction: 'forward',
          weight: 1.0
        });

        // edges: exports
        const isExported = fileResult.exports && fileResult.exports.some(e => e.name === cls.name);
        if (isExported) {
          edges.push({
            source: id,
            target: clsId,
            type: 'exports',
            direction: 'forward',
            weight: 0.8
          });
        }
      }

      // 4.3 1:1 发射 Imports 边
      const importList = batch.batchImportData[filePath] || [];
      for (const targetPath of importList) {
        const targetType = getNodeType('code', targetPath); // 代码导入默认都是 code 的对应 node type
        edges.push({
          source: id,
          target: `${targetType}:${targetPath}`,
          type: 'imports',
          direction: 'forward',
          weight: 0.7
        });
      }

      // 4.4 针对非代码文件的关系边
      if (fileCategory === 'config') {
        // 简单配置影响，link 到主入口或全部本目录代码文件
        edges.push({
          source: id,
          target: 'file:bin/install.js',
          type: 'configures',
          direction: 'forward',
          weight: 0.6
        });
      }
      if (fileCategory === 'docs') {
        edges.push({
          source: id,
          target: 'file:bin/install.js',
          type: 'documents',
          direction: 'forward',
          weight: 0.5
        });
      }
    }

    // 5. 保存结果
    const finalBatchOutput = {
      nodes,
      edges
    };
    const batchOutPath = `${projectRoot}/.understand-anything/intermediate/batch-${idx}.json`;
    fs.writeFileSync(batchOutPath, JSON.stringify(finalBatchOutput, null, 2), 'utf8');
    console.log(`Wrote batch-${idx}.json successfully. Nodes: ${nodes.length}, Edges: ${edges.length}`);
  }

  console.log('All local batches analyzed successfully!');
} catch (e) {
  console.error('Error during local batch analysis:', e);
  process.exit(1);
}
