// 모임 대표 사진 필드는 CSS 그라데이션 문자열(목업 데이터) 또는 실제 업로드된 이미지(data:/http URL)를 모두 담을 수 있음
export function photoBackgroundValue(photo) {
  if (!photo) return null;
  if (photo.startsWith('data:') || photo.startsWith('http')) {
    return `url(${photo})`;
  }
  return photo;
}
