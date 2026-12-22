import { useState } from 'react';

// Profile picture with initials as the fallback when none is set or it fails to load.
export default function Avatar({ user, size = 40 }) {
  const [failed, setFailed] = useState(false);
  const name = user?.displayName || user?.username || '';
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
  const style = { width: size, height: size, fontSize: Math.round(size * 0.38) };

  if (user?.avatarUrl && !failed) {
    return (
      <img
        className="avatar"
        style={style}
        src={user.avatarUrl}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        onError={() => setFailed(true)}
      />
    );
  }
  return (
    <span className="avatar avatar--initials" style={style} aria-hidden="true">
      {initials || '?'}
    </span>
  );
}
