import { useEffect, useState } from 'react';
import ExpandablePanel from '../expandable-panel';
import ActivityDetails from '../activity-details';
import { formatApiDate } from '../api-time';
import { uiLabel } from '../ui-label';

type Activity = { id: string; action: string; actor_name?: string; created_at: string; details: unknown };
export default function ContentActivity({ kind, id, revision, request }: {
  kind: 'KNOWLEDGE' | 'SERVICE'; id: string; revision: number;
  request: (path: string, init?: RequestInit) => Promise<unknown>;
}) {
  const [items, setItems] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setError('');
    void request(`/content-activity/${kind}/${encodeURIComponent(id)}`, {signal:controller.signal})
      .then(data => { if (!controller.signal.aborted) setItems((data as {items:Activity[]}).items); })
      .catch(failure => { if (!controller.signal.aborted) setError(failure.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [kind,id,revision,request]);
  return <ExpandablePanel title="Activity timeline" defaultOpen>
    {error ? <p role="alert">{error}</p> : loading ? <p role="status">Loading activity…</p> : null}
    {!loading && !error && !items.length ? <p>No recorded activity yet.</p> : null}
    {items.map(item => <article className="work-item" key={item.id}><div>
      <strong>{uiLabel(item.action)}</strong>
      <p>{item.actor_name || 'System'} · {formatApiDate(item.created_at)}</p>
      <ActivityDetails details={item.details}/>
    </div></article>)}
    <p className="hint">Latest 200 events. Older entries show only the details originally recorded.</p>
  </ExpandablePanel>;
}
