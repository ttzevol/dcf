# DCF估值工作台

交互式折现现金流（Discounted Cash Flow，DCF）估值工具，帮助金融从业者快速构建现金流预测、核对关键假设并实时可视化估值结果。

## 功能特性
- **可配置现金流预测**：支持自定义预测年限与逐年自由现金流输入，金额统一按“亿元”展示。
- **终值与资本结构建模**：内置终值增长率（Gordon Growth）计算，支持净债务、流通股等桥接参数。
- **结果速览与图表**：实时展示现金流现值、终值现值、企业价值/股权价值，并以 ECharts 可视化呈现贡献结构。
- **AI 参数预填（可选）**：集成 `src/services/aiPrefill.ts`，可依据公司名称调用后端/达摩盘接口获取估值草稿数据。
- **专业化 UI 体验**：基于 Element Plus 打造分栏布局、提示信息与粘性结果面板，兼顾桌面与移动端。

## 技术栈
- [Vue 3](https://vuejs.org/) + [Vite](https://vite.dev/) + TypeScript
- [Pinia](https://pinia.vuejs.org/) 状态管理
- [Element Plus](https://element-plus.org/) 组件库
- [ECharts](https://echarts.apache.org/) 可视化
- [Vitest](https://vitest.dev/) 单元测试、[ESLint](https://eslint.org/) 代码规范、[Prettier](https://prettier.io/) 格式化

## 目录结构
```
src/
├─ main.ts              # 应用入口，注册 Pinia、Vue Router、Element Plus
├─ App.vue              # 布局壳层与顶部导航
├─ router/              # 路由配置
├─ views/HomeView.vue   # 估值主页面（嵌入 DcfForm）
├─ components/
│  ├─ DcfForm.vue       # 参数输入、AI 预填、估值结果展示
│  ├─ DcfChart.vue      # 现金流/终值现值可视化
│  └─ ...               # 其他基础组件
├─ lib/dcf.ts           # DCF 核心计算逻辑
└─ services/aiPrefill.ts# AI 预填服务封装
```

## 快速开始
> 需要 Node.js ^20.19.0 或 >=22.12.0。

```bash
npm install        # 安装依赖
npm run dev        # 启动开发服务
npm run build      # 生产构建（含类型检查）
npm run test:unit  # 运行 Vitest 单测
npm run lint       # ESLint 检查并自动修复
```

## 环境变量说明
| 变量名 | 作用 | 默认值 | 备注 |
| --- | --- | --- | --- |
| `VITE_AI_PREFILL_URL` | 后端代理地址，负责安全调用模型服务 | 空 | 推荐在生产环境配置 |
| `VITE_AI_API_KEY` | 调用后端代理时附带的 Bearer Token | 空 | 与 `VITE_AI_PREFILL_URL` 配套使用 |
| `VITE_DASHSCOPE_BASE_URL` | 达摩盘 OpenAI 兼容接口根地址 | `https://dashscope.aliyuncs.com/compatible-mode/v1` | 仅在无代理时、本地调试使用 |
| `VITE_DASHSCOPE_API_KEY` | 达摩盘 API 密钥 | 空 | 未配置时将阻止直连调用 |
| `VITE_DASHSCOPE_MODEL` | 调用模型名称 | `qwen-plus` | 可根据账号能力调整 |

> 若已配置 `VITE_AI_PREFILL_URL`，系统会优先走后端代理；否则在本地开发场景下允许直连达摩盘接口，但需谨慎保管密钥。

## 使用流程
1. 在“基础参数”区域输入预测年数、折现率、终值增长率及净债务、流通股假设。
2. 在“现金流”列表中逐年填写自由现金流（单位：亿元，可填负值）。
3. 点击**立即计算**，右侧结果面板即时更新现值、EV/股权价值以及每股估值。
4. 如需快速获取草稿数据，可输入公司名称/股票代码并使用 **AI 预填** 按钮，再对返回结果逐项校准。
5. 展开“AI 返回内容”可查看原始响应，便于验证数据来源和单位换算。

## DCF 模型概览
- **现金流现值**：`PV_FCF = Σ FCF_t / (1 + WACC)^t`
- **终值（Gordon Growth）**：`TV = FCF_T × (1 + g) / (WACC - g)`，需满足 `g < WACC`
- **企业价值**：`EV = PV_FCF + PV_TV`
- **股权价值/每股价值**：`Equity = EV - NetDebt`；`Value_per_share = Equity / SharesOutstanding`

核心计算实现在 `src/lib/dcf.ts`，并通过 `computeDCF` 函数统一对输入进行折现、终值计算与股权桥接。异常输入（如折现率 ≤ 0、终值增长率 ≥ 折现率）会抛出错误，确保模型假设合理。

## 质量保障
- Vitest 单测覆盖基础组件与公式逻辑
- ESLint + Prettier 保持代码风格一致
- Element Plus 的表单校验与提示降低输入错误概率

## 数据安全提示
- 建议在生产环境通过后端代理调用第三方模型服务，避免在浏览器侧暴露密钥。
- 请始终核对 AI 预填数据与最新财报、研报，确保估值假设准确可靠。
