import { useCallback, useEffect, useRef, useState } from 'react';
import PostCard from './PostCard.jsx';
import { ErrorState, Spinner } from './States.jsx';
import { useToast } from '../lib/toast.jsx';

// Loads pages of posts with `fetchPage(cursor)` and keeps the list in sync
// with edits, deletes and new posts. `key` resets the list (e.g. another profile).
export function usePosts(fetchPage, key = '') {
  const toast = useToast();
  const [state, setState] = useState({ status: 'loading', posts: [], nextCursor: null, error: '', loadingMore: false });
  const request = useRef(0);
  const fetchRef = useRef(fetchPage);
  fetchRef.current = fetchPage;
  const stateRef = useRef(state);
  stateRef.current = state;

  const load = useCallback(async () => {
    const id = ++request.current;
    setState({ status: 'loading', posts: [], nextCursor: null, error: '', loadingMore: false });
    try {
      const data = await fetchRef.current(null);
      if (id === request.current) setState({ status: 'ready', posts: data.posts, nextCursor: data.nextCursor, error: '', loadingMore: false });
    } catch (err) {
      if (id === request.current) setState({ status: 'error', posts: [], nextCursor: null, error: err.message, loadingMore: false });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, key]);

  const loadMore = useCallback(async () => {
    const id = request.current;
    const cursor = stateRef.current.nextCursor;
    if (!cursor || stateRef.current.loadingMore) return;
    setState((current) => ({ ...current, loadingMore: true }));
    try {
      const data = await fetchRef.current(cursor);
      if (id !== request.current) return;
      setState((current) => {
        const known = new Set(current.posts.map((post) => post.id));
        return {
          ...current,
          posts: [...current.posts, ...data.posts.filter((post) => !known.has(post.id))],
          nextCursor: data.nextCursor,
          loadingMore: false,
        };
      });
    } catch (err) {
      toast(err.message, 'error');
      setState((current) => ({ ...current, loadingMore: false }));
    }
  }, [toast]);

  const add = useCallback((post) => setState((current) => ({ ...current, posts: [post, ...current.posts] })), []);
  const replace = useCallback(
    (post) => setState((current) => ({ ...current, posts: current.posts.map((item) => (item.id === post.id ? post : item)) })),
    [],
  );
  const remove = useCallback((id) => setState((current) => ({ ...current, posts: current.posts.filter((item) => item.id !== id) })), []);

  return { ...state, reload: load, loadMore, add, replace, remove };
}

export default function PostList({ feed, empty }) {
  if (feed.status === 'loading') return <Spinner label="Loading posts" />;
  if (feed.status === 'error') return <ErrorState message={feed.error} onRetry={feed.reload} />;
  if (feed.posts.length === 0) return empty;

  return (
    <>
      <div className="post-list">
        {feed.posts.map((post) => (
          <PostCard key={post.id} post={post} onChange={feed.replace} onDelete={feed.remove} />
        ))}
      </div>
      {feed.nextCursor && (
        <div className="more">
          <button type="button" className="button button--quiet" onClick={feed.loadMore} disabled={feed.loadingMore}>
            {feed.loadingMore ? 'Loading' : 'Show more posts'}
          </button>
        </div>
      )}
    </>
  );
}
