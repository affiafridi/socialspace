// Small stroke icons drawn for this app (24×24 grid, 1.75 stroke).
function Icon({ children, size = 20, filled = false, ...rest }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {children}
    </svg>
  );
}

export const HomeIcon = (p) => (
  <Icon {...p}>
    <path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z" />
  </Icon>
);
export const SearchIcon = (p) => (
  <Icon {...p}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="m16 16 4.5 4.5" />
  </Icon>
);
export const UserIcon = (p) => (
  <Icon {...p}>
    <circle cx="12" cy="8.5" r="3.75" />
    <path d="M4.5 20c.9-3.6 3.9-5.5 7.5-5.5s6.6 1.9 7.5 5.5" />
  </Icon>
);
export const HeartIcon = (p) => (
  <Icon {...p}>
    <path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z" />
  </Icon>
);
export const CommentIcon = (p) => (
  <Icon {...p}>
    <path d="M5 5h14a1 1 0 0 1 1 1v9.5a1 1 0 0 1-1 1h-6.5L8 20v-3.5H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z" />
  </Icon>
);
export const PaperclipIcon = (p) => (
  <Icon {...p}>
    <path d="m19.5 11.5-7.8 7.8a4.2 4.2 0 0 1-6-6l8.2-8.2a2.8 2.8 0 0 1 4 4l-8.1 8.1a1.4 1.4 0 0 1-2-2l7.4-7.4" />
  </Icon>
);
export const MoreIcon = (p) => (
  <Icon {...p} filled>
    <circle cx="5.5" cy="12" r="1.4" stroke="none" />
    <circle cx="12" cy="12" r="1.4" stroke="none" />
    <circle cx="18.5" cy="12" r="1.4" stroke="none" />
  </Icon>
);
export const CloseIcon = (p) => (
  <Icon {...p}>
    <path d="M6 6l12 12M18 6 6 18" />
  </Icon>
);
export const DownloadIcon = (p) => (
  <Icon {...p}>
    <path d="M12 4v11m0 0-4-4m4 4 4-4M5 19.5h14" />
  </Icon>
);
export const FileIcon = (p) => (
  <Icon {...p}>
    <path d="M7 3.5h7l4.5 4.5V19.5a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1z" />
    <path d="M14 3.5V8h4.5" />
  </Icon>
);
export const FilmIcon = (p) => (
  <Icon {...p}>
    <rect x="3.5" y="5.5" width="17" height="13" rx="1.5" />
    <path d="m10.5 9.5 4 2.5-4 2.5z" />
  </Icon>
);
export const SignOutIcon = (p) => (
  <Icon {...p}>
    <path d="M14 4.5h4a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-4M10 8l-4 4 4 4M6 12h9" />
  </Icon>
);

export function Logo({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <rect x="3" y="3" width="17" height="17" rx="4" fill="var(--accent)" />
      <rect x="12" y="12" width="17" height="17" rx="4" fill="var(--ink)" />
      <rect x="12" y="12" width="8" height="8" rx="1.5" fill="#fff" />
    </svg>
  );
}
