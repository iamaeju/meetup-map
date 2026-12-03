// 모임 대표 사진 필드는 CSS 그라데이션 문자열(목업 데이터) 또는 실제 업로드된 이미지(data:/http URL)를 모두 담을 수 있음
export function photoBackgroundValue(photo) {
  if (!photo) return null;
  if (photo.startsWith('data:') || photo.startsWith('http')) {
    return `url(${photo})`;
  }
  return photo;
}

// background shorthand를 인라인 style로 쓰면 background-size 등 서브 속성이 전부 초기화되므로
// 항상 이 헬퍼로 전체 속성을 함께 지정해야 함
export function photoBoxStyle(photo, { size = 'contain', color = '#f1f1f3' } = {}) {
  const value = photoBackgroundValue(photo);
  if (!value) return {};
  return {
    background: value,
    backgroundSize: size,
    backgroundPosition: 'center',
    backgroundRepeat: 'no-repeat',
    backgroundColor: color,
  };
}
