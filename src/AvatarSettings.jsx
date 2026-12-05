import React, { useMemo, useRef, useState } from 'react';
import { Camera, Shuffle, Sparkles, Trash2, X, ZoomIn } from 'lucide-react';
import { updateLocalAvatar } from './localAuth.js';
import { AVATAR_PALETTES, AVATAR_STYLES, generateAvatarDataUrl } from './avatarGenerator.js';
import './account.css';

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const AVATAR_SIZE = 256;
const CROP_VIEW = 260;
const ALLOWED_TYPES = /^image\/(png|jpeg|webp|gif)$/i;

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Could not decode the selected image.'));
    image.src = src;
  });
}

function clampOffsets(width, height, zoom, offsetX, offsetY) {
  const baseScale = Math.max(CROP_VIEW / width, CROP_VIEW / height);
  const scale = baseScale * zoom;
  const dispW = width * scale;
  const dispH = height * scale;
  const maxX = Math.max(0, (dispW - CROP_VIEW) / 2);
  const maxY = Math.max(0, (dispH - CROP_VIEW) / 2);
  return {
    dispW,
    dispH,
    offsetX: Math.min(maxX, Math.max(-maxX, offsetX)),
    offsetY: Math.min(maxY, Math.max(-maxY, offsetY)),
  };
}

async function renderCroppedAvatar({ src, width, height, zoom, offsetX, offsetY }) {
  const image = await loadImage(src);
  const { dispW, dispH, offsetX: cx, offsetY: cy } = clampOffsets(width, height, zoom, offsetX, offsetY);
  const ratio = AVATAR_SIZE / CROP_VIEW;
  const drawX = (CROP_VIEW / 2 + cx - dispW / 2) * ratio;
  const drawY = (CROP_VIEW / 2 + cy - dispH / 2) * ratio;

  const canvas = document.createElement('canvas');
  canvas.width = AVATAR_SIZE;
  canvas.height = AVATAR_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not process the selected image.');
  ctx.drawImage(image, drawX, drawY, dispW * ratio, dispH * ratio);

  let output = canvas.toDataURL('image/webp', 0.86);
  if (!output.startsWith('data:image/webp')) {
    output = canvas.toDataURL('image/jpeg', 0.86);
  }
  if (output.length > 700_000) {
    output = canvas.toDataURL('image/jpeg', 0.72);
  }
  if (output.length > 700_000) {
    throw new Error('Processed image is too large. Try a smaller image.');
  }
  return output;
}

export function Avatar({ user, className = '' }) {
  const initial = (user?.name || '?').trim().charAt(0).toUpperCase() || '?';
  return (
    <span className={`avatar ${className}`.trim()}>
      {user?.avatar ? <img src={user.avatar} alt={user.name || 'Profile picture'} /> : initial}
    </span>
  );
}

