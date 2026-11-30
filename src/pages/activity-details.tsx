import { uiLabel } from './ui-label';
import { formatApiDate } from './api-time';

function object(value: unknown): Record<string, unknown> {
  if (typeof value === 'string') { try { return object(JSON.parse(value)); } catch { return {}; } }
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}
const names: Record<string, string> = {
  ownerUserId: 'Owner', owner_user_id: 'Owner', assigned_user_id: 'Assigned to', category_id: 'Category', client_id: 'Organization',
  rootCause: 'Root cause', root_cause: 'Root cause', body: 'Content', update_note: 'Task note',
  implementation_plan: 'Implementation plan', test_plan: 'Testing and validation', rollback_plan: 'Rollback plan',
  planned_start: 'Planned start', planned_end: 'Planned end', contentTitle: 'Title', errorMessage: 'Error message',
  articleType: 'Article type', reviewDate: 'Next review date', change_type: 'Change type', downtime_minutes: 'Downtime (minutes)',
};
function fieldName(field: string) { return names[field] ?? uiLabel(field.replace(/([a-z])([A-Z])/g, '$1 $2').replaceAll('_', ' ').toUpperCase()); }
function valueText(value: unknown, field: string, references: Record<string, unknown>): string {
  if (value === null || value === undefined || value === '') return 'None';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'string' && references[value]) return String(references[value]);
  if (Array.isArray(value)) return value.map(item => valueText(item, field, references)).join(', ') || 'None';
  if (typeof value === 'object') return JSON.stringify(value);
  if (/^(planned_|actual_).*|reviewDate$/.test(field)) return formatApiDate(value);
  return uiLabel(value).replace(/\[\[KB_IMAGE:[a-f0-9]{64}\]\]/g, '[Image]');
}
export function describeActivityDetails(raw: unknown): string[] {
  const details = object(raw), before = object(details.before), after = object(details.after), references = object(details.references);
  const lines: string[] = [];
  for (const field of Object.keys(after)) {
    if (JSON.stringify(before[field]) === JSON.stringify(after[field])) continue;
    const old = valueText(before[field], field, references), next = valueText(after[field], field, references);
    lines.push(`${fieldName(field)}: ${old} → ${next}`);
  }
  if (!Object.keys(after).length) {
    const previous = details.previousStatus ?? details.beforeStatus;
    const next = details.afterStatus ?? details.status;
    if (previous !== undefined && next !== undefined && next !== null && previous !== next)
      lines.push(`Status: ${valueText(previous, 'status', references)} → ${valueText(next, 'status', references)}`);
    for (const field of ['title', 'name', 'priority', 'risk', 'changeType', 'updateType', 'decision', 'outcome', 'ticketNumber', 'ticketId', 'fileName'])
      if (details[field] !== undefined && details[field] !== null) lines.push(`${fieldName(field)}: ${valueText(details[field], field, references)}`);
    const fields = Array.isArray(details.changedFields) ? details.changedFields : [];
    if (fields.length) lines.push(`Changed: ${fields.map(field => fieldName(String(field))).join(', ')}`);
  }
  for (const field of ['body', 'note', 'reason', 'comment']) {
    if (typeof details[field] === 'string' && details[field]) lines.push(`${fieldName(field)}: ${details[field]}`);
  }
  const input = object(details.input);
  for (const [field, value] of Object.entries(input)) {
    if (field in after || value === null) continue;
    lines.push(`${fieldName(field)}: ${valueText(value, field, references)}`);
  }
  return [...new Set(lines)];
}
export default function ActivityDetails({ details }: { details: unknown }) {
  return <div className="activity-change-details">{describeActivityDetails(details).map((line, index) => <p key={index} style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{line}</p>)}</div>;
}
