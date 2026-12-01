import {
  collection,
  onSnapshot,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  doc,
  arrayUnion,
  arrayRemove,
  getDocs,
  query,
  limit,
} from 'firebase/firestore';
import { db } from './firebase';
import { initialMeetups } from '../data/meetups';

const COLLECTION = 'meetups';

let seeded = false;

// 처음 연결 시 Firestore에 모임이 하나도 없으면 목업 데이터로 한 번만 채워넣음
async function seedIfEmpty() {
  if (seeded) return;
  seeded = true;
  const snap = await getDocs(query(collection(db, COLLECTION), limit(1)));
  if (!snap.empty) return;
  // feedPosts.meetupId(1~6)와 그대로 매칭되도록 원래 숫자 id를 문서 id로 사용
  await Promise.all(
    initialMeetups.map(({ id, ...rest }) => setDoc(doc(db, COLLECTION, String(id)), rest))
  );
}

export function subscribeToMeetups(callback) {
  seedIfEmpty();
  return onSnapshot(collection(db, COLLECTION), (snap) => {
    callback(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
  });
}

export function createMeetup(data) {
  return addDoc(collection(db, COLLECTION), {
    ...data,
    participants: [data.hostName],
    staff: [],
    waitlist: [],
    status: 'open',
  });
}

export function updateMeetup(id, patch) {
  return updateDoc(doc(db, COLLECTION, id), patch);
}

export function deleteMeetup(id) {
  return deleteDoc(doc(db, COLLECTION, id));
}

export function joinMeetup(id, name) {
  return updateDoc(doc(db, COLLECTION, id), { participants: arrayUnion(name) });
}

export function leaveMeetup(id, name) {
  return updateDoc(doc(db, COLLECTION, id), { participants: arrayRemove(name) });
}

// 모임장/운영진이 참여자를 내보냄
export function kickParticipant(id, name) {
  return updateDoc(doc(db, COLLECTION, id), { participants: arrayRemove(name) });
}

export function addStaff(id, name) {
  return updateDoc(doc(db, COLLECTION, id), { staff: arrayUnion(name) });
}

export function removeStaff(id, name) {
  return updateDoc(doc(db, COLLECTION, id), { staff: arrayRemove(name) });
}

export function joinWaitlist(id, name) {
  return updateDoc(doc(db, COLLECTION, id), { waitlist: arrayUnion(name) });
}

export function leaveWaitlist(id, name) {
  return updateDoc(doc(db, COLLECTION, id), { waitlist: arrayRemove(name) });
}

// ---------- 더치페이 ----------

export function setDutchpay(id, { total, note, bankName, accountNumber, accountHolder, updatedBy }) {
  return updateDoc(doc(db, COLLECTION, id), {
    dutchpay: {
      total,
      note: note || '',
      bankName: bankName || '',
      accountNumber: accountNumber || '',
      accountHolder: accountHolder || '',
      updatedBy,
      updatedAt: Date.now(),
      paidBy: [],
    },
  });
}

export function clearDutchpay(id) {
  return updateDoc(doc(db, COLLECTION, id), { dutchpay: null });
}

export function markDutchpayPaid(id, name) {
  return updateDoc(doc(db, COLLECTION, id), { 'dutchpay.paidBy': arrayUnion(name) });
}

export function markDutchpayUnpaid(id, name) {
  return updateDoc(doc(db, COLLECTION, id), { 'dutchpay.paidBy': arrayRemove(name) });
}

// ---------- 투표 ----------

export function createPoll(id, { question, options, createdBy }) {
  return updateDoc(doc(db, COLLECTION, id), {
    poll: {
      question,
      options: options.map((text) => ({ text, votes: [] })),
      createdBy,
      createdAt: Date.now(),
      open: true,
    },
  });
}

export function votePoll(id, meetup, optionIndex, voterName) {
  const options = meetup.poll.options.map((opt, i) => {
    const votes = opt.votes.filter((v) => v !== voterName);
    if (i === optionIndex) votes.push(voterName);
    return { ...opt, votes };
  });
  return updateDoc(doc(db, COLLECTION, id), { 'poll.options': options });
}

export function closePoll(id) {
  return updateDoc(doc(db, COLLECTION, id), { 'poll.open': false });
}

export function clearPoll(id) {
  return updateDoc(doc(db, COLLECTION, id), { poll: null });
}
