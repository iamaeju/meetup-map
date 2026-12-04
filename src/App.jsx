import { useEffect, useMemo, useState } from 'react';
import { buildChatThreads } from './data/meetups';
import { getNextOccurrence } from './lib/recurrence';
import { matchesCapacity } from './components/screens/ListScreen';
import { useKakaoLoader } from './hooks/useKakaoLoader';
import {
  watchSession,
  subscribeToUserDoc,
  logOut,
  socialLoginKakao,
  toggleFollow,
  toggleFavorite,
  toggleBlock,
  toggleMuteThread,
  hideThread,
  updateUser,
  deleteAccount,
} from './lib/auth';
import { consumeKakaoRedirect } from './lib/kakaoAuth';
import { isFirebaseConfigured } from './lib/firebase';
import {
  subscribeToMeetups,
  createMeetup,
  updateMeetup,
  deleteMeetup,
  joinMeetup,
  leaveMeetup,
  joinWaitlist,
  leaveWaitlist,
  kickParticipant,
  addStaff,
  removeStaff,
} from './lib/meetupsStore';
import AuthScreen from './components/AuthScreen';
import FirebaseSetupNotice from './components/FirebaseSetupNotice';
import BottomNav from './components/BottomNav';
import HomeScreen from './components/screens/HomeScreen';
import ListScreen from './components/screens/ListScreen';
import FeedScreen from './components/screens/FeedScreen';
import ChatScreen from './components/screens/ChatScreen';
import ProfileScreen from './components/screens/ProfileScreen';
import MeetupDetail from './components/MeetupDetail';
import MeetupChatRoom from './components/MeetupChatRoom';
import HostProfileScreen from './components/screens/HostProfileScreen';
import CreateMeetupModal from './components/CreateMeetupModal';
import SplashVideo from './components/SplashVideo';
import { requestNotificationPermission, scheduleMeetupReminder, cancelMeetupReminder } from './lib/localNotifications';
import './App.css';

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [currentUser, setCurrentUser] = useState(undefined); // undefined = loading, null = logged out
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    if (!isFirebaseConfigured) {
      setCurrentUser(null);
      return;
    }
    let unsub = () => {};
    consumeKakaoRedirect()
      .then((profile) => {
        if (profile) {
          return socialLoginKakao(profile).then(setCurrentUser);
        }
        unsub = watchSession(setCurrentUser);
      })
      .catch((err) => {
        setAuthError(err.message || '카카오 로그인에 실패했어요.');
        unsub = watchSession(setCurrentUser);
      });
    return () => unsub();
  }, []);

  // 내 프로필 문서를 실시간 구독 — 관리자가 호스트를 승인하는 등 다른 세션의 변경사항이 즉시 반영됨
  useEffect(() => {
    if (!currentUser?.id) return;
    const unsub = subscribeToUserDoc(currentUser.id, setCurrentUser);
    return unsub;
  }, [currentUser?.id]);

  const authResolved = !isFirebaseConfigured || currentUser !== undefined;
  const splash = showSplash && <SplashVideo ready={authResolved} onDone={() => setShowSplash(false)} />;

  if (!isFirebaseConfigured) {
    return (
      <>
        {splash}
        <div className="app">
          <div className="app-frame">
            <FirebaseSetupNotice />
          </div>
        </div>
      </>
    );
  }

  if (currentUser === undefined) return splash || null;
  if (!currentUser) {
    return (
      <>
        {splash}
        <div className="app">
          <div className="app-frame">
            <AuthScreen onAuthed={setCurrentUser} externalError={authError} />
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      {splash}
      <AuthedApp currentUser={currentUser} onUserChange={setCurrentUser} />
    </>
  );
}