function AvatarPreviewModal({ user, busy, onClose, onChangePhoto, onRemove, onSaveGenerated }) {
  const [generating, setGenerating] = useState(false);
  const [style, setStyle] = useState('character');
  const [paletteId, setPaletteId] = useState('sage');
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1_000_000) + 1);

  const generatedPreview = useMemo(() => {
    if (!generating) return '';
    return generateAvatarDataUrl({ style, paletteId, seed, name: user.name });
  }, [generating, style, paletteId, seed, user.name]);

  const initial = (user?.name || '?').trim().charAt(0).toUpperCase() || '?';

  function shuffle() {
    setSeed((current) => (current * 1103515245 + 12345) % 1_000_000 || 1);
  }

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => event.target === event.currentTarget && !busy && onClose()}
    >
      <section className="modal avatar-preview-modal" role="dialog" aria-modal="true" aria-labelledby="avatar-preview-heading">
        <div className="modal-head">
          <div>
            <span className="kicker">{generating ? 'AVATAR GENERATOR' : 'PROFILE PICTURE'}</span>
            <h2 id="avatar-preview-heading">{generating ? 'Create an avatar' : user.name}</h2>
          </div>
          <button type="button" className="icon-quiet" disabled={busy} onClick={onClose} aria-label="Close preview">
            <X size={19} />
          </button>
        </div>

        <div className="avatar-preview-box">
          {generating ? (
            <img src={generatedPreview} alt="Generated avatar preview" />
          ) : user.avatar ? (
            <img src={user.avatar} alt={user.name} />
          ) : (
            <span className="avatar-preview-initial">{initial}</span>
          )}
        </div>

        {generating ? (
          <>
            <div className="avatar-gen-controls">
              <div className="avatar-gen-styles" role="group" aria-label="Avatar style">
                {AVATAR_STYLES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`avatar-style-chip ${style === item.id ? 'active' : ''}`}
                    disabled={busy}
                    onClick={() => setStyle(item.id)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <div className="avatar-gen-row">
                <div className="avatar-palettes" role="group" aria-label="Color palette">
                  {AVATAR_PALETTES.map((palette) => (
                    <button
                      key={palette.id}
                      type="button"
                      className={`avatar-palette-dot ${paletteId === palette.id ? 'active' : ''}`}
                      style={{ background: `linear-gradient(135deg, ${palette.bg1}, ${palette.accent})` }}
                      title={palette.name}
                      aria-label={`${palette.name} palette`}
                      disabled={busy}
                      onClick={() => setPaletteId(palette.id)}
                    />
                  ))}
                </div>
                <button type="button" className="secondary avatar-shuffle-btn" disabled={busy} onClick={shuffle}>
                  <Shuffle size={13} />
                  Shuffle
                </button>
              </div>
            </div>
            <div className="modal-actions">
              <button type="button" className="secondary" disabled={busy} onClick={() => setGenerating(false)}>
                Back
              </button>
              <button
                type="button"
                className="primary"
                disabled={busy}
                onClick={() => onSaveGenerated(generatedPreview)}
              >
                <Sparkles size={15} />
                {busy ? 'Saving…' : 'Use avatar'}
              </button>
            </div>
          </>
        ) : (
          <div className="modal-actions avatar-preview-actions">
            {user.avatar && (
              <button type="button" className="secondary avatar-remove-btn" disabled={busy} onClick={onRemove}>
                <Trash2 size={14} />
                Remove
              </button>
            )}
            <button type="button" className="secondary" disabled={busy} onClick={() => setGenerating(true)}>
              <Sparkles size={15} />
              Generate avatar
            </button>
            <button type="button" className="primary" disabled={busy} onClick={onChangePhoto}>
              <Camera size={15} />
              {user.avatar ? 'Change photo' : 'Upload photo'}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}

function AvatarCropModal({ crop, onCancel, onSave, busy }) {
  const [zoom, setZoom] = useState(crop.zoom);
  const [offset, setOffset] = useState({ x: crop.offsetX, y: crop.offsetY });
  const dragRef = useRef(null);

  const metrics = clampOffsets(crop.width, crop.height, zoom, offset.x, offset.y);

  function handlePointerDown(event) {
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: metrics.offsetX,
      originY: metrics.offsetY,
    };
  }

  function handlePointerMove(event) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const next = clampOffsets(
      crop.width,
      crop.height,
      zoom,
      drag.originX + (event.clientX - drag.startX),
      drag.originY + (event.clientY - drag.startY),
    );
    setOffset({ x: next.offsetX, y: next.offsetY });
  }

  function handlePointerUp(event) {
    if (dragRef.current?.pointerId === event.pointerId) {
      dragRef.current = null;
    }
  }

  function handleZoomChange(event) {
    const nextZoom = Number(event.target.value);
    const clamped = clampOffsets(crop.width, crop.height, nextZoom, offset.x, offset.y);
    setZoom(nextZoom);
    setOffset({ x: clamped.offsetX, y: clamped.offsetY });
  }

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => event.target === event.currentTarget && !busy && onCancel()}
    >
      <section className="modal avatar-crop-modal" role="dialog" aria-modal="true" aria-labelledby="crop-heading">
        <div className="modal-head">
          <div>
            <span className="kicker">ADJUST PROFILE PICTURE</span>
            <h2 id="crop-heading">Crop your photo</h2>
          </div>
          <button type="button" className="icon-quiet" disabled={busy} onClick={onCancel} aria-label="Close cropper">
            <X size={19} />
          </button>
        </div>
        <p className="avatar-crop-help">Drag the image to position it, and use the slider to zoom.</p>
        <div
          className="avatar-crop-stage"
          style={{ width: CROP_VIEW, height: CROP_VIEW }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          <img
            src={crop.src}
            alt="Crop preview"
            draggable={false}
            style={{
              width: metrics.dispW,
              height: metrics.dispH,
              left: CROP_VIEW / 2 + metrics.offsetX - metrics.dispW / 2,
              top: CROP_VIEW / 2 + metrics.offsetY - metrics.dispH / 2,
            }}
          />
          <span className="avatar-crop-frame" aria-hidden="true" />
        </div>
        <label className="avatar-zoom-row">
          <ZoomIn size={15} />
          <span>Zoom</span>
          <input
            type="range"
            min="1"
            max="3"
            step="0.05"
            value={zoom}
            onChange={handleZoomChange}
            disabled={busy}
          />
        </label>
        <div className="modal-actions">
          <button type="button" className="secondary" disabled={busy} onClick={onCancel}>
            Cancel
          </button>
          <button
            type="button"
            className="primary"
            disabled={busy}
            onClick={() => onSave({ ...crop, zoom, offsetX: metrics.offsetX, offsetY: metrics.offsetY })}
          >
            {busy ? 'Saving…' : 'Save photo'}
          </button>
        </div>
      </section>
    </div>
  );
}

