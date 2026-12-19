import { Clock, Sparkles, CheckCircle2, UserX } from 'lucide-react';

export default function StatusBadge({ status }) {
  switch (status) {
    case 'drawn':
      return (
        <span className="badge badge-berry">
          <Sparkles size={13} /> Drawn &amp; Active
        </span>
      );
    case 'completed':
      return (
        <span className="badge badge-forest">
          <CheckCircle2 size={13} /> Completed
        </span>
      );
    case 'dropped':
      return (
        <span className="badge badge-cream">
          <UserX size={13} /> Dropped Out
        </span>
      );
    default:
      return (
        <span className="badge badge-gold">
          <Clock size={13} /> Open for Joining
        </span>
      );
  }
}
