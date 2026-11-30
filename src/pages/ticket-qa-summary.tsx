import { formatApiDate } from './api-time';
type Ticket = Record<string, unknown>;
export function ticketQaCanClose(ticket: Ticket, viewerId: string, reviewer: boolean, intern = false): boolean {
  return ticket.status === 'RESOLVED' && ticket.qa_status === 'PASSED' &&
    (reviewer || (!intern && ticket.assigned_user_id === viewerId));
}
export function TicketQaBadge({ticket}: {ticket: Ticket}) {
  const state = String(ticket.qa_status ?? '');
  const text = state === 'PASSED' ? ticket.status === 'RESOLVED' ? 'Ready to close' : 'QA passed'
    : state === 'NEEDS_CORRECTION' ? 'Needs correction' : state === 'PENDING' ? 'Awaiting QA' : '';
  return text ? <span className={`ticket-badge ${state === 'PASSED' ? 'status-resolved' : 'status-on_hold'}`}>{text}</span> : null;
}
export default function TicketQaSummary({ticket}: {ticket: Ticket}) {
  const decision = ticket.qa_decision;
  const awaiting = ticket.qa_status === 'PENDING';
  if (!decision && !awaiting) return null;
  return <section className="panel ticket-qa-report" aria-label="QA report">
    <h2>QA report</h2><p><TicketQaBadge ticket={ticket} /></p>
    {awaiting && <p>The current resolution is waiting for QA. A QA pass is required before closure.</p>}
    {decision ? <>
      <p><strong>{awaiting ? 'Previous QA result' : 'Latest QA result'}:</strong> {decision === 'PASS' ? 'Pass' : 'Needs correction'}</p>
      <p><strong>Reviewed by:</strong> {String(ticket.qa_reviewer_name ?? 'Reviewer')} · {formatApiDate(ticket.qa_reviewed_at)}</p>
      <p className="v38-prewrap"><strong>Comment:</strong> {String(ticket.qa_comment ?? '')}</p>
    </> : null}
    {ticket.qa_status === 'NEEDS_CORRECTION' && <p>Make the corrections, record the work in an internal note and submit the ticket for QA again.</p>}
  </section>;
}
