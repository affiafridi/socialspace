import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { fileSize } from '../lib/format.js';
import Avatar from './Avatar.jsx';
import { CloseIcon, FileIcon, FilmIcon, PaperclipIcon } from './Icons.jsx';

const MAX_LENGTH = 2000;
const MAX_FILES = 4;
const MB = 1024 * 1024;

// Mirrors the server's rules so most problems are caught before uploading.
// The server validates again and has the final say.
const KINDS = [
  { kind: 'image', extensions: ['jpg', 'jpeg', 'png', 'gif', 'webp'], limit: 5 * MB },
  { kind: 'video', extensions: ['mp4', 'webm'], limit: 25 * MB },
  { kind: 'document', extensions: ['pdf', 'docx', 'xlsx', 'pptx', 'txt', 'csv'], limit: 10 * MB },
];
const ACCEPT = KINDS.flatMap((entry) => entry.extensions.map((ext) => `.${ext}`)).join(',');

function checkFile(file) {
  const ext = file.name.split('.').pop().toLowerCase();
  const rule = KINDS.find((entry) => entry.extensions.includes(ext));
  if (!rule) return { error: `"${file.name}" is not a supported file type.` };
  if (file.size > rule.limit) return { error: `"${file.name}" is larger than the ${rule.limit / MB} MB limit for ${rule.kind}s.` };
  return { kind: rule.kind };
}

export default function Composer({ onPosted }) {
  const { user } = useAuth();
  const [body, setBody] = useState('');
  const [files, setFiles] = useState([]); // { id, file, kind, preview }
  const [error, setError] = useState('');
  const [posting, setPosting] = useState(false);
  const fileInput = useRef(null);
  const textarea = useRef(null);
  const nextId = useRef(1);

  // Grow the textarea with its content.
  useEffect(() => {
    const el = textarea.current;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 320)}px`;
  }, [body]);

  // Release image preview URLs when the composer unmounts.
  const filesRef = useRef(files);
  filesRef.current = files;
  useEffect(() => () => filesRef.current.forEach((item) => item.preview && URL.revokeObjectURL(item.preview)), []);

  function addFiles(selected) {
    setError('');
    const next = [...files];
    for (const file of selected) {
      if (next.length >= MAX_FILES) {
        setError(`A post can have up to ${MAX_FILES} attachments.`);
        break;
      }
      const result = checkFile(file);
      if (result.error) {
        setError(result.error);
        continue;
      }
      next.push({
        id: nextId.current++,
        file,
        kind: result.kind,
        preview: result.kind === 'image' ? URL.createObjectURL(file) : null,
      });
    }
    setFiles(next);
  }

  function removeFile(id) {
    setFiles((current) => {
      const removed = current.find((item) => item.id === id);
      if (removed?.preview) URL.revokeObjectURL(removed.preview);
      return current.filter((item) => item.id !== id);
    });
  }

  async function submit(event) {
    event.preventDefault();
    if (posting) return;
    setError('');
    setPosting(true);
    try {
      const form = new FormData();
      form.append('body', body);
      files.forEach((item) => form.append('files', item.file));
      const data = await api.createPost(form);
      files.forEach((item) => item.preview && URL.revokeObjectURL(item.preview));
      setBody('');
      setFiles([]);
      onPosted(data.post);
    } catch (err) {
      setError(err.message);
    } finally {
      setPosting(false);
    }
  }

  const remaining = MAX_LENGTH - body.length;
  const canPost = useMemo(() => (body.trim().length > 0 || files.length > 0) && remaining >= 0, [body, files, remaining]);

  return (
    <form className="composer" onSubmit={submit}>
      <Avatar user={user} size={42} />
      <div className="composer__main">
        <textarea
          ref={textarea}
          className="composer__input"
          value={body}
          onChange={(event) => setBody(event.target.value)}
          placeholder="What are you working on?"
          aria-label="New post"
          rows={2}
        />

        {files.length > 0 && (
          <ul className="attachments">
            {files.map((item) => (
              <li key={item.id} className="attachment">
                {item.preview ? (
                  <img src={item.preview} alt="" />
                ) : (
                  <span className="attachment__icon">{item.kind === 'video' ? <FilmIcon size={20} /> : <FileIcon size={20} />}</span>
                )}
                <span className="attachment__text">
                  <span className="attachment__name">{item.file.name}</span>
                  <span className="attachment__meta">{fileSize(item.file.size)}</span>
                </span>
                <button type="button" className="icon-button" onClick={() => removeFile(item.id)} aria-label={`Remove ${item.file.name}`}>
                  <CloseIcon size={17} />
                </button>
              </li>
            ))}
          </ul>
        )}

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        <div className="composer__bar">
          <input
            ref={fileInput}
            type="file"
            className="visually-hidden"
            accept={ACCEPT}
            multiple
            tabIndex={-1}
            onChange={(event) => {
              addFiles(Array.from(event.target.files));
              event.target.value = '';
            }}
          />
          <button
            type="button"
            className="text-button composer__attach"
            onClick={() => fileInput.current.click()}
            disabled={files.length >= MAX_FILES || posting}
          >
            <PaperclipIcon size={18} />
            <span>Attach photo, video or file</span>
          </button>
          {remaining <= 200 && <span className={`composer__count${remaining < 0 ? ' composer__count--over' : ''}`}>{remaining}</span>}
          <button type="submit" className="button" disabled={!canPost || posting}>
            {posting ? 'Posting' : 'Post'}
          </button>
        </div>
      </div>
    </form>
  );
}
