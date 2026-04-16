import { readJson, writeJson } from './fs.js';
import { agentsPath } from './workspace.js';
import type { AgentDef, AgentRegistry } from '../types.js';

export function loadAgentRegistry(flockDir: string): AgentRegistry {
  return readJson<AgentRegistry>(agentsPath(flockDir)) ?? {};
}

export async function saveAgentRegistry(
  flockDir: string,
  registry: AgentRegistry
): Promise<void> {
  await writeJson(agentsPath(flockDir), registry);
}

export function listAgents(flockDir: string): string[] {
  return Object.keys(loadAgentRegistry(flockDir)).sort();
}

export function getAgent(flockDir: string, name: string): AgentDef | null {
  const reg = loadAgentRegistry(flockDir);
  return reg[name] ?? null;
}

export async function createAgent(
  flockDir: string,
  name: string,
  def: AgentDef
): Promise<void> {
  const reg = loadAgentRegistry(flockDir);
  reg[name] = def;
  await saveAgentRegistry(flockDir, reg);
}
