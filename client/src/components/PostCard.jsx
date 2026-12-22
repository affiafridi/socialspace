import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useToast } from '../lib/toast.jsx';
import { fullDate, timeAgo } from '../lib/format.js';
import Avatar from './Avatar.jsx';
import Comments from './Comments.jsx';
import MediaGallery from './MediaGallery.jsx';
import { CommentIcon, HeartIcon, MoreIcon } from './Icons.jsx';

const MAX_LENGTH = 2000;

function OwnerMenu({ onEdit, onDelete }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (event) => {
      if (event.type === 'keydown' ? event.key === 'Escape' : !ref.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  const choose = (action) => () => {
    setOpen(false);
    action();
  };

  return (
    <div className="menu" ref={ref}>
      <button
        type="button"
        className="icon-button"
        aria-label="Post options"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <MoreIcon size={20} />
      </button>
      {open && (
        <div className="menu__list" role="menu">
          <button type="button" role="menuitem" onClick={choose(onEdit)}>
            Edit post
          </button>
          <button type="button" role="menuitem" className="menu__danger" onClick={choose(onDelete)}>
            Delete post
          </button>
        </div>
      )}
    </div>
  );
}

export default function PostCard({ post, onChange, onDelete }) {
  const toast = useToast();
  const [mode, setMode] = useState('view'); // view | edit | confirmDelete
  const [draft, setDraft] = useState(post.body);
  const [busy, setBusy] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const [liking, setLiking] = useState(false);

  async function toggleLike() {
    if (liking) return;
    setLiking(true);
    const liked = !post.likedByMe;
    // Update immediately, then settle on the server's count.
    onChange({ ...post, likedByMe: liked, likeCount: post.likeCount + (liked ? 1 : -1) });
    try {
      const data = liked ? await api.like(post.id) : await api.unlike(post.id);
      onChange({ ...post, likedByMe: data.liked, likeCount: data.likeCount });
    } catch (err) {
      onChange(post);
      toast(err.message, 'error');
    } finally {
      setLiking(false);
    }
  }

  async function saveEdit(event) {
    event.preventDefault();
    setBusy(true);
    try {
      const data = await api.updatePost(post.id, draft);
      onChange(data.post);
      setMode('view');
      toast('Post updated');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    setBusy(true);
    try {
      await api.deletePost(post.id);
      onDelete(post.id);
      toast('Post deleted');
    } catch (err) {
      toast(err.message, 'error');
      setBusy(false);
    }
  }

  const profile = `/u/${post.author.username}`;
  const canSave = (draft.trim().length > 0 || post.media.length > 0) && draft.length <= MAX_LENGTH;

  return (
    <article className="post">
      <Link to={profile} className="post__avatar" tabIndex={-1} aria-hidden="true">
        <Avatar user={post.author} size={42} />
      </Link>

      <div className="post__main">
        <header className="post__head">
          <p className="post__byline">
            <Link to={profile} className="post__author">
              {post.author.displayName}
            </Link>
            <Link to={profile} className="post__handle" tabIndex={-1}>
              @{post.author.username}
            </Link>
          </p>
          <p className="post__when">
            {post.edited && <span>Edited</span>}
            <time dateTime={post.createdAt} title={fullDate(post.createdAt)}>
              {timeAgo(post.createdAt)}
            </time>
          </p>
          {post.isMine && mode === 'view' && (
            <OwnerMenu
              onEdit={() => {
                setDraft(post.body);
                setMode('edit');
              }}
              onDelete={() => setMode('confirmDelete')}
            />
          )}
        </header>

        {mode === 'edit' ? (
          <form className="post__edit" onSubmit={saveEdit}>
            <textarea
              className="input"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              rows={Math.min(10, Math.max(3, draft.split('\n').length + 1))}
              maxLength={MAX_LENGTH}
              aria-label="Edit post"
              autoFocus
            />
            <div className="post__edit-actions">
              <button type="button" className="button button--quiet" onClick={() => setMode('view')} disabled={busy}>
                Cancel
              </button>
              <button type="submit" className="button" disabled={busy || !canSave}>
                {busy ? 'Saving' : 'Save changes'}
              </button>
            </div>
          </form>
        ) : (
          post.body && <p className="post__body">{post.body}</p>
        )}

        {post.media.length > 0 && <MediaGallery media={post.media} />}

        {mode === 'confirmDelete' && (
          <div className="confirm" role="alertdialog" aria-label="Delete post">
            <p>Delete this post, its attachments and its comments? This can't be undone.</p>
            <div className="confirm__actions">
              <button type="button" className="button button--quiet" onClick={() => setMode('view')} disabled={busy}>
                Keep post
              </button>
              <button type="button" className="button button--danger" onClick={confirmDelete} disabled={busy}>
                {busy ? 'Deleting' : 'Delete post'}
              </button>
            </div>
          </div>
        )}

        <footer className="post__actions">
          <button
            type="button"
            className={`action${post.likedByMe ? ' action--liked' : ''}`}
            onClick={toggleLike}
            aria-pressed={post.likedByMe}
            aria-label={post.likedByMe ? 'Unlike' : 'Like'}
          >
            <HeartIcon size={19} filled={post.likedByMe} />
            <span>{post.likeCount}</span>
          </button>
          <button
            type="button"
            className={`action${showComments ? ' action--active' : ''}`}
            onClick={() => setShowComments((value) => !value)}
            aria-expanded={showComments}
            aria-label={showComments ? 'Hide comments' : 'Show comments'}
          >
            <CommentIcon size={19} />
            <span>{post.commentCount}</span>
          </button>
        </footer>

        {showComments && (
          <Comments postId={post.id} onCountChange={(count) => count !== post.commentCount && onChange({ ...post, commentCount: count })} />
        )}
      </div>
    </article>
  );
}
