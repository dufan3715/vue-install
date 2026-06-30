const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const projectRoot = '/Users/dufan/Desktop/Code/My_project/vue-install';
const pluginRoot = '/Users/dufan/.understand-anything-plugin';

try {
  // 1. 读取 assembled-graph.json
  const graphPath = `${projectRoot}/.understand-anything/intermediate/assembled-graph.json`;
  const graph = JSON.parse(fs.readFileSync(graphPath, 'utf8'));

  // 2. 识别所有文件级节点并进行分层 (Phase 4)
  const fileLevelTypes = new Set(['file', 'config', 'document', 'service', 'pipeline', 'table', 'schema', 'resource', 'endpoint']);
  const fileNodes = graph.nodes.filter(n => fileLevelTypes.has(n.type));

  const layers = [
    {
      id: "layer:cli-entry",
      name: "命令行工具入口层",
      description: "命令行工具的全局入口，负责引导用户进行交互式菜单选择并分发执行对应的命令。",
      nodeIds: []
    },
    {
      id: "layer:core-modules",
      name: "核心创建模块层",
      description: "提供创建独立应用、Monorepo、组件、Hook 和脚手架模板的核心控制逻辑。",
      nodeIds: []
    },
    {
      id: "layer:feature-addons",
      name: "功能特性集成模板",
      description: "定义可按需集成进脚手架应用的各项核心特性（如路由、状态管理、网络请求、主题切换等）及其模板代码。",
      nodeIds: []
    },
    {
      id: "layer:ui-templates",
      name: "UI 框架集成模板",
      description: "为生成的脚手架应用提供各种 UI 框架（如 Ant Design Vue, Element Plus, Vant 等）的布局和典型组件模板。",
      nodeIds: []
    },
    {
      id: "layer:utility-helpers",
      name: "通用工具库",
      description: "为项目底层运行提供支持的通用辅助工具，如基于 ts-morph 的 AST 代码生成和终端交互选择。",
      nodeIds: []
    },
    {
      id: "layer:app-templates",
      name: "Vue 3 脚手架基础模板",
      description: "用于生成目标应用的完整基座工程模板文件，包含基础路由、目录结构和前端入口。",
      nodeIds: []
    },
    {
      id: "layer:project-configs",
      name: "项目配置与说明文档",
      description: "项目自身的配置文件、检查标准和开发指南文档。",
      nodeIds: []
    }
  ];

  fileNodes.forEach(node => {
    const fPath = node.filePath || '';
    if (fPath === 'bin/install.js') {
      layers[0].nodeIds.push(node.id);
    } else if (
      fPath.startsWith('modules/create-app/index.js') ||
      fPath.startsWith('modules/create-monorepo/index.js') ||
      fPath.startsWith('modules/create-components/index.js') ||
      fPath.startsWith('modules/create-examples/index.js') ||
      fPath.startsWith('modules/create-hooks/index.js') ||
      fPath.startsWith('modules/create-features/index.js') ||
      fPath.startsWith('modules/create-ui/index.js') ||
      fPath.startsWith('modules/create-utils/index.js')
    ) {
      layers[1].nodeIds.push(node.id);
    } else if (fPath.startsWith('modules/create-features/') || fPath.startsWith('modules/create-hooks/')) {
      layers[2].nodeIds.push(node.id);
    } else if (fPath.startsWith('modules/create-ui/')) {
      layers[3].nodeIds.push(node.id);
    } else if (fPath.startsWith('utils/')) {
      layers[4].nodeIds.push(node.id);
    } else if (
      fPath.startsWith('modules/create-app/template/') ||
      fPath.startsWith('modules/create-monorepo/template/')
    ) {
      layers[5].nodeIds.push(node.id);
    } else if (
      fPath === 'package.json' ||
      fPath === 'README.md' ||
      fPath === 'eslint.config.js' ||
      fPath === '.commitlintrc.json' ||
      fPath.startsWith('.')
    ) {
      layers[6].nodeIds.push(node.id);
    } else {
      layers[5].nodeIds.push(node.id);
    }
  });

  // 3. 构建学习导览 (Phase 5)
  const tour = [
    {
      order: 1,
      title: "项目简介与核心配置",
      description: "首先从 package.json 和 README.md 了解本项目作为一个 Vue 交互式脚手架生成器的基本组成和依赖配置。",
      nodeIds: ["document:README.md", "config:package.json"]
    },
    {
      order: 2,
      title: "命令行入口与交互引导",
      description: "命令行交互的唯一入口 bin/install.js，使用 inquirer 和 gridSelect 引导用户选择要创建的项目类型。",
      nodeIds: ["file:bin/install.js", "file:utils/gridSelect.js"]
    },
    {
      order: 3,
      title: "独立应用脚手架的创建",
      description: "modules/create-app/index.js 是生成 Vue 3 脚手架独立工程的核心模块。它会根据交互配置，把 create-app/template 里的基础工程复制到用户工作区，并自动注入所需配置。",
      nodeIds: ["file:modules/create-app/index.js", "config:modules/create-app/template/package.json", "file:modules/create-app/template/src/main.ts"]
    },
    {
      order: 4,
      title: "特性按需集成与 AST 自动修改",
      description: "当用户需要添加路由、Pinia 或国际化时，modules/create-features/index.js 会被触发。它借助 utils/tsMorphHelpers.js 进行语法树操作，把路由配置、Store 等核心代码无缝插入到生成的 Vue 应用中。",
      nodeIds: ["file:modules/create-features/index.js", "file:utils/tsMorphHelpers.js", "file:modules/create-features/theme/template/useTheme.ts"]
    },
    {
      order: 5,
      title: "UI 组件与多端支持",
      description: "针对 PC 端和 H5 端，系统提供 Ant Design Vue、Element Plus 和 Vant 的预设布局模板。在模块 modules/create-ui/index.js 的控制下拷贝相应的 UI 封装。",
      nodeIds: ["file:modules/create-ui/index.js", "file:modules/create-ui/ant-design-vue/index.js", "file:modules/create-ui/vant/index.js"]
    }
  ];

  // 4. 组装 KnowledgeGraph JSON (Phase 6)
  const fullGraph = {
    version: "1.0.0",
    project: {
      name: "@qin-ui/vue-install",
      languages: ["css", "html", "javascript", "json", "markdown", "typescript", "vue"],
      frameworks: ["Vue", "Vite", "ESLint", "Prettier", "Husky", "Commitlint"],
      description: "一个多功能的 Vue 开发工具集，提供创建各种 Vue 相关项目和组件的命令行工具。",
      analyzedAt: new Date().toISOString(),
      gitCommitHash: "4930c6c18cae5daa61115e492a35b98c9005a96e"
    },
    nodes: graph.nodes,
    edges: graph.edges,
    layers: layers,
    tour: tour
  };

  fs.writeFileSync(graphPath, JSON.stringify(fullGraph, null, 2), 'utf8');
  console.log('Successfully generated full knowledge graph in intermediate.');

  // 5. 写入 inline-validate 脚本并运行 (Phase 6)
  const validateScriptPath = `${projectRoot}/.understand-anything/tmp/ua-inline-validate.cjs`;
  const validateScriptContent = `#!/usr/bin/env node
const fs = require('fs');
const graphPath = process.argv[2];
const outputPath = process.argv[3];
try {
  const graph = JSON.parse(fs.readFileSync(graphPath, 'utf8'));
  const issues = [], warnings = [];
  if (!Array.isArray(graph.nodes)) { issues.push('graph.nodes is missing or not an array'); graph.nodes = []; }
  if (!Array.isArray(graph.edges)) { issues.push('graph.edges is missing or not an array'); graph.edges = []; }
  const nodeIds = new Set();
  const seen = new Map();
  graph.nodes.forEach((n, i) => {
    if (!n.id) { issues.push(\`Node[\${i}] missing id\`); return; }
    if (!n.type) issues.push(\`Node[\${i}] '\${n.id}' missing type\`);
    if (!n.name) issues.push(\`Node[\${i}] '\${n.id}' missing name\`);
    if (!n.summary) issues.push(\`Node[\${i}] '\${n.id}' missing summary\`);
    if (!n.tags || !n.tags.length) issues.push(\`Node[\${i}] '\${n.id}' missing tags\`);
    if (seen.has(n.id)) issues.push(\`Duplicate node ID '\${n.id}' at indices \${seen.get(n.id)} and \${i}\`);
    else seen.set(n.id, i);
    nodeIds.add(n.id);
  });
  graph.edges.forEach((e, i) => {
    if (!nodeIds.has(e.source)) issues.push(\`Edge[\${i}] source '\${e.source}' not found\`);
    if (!nodeIds.has(e.target)) issues.push(\`Edge[\${i}] target '\${e.target}' not found\`);
  });
  const fileLevelTypes = new Set(['file', 'config', 'document', 'service', 'pipeline', 'table', 'schema', 'resource', 'endpoint']);
  const fileNodes = graph.nodes.filter(n => fileLevelTypes.has(n.type)).map(n => n.id);
  const assigned = new Map();
  if (!Array.isArray(graph.layers)) { if (graph.layers) warnings.push('graph.layers is not an array'); graph.layers = []; }
  if (!Array.isArray(graph.tour)) { if (graph.tour) warnings.push('graph.tour is not an array'); graph.tour = []; }
  graph.layers.forEach(layer => {
    (layer.nodeIds || []).forEach(id => {
      if (!nodeIds.has(id)) issues.push(\`Layer '\${layer.id}' refs missing node '\${id}'\`);
      if (assigned.has(id)) issues.push(\`Node '\${id}' appears in multiple layers\`);
      assigned.set(id, layer.id);
    });
  });
  fileNodes.forEach(id => {
    if (!assigned.has(id)) issues.push(\`File node '\${id}' not in any layer\`);
  });
  graph.tour.forEach((step, i) => {
    (step.nodeIds || []).forEach(id => {
      if (!nodeIds.has(id)) issues.push(\`Tour step[\${i}] refs missing node '\${id}'\`);
    });
  });
  const withEdges = new Set([
    ...graph.edges.map(e => e.source),
    ...graph.edges.map(e => e.target)
  ]);
  graph.nodes.forEach(n => {
    if (!withEdges.has(n.id)) warnings.push(\`Node '\${n.id}' has no edges (orphan)\`);
  });
  const stats = {
    totalNodes: graph.nodes.length,
    totalEdges: graph.edges.length,
    totalLayers: graph.layers.length,
    tourSteps: graph.tour.length,
    nodeTypes: graph.nodes.reduce((a, n) => { a[n.type] = (a[n.type]||0)+1; return a; }, {}),
    edgeTypes: graph.edges.reduce((a, e) => { a[e.type] = (a[e.type]||0)+1; return a; }, {})
  };
  fs.writeFileSync(outputPath, JSON.stringify({ issues, warnings, stats }, null, 2));
  process.exit(0);
} catch (err) { process.stderr.write(err.message + '\\n'); process.exit(1); }
`;
  fs.writeFileSync(validateScriptPath, validateScriptContent, 'utf8');

  console.log('Running inline validation...');
  const reviewOutputPath = `${projectRoot}/.understand-anything/intermediate/review.json`;
  execSync(`node "${validateScriptPath}" "${graphPath}" "${reviewOutputPath}"`, { stdio: 'inherit' });

  // 6. 读取验证结果
  const review = JSON.parse(fs.readFileSync(reviewOutputPath, 'utf8'));
  console.log('Validation results:', JSON.stringify(review, null, 2));

  if (review.issues.length > 0) {
    console.error('Validation failed! Issues found:', review.issues);
    process.exit(1);
  }

  // 7. 保存最终知识图谱到 .understand-anything/knowledge-graph.json (Phase 7)
  const finalGraphPath = `${projectRoot}/.understand-anything/knowledge-graph.json`;
  fs.writeFileSync(finalGraphPath, JSON.stringify(fullGraph, null, 2), 'utf8');
  console.log('Successfully saved knowledge-graph.json!');

  // 8. 写入 meta.json
  const metaPath = `${projectRoot}/.understand-anything/meta.json`;
  const meta = {
    lastAnalyzedAt: new Date().toISOString(),
    gitCommitHash: "4930c6c18cae5daa61115e492a35b98c9005a96e",
    version: "1.0.0",
    analyzedFiles: review.stats.totalNodes
  };
  fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2), 'utf8');
  console.log('Successfully wrote meta.json!');

} catch (e) {
  console.error('Error during workflow execution:', e);
  process.exit(1);
}
