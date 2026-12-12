import { reportIssueUrl } from '../config';
import type { Item, Topic } from '../content/schema';

export function ItemFooter({ item, topic }: { item: Item; topic: Topic }) {
  const url = reportIssueUrl(item.id, topic.title);
  if (!url) return null;
  return (
    <div className="item-footer">
      {url && (
        <a href={url} target="_blank" rel="noreferrer" className="link-muted">
          Zgłoś błąd
        </a>
      )}
    </div>
  );
}
