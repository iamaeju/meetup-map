import { useMemo, useState } from 'react';
import BrandLogo from '../BrandLogo';
import { photoBoxStyle } from '../../lib/photoStyle';

const STACK_LIMIT = 4;
const FALLBACK_GRADIENT = 'linear-gradient(135deg,#dae034,#8e9222)';

// 모임에 사진이 여러장이면 인스타그램처럼 옆으로 넘겨볼 수 있는 캐러셀, 아니면 사진 1장(또는 기본 그라데이션)만 표시
function FeedImageCarousel({ photos = [] }) {
  const [index, setIndex] = useState(0);
  if (photos.length <= 1) {
    const style = photos[0] ? photoBoxStyle(photos[0], { size: 'cover' }) : { background: FALLBACK_GRADIENT };
    return <div className="feed-image" style={style} />;
  }
  const handleScroll = (e) => {
    const i = Math.round(e.target.scrollLeft / e.target.clientWidth);
    setIndex(i);
  };
  return (
    <div className="feed-image-carousel">
      <div className="feed-image-carousel-track" onScroll={handleScroll}>
        {photos.map((photo, i) => (
          <div key={i} className="feed-image feed-image-carousel-item" style={photoBoxStyle(photo, { size: 'cover' })} />
        ))}
      </div>
      <div className="feed-image-carousel-dots">
        {photos.map((_, i) => (
          <span key={i} className={`feed-image-carousel-dot ${i === index ? 'active' : ''}`} />
        ))}
      </div>
      <span className="feed-image-carousel-count">{index + 1}/{photos.length}</span>
    </div>
  );
}

function ParticipantStack({ meetup, currentUser, onOpenMeetup }) {
  if (!meetup) return null;
  const participants = meetup.participants;
  if (participants.length === 0) return null;

  const shown = participants.slice(0, STACK_LIMIT);
  const extra = participants.length - shown.length;
  const iJoined = participants.includes(currentUser);

  return (
    <button className="feed-participants" onClick={() => onOpenMeetup(meetup.id)}>
      <span className="feed-avatar-stack">
        {shown.map((p, i) => (
          <span key={p + i} className="feed-mini-avatar" style={{ zIndex: shown.length - i }}>
            {p.slice(0, 1)}
          </span>
        ))}
      </span>
      <span className="feed-participants-text">
        {iJoined && participants.length === 1
          ? '나 참여중'
          : iJoined
          ? `나 외 ${participants.length - 1}명 참여중`
          : `${participants.length}명 참여중`}
        {extra > 0 ? ` (+${extra})` : ''}
      </span>
    </button>
  );
}

