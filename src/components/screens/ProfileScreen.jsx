import { useRef, useState } from 'react';
import NotificationSettingsScreen from './NotificationSettingsScreen';
import HostRegisterScreen from './HostRegisterScreen';
import AdminHostApprovalScreen from './AdminHostApprovalScreen';
import DutchpaySettlementScreen from './DutchpaySettlementScreen';
import DeleteAccountScreen from './DeleteAccountScreen';
import { isAdmin } from '../../lib/auth';
import { photoBoxStyle } from '../../lib/photoStyle';

function ProfileGridThumb({ meetup }) {
  const photo = meetup.photos?.[0];
  if (photo) {
    return <span className="profile-grid-emoji profile-grid-photo" style={photoBoxStyle(photo, { size: 'cover' })} />;
  }
  return (
    <span className="profile-grid-emoji profile-grid-logo">
      <img src="/brand-icon-original.jpg" alt="" />
    </span>
  );
}

function daysSince(iso) {
  if (!iso) return 0;
  const diff = Date.now() - new Date(iso).getTime();
  return Math.max(1, Math.floor(diff / (1000 * 60 * 60 * 24)) + 1);
}

const HOST_MENU_LABEL = {
  none: '팝미팅 호스트 등록 신청',
  pending: '호스트 신청 검토중',
  approved: '호스트 정보 관리',
  rejected: '호스트 재신청',
};

