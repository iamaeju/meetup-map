import { useState } from 'react';
import { CATEGORIES } from '../data/meetups';
import { WEEKDAY_LABELS, FREQUENCY_OPTIONS, END_TYPE_OPTIONS } from '../lib/recurrence';

function emptyForm(hostName) {
  return {
    title: '',
    category: 'food',
    hostName,
    isBusiness: false,
    address: '',
    description: '',
    date: '',
    time: '',
    durationMin: 60,
    capacity: 6,
    condition: '',
    price: '무료',
    photos: [],
  };
}

const MAX_PHOTOS = 5;

const EMPTY_RECURRENCE = {
  enabled: false,
  frequency: 'weekly',
  weekdays: [],
  endType: 'never',
  endCount: 4,
  endDate: '',
};

function resizeImageFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const maxSize = 800;
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.7));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function dateFromStartAt(startAt) {
  if (!startAt) return { date: '', time: '' };
  const [date, time] = startAt.split('T');
  return { date, time: (time || '').slice(0, 5) };
}

export default function CreateMeetupModal({ currentUser, editingMeetup, pickedLocation, onPickLocation, onClose, onSubmit }) {
  const isEdit = Boolean(editingMeetup);
  const [form, setForm] = useState(() => {
    if (editingMeetup) {
      const { date, time } = dateFromStartAt(editingMeetup.startAt);
      return {
        title: editingMeetup.title,
        category: editingMeetup.category,
        hostName: editingMeetup.hostName,
        isBusiness: editingMeetup.isBusiness || false,
        address: editingMeetup.address,
        description: editingMeetup.description || '',
        date,
        time,
        durationMin: editingMeetup.durationMin,
        capacity: editingMeetup.capacity,
        condition: editingMeetup.condition || '',
        price: editingMeetup.price || '무료',
        photos: editingMeetup.photos || [],
      };
    }
    return emptyForm(currentUser);
  });
  const [recurrence, setRecurrence] = useState(editingMeetup?.recurrence?.enabled ? editingMeetup.recurrence : EMPTY_RECURRENCE);
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);

  const update = (key) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm((f) => ({ ...f, [key]: value }));
  };

  const handlePhotoChange = async (e) => {
    const files = Array.from(e.target.files || []).slice(0, MAX_PHOTOS - form.photos.length);
    e.target.value = '';
    if (files.length === 0) return;
    setUploading(true);
    try {
      const dataUrls = await Promise.all(files.map(resizeImageFile));
      setForm((f) => ({ ...f, photos: [...f.photos, ...dataUrls].slice(0, MAX_PHOTOS) }));
    } catch {
      setError('사진을 불러오지 못했어요. 다른 사진으로 시도해주세요.');
    } finally {
      setUploading(false);
    }
  };

  const removePhoto = (index) => {
    setForm((f) => ({ ...f, photos: f.photos.filter((_, i) => i !== index) }));
  };

  const updateRecurrence = (patch) => setRecurrence((r) => ({ ...r, ...patch }));

  const toggleWeekday = (day) => {
    setRecurrence((r) => ({
      ...r,
      weekdays: r.weekdays.includes(day) ? r.weekdays.filter((d) => d !== day) : [...r.weekdays, day].sort(),
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.address.trim()) {
      setError('모임 이름, 주소는 필수예요.');
      return;
    }
    if (!pickedLocation) {
      setError('지도를 클릭해서 모임 위치를 지정해주세요.');
      return;
    }
    if (!form.date || !form.time) {
      setError('모임 날짜와 시간을 입력해주세요.');
      return;
    }
    if (recurrence.enabled && recurrence.frequency !== 'monthly' && recurrence.weekdays.length === 0) {
      setError('정기모임 반복 요일을 하나 이상 선택해주세요.');
      return;
    }
    if (recurrence.enabled && recurrence.endType === 'date' && !recurrence.endDate) {
      setError('정기모임 종료일을 입력해주세요.');
      return;
    }
    const startAt = `${form.date}T${form.time}:00`;

    onSubmit({
      title: form.title.trim(),
      category: form.category,
      hostName: form.hostName,
      isBusiness: form.isBusiness,
      address: form.address.trim(),
      lat: pickedLocation.lat,
      lng: pickedLocation.lng,
      description: form.description.trim(),
      startAt,
      durationMin: Number(form.durationMin) || 60,
      capacity: Math.max(1, Number(form.capacity) || 1),
      condition: form.condition.trim() || '누구나 참여 가능',
      price: form.price.trim() || '무료',
      photos: form.photos,
      recurrence: recurrence.enabled
        ? {
            enabled: true,
            frequency: recurrence.frequency,
            weekdays: recurrence.frequency === 'monthly' ? [] : recurrence.weekdays,
            endType: recurrence.endType,
            endCount: Number(recurrence.endCount) || 1,
            endDate: recurrence.endDate,
          }
        : { enabled: false },
    });
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form className="modal create-modal" onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}>
        <div className="modal-header">
          <h2>{isEdit ? '모임 수정하기' : '새 모임 만들기'}</h2>
          <button type="button" className="detail-close" onClick={onClose}>
            ✕
          </button>
        </div>

        <label>
          모임 이름
          <input value={form.title} onChange={update('title')} placeholder="예) 동네 북카페 독서모임" />
        </label>

        <label>
          모임 사진 (최대 {MAX_PHOTOS}장)
          <div className="meetup-photo-grid">
            {form.photos.map((photo, i) => (
              <div key={i} className="meetup-photo-thumb" style={{ backgroundImage: `url(${photo})` }}>
                <button type="button" className="meetup-photo-remove" onClick={() => removePhoto(i)}>
                  ✕
                </button>
              </div>
            ))}
            {form.photos.length < MAX_PHOTOS && (
              <label className="meetup-photo-add-btn">
                <input type="file" accept="image/*" multiple onChange={handlePhotoChange} hidden />
                {uploading ? '업로드 중…' : <>📷 모임 사진<br />등록하기</>}
              </label>
            )}
          </div>
        </label>

        <div className="form-row">
          <label>
            카테고리
            <select value={form.category} onChange={update('category')}>
              {CATEGORIES.filter((c) => c.id !== 'all').map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            모임장
            <input value={form.hostName} disabled />
          </label>
        </div>

        <label className="checkbox-label">
          <input type="checkbox" checked={form.isBusiness} onChange={update('isBusiness')} />
          스몰비즈니스(가게/공방 등)로 모임을 엽니다
        </label>

        <label>
          주소
          <input value={form.address} onChange={update('address')} placeholder="예) 서울 마포구 망원동 ..." />
        </label>

        <label>
          지도에서 위치 지정
          <button type="button" className="btn btn-secondary btn-block" onClick={onPickLocation}>
            {pickedLocation ? '✅ 위치 지정됨 · 다시 지정하려면 클릭' : '📍 지도에서 위치 클릭하기'}
          </button>
        </label>

        <label>
          모임 소개
          <textarea
            value={form.description}
            onChange={update('description')}
            placeholder="모임의 목적과 진행 내용을 자유롭게 작성해주세요."
            rows={4}
          />
        </label>

        <div className="form-row">
          <label>
            날짜
            <input type="date" value={form.date} onChange={update('date')} />
          </label>
          <label>
            시간
            <input type="time" value={form.time} onChange={update('time')} />
          </label>
          <label>
            소요시간(분)
            <input type="number" min={10} step={10} value={form.durationMin} onChange={update('durationMin')} />
          </label>
        </div>

        <div className="form-row">
          <label>
            모집 인원
            <input type="number" min={1} value={form.capacity} onChange={update('capacity')} />
          </label>
          <label>
            참가비
            <input value={form.price} onChange={update('price')} placeholder="무료 / 10,000원 등" />
          </label>
        </div>

        <label>
          참여 조건
          <input
            value={form.condition}
            onChange={update('condition')}
            placeholder="예) 성인 누구나, 반려견 동반 가능 등"
          />
        </label>

        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={recurrence.enabled}
            onChange={(e) => updateRecurrence({ enabled: e.target.checked })}
          />
          🔁 정기모임으로 설정 (반복되는 모임이에요)
        </label>

        {recurrence.enabled && (
          <div className="recurrence-box">
            <label>
              반복 주기
              <select value={recurrence.frequency} onChange={(e) => updateRecurrence({ frequency: e.target.value })}>
                {FREQUENCY_OPTIONS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </label>

            {recurrence.frequency !== 'monthly' && (
              <div className="weekday-picker">
                {WEEKDAY_LABELS.map((label, i) => (
                  <button
                    type="button"
                    key={label}
                    className={`weekday-chip ${recurrence.weekdays.includes(i) ? 'active' : ''}`}
                    onClick={() => toggleWeekday(i)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}

            <label>
              종료 조건
              <select value={recurrence.endType} onChange={(e) => updateRecurrence({ endType: e.target.value })}>
                {END_TYPE_OPTIONS.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>

            {recurrence.endType === 'count' && (
              <label>
                반복 횟수
                <input
                  type="number"
                  min={1}
                  value={recurrence.endCount}
                  onChange={(e) => updateRecurrence({ endCount: e.target.value })}
                />
              </label>
            )}
            {recurrence.endType === 'date' && (
              <label>
                종료일
                <input
                  type="date"
                  value={recurrence.endDate}
                  onChange={(e) => updateRecurrence({ endDate: e.target.value })}
                />
              </label>
            )}
          </div>
        )}

        {error && <p className="form-error">{error}</p>}

        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            취소
          </button>
          <button type="submit" className="btn btn-primary">
            {isEdit ? '수정 완료' : '모임 등록하기'}
          </button>
        </div>
      </form>
    </div>
  );
}
