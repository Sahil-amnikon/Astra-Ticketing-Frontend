import { useEffect, useState } from 'react';
import './review-pending-badge.css';

export type ReviewKind = 'CHANGE' | 'PROBLEM' | 'KNOWLEDGE' | 'SERVICE' | 'TICKET';
export const reviewQueueChanged = () => window.dispatchEvent(new Event('astra:review-queue-changed'));

export function pendingReviewUrls(kind: ReviewKind, templates: boolean): string[] {
  if (kind === 'TICKET') return ['/api/tickets?scope=review&page=1&pageSize=1'];
  const query = '?status=PENDING&page=1&pageSize=1';
  if (kind === 'CHANGE') return ['/api/changes/reviews' + query, ...(templates ? ['/api/changes/template-reviews' + query] : [])];
  return [(kind === 'KNOWLEDGE' ? '/api/knowledge-reviews' : `/api/delivery-reviews/${kind}`) + query];
}

// Reuse the same server-scoped totals as Review CM/PM/KB/services. Never count
// the first page's rows, which would undercount queues larger than one page.
export default function ReviewPendingBadge({kind, userId, includeTemplates = false}: {
  kind: ReviewKind; userId: string; includeTemplates?: boolean;
}) {
  const scope = `${userId}:${kind}:${includeTemplates}`;
  const [state, setState] = useState<{scope: string; count?: number; failed?: boolean}>({scope});
  useEffect(() => {
    let active = true;
    let current: AbortController | undefined;
    setState({scope});
    async function load() {
      if (document.visibilityState === 'hidden') return;
      current?.abort();
      const controller = new AbortController();
      current = controller;
      const timeout = window.setTimeout(() => controller.abort(), 15000);
      try {
        const totals = await Promise.all(pendingReviewUrls(kind, includeTemplates).map(async url => {
          const response = await fetch(url, {cache: 'no-store', signal: controller.signal});
          if (!response.ok) throw Error('Unable to load pending reviews.');
          const data: unknown = await response.json();
          const total = (data as {total?: unknown} | null)?.total;
          if (typeof total !== 'number' || !Number.isSafeInteger(total) || total < 0) throw Error('Invalid review total.');
          return total;
        }));
        if (active && current === controller && !controller.signal.aborted) setState({scope, count: totals.reduce((a, b) => a + b, 0)});
      } catch {
        // A failed request must not look like an empty queue or an up-to-date count.
        if (active && current === controller) setState({scope, failed: true});
      } finally { window.clearTimeout(timeout); }
    }
    const refresh = () => { void load(); };
    refresh();
    const interval = window.setInterval(refresh, 30000);
    window.addEventListener('focus', refresh);
    window.addEventListener('online', refresh);
    window.addEventListener('astra:review-queue-changed', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      active = false; current?.abort(); window.clearInterval(interval);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('online', refresh);
      window.removeEventListener('astra:review-queue-changed', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [scope, kind, includeTemplates]);
  const value = state.scope === scope ? state : undefined;
  const count = value?.count;
  const message = value?.failed ? 'Pending count unavailable; open reviews to check the queue.'
    : count === undefined ? 'Loading pending reviews.'
    : `${count} pending ${kind === 'TICKET' ? 'tickets awaiting QA' : kind === 'CHANGE' && includeTemplates ? 'changes and templates' : 'requests'} in your permitted review queue.`;
  return <span className={`review-pending-badge${value?.failed ? ' is-unavailable' : count === 0 ? ' is-empty' : ''}`}
    title={message} aria-label={message} role="status" aria-live="polite" aria-atomic="true">
    {value?.failed ? '!' : count === undefined ? '…' : count > 99 ? '99+' : count}
  </span>;
}
