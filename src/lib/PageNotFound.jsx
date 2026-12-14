import { Link } from 'react-router-dom';
import { Button } from '../components/ui';

export default function PageNotFound() {
  return (
    <div className="grid min-h-[60vh] place-items-center text-center">
      <div>
        <p className="num text-7xl font-bold text-gradient">404</p>
        <p className="mt-3 text-sm text-slate-400">This ticker isn't listed. The page you're looking for doesn't exist.</p>
        <Link to="/"><Button variant="primary" className="mt-6">Back to command centre</Button></Link>
      </div>
    </div>
  );
}