export default function FeedScreen({ meetups, onOpenMeetup, currentUser, following = [], onToggleFollow, onStartDM }) {
  const [liked, setLiked] = useState({});
  const [view, setView] = useState('grid');
  const [openPostId, setOpenPostId] = useState(null);

  const toggleLike = (id) => setLiked((prev) => ({ ...prev, [id]: !prev[id] }));

  const feedImageStyle = (photo) => (photo ? photoBoxStyle(photo, { size: 'cover' }) : { background: FALLBACK_GRADIENT });

  // 지도에 등록된 모든 모임을 피드 게시물로 사용
  const posts = useMemo(
    () =>
      meetups.map((m) => ({
        id: m.id,
        meetup: m,
        author: m.hostName,
        avatar: m.hostAvatar || '🧑‍🤝‍🧑',
        timeAgo: '',
        image: m.photos?.[0] || null,
        hasPhoto: Boolean(m.photos?.[0]),
        caption: m.description || m.title,
        likes: 0,
        comments: 0,
      })),
    [meetups]
  );

  if (view === 'grid') {
    return (
      <div className="screen feed-screen">
        <div className="screen-header feed-header">
          <h1><BrandLogo /></h1>
          <div className="feed-view-toggle">
            <button className="active" onClick={() => setView('list')} title="목록으로 보기">
              ☰
            </button>
          </div>
        </div>

        {posts.length === 0 && <p className="muted" style={{ padding: '0 18px' }}>아직 등록된 모임이 없어요.</p>}

        <div className="feed-grid">
          {posts.map((post) => (
            <button key={post.id} className="feed-grid-item" onClick={() => setOpenPostId(post.id)}>
              <div className="feed-grid-image" style={feedImageStyle(post.image)} />
              <div className="feed-grid-overlay">
                <span className="feed-grid-author">{post.avatar} {post.author}</span>
                <span className="feed-grid-caption">{post.caption}</span>
              </div>
            </button>
          ))}
        </div>

        {openPostId != null && (
          <div className="feed-grid-modal-overlay" onClick={() => setOpenPostId(null)}>
            <div className="feed-grid-modal" onClick={(e) => e.stopPropagation()}>
              <button className="feed-grid-modal-close" onClick={() => setOpenPostId(null)}>✕</button>
              {(() => {
                const post = posts.find((p) => p.id === openPostId);
                if (!post) return null;
                const meetup = post.meetup;
                const isFollowing = following.includes(post.author);
                const isOwn = post.author === currentUser;
                return (
                  <article className="feed-post">
                    <div className="feed-post-head">
                      <span className="feed-avatar">{post.avatar}</span>
                      <div className="feed-post-head-text">
                        <strong>{post.author}</strong>
                        <span className="muted">{post.timeAgo}</span>
                      </div>
                      {!isOwn && (
                        <button
                          className={`feed-follow-btn ${isFollowing ? 'following' : ''}`}
                          onClick={() => onToggleFollow(post.author)}
                        >
                          {isFollowing ? '팔로잉' : '팔로우'}
                        </button>
                      )}
                      {meetup && (
                        <button className="feed-visit-btn" onClick={() => onOpenMeetup(meetup.id)}>
                          모임 보기
                        </button>
                      )}
                    </div>
                    <FeedImageCarousel photos={meetup?.photos || []} />
                    <div className="feed-post-actions">
                      <button
                        className={`feed-like-btn ${liked[post.id] ? 'liked' : ''}`}
                        onClick={() => toggleLike(post.id)}
                      >
                        {liked[post.id] ? '💚' : '🤍'}
                      </button>
                      <span className="muted">💬 {post.comments}</span>
                      {!isOwn && (
                        <button className="feed-dm-btn" onClick={() => onStartDM(post.author)}>
                          ✉️ 메시지
                        </button>
                      )}
                    </div>
                    <p className="feed-likes">좋아요 {post.likes + (liked[post.id] ? 1 : 0)}개</p>
                    <ParticipantStack meetup={meetup} currentUser={currentUser} onOpenMeetup={onOpenMeetup} />
                    <p className="feed-caption">
                      <strong>{post.author}</strong> {post.caption}
                    </p>
                  </article>
                );
              })()}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="screen feed-screen">
      <div className="screen-header feed-header">
        <h1><BrandLogo /></h1>
        <div className="feed-view-toggle">
          <button onClick={() => setView('grid')} title="격자로 보기">
            ▦
          </button>
        </div>
      </div>

      {posts.length === 0 && <p className="muted" style={{ padding: '0 18px' }}>아직 등록된 모임이 없어요.</p>}

      <div className="feed-list">
        {posts.map((post) => {
          const meetup = post.meetup;
          const isFollowing = following.includes(post.author);
          const isOwn = post.author === currentUser;
          return (
            <article key={post.id} className="feed-post">
              <div className="feed-post-head">
                <span className="feed-avatar">{post.avatar}</span>
                <div className="feed-post-head-text">
                  <strong>{post.author}</strong>
                  <span className="muted">{post.timeAgo}</span>
                </div>
                {!isOwn && (
                  <button
                    className={`feed-follow-btn ${isFollowing ? 'following' : ''}`}
                    onClick={() => onToggleFollow(post.author)}
                  >
                    {isFollowing ? '팔로잉' : '팔로우'}
                  </button>
                )}
                {meetup && (
                  <button className="feed-visit-btn" onClick={() => onOpenMeetup(meetup.id)}>
                    모임 보기
                  </button>
                )}
              </div>

              <FeedImageCarousel photos={meetup?.photos || []} />

              <div className="feed-post-actions">
                <button
                  className={`feed-like-btn ${liked[post.id] ? 'liked' : ''}`}
                  onClick={() => toggleLike(post.id)}
                >
                  {liked[post.id] ? '💚' : '🤍'}
                </button>
                <span className="muted">💬 {post.comments}</span>
                {!isOwn && (
                  <button className="feed-dm-btn" onClick={() => onStartDM(post.author)}>
                    ✉️ 메시지
                  </button>
                )}
              </div>

              <p className="feed-likes">좋아요 {post.likes + (liked[post.id] ? 1 : 0)}개</p>

              <ParticipantStack meetup={meetup} currentUser={currentUser} onOpenMeetup={onOpenMeetup} />

              <p className="feed-caption">
                <strong>{post.author}</strong> {post.caption}
              </p>
            </article>
          );
        })}
      </div>
    </div>
  );
}
