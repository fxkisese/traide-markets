import { Navigate } from 'react-router-dom';

/** The Terminal now lives in the NSE Hub as its Terminal tab; old links and bookmarks land there. */
export default function Terminal() {
  return <Navigate to="/NSEHub?tab=terminal" replace />;
}