export default function ProfileScreen({
  meetups,
  onOpenMeetup,
  currentUser,
  profileImage,
  onProfileImageChange,
  onPatchUser,
  onLogout,
  onOpenMeetupChat,
  onDeleteAccount,
}) {
  const fileInputRef = useRef(null);
  const [panel, setPanel] = useState('main'); // 'main' | 'notifications' | 'host' | 'admin' | 'settlement' | 'delete'
  const CURRENT_USER = currentUser.name;
  const joined = meetups.filter((m) => m.participants.includes(CURRENT_USER));
  const waiting = meetups.filter((m) => m.waitlist.includes(CURRENT_USER));
  const hosted = meetups.filter((m) => m.hostName === CURRENT_USER);
  const favorites = currentUser.favorites || [];
  const favorited = meetups.filter((m) => favorites.includes(m.id));
  const following = currentUser.following || [];
  const hostStatus = currentUser.host?.status || 'none';

  const handlePickImage = () => fileInputRef.current?.click();

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => onProfileImageChange(reader.result);
    reader.readAsDataURL(file);
  };

  if (panel === 'notifications') {
    return (
      <NotificationSettingsScreen
        settings={currentUser.notificationSettings}
        onChange={(settings) => onPatchUser({ notificationSettings: settings })}
        onBack={() => setPanel('main')}
      />
    );
  }

  if (panel === 'host') {
    return (
      <HostRegisterScreen
        host={currentUser.host}
        currentUserName={CURRENT_USER}
        onSave={(host) => onPatchUser({ host })}
        onCancelHost={() => onPatchUser({ host: { ...currentUser.host, status: 'none' } })}
        onBack={() => setPanel('main')}
      />
    );
  }

  if (panel === 'admin') {
    return <AdminHostApprovalScreen onBack={() => setPanel('main')} />;
  }

  if (panel === 'settlement') {
    return (
      <DutchpaySettlementScreen
        meetups={meetups}
        currentUser={CURRENT_USER}
        onOpenMeetupChat={onOpenMeetupChat}
        onBack={() => setPanel('main')}
      />
    );
  }

  if (panel === 'delete') {
    return (
      <DeleteAccountScreen
        currentUser={currentUser}
        onConfirm={onDeleteAccount}
        onBack={() => setPanel('main')}
      />
    );
  }

  return (
    <div className="screen profile-screen">
      <div className="screen-header">
        <h1>프로필</h1>
      </div>

      <div className="profile-head">
        <button className="profile-avatar" onClick={handlePickImage}>
          <img src={profileImage || '/default-avatar.jpg'} alt="프로필" />
          <span className="profile-avatar-edit">＋</span>
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          style={{ display: 'none' }}
          onChange={handleFileChange}
        />
        <div className="profile-head-info">
          <h2>
            {CURRENT_USER}
            {hostStatus === 'approved' && <span className="kkachi-badge" title="승인된 팝미팅 호스트">🐦 까치</span>}
          </h2>
          <p className="muted">까치와 함께한 지 {daysSince(currentUser.joinedAt)}일째</p>
        </div>
        <button className="btn btn-secondary btn-small" onClick={handlePickImage}>
          사진 설정
        </button>
      </div>

      <div className="profile-stats">
        <div className="profile-stat">
          <strong>{joined.length}</strong>
          <span>참여한 모임</span>
        </div>
        <div className="profile-stat">
          <strong>{following.length}</strong>
          <span>팔로잉</span>
        </div>
        <div className="profile-stat">
          <strong>{hosted.length}</strong>
          <span>내가 연 모임</span>
        </div>
      </div>

      {following.length > 0 && (
        <section className="profile-section">
          <h3>팔로잉</h3>
          <div className="chip-list">
            {following.map((f) => (
              <span key={f} className="chip">
                {f}
              </span>
            ))}
          </div>
        </section>
      )}

      <section className="profile-section">
        <h3>참여한 모임</h3>
        {joined.length === 0 && <p className="muted">아직 참여한 모임이 없어요.</p>}
        <div className="profile-grid">
          {joined.map((m) => (
            <button key={m.id} className="profile-grid-item" onClick={() => onOpenMeetup(m.id)}>
              <ProfileGridThumb meetup={m} />
              <span className="profile-grid-title">{m.title}</span>
            </button>
          ))}
        </div>
      </section>

      {favorited.length > 0 && (
        <section className="profile-section">
          <h3>찜한 모임</h3>
          <div className="profile-grid">
            {favorited.map((m) => (
              <button key={m.id} className="profile-grid-item" onClick={() => onOpenMeetup(m.id)}>
                <ProfileGridThumb meetup={m} />
                <span className="profile-grid-title">{m.title}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {waiting.length > 0 && (
        <section className="profile-section">
          <h3>대기중인 모임</h3>
          <div className="profile-grid">
            {waiting.map((m) => (
              <button key={m.id} className="profile-grid-item" onClick={() => onOpenMeetup(m.id)}>
                <ProfileGridThumb meetup={m} />
                <span className="profile-grid-title">{m.title}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="profile-section">
        <h3>설정</h3>
        <div className="settings-list">
          <button className="settings-row" onClick={() => setPanel('notifications')}>
            <span>🔔 알림 설정</span>
            <span className="muted">›</span>
          </button>
          <button className="settings-row" onClick={() => setPanel('host')}>
            <span>🏪 {HOST_MENU_LABEL[hostStatus]}</span>
            <span className="muted">›</span>
          </button>
          <button className="settings-row" onClick={() => setPanel('settlement')}>
            <span>💳 참가비 정산</span>
            <span className="muted">›</span>
          </button>
          {isAdmin(currentUser) && (
            <button className="settings-row" onClick={() => setPanel('admin')}>
              <span>🛠 호스트 승인 관리</span>
              <span className="muted">›</span>
            </button>
          )}
          <a className="settings-row" href="/terms.html" target="_blank" rel="noreferrer">
            <span>📄 이용약관</span>
            <span className="muted">›</span>
          </a>
          <a className="settings-row" href="/privacy.html" target="_blank" rel="noreferrer">
            <span>🔒 개인정보처리방침</span>
            <span className="muted">›</span>
          </a>
          <button className="settings-row settings-row-danger" onClick={onLogout}>
            <span>🚪 로그아웃</span>
          </button>
          <button className="settings-row settings-row-danger" onClick={() => setPanel('delete')}>
            <span>😢 회원 탈퇴</span>
          </button>
        </div>
      </section>
    </div>
  );
}
