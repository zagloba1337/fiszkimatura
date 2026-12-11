import { reportIssueUrl } from '../config';
import type { Item, Topic } from '../content/schema';

export function ItemFooter({ item, topic }: { item: Item; topic: Topic }) {
  const url = reportIssueUrl(item.id, topic.title);
  if (item.status === 'verified' && !url) return null;
  return (
    <div className="item-footer">
      {item.status === 'draft' && (
        <span className="badge" title="Treść wygenerowana, jeszcze niesprawdzona przez człowieka">
          niesprawdzone
        </span>
      )}
      {url && (
        <a href={url} target="_blank" rel="noreferrer" className="link-muted">
          Zgłoś błąd
        </a>
      )}
    </div>
  );
}
