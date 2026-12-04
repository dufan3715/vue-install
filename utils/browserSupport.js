/**
 * @file 浏览器兼容性提示注入工具
 * @description
 * 根据项目所选功能计算固定浏览器基线，并在 index.html 的模块脚本之前注入
 * 一个纯 ES5 的版本判断脚本。仅提示，不提供 polyfill。
 */

import fs from 'fs-extra'
import { featureManifests } from './featureManifest.js'

const START_MARKER = '<!-- browser-support:start -->'
const END_MARKER = '<!-- browser-support:end -->'

/**
 * Vite 8 默认浏览器基线
 */
export const defaultBrowserBaseline = {
  chrome: 111,
  edge: 111,
  firefox: 114,
  safari: 16.4,
  ios: 16.4,
}

const browserKeys = ['chrome', 'edge', 'firefox', 'safari', 'ios']

const featureKeyByValue = {
  vueRouter: 'feature:vue-router',
  pinia: 'feature:pinia',
  i18n: 'feature:vue-i18n',
  theme: 'feature:theme',
  axios: 'feature:axios',
  jsx: 'feature:jsx',
  tailwindcss: 'feature:tailwindcss',
  less: 'feature:less',
  sass: 'feature:sass',
}

/**
 * 计算所选功能的浏览器兼容基线
 * @param {object} options - 选择项
 * @param {string[]} options.features - 基础功能
 * @param {string[]} options.styleTools - 样式工具
 * @param {string|string[]} options.uiLibrary - UI 库
 * @returns {{ baseline: object, reasons: string[] }}
 */
export function resolveBrowserBaseline({ features = [], styleTools = [], uiLibrary } = {}) {
  const baseline = { ...defaultBrowserBaseline }
  const reasons = []
  const reasonSet = new Set()
  const values = [...features, ...styleTools]
  const uiValues = Array.isArray(uiLibrary) ? uiLibrary : [uiLibrary].filter(Boolean)

  for (const value of [...values, ...uiValues]) {
    const key =
      featureKeyByValue[value] ||
      (uiValues.includes(value) ? `ui-lib:${value}` : `feature:${value}`)
    const support = featureManifests[key]?.browserSupport
    if (!support) continue

    let raised = false
    for (const browser of browserKeys) {
      if (typeof support[browser] === 'number' && support[browser] > baseline[browser]) {
        baseline[browser] = support[browser]
        raised = true
      }
    }

    if (raised && support.reason && !reasonSet.has(support.reason)) {
      reasonSet.add(support.reason)
      reasons.push(support.reason)
    }
  }

  return { baseline, reasons }
}

/**
 * 格式化浏览器基线文案
 * @param {object} baseline - 浏览器版本对象
 * @returns {string}
 */
export function formatBrowserBaseline(baseline) {
  return [
    `Chrome ${baseline.chrome}+`,
    `Edge ${baseline.edge}+`,
    `Firefox ${baseline.firefox}+`,
    `Safari ${baseline.safari}+`,
  ].join(' / ')
}

/**
 * 向 index.html 注入浏览器版本提示
 * @param {string} indexHtmlPath - index.html 路径
 * @param {object} baseline - 浏览器版本基线
 * @returns {boolean} 是否发生注入
 */
export function injectBrowserSupport(indexHtmlPath, baseline = defaultBrowserBaseline) {
  if (!fs.existsSync(indexHtmlPath)) return false

  const content = fs.readFileSync(indexHtmlPath, 'utf-8')
  if (content.includes(START_MARKER)) return false

  const browserSupportHtml = `${START_MARKER}
    <noscript>
      <div class="browser-unsupported-noscript">
        <h1>需要启用 JavaScript</h1>
        <p>当前浏览器禁用了 JavaScript，请启用后重新打开页面。</p>
      </div>
    </noscript>

    <div id="browser-unsupported" hidden role="alert">
      <h1>当前浏览器版本过低</h1>
      <p>当前浏览器可能无法正常显示本页面，请升级浏览器后重新打开。</p>
    </div>

    <style>
      .browser-unsupported-noscript,
      #browser-unsupported {
        box-sizing: border-box;
        padding: 40px 24px;
        color: #1f2937;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
        line-height: 1.7;
      }

      #browser-unsupported {
        display: none;
      }

      #browser-unsupported[hidden] {
        display: none !important;
      }

      .browser-unsupported-noscript h1,
      #browser-unsupported h1 {
        margin: 0 0 8px;
        font-size: 20px;
      }

      .browser-unsupported-noscript p,
      #browser-unsupported p {
        margin: 0;
        color: #4b5563;
      }
    </style>

    <script>
      (function () {
        var baseline = ${JSON.stringify(baseline)}
        var ua = navigator.userAgent || ''
        var match
        var unsupported = false

        if (/MSIE |Trident\\//.test(ua) || /Edge\\//.test(ua)) {
          unsupported = true
        } else if ((match = ua.match(/Edg\\/(\\d+)/))) {
          unsupported = parseInt(match[1], 10) < baseline.edge
        } else if ((match = ua.match(/Chrome\\/(\\d+)/))) {
          unsupported = parseInt(match[1], 10) < baseline.chrome
        } else if ((match = ua.match(/Firefox\\/(\\d+)/))) {
          unsupported = parseInt(match[1], 10) < baseline.firefox
        } else if (
          (match = ua.match(/OS (\\d+)[_.](\\d+).*AppleWebKit/)) &&
          /iPhone|iPad|iPod/.test(ua)
        ) {
          var iosMajor = parseInt(match[1], 10)
          var iosMinor = parseInt(match[2], 10)
          var iosMinParts = String(baseline.ios).split('.')
          var iosMinMajor = parseInt(iosMinParts[0], 10)
          var iosMinMinor = parseInt(iosMinParts[1] || '0', 10)
          unsupported =
            iosMajor < iosMinMajor || (iosMajor === iosMinMajor && iosMinor < iosMinMinor)
        } else if ((match = ua.match(/Version\\/(\\d+)(?:\\.(\\d+))?.*Safari/))) {
          var major = parseInt(match[1], 10)
          var minor = match[2] ? parseInt(match[2], 10) : 0
          var safariMinParts = String(baseline.safari).split('.')
          var safariMinMajor = parseInt(safariMinParts[0], 10)
          var safariMinMinor = parseInt(safariMinParts[1] || '0', 10)
          unsupported =
            major < safariMinMajor || (major === safariMinMajor && minor < safariMinMinor)
        }

        if (unsupported) {
          var fallback = document.getElementById('browser-unsupported')
          var app = document.getElementById('app')
          if (app) app.style.display = 'none'
          if (fallback) {
            fallback.removeAttribute('hidden')
            fallback.style.display = 'block'
          }
        }
      })()
    </script>
    ${END_MARKER}`

  const block = `\n${browserSupportHtml}\n`
  const moduleScriptPattern = /(\s*<script\s+type="module"[\s\S]*?<\/script>)/
  const updated = moduleScriptPattern.test(content)
    ? content.replace(moduleScriptPattern, `${block}$1`)
    : content.replace('</body>', `${block}  </body>`)

  fs.writeFileSync(indexHtmlPath, updated)
  return true
}

export { START_MARKER }
