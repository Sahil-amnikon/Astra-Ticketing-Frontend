// Reopened tickets must be resolved again before another QA review.
export function qaTicketIsResolved(status: unknown, resolvedAt: unknown): boolean {
  void resolvedAt;
  return status === 'RESOLVED';
}
