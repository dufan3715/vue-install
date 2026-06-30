const fs = require('fs');
const { execSync } = require('child_process');

const projectRoot = '/Users/dufan/Desktop/Code/My_project/vue-install';
const pluginRoot = '/Users/dufan/.understand-anything-plugin';

try {
  // 1. 读取 scan-project 的结果
  const scanFilesPath = `${projectRoot}/.understand-anything/tmp/ua-scan-files.json`;
  const scanData = JSON.parse(fs.readFileSync(scanFilesPath, 'utf8'));

  // 2. 生成 extract-import-map 的输入文件
  const importInputPath = `${projectRoot}/.understand-anything/tmp/ua-import-map-input.json`;
  const importInput = {
    projectRoot: projectRoot,
    files: scanData.files
  };
  fs.writeFileSync(importInputPath, JSON.stringify(importInput, null, 2), 'utf8');

  // 3. 执行 extract-import-map.mjs 提取依赖
  const importOutputPath = `${projectRoot}/.understand-anything/tmp/ua-import-map-output.json`;
  console.log('Running extract-import-map...');
  execSync(`node "${pluginRoot}/skills/understand/extract-import-map.mjs" "${importInputPath}" "${importOutputPath}"`, { stdio: 'inherit' });

  // 4. 读取依赖图结果
  const importData = JSON.parse(fs.readFileSync(importOutputPath, 'utf8'));

  // 5. 合并并组装最终的 scan-result.json
  // 根据 requirements:
  // languages 列表应为 Step B 中统计出的所有语言去重并字母排序
  const detectedLanguages = Object.keys(scanData.stats.byLanguage).sort();

  // frameworks 从 package.json & README 中识别出来
  const frameworks = ["Vue", "Vite", "ESLint", "Prettier", "Husky", "Commitlint"];

  // 组装最终 JSON
  const finalResult = {
    name: "@qin-ui/vue-install",
    description: "一个多功能的 Vue 开发工具集，提供创建各种 Vue 相关项目和组件的命令行工具。",
    languages: detectedLanguages,
    frameworks: frameworks,
    files: scanData.files,
    totalFiles: scanData.totalFiles,
    filteredByIgnore: scanData.filteredByIgnore || 0,
    estimatedComplexity: scanData.estimatedComplexity || 'moderate',
    importMap: importData.importMap
  };

  const scanResultPath = `${projectRoot}/.understand-anything/intermediate/scan-result.json`;
  fs.writeFileSync(scanResultPath, JSON.stringify(finalResult, null, 2), 'utf8');
  console.log('Successfully wrote scan-result.json to intermediate!');
} catch (e) {
  console.error('Error during assembly:', e);
  process.exit(1);
}
