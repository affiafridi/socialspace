import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { useToast } from '../lib/toast.jsx';
import { fullDate, timeAgo } from '../lib/format.js';
import Avatar from './Avatar.jsx';
import { ErrorState, Spinner } from './States.jsx';

const MAX_LENGTH = 500;

export default function Comments({ postId, onCountChange }) {
  const { user } = useAuth();
  const toast = useToast();
  const [state, setState] = useState({ status: 'loading', comments: [], error: '' });
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);

  async function load() {
    setState((current) => ({ ...current, status: 'loading' }));
    try {
      const data = await api.comments(postId);
      setState({ status: 'ready', comments: data.comments, error: '' });
      onCountChange(data.comments.length);
    } catch (err) {
      setState({ status: 'error', comments: [], error: err.message });
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [postId]);

  async function submit(event) {
    event.preventDefault();
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    try {
      const data = await api.addComment(postId, body);
      const comments = [...state.comments, data.comment];
      setState({ status: 'ready', comments, error: '' });
      onCountChange(comments.length);
      setDraft('');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setSending(false);
    }
  }

  async function remove(comment) {
    try {
      await api.deleteComment(comment.id);
      const comments = state.comments.filter((item) => item.id !== comment.id);
      setState({ status: 'ready', comments, error: '' });
      onCountChange(comments.length);
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  return (
    <section className="comments" aria-label="Comments">
      {state.status === 'loading' && <Spinner label="Loading comments" />}
      {state.status === 'error' && <ErrorState message={state.error} onRetry={load} />}

      {state.status === 'ready' && state.comments.length > 0 && (
        <ul className="comments__list">
          {state.comments.map((comment) => (
            <li key={comment.id} className="comment">
              <Link to={`/u/${comment.author.username}`} tabIndex={-1} aria-hidden="true">
                <Avatar user={comment.author} size={30} />
              </Link>
              <div className="comment__body">
                <p className="comment__head">
                  <Link to={`/u/${comment.author.username}`} className="comment__author">
                    {comment.author.displayName}
                  </Link>
                  <time dateTime={comment.createdAt} title={fullDate(comment.createdAt)}>
                    {timeAgo(comment.createdAt)}
                  </time>
                  {comment.canDelete && (
                    <button type="button" className="text-button text-button--danger" onClick={() => remove(comment)}>
                      Delete
                    </button>
                  )}
                </p>
                <p className="comment__text">{comment.body}</p>
              </div>
            </li>
          ))}
        </ul>
      )}

      {state.status === 'ready' && (
        <form className="comment-form" onSubmit={submit}>
          <Avatar user={user} size={30} />
          <input
            className="input"
            type="text"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            maxLength={MAX_LENGTH}
            placeholder={state.comments.length ? 'Add a comment' : 'Be the first to comment'}
            aria-label="Add a comment"
          />
          <button type="submit" className="button button--quiet" disabled={!draft.trim() || sending}>
            {sending ? 'Sending' : 'Comment'}
          </button>
        </form>
      )}
    </section>
  );
}
