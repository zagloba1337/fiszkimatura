import { ChevronLeft } from 'lucide-react';
import { Link } from 'react-router-dom';

export function BackLink({ to, label }: { to: string; label: string }) {
  return (
    <Link to={to} className="back-link">
      <ChevronLeft aria-hidden size={20} strokeWidth={2.5} /> {label}
    </Link>
  );
}
