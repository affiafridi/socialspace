import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import Avatar from '../components/Avatar.jsx';
import PostCard from '../components/PostCard.jsx';
import { SearchIcon } from '../components/Icons.jsx';
import { EmptyState, ErrorState, Spinner } from '../components/States.jsx';

export default function Search() {
  const [params, setParams] = useSearchParams();
  const [term, setTerm] = useState(params.get('q') || '');
  const [state, setState] = useState({ status: 'idle', users: [], posts: [], error: '' });
  const [attempt, setAttempt] = useState(0);
  const query = term.trim();

  // Search as the user types, a moment after they stop; drop stale responses.
  useEffect(() => {
    if (query.length < 2) {
      setState({ status: 'idle', users: [], posts: [], error: '' });
      setParams({}, { replace: true });
      return undefined;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setState((current) => ({ ...current, status: 'loading' }));
      setParams({ q: query }, { replace: true });
      try {
        const data = await api.search(query, controller.signal);
        setState({ status: 'ready', users: data.users, posts: data.posts, error: '' });
      } catch (err) {
        if (err.name !== 'AbortError') setState({ status: 'error', users: [], posts: [], error: err.message });
      }
    }, 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, attempt]);

  const replacePost = (post) => setState((current) => ({ ...current, posts: current.posts.map((item) => (item.id === post.id ? post : item)) }));
  const removePost = (id) => setState((current) => ({ ...current, posts: current.posts.filter((item) => item.id !== id) }));
  const nothingFound = state.status === 'ready' && !state.users.length && !state.posts.length;

  return (
    <>
      <h1 className="page-title">Search</h1>

      <form className="search" role="search" onSubmit={(event) => event.preventDefault()}>
        <SearchIcon size={19} />
        <input
          type="search"
          value={term}
          onChange={(event) => setTerm(event.target.value)}
          placeholder="Search people and posts"
          aria-label="Search people and posts"
          autoFocus
        />
      </form>

      {state.status === 'idle' && <EmptyState title="Find people and posts">Type a name, a username or a word from a post.</EmptyState>}
      {state.status === 'loading' && <Spinner label="Searching" />}
      {state.status === 'error' && <ErrorState message={state.error} onRetry={() => setAttempt((value) => value + 1)} />}
      {nothingFound && <EmptyState title={`Nothing matches "${query}"`}>Try a shorter word or a different spelling.</EmptyState>}

      {state.status === 'ready' && state.users.length > 0 && (
        <section aria-labelledby="people-heading">
          <h2 className="section-title" id="people-heading">
            People
          </h2>
          <ul className="people">
            {state.users.map((person) => (
              <li key={person.id}>
                <Link to={`/u/${person.username}`} className="person">
                  <Avatar user={person} size={42} />
                  <span className="person__text">
                    <span className="person__name">
                      {person.displayName} <span className="person__handle">@{person.username}</span>
                    </span>
                    {person.bio && <span className="person__bio">{person.bio}</span>}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {state.status === 'ready' && state.posts.length > 0 && (
        <section aria-labelledby="posts-heading">
          <h2 className="section-title" id="posts-heading">
            Posts
          </h2>
          <div className="post-list">
            {state.posts.map((post) => (
              <PostCard key={post.id} post={post} onChange={replacePost} onDelete={removePost} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