function AuthedApp({ currentUser, onUserChange }) {
  const CURRENT_USER = currentUser.name;

  const kakaoStatus = useKakaoLoader();
  const [meetups, setMeetups] = useState([]);
  const [tab, setTab] = useState('home');

  const [category, setCategory] = useState('all');
  const [province, setProvince] = useState('전체');
  const [district, setDistrict] = useState('전체');
  const [keyword, setKeyword] = useState('');
  const [capacityFilter, setCapacityFilter] = useState('all');

  const [selectedId, setSelectedId] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  const [editingMeetup, setEditingMeetup] = useState(null);
  const [pickMode, setPickMode] = useState(false);
  const [pickedLocation, setPickedLocation] = useState(null);
  const [dmTarget, setDmTarget] = useState(null);
  const [openMeetupChatId, setOpenMeetupChatId] = useState(null);
  const [openHostProfile, setOpenHostProfile] = useState(null);

  useEffect(() => subscribeToMeetups(setMeetups), []);

  useEffect(() => {
    const sharedId = new URLSearchParams(window.location.search).get('meetup');
    if (sharedId) {
      setSelectedId(sharedId);
      setTab('home');
    }
  }, []);

  const withStatus = (list) =>
    list.map((m) => ({ ...m, status: m.participants.length >= m.capacity ? 'full' : 'open' }));

  const allMeetups = useMemo(() => withStatus(meetups), [meetups]);

  // 종료된(다음 일정이 없는) 모임은 지도/목록에서 자동으로 숨김
  const activeMeetups = useMemo(() => allMeetups.filter((m) => getNextOccurrence(m) !== null), [allMeetups]);

  const filteredForList = useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    return activeMeetups.filter((m) => {
      if (category !== 'all' && m.category !== category) return false;
      if (province !== '전체' && m.city !== province) return false;
      if (district !== '전체' && m.region !== district) return false;
      if (!matchesCapacity(m, capacityFilter)) return false;
      if (kw && !(m.title.toLowerCase().includes(kw) || m.hostName.toLowerCase().includes(kw))) return false;
      return true;
    });
  }, [activeMeetups, category, province, district, capacityFilter, keyword]);

  const selected = allMeetups.find((m) => m.id === selectedId) || null;
  const chatThreads = useMemo(() => buildChatThreads(allMeetups, CURRENT_USER), [allMeetups, CURRENT_USER]);

  const handleJoin = (id) => {
    const m = allMeetups.find((x) => x.id === id);
    if (!m || m.participants.includes(CURRENT_USER) || m.participants.length >= m.capacity) return;
    joinMeetup(id, CURRENT_USER);
    requestNotificationPermission().then(() => scheduleMeetupReminder(m));
  };

  const handleLeave = (id) => {
    leaveMeetup(id, CURRENT_USER);
    cancelMeetupReminder(id);
  };

  const handleWaitlist = (id) => {
    const m = allMeetups.find((x) => x.id === id);
    if (!m || m.waitlist.includes(CURRENT_USER)) return;
    joinWaitlist(id, CURRENT_USER);
  };

  const handleLeaveWaitlist = (id) => leaveWaitlist(id, CURRENT_USER);

  const handlePick = (loc) => setPickedLocation(loc);

  const openCreateModal = () => {
    setEditingMeetup(null);
    setShowCreate(true);
  };
  const openEditModal = (meetup) => {
    setEditingMeetup(meetup);
    setPickedLocation({ lat: meetup.lat, lng: meetup.lng });
    setSelectedId(null);
    setShowCreate(true);
  };
  const handleStartPickLocation = () => {
    setPickMode(true);
    setTab('home');
  };

  const handleConfirmPick = () => setPickMode(false);

  const handleProvinceChange = (value) => {
    setProvince(value);
    setDistrict('전체');
  };

  const openMeetup = (id) => setSelectedId(id);

  const handleCreateSubmit = async (data) => {
    if (editingMeetup) {
      await updateMeetup(editingMeetup.id, data);
      setSelectedId(editingMeetup.id);
    } else {
      const ref = await createMeetup(data);
      setSelectedId(ref.id);
    }
    setShowCreate(false);
    setEditingMeetup(null);
    setPickMode(false);
    setPickedLocation(null);
    setTab('home');
  };

  const closeCreateModal = () => {
    setShowCreate(false);
    setEditingMeetup(null);
    setPickMode(false);
  };

  const handleDeleteMeetup = async (id) => {
    await deleteMeetup(id);
    setSelectedId(null);
  };

  const handleKickParticipant = (id, name) => kickParticipant(id, name);
  const handleToggleStaff = (meetup, name) => {
    if (meetup.staff?.includes(name)) {
      removeStaff(meetup.id, name);
    } else {
      addStaff(meetup.id, name);
    }
  };

  const handleProfileImageChange = async (dataUrl) => {
    const updated = await updateUser(currentUser.id, (u) => ({ ...u, avatar: dataUrl }));
    onUserChange(updated);
  };

  const handlePatchUser = async (patch) => {
    const updated = await updateUser(currentUser.id, (u) => ({ ...u, ...patch }));
    onUserChange(updated);
  };

  const handleToggleFollow = async (targetName) => {
    if (targetName === CURRENT_USER) return;
    const updated = await toggleFollow(currentUser.id, targetName);
    onUserChange(updated);
  };

  const handleToggleFavorite = async (meetupId) => {
    const updated = await toggleFavorite(currentUser.id, meetupId);
    onUserChange(updated);
  };

  const handleOpenHostProfile = (hostName) => {
    setSelectedId(null);
    setOpenHostProfile(hostName);
  };

  const handleStartDM = (targetName) => {
    if (targetName === CURRENT_USER) return;
    setDmTarget(targetName);
    setTab('chat');
    setSelectedId(null);
  };

  const handleLogout = () => {
    logOut();
  };

  const handleDeleteAccount = async (password) => {
    await deleteAccount(currentUser.id, password);
    logOut();
  };

  const handleToggleBlock = async (targetName) => {
    const updated = await toggleBlock(currentUser.id, targetName);
    onUserChange(updated);
  };

  const handleToggleMuteThread = async (threadKey) => {
    const updated = await toggleMuteThread(currentUser.id, threadKey);
    onUserChange(updated);
  };

  const handleHideThread = async (threadKey) => {
    const updated = await hideThread(currentUser.id, threadKey);
    onUserChange(updated);
  };

  const handleOpenMeetupChat = (id) => {
    setSelectedId(null);
    setOpenMeetupChatId(id);
  };

  const openMeetupChat = allMeetups.find((m) => m.id === openMeetupChatId) || null;

  return (
    <div className="app">
      <div className="app-frame">
        <div className="app-screens">
          {tab === 'home' && (
            <HomeScreen
              kakaoStatus={kakaoStatus}
              meetups={activeMeetups}
              selectedId={selectedId}
              onSelect={openMeetup}
              pickMode={pickMode}
              pickedLocation={pickedLocation}
              onPick={handlePick}
              onOpenCreate={openCreateModal}
              onConfirmPick={handleConfirmPick}
            />
          )}

          {tab === 'list' && (
            <ListScreen
              meetups={filteredForList}
              category={category}
              onCategoryChange={setCategory}
              province={province}
              onProvinceChange={handleProvinceChange}
              district={district}
              onDistrictChange={setDistrict}
              keyword={keyword}
              onKeywordChange={setKeyword}
              capacityFilter={capacityFilter}
              onCapacityChange={setCapacityFilter}
              selectedId={selectedId}
              onSelect={openMeetup}
            />
          )}

          {tab === 'feed' && (
            <FeedScreen
              meetups={activeMeetups}
              onOpenMeetup={openMeetup}
              currentUser={CURRENT_USER}
              following={currentUser.following}
              onToggleFollow={handleToggleFollow}
              onStartDM={handleStartDM}
            />
          )}

          {tab === 'chat' && (
            <ChatScreen
              threads={chatThreads}
              onOpenMeetup={handleOpenMeetupChat}
              currentUser={CURRENT_USER}
              dmTarget={dmTarget}
              onConsumeDmTarget={() => setDmTarget(null)}
              blockedUsers={currentUser.blockedUsers}
              onToggleBlock={handleToggleBlock}
              mutedThreads={currentUser.mutedThreads}
              onToggleMuteThread={handleToggleMuteThread}
              hiddenThreads={currentUser.hiddenThreads}
              onHideThread={handleHideThread}
            />
          )}

          {tab === 'profile' && (
            <ProfileScreen
              meetups={allMeetups}
              onOpenMeetup={openMeetup}
              currentUser={currentUser}
              profileImage={currentUser.avatar}
              onProfileImageChange={handleProfileImageChange}
              onPatchUser={handlePatchUser}
              onLogout={handleLogout}
              onOpenMeetupChat={handleOpenMeetupChat}
              onDeleteAccount={handleDeleteAccount}
            />
          )}
        </div>

        {!pickMode && (
          <BottomNav
            active={tab}
            onChange={setTab}
            badges={{ chat: chatThreads.length }}
            profileImage={currentUser.avatar}
          />
        )}

        {selected && (
          <div className="sheet-overlay" onClick={() => setSelectedId(null)}>
            <div className="sheet-panel" onClick={(e) => e.stopPropagation()}>
              <MeetupDetail
                meetup={selected}
                currentUser={CURRENT_USER}
                following={currentUser.following}
                onToggleFollow={handleToggleFollow}
                favorites={currentUser.favorites}
                onToggleFavorite={handleToggleFavorite}
                onStartDM={handleStartDM}
                onOpenChat={handleOpenMeetupChat}
                onOpenHostProfile={handleOpenHostProfile}
                onClose={() => setSelectedId(null)}
                onJoin={handleJoin}
                onLeave={handleLeave}
                onWaitlist={handleWaitlist}
                onLeaveWaitlist={handleLeaveWaitlist}
                onEdit={openEditModal}
                onDelete={handleDeleteMeetup}
                onKick={handleKickParticipant}
                onToggleStaff={handleToggleStaff}
              />
            </div>
          </div>
        )}

        {openMeetupChat && (
          <div className="chat-room-overlay">
            <MeetupChatRoom
              meetup={openMeetupChat}
              currentUser={CURRENT_USER}
              blockedUsers={currentUser.blockedUsers}
              onToggleBlock={handleToggleBlock}
              onClose={() => setOpenMeetupChatId(null)}
            />
          </div>
        )}

        {openHostProfile && (
          <div className="sheet-overlay" onClick={() => setOpenHostProfile(null)}>
            <div className="sheet-panel" onClick={(e) => e.stopPropagation()}>
              <HostProfileScreen
                hostName={openHostProfile}
                meetups={allMeetups}
                currentUser={CURRENT_USER}
                onBack={() => setOpenHostProfile(null)}
                onOpenMeetup={(id) => {
                  setOpenHostProfile(null);
                  openMeetup(id);
                }}
              />
            </div>
          </div>
        )}

        {showCreate && (
          <div style={{ display: pickMode ? 'none' : 'block' }}>
            <CreateMeetupModal
              currentUser={CURRENT_USER}
              editingMeetup={editingMeetup}
              pickedLocation={pickedLocation}
              onPickLocation={handleStartPickLocation}
              onClose={closeCreateModal}
              onSubmit={handleCreateSubmit}
            />
          </div>
        )}
      </div>
    </div>
  );
}
