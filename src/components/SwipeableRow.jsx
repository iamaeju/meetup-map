import { useRef, useState } from 'react';

const ACTION_WIDTH = 72;

export default function SwipeableRow({ children, onMute, muted, onDelete }) {
  const [offset, setOffset] = useState(0);
  const dragRef = useRef({ startX: 0, startOffset: 0, dragging: false });
  const actionsWidth = (onMute ? ACTION_WIDTH : 0) + (onDelete ? ACTION_WIDTH : 0);

  const handleTouchStart = (e) => {
    dragRef.current = { startX: e.touches[0].clientX, startOffset: offset, dragging: true };
  };

  const handleTouchMove = (e) => {
    if (!dragRef.current.dragging) return;
    const delta = e.touches[0].clientX - dragRef.current.startX;
    let next = dragRef.current.startOffset + delta;
    next = Math.max(-actionsWidth, Math.min(0, next));
    setOffset(next);
  };

  const handleTouchEnd = () => {
    dragRef.current.dragging = false;
    setOffset((o) => (o < -actionsWidth / 2 ? -actionsWidth : 0));
  };

  const close = () => setOffset(0);

  return (
    <div className="swipe-row">
      <div className="swipe-row-actions">
        {onMute && (
          <button
            className="swipe-row-action swipe-row-action-mute"
            onClick={() => {
              onMute();
              close();
            }}
          >
            {muted ? '🔔 알림 켜기' : '🔕 알림 끄기'}
          </button>
        )}
        {onDelete && (
          <button
            className="swipe-row-action swipe-row-action-delete"
            onClick={() => {
              onDelete();
              close();
            }}
          >
            🗑 삭제
          </button>
        )}
      </div>
      <div
        className="swipe-row-content"
        style={{ transform: `translateX(${offset}px)` }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        {children}
      </div>
    </div>
  );
}
