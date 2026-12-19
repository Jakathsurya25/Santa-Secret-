import { Link } from 'react-router-dom';
import { Gift, ArrowLeft } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="container page-wrap">
      <div className="empty-state" style={{ maxWidth: 560, margin: '60px auto' }}>
        <Gift size={40} color="var(--berry-600)" />
        <h3>This page slipped under the wrapping paper.</h3>
        <p>We couldn&apos;t find the page you were looking for. Head back to continue organizing your exchange.</p>
        <Link to="/" className="btn btn-primary">
          <ArrowLeft size={16} /> Back home
        </Link>
      </div>
    </div>
  );
}
