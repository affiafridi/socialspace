import { useEffect, useRef, useState } from 'react';
import { fileExtension, fileSize } from '../lib/format.js';
import { CloseIcon, DownloadIcon, FileIcon } from './Icons.jsx';

function Lightbox({ image, onClose }) {
  const ref = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className="lightbox"
      aria-label={image.name}
      onClose={onClose}
      onClick={(event) => event.target === ref.current && onClose()}
    >
      <img src={image.url} alt={image.name} />
      <button type="button" className="lightbox__close" onClick={onClose} aria-label="Close image">
        <CloseIcon size={22} />
      </button>
    </dialog>
  );
}

// Renders a post's attachments: an image grid, video players and file rows.
export default function MediaGallery({ media }) {
  const [open, setOpen] = useState(null);
  const images = media.filter((item) => item.kind === 'image');
  const videos = media.filter((item) => item.kind === 'video');
  const documents = media.filter((item) => item.kind === 'document');

  return (
    <div className="media">
      {images.length > 0 && (
        <div className={`media__images media__images--${Math.min(images.length, 4)}`}>
          {images.map((image) => (
            <button
              type="button"
              key={image.id}
              className="media__image"
              onClick={() => setOpen(image)}
              aria-label={`View image ${image.name}`}
            >
              <img src={image.url} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      )}

      {videos.map((video) => (
        <video key={video.id} className="media__video" src={video.url} controls preload="metadata" playsInline>
          <a href={video.url}>Download {video.name}</a>
        </video>
      ))}

      {documents.length > 0 && (
        <ul className="media__files">
          {documents.map((file) => (
            <li key={file.id} className="file">
              <span className="file__icon">
                <FileIcon size={22} />
              </span>
              <span className="file__text">
                <a className="file__name" href={file.url} target="_blank" rel="noreferrer">
                  {file.name}
                </a>
                <span className="file__meta">
                  {fileExtension(file.name)}, {fileSize(file.size)}
                </span>
              </span>
              <a className="icon-button" href={file.downloadUrl} download={file.name} aria-label={`Download ${file.name}`} title="Download">
                <DownloadIcon size={19} />
              </a>
            </li>
          ))}
        </ul>
      )}

      {open && <Lightbox image={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
