import { readFileSync } from 'node:fs'
import path from 'node:path'

export const SKILL_SPECS = [
  { name: 'games-rea-gameplay', dir: 'games-rea-gameplay' },
  { name: 'games-rea-audience', dir: 'games-rea-audience' },
  { name: 'games-rea-benefits', dir: 'games-rea-benefits' },
  { name: 'games-rea-thrills', dir: 'games-rea-thrills' },
]

function parseSkillText(raw, expectedName) {
  const match = /^---\s*\n([\s\S]*?)\n---\s*\n([\s\S]*)$/.exec(raw)
  if (!match) throw new Error(`Skill ${expectedName} 缺少 frontmatter。`)
  const meta = {}
  for (const line of match[1].split(/\r?\n/)) {
    const pair = /^([A-Za-z][A-Za-z0-9_-]*):\s*(.*)$/.exec(line)
    if (pair) meta[pair[1]] = pair[2].trim()
  }
  if (meta.name !== expectedName) throw new Error(`Skill 名称不匹配：${meta.name} ≠ ${expectedName}`)
  return { name: meta.name, description: meta.description ?? '', content: match[2].trim() + '\n' }
}

export function loadSkillDefinitions(pluginRoot) {
  return SKILL_SPECS.map(spec => {
    const file = path.join(pluginRoot, 'skills', spec.dir, 'SKILL.md')
    const parsed = parseSkillText(readFileSync(file, 'utf8'), spec.name)
    return {
      name: parsed.name,
      description: parsed.description,
      content: parsed.content,
      path: file,
      whenToUse: '当「游戏REA」生成对应说明文件，或用户明确要求使用这个 Skill 时。',
      source: 'custom',
      provider: 'games-rea',
      invocation: { modelInvocable: true, userInvocable: true },
      resourceBase: { kind: 'directory', path: path.dirname(file) },
    }
  })
}

/**
 * Publish the four skill bodies into the Host skill registry (global layer), so
 * the agent can load them with the ordinary `skill` tool and the plugin page
 * documents exactly the same procedure it executes for every task.
 */
export function registerGameReaSkills(ctx, pluginRoot) {
  const registry = ctx.get('skills') ?? ctx.skills
  if (!registry) return () => {}
  const definitions = loadSkillDefinitions(pluginRoot)
  const disposers = definitions.map(definition => registry.register(definition))
  return () => { for (const dispose of disposers.reverse()) { try { dispose() } catch { /* already gone */ } } }
}
