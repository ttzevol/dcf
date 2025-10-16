// AI Prefill service: fetches DCF inputs
// 优先调用后端代理(VITE_AI_PREFILL_URL)。若未配置，则可在开发环境下直接调用达摩盘(百炼)OpenAI兼容接口。
// 直连前端暴露密钥存在风险，仅用于本地开发调试；生产请务必配置后端代理。

export interface DcfPrefillData {
  companyName?: string
  cashFlows?: number[]
  discountRate?: number
  terminalGrowthRate?: number
  netDebt?: number
  sharesOutstanding?: number
  // 调试与展示所需的可选元数据
  _rawResponse?: string
  _dashscopeResponse?: unknown
  _model?: string
  _prompt?: string
}

function normalize(data: Partial<DcfPrefillData>): DcfPrefillData {
  return {
    companyName: data.companyName,
    cashFlows: Array.isArray(data.cashFlows)
      ? data.cashFlows.map(Number).filter((v) => Number.isFinite(v))
      : undefined,
    discountRate:
      typeof data.discountRate === 'number'
        ? data.discountRate
        : (Number(data.discountRate) || undefined),
    terminalGrowthRate:
      typeof data.terminalGrowthRate === 'number'
        ? data.terminalGrowthRate
        : (Number(data.terminalGrowthRate) || undefined),
    netDebt:
      typeof data.netDebt === 'number' ? data.netDebt : (Number(data.netDebt) || undefined),
    sharesOutstanding:
      typeof data.sharesOutstanding === 'number'
        ? data.sharesOutstanding
        : (Number(data.sharesOutstanding) || undefined),
  }
}

const SHARE_SUFFIX_PATTERN = /(-?\d+(?:\.\d+)?)\s*(亿股|亿份|万股|万份|千股|千份|百股|百份|股|份)/g
const SHARE_UNIT_FACTORS: Record<string, number> = {
  亿股: 1e8,
  亿份: 1e8,
  万股: 1e4,
  万份: 1e4,
  千股: 1e3,
  千份: 1e3,
  百股: 1e2,
  百份: 1e2,
  股: 1,
  份: 1,
}

const AMOUNT_SUFFIX_PATTERN = /(-?\d+(?:\.\d+)?)\s*(万亿|千亿|百亿|十亿|亿元|亿)/g
const AMOUNT_UNIT_FACTORS: Record<string, number> = {
  万亿: 1e4,
  千亿: 1e3,
  百亿: 1e2,
  十亿: 1e1,
  亿元: 1,
  亿: 1,
}

function toPlainNumberString(value: number): string {
  if (!Number.isFinite(value)) {
    return String(value)
  }
  const str = value.toString()
  if (!/e/i.test(str)) {
    return str
  }
  return value.toLocaleString('en-US', { useGrouping: false, maximumFractionDigits: 15 })
}

function extractJsonSnippet(raw: string): string | null {
  if (!raw) return null
  const trimmed = raw.trim().replace(/^\uFEFF/, '')
  if (trimmed.startsWith('{')) return trimmed
  const match = raw.match(/\{[\s\S]*\}/)
  return match ? match[0].replace(/^\uFEFF/, '') : null
}

function stripAmountUnits(snippet: string): string {
  return snippet.replace(AMOUNT_SUFFIX_PATTERN, (_, num: string, unit: string) => {
    const factor = AMOUNT_UNIT_FACTORS[unit]
    if (!factor) return num
    const parsed = Number(num)
    if (!Number.isFinite(parsed)) return num
    return toPlainNumberString(parsed * factor)
  })
}

function stripShareUnits(snippet: string): string {
  return snippet.replace(SHARE_SUFFIX_PATTERN, (_, num: string, unit: string) => {
    const factor = SHARE_UNIT_FACTORS[unit]
    if (!factor) return num
    const parsed = Number(num)
    if (!Number.isFinite(parsed)) return num
    return toPlainNumberString(parsed * factor)
  })
}

function normalizeJsonSnippet(snippet: string): string {
  const basicNormalized = snippet
    .replace(/^\uFEFF/, '')
    .replace(/，/g, ',')
    .replace(/：/g, ':')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
  const withoutAmountUnits = stripAmountUnits(basicNormalized)
  return stripShareUnits(withoutAmountUnits)
}

function parsePrefillPayload(raw: string): Partial<DcfPrefillData> {
  const candidate = extractJsonSnippet(raw)
  if (!candidate) {
    throw new Error('AI返回内容缺少可解析的JSON对象，请手动输入参数。')
  }

  const normalizedSnippet = normalizeJsonSnippet(candidate)

  try {
    return JSON.parse(normalizedSnippet)
  } catch (error) {
    throw new Error('AI返回内容格式异常，无法解析为JSON，请手动输入参数。')
  }
}

async function callBackendPrefill(url: string, apiKey?: string, companyQuery?: string) {
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
    },
    body: JSON.stringify({
      company: companyQuery,
      fields: ['cashFlows', 'discountRate', 'terminalGrowthRate', 'netDebt', 'sharesOutstanding'],
    }),
  })
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new Error(`AI预填请求失败: ${res.status} ${text}`)
  }
  const text = await res.text()
  let data: Partial<DcfPrefillData> = {}
  if (text.trim()) {
    try {
      data = parsePrefillPayload(text)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'AI预填响应解析失败'
      throw new Error(message)
    }
  }
  return { ...normalize(data), _rawResponse: text }
}

async function callDashScopeDirect(companyQuery: string): Promise<DcfPrefillData> {
  const baseURL = (import.meta.env.VITE_DASHSCOPE_BASE_URL as string | undefined) ||
    'https://dashscope.aliyuncs.com/compatible-mode/v1' // 北京地域；国际请使用 https://dashscope-intl.aliyuncs.com/compatible-mode/v1
  const apiKey = import.meta.env.VITE_DASHSCOPE_API_KEY as string | undefined
  const model = (import.meta.env.VITE_DASHSCOPE_MODEL as string | undefined) || 'qwen-plus'

  if (!apiKey) {
    throw new Error('未配置 VITE_DASHSCOPE_API_KEY（直连仅用于本地开发）')
  }

  const endpoint = `${baseURL}/chat/completions`
  const systemPrompt = '你是金融助手。请依据公司名称返回DCF估值所需字段的JSON，字段包括：companyName、cashFlows(数组)、discountRate(百分数小数)、terminalGrowthRate(百分数小数)、netDebt、sharesOutstanding。所有金额字段请直接返回数字，不要附加单位字符。只返回纯JSON，不要解释。'

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: companyQuery },
      ],
    }),
  })

  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new Error(`DashScope调用失败: ${res.status} ${text}`)
  }

  const json = await res.json()
  const content: string | undefined = json?.choices?.[0]?.message?.content
  if (!content) {
    throw new Error('DashScope返回内容为空或格式异常')
  }

  let parsed: Partial<DcfPrefillData>
  try {
    parsed = parsePrefillPayload(content)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'AI返回内容解析失败'
    throw new Error(message)
  }

  return { ...normalize(parsed), _rawResponse: content, _dashscopeResponse: json, _model: model, _prompt: systemPrompt }
}

export async function fetchDcfPrefill(companyQuery: string): Promise<DcfPrefillData> {
  const url = import.meta.env.VITE_AI_PREFILL_URL as string | undefined
  const apiKey = import.meta.env.VITE_AI_API_KEY as string | undefined

  if (url) {
    // 优先调用后端代理
    return await callBackendPrefill(url, apiKey, companyQuery)
  }

  // 后端未配置时，允许直连 DashScope 进行开发调试
  return await callDashScopeDirect(companyQuery)
}
