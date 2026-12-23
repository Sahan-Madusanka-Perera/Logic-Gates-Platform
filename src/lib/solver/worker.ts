import { type Expr, literalCount } from '@/lib/logic/expression';
import { type Proof, prove, simplestForm, type Solution, solveSimplification, type Target, waysToSolve, type Way } from '@/lib/logic/lawSolver';

export type SolverRequest = { id: number } & ({ type: 'solve'; expr: Expr; target: Target } | { type: 'prove'; left: Expr; right: Expr });

export interface ProofAnswer {
  proof: Proof;
  /** The same proof without the Redundancy law, when the first one needs it. */
  basic: Proof | null;
}

export interface SolveAnswer {
  ways: Way[];
  /** A form with even fewer letters than the answer, when reaching it by laws takes far too many lines. */
  shorter: Expr | null;
}

export type SolverResponse = { id: number } & (SolveAnswer | ProofAnswer);

/** More lines than anyone would write in an exam. */
const TOO_LONG = 10;

const linesIn = (s: Solution) => (s.complete ? s.steps.length : Infinity);

/**
 * The ways a tutor would show. Now and then the form with the fewest letters is a
 * product of sums that takes dozens of lines to reach; the simplest SOP (or POS) is
 * then the sensible answer, and the shorter form is only mentioned.
 */
export function tutorWays(expr: Expr, target: Target, timeLimit = LIMIT): SolveAnswer {
  const ways = (t: Target) => waysToSolve(expr, { target: t, timeLimit });
  const direct = solveSimplification(expr, { target });
  if (target !== 'fewest' || linesIn(direct) <= TOO_LONG) return { ways: ways(target), shorter: null };
  const [best] = (['sop', 'pos'] as const).map((t) => ({ t, solution: solveSimplification(expr, { target: t }) })).sort((a, b) => linesIn(a.solution) - linesIn(b.solution));
  if (!best || linesIn(best.solution) > linesIn(direct) - 4) return { ways: ways(target), shorter: null };
  const shortest = simplestForm(expr);
  const reached = best.solution.steps[best.solution.steps.length - 1]?.expr ?? expr;
  return { ways: ways(best.t), shorter: literalCount(shortest) < literalCount(reached) ? shortest : null };
}

/** Longer limits than the page would use: the search runs beside the page, and slow phones need the time. */
const LIMIT = 9000;

export function answer(request: SolverRequest): SolverResponse {
  if (request.type === 'solve') return { id: request.id, ...tutorWays(request.expr, request.target) };
  const proof = prove(request.left, request.right, { timeLimit: LIMIT });
  const steps = proof.equal ? (proof.kind === 'direct' ? proof.steps : proof.kind === 'meet' ? [...proof.left, ...proof.right] : []) : [];
  const basic = steps.some((s) => s.law === 'Redundancy law') ? prove(request.left, request.right, { timeLimit: LIMIT, withoutRedundancy: true }) : null;
  return { id: request.id, proof, basic: basic?.equal && (basic.kind === 'direct' || basic.kind === 'meet') ? basic : null };
}

if (typeof document === 'undefined' && typeof self !== 'undefined' && 'postMessage' in self) {
  self.addEventListener('message', (e: MessageEvent<SolverRequest>) => self.postMessage(answer(e.data)));
}
