import type { Expr } from '@/lib/logic/expression';
import type { Target } from '@/lib/logic/lawSolver';
import type { ProofAnswer, SolveAnswer, SolverRequest, SolverResponse } from './worker';

type Body = { type: 'solve'; expr: Expr; target: Target } | { type: 'prove'; left: Expr; right: Expr };

let worker: Worker | null = null;
let counter = 0;
const waiting = new Map<number, { resolve: (r: SolverResponse) => void; request: SolverRequest }>();

const onPage = async (request: SolverRequest) => (await import('./worker')).answer(request);

function start(): Worker | null {
  if (typeof Worker === 'undefined') return null;
  try {
    const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    w.addEventListener('message', (e: MessageEvent<SolverResponse>) => {
      waiting.get(e.data.id)?.resolve(e.data);
      waiting.delete(e.data.id);
    });
    // Old browsers without module workers still get their answers, worked out on the page itself.
    w.addEventListener('error', () => {
      w.terminate();
      worker = null;
      for (const { resolve, request } of waiting.values()) void onPage(request).then(resolve);
      waiting.clear();
    });
    return w;
  } catch {
    return null;
  }
}

function ask(body: Body): Promise<SolverResponse> {
  const request = { ...body, id: ++counter } as SolverRequest;
  // A new question replaces the one being worked on.
  if (waiting.size > 0) {
    worker?.terminate();
    worker = null;
    waiting.clear();
  }
  worker ??= start();
  if (!worker) return onPage(request);
  return new Promise((resolve) => {
    waiting.set(request.id, { resolve, request });
    worker?.postMessage(request);
  });
}

/** Several ways to simplify an expression, worked out beside the page so that typing never freezes. */
export const solveWays = async (expr: Expr, target: Target): Promise<SolveAnswer> => (await ask({ type: 'solve', expr, target })) as { id: number } & SolveAnswer;

/** A proof that two expressions are equal, or a row where they differ. */
export const proveEqual = async (left: Expr, right: Expr): Promise<ProofAnswer> => (await ask({ type: 'prove', left, right })) as { id: number } & ProofAnswer;
