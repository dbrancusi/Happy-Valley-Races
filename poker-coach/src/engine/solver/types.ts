export type SolverActionId =
  | 'fold'
  | 'check'
  | 'call'
  | 'bet_33'
  | 'bet_50'
  | 'bet_75'
  | 'bet_100'
  | 'raise_50'
  | 'raise_100'
  | 'all_in'

export type ActionMix = {
  action: SolverActionId
  label: string
  freq: number
  ev: number
  chips: number
}

export type ThinkingStep = {
  id: string
  title: string
  detail: string
  metrics?: { label: string; value: string }[]
}

export type ThinkingTrace = {
  method: 'CFR+'
  iterations: number
  bucketCount: number
  exploitabilityBb: number
  heroBucket: number
  treeLabel: string
  steps: ThinkingStep[]
  heroMix: ActionMix[]
  villainResponseMix: ActionMix[]
  bucketEquityRows: { bucket: number; weight: number; eqVsHero: number }[]
}

export type SolveProgress = {
  phase: string
  pct: number
}
