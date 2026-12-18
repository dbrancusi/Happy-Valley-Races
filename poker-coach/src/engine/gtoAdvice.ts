import { solveSpot } from './solver/solveSpot'
import type { CoachAdvice, SpotInput } from './spotTypes'

export type {
  ActionLine,
  BetSizeRec,
  CoachAdvice,
  SpotInput,
} from './spotTypes'
export type { ThinkingTrace } from './solver/types'

/** Solve the spot with CFR+ (bucket + betting abstraction) and attach a thinking trace. */
export function advise(input: SpotInput): CoachAdvice {
  return solveSpot(input).advice
}

export { solveSpot }
