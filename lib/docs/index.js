import { DOC_DEFINITIONS as definitions, DOC_ORDER } from './common.js'
import { generateGameplay } from './gameplay.js'
import { generateAudience } from './audience.js'
import { generateBenefits } from './benefits.js'
import { generateThrills } from './thrills.js'

export const DOC_DEFINITIONS = definitions
export const DOC_KEYS = DOC_ORDER

const GENERATORS = {
  gameplay: generateGameplay,
  audience: generateAudience,
  benefits: generateBenefits,
  thrills: generateThrills,
}

export function generateDocument(key, context) {
  const generator = GENERATORS[key]
  if (!generator) throw new Error(`未知说明文件：${key}`)
  return generator(context)
}
