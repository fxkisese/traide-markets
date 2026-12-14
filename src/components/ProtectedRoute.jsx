import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../lib/AuthContext';
import { Card, Empty } from './ui';

export default function ProtectedRoute({ admin, children }) {
  const { user, isLoading, isAdmin } = useAuth();
  if (isLoading) return null;
  if (!user || (admin && !isAdmin)) {
    return (
      <Card className="mx-auto mt-10 max-w-lg">
        <Empty icon={ShieldAlert} title="Admin access required" body="This area is restricted to platform administrators. Switch role in Profile → Settings while in local mode." />
      </Card>
    );
  }
  return children;
}
