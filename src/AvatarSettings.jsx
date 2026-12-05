import React, { useRef, useState } from 'react';
import { Camera, Trash2, X, ZoomIn } from 'lucide-react';
import { updateLocalAvatar } from './localAuth.js';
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

  async function handleRemove() {
    setBusy(true);
    setError('');
    try {
      const updated = await updateLocalAvatar(user, null);
      onUserUpdate(updated);
    } catch (exception) {
      setError(exception.message || 'Could not remove profile picture.');
    } finally {
      setBusy(false);
    }
  }

  return (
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
      <small className="avatar-hint">PNG, JPG, WebP, or GIF · crop before saving on this device</small>
      {error && <p className="error avatar-error" role="alert">{error}</p>}
      {crop && (
        <AvatarCropModal
          crop={crop}
          busy={busy}
          onCancel={() => setCrop(null)}
          onSave={handleCropSave}
        />
      )}
    </div>
  );
}
