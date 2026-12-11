import { useMemo } from 'react';
import { renderRich } from '../lib/rich';

interface Props {
  text: string;
  /** block = akapity i listy; inline = jedna linia (pytania, odpowiedzi) */
  block?: boolean;
  className?: string;
}

export function Rich({ text, block = false, className }: Props) {
  const html = useMemo(() => renderRich(text, { block }), [text, block]);
  const Tag = block ? 'div' : 'span';
  return <Tag className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}
