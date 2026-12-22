import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { useToast } from '../lib/toast.jsx';
import { monthYear, plural } from '../lib/format.js';
import Avatar from '../components/Avatar.jsx';
import PostList, { usePosts } from '../components/PostList.jsx';
import { EmptyState, ErrorState, Spinner } from '../components/States.jsx';

const BIO_LENGTH = 160;

function EditProfile({ profile, onSaved, onCancel }) {
  const { setUser } = useAuth();
  const toast = useToast();
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [bio, setBio] = useState(profile.bio);
  const [avatar, setAvatar] = useState(null); // { file, preview }
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const fileInput = useRef(null);

  useEffect(() => () => avatar && URL.revokeObjectURL(avatar.preview), [avatar]);

  function chooseAvatar(event) {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    if (!/\.(jpe?g|png|gif|webp)$/i.test(file.name)) return setError('Choose a JPG, PNG, GIF or WebP image.');
    if (file.size > 2 * 1024 * 1024) return setError('Profile pictures can be up to 2 MB.');
    setError('');
    setAvatar({ file, preview: URL.createObjectURL(file) });
  }

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      let { user } = await api.updateProfile({ displayName, bio });
      if (avatar) {
        const form = new FormData();
        form.append('avatar', avatar.file);
        ({ user } = await api.updateAvatar(form));
      }
      setUser(user);
      onSaved(user);
      toast('Profile updated');
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <form className="profile-edit" onSubmit={submit}>
      <div className="profile-edit__avatar">
        <Avatar user={{ ...profile, avatarUrl: avatar?.preview || profile.avatarUrl }} size={72} />
        <input ref={fileInput} type="file" className="visually-hidden" accept=".jpg,.jpeg,.png,.gif,.webp" tabIndex={-1} onChange={chooseAvatar} />
        <button type="button" className="button button--quiet" onClick={() => fileInput.current.click()}>
          Change picture
        </button>
      </div>

      <label className="field">
        <span className="field__label">Name</span>
        <input className="input" value={displayName} onChange={(event) => setDisplayName(event.target.value)} maxLength={50} required />
      </label>

      <label className="field">
        <span className="field__label">Bio</span>
        <textarea className="input" value={bio} onChange={(event) => setBio(event.target.value)} maxLength={BIO_LENGTH} rows={3} />
        <span className="field__hint">{BIO_LENGTH - bio.length} characters left</span>
      </label>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      <div className="profile-edit__actions">
        <button type="button" className="button button--quiet" onClick={onCancel} disabled={saving}>
          Cancel
        </button>
        <button type="submit" className="button" disabled={saving || !displayName.trim()}>
          {saving ? 'Saving' : 'Save changes'}
        </button>
      </div>
    </form>
  );
}

export default function Profile() {
  const { username } = useParams();
  const [state, setState] = useState({ status: 'loading', profile: null, error: '' });
  const [editing, setEditing] = useState(false);
  const posts = usePosts((cursor) => api.userPosts(username, cursor), username);

  async function load() {
    setState({ status: 'loading', profile: null, error: '' });
    try {
      const data = await api.profile(username);
      setState({ status: 'ready', profile: data.user, error: '' });
    } catch (err) {
      setState({ status: err.status === 404 ? 'missing' : 'error', profile: null, error: err.message });
    }
  }

  useEffect(() => {
    setEditing(false);
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [username]);

  if (state.status === 'loading') return <Spinner label="Loading profile" />;
  if (state.status === 'missing') {
    return <EmptyState title="This profile doesn't exist">Check the username, or find people from Search.</EmptyState>;
  }
  if (state.status === 'error') return <ErrorState message={state.error} onRetry={load} />;

  const { profile } = state;
  // Deleting a post changes the count shown in the header.
  const removePost = (id) => {
    posts.remove(id);
    setState((current) => ({ ...current, profile: { ...current.profile, postCount: Math.max(0, current.profile.postCount - 1) } }));
  };

  return (
    <>
      <h1 className="page-title">Profile</h1>

      {editing ? (
        <EditProfile
          profile={profile}
          onCancel={() => setEditing(false)}
          onSaved={(user) => {
            setState((current) => ({ ...current, profile: { ...current.profile, ...user } }));
            setEditing(false);
            posts.reload();
          }}
        />
      ) : (
        <section className="profile">
          <Avatar user={profile} size={84} />
          <div className="profile__text">
            <h2 className="profile__name">{profile.displayName}</h2>
            <p className="profile__handle">@{profile.username}</p>
            {profile.bio && <p className="profile__bio">{profile.bio}</p>}
            <p className="profile__meta">
              {plural(profile.postCount, 'post')}, joined {monthYear(profile.createdAt)}
            </p>
          </div>
          {profile.isMe && (
            <div className="profile__actions">
              <button type="button" className="button button--quiet" onClick={() => setEditing(true)}>
                Edit profile
              </button>
            </div>
          )}
        </section>
      )}

      <PostList
        feed={{ ...posts, remove: removePost }}
        empty={
          <EmptyState title="No posts yet">
            {profile.isMe ? 'Posts you write on Home appear here.' : `${profile.displayName} hasn't posted anything.`}
          </EmptyState>
        }
      />
    </>
  );
}
