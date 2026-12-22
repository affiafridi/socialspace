import { Link, Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './lib/auth.jsx';
import Shell from './components/Shell.jsx';
import { EmptyState, ErrorState, Spinner } from './components/States.jsx';
import { Login, Register } from './pages/Auth.jsx';
import Feed from './pages/Feed.jsx';
import Profile from './pages/Profile.jsx';
import Search from './pages/Search.jsx';

function NotFound() {
  return (
    <>
      <h1 className="page-title">Page not found</h1>
      <EmptyState title="There's nothing at this address">
        <Link to="/">Go to Home</Link>
      </EmptyState>
    </>
  );
}

export default function App() {
  const { status } = useAuth();

  if (status === 'checking') {
    return (
      <div className="boot">
        <Spinner label="Loading SocialSpace" />
      </div>
    );
  }
  if (status === 'offline') {
    return (
      <div className="boot">
        <ErrorState message="Can't reach the server. Check that it is running, then try again." onRetry={() => window.location.reload()} />
      </div>
    );
  }

  if (status === 'signedOut') {
    return (
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route element={<Shell />}>
        <Route index element={<Feed />} />
        <Route path="search" element={<Search />} />
        <Route path="u/:username" element={<Profile />} />
        <Route path="login" element={<Navigate to="/" replace />} />
        <Route path="register" element={<Navigate to="/" replace />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