export default function AvatarSettings({ user, onUserUpdate }) {
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [crop, setCrop] = useState(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  async function handleFileChange(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setError('');
    try {
      if (!ALLOWED_TYPES.test(file.type)) {
        throw new Error('Choose a PNG, JPG, WebP, or GIF image.');
      }
      if (file.size > MAX_FILE_BYTES) {
        throw new Error('Image files must be 5 MB or smaller.');
      }
      const src = await readFileAsDataUrl(file);
      const image = await loadImage(src);
      const width = image.naturalWidth || image.width;
      const height = image.naturalHeight || image.height;
      if (!width || !height) throw new Error('The selected image has invalid dimensions.');
      setPreviewOpen(false);
      setCrop({ src, width, height, zoom: 1, offsetX: 0, offsetY: 0 });
    } catch (exception) {
      setError(exception.message || 'Could not load the selected image.');
    }
  }

  async function handleCropSave(finalCrop) {
    setBusy(true);
    setError('');
    try {
      const dataUrl = await renderCroppedAvatar(finalCrop);
      const updated = await updateLocalAvatar(user, dataUrl);
      onUserUpdate(updated);
      setCrop(null);
    } catch (exception) {
      setError(exception.message || 'Could not update profile picture.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveGenerated(dataUrl) {
    setBusy(true);
    setError('');
    try {
      const updated = await updateLocalAvatar(user, dataUrl);
      onUserUpdate(updated);
      setPreviewOpen(false);
    } catch (exception) {
      setError(exception.message || 'Could not save generated avatar.');
    } finally {
      setBusy(false);
    }
  }

  async function handleRemove() {
    setBusy(true);
    setError('');
    try {
      const updated = await updateLocalAvatar(user, null);
      onUserUpdate(updated);
      setPreviewOpen(false);
    } catch (exception) {
      setError(exception.message || 'Could not remove profile picture.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="setting-heading">
        <div className="avatar-edit-wrap">
          <button
            type="button"
            className="avatar-trigger"
            onClick={() => setPreviewOpen(true)}
            aria-label="View or generate profile picture"
            title="View or generate profile picture"
          >
            <Avatar user={user} className="big" />
          </button>
          <button
            type="button"
            className="avatar-corner-badge"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
            aria-label={user.avatar ? 'Change profile picture' : 'Upload profile picture'}
            title={user.avatar ? 'Change photo' : 'Upload photo'}
          >
            <Camera size={11} />
          </button>
        </div>
        <div>
          <h2>{user.name}</h2>
          <p>{user.email}</p>
        </div>
      </div>
      <div className="avatar-settings">
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          hidden
          onChange={handleFileChange}
        />
        <div className="avatar-actions">
          <button
            type="button"
            className="secondary avatar-upload-btn"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
          >
            <Camera size={15} />
            {busy ? 'Saving…' : user.avatar ? 'Change photo' : 'Upload photo'}
          </button>
          {user.avatar && (
            <button
              type="button"
              className="secondary avatar-remove-btn"
              disabled={busy}
              onClick={handleRemove}
            >
              <Trash2 size={14} />
              Remove
            </button>
          )}
        </div>
        <small className="avatar-hint">
          Click your picture to view or generate an avatar · PNG, JPG, WebP, or GIF
        </small>
        {error && <p className="error avatar-error" role="alert">{error}</p>}
      </div>
      {previewOpen && (
        <AvatarPreviewModal
          user={user}
          busy={busy}
          onClose={() => setPreviewOpen(false)}
          onChangePhoto={() => inputRef.current?.click()}
          onRemove={handleRemove}
          onSaveGenerated={handleSaveGenerated}
        />
      )}
      {crop && (
        <AvatarCropModal
          crop={crop}
          busy={busy}
          onCancel={() => setCrop(null)}
          onSave={handleCropSave}
        />
      )}
    </>
  );
}
