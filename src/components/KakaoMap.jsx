import { useEffect, useRef } from 'react';
import { photoBackgroundValue } from '../lib/photoStyle';

const DEFAULT_CENTER = { lat: 37.5563, lng: 126.9254 };

export default function KakaoMap({ meetups, selectedId, onSelect, pickMode, pickedLocation, onPick, myLocation }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef([]);
  const pickMarkerRef = useRef(null);
  const myLocationMarkerRef = useRef(null);

  useEffect(() => {
    const { kakao } = window;
    const map = new kakao.maps.Map(containerRef.current, {
      center: new kakao.maps.LatLng(DEFAULT_CENTER.lat, DEFAULT_CENTER.lng),
      level: 6,
    });
    mapRef.current = map;

    const clickListener = kakao.maps.event.addListener(map, 'click', (e) => {
      if (!pickModeRef.current) return;
      onPickRef.current?.({ lat: e.latLng.getLat(), lng: e.latLng.getLng() });
    });

    // 컨테이너 크기가 레이아웃 확정 전/후로 바뀌면 지도가 실제 화면 크기와 어긋나 보이는 문제 방지
    const relayout = () => {
      const center = map.getCenter();
      map.relayout();
      map.setCenter(center);
    };
    const resizeObserver = new ResizeObserver(relayout);
    resizeObserver.observe(containerRef.current);
    window.addEventListener('orientationchange', relayout);
    const settleTimer = setTimeout(relayout, 300);

    return () => {
      kakao.maps.event.removeListener(map, 'click', clickListener);
      resizeObserver.disconnect();
      window.removeEventListener('orientationchange', relayout);
      clearTimeout(settleTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // pickMode/onPick 최신값을 ref로 들고 있어서 클릭 리스너를 매번 재등록하지 않도록 함
  const pickModeRef = useRef(pickMode);
  const onPickRef = useRef(onPick);
  useEffect(() => {
    pickModeRef.current = pickMode;
    onPickRef.current = onPick;
  }, [pickMode, onPick]);

  useEffect(() => {
    const { kakao } = window;
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach((mk) => mk.setMap(null));
    markersRef.current = [];

    meetups.forEach((m) => {
      const position = new kakao.maps.LatLng(m.lat, m.lng);
      const content = document.createElement('div');
      content.className = `kakao-pin-photo ${m.status === 'full' ? 'pin-full' : ''} ${
        selectedId === m.id ? 'pin-selected' : ''
      }`;
      content.title = m.title;
      content.onclick = () => onSelect(m.id);

      const bubble = document.createElement('div');
      bubble.className = 'kakao-pin-photo-bubble';
      const photoBg = photoBackgroundValue(m.photos?.[0]);
      if (photoBg) {
        bubble.style.backgroundImage = photoBg;
        bubble.style.backgroundSize = 'cover';
        bubble.style.backgroundPosition = 'center';
      } else {
        bubble.style.background = 'var(--primary)';
        bubble.textContent = m.hostAvatar || m.title?.slice(0, 1) || '📍';
      }
      content.appendChild(bubble);

      const tail = document.createElement('div');
      tail.className = 'kakao-pin-photo-tail';
      content.appendChild(tail);

      const overlay = new kakao.maps.CustomOverlay({
        position,
        content,
        yAnchor: 1,
      });
      overlay.setMap(map);
      markersRef.current.push(overlay);
    });
  }, [meetups, selectedId, onSelect]);

  useEffect(() => {
    const { kakao } = window;
    const map = mapRef.current;
    if (!map) return;

    if (pickMarkerRef.current) {
      pickMarkerRef.current.setMap(null);
      pickMarkerRef.current = null;
    }
    if (pickedLocation) {
      const content = document.createElement('div');
      content.className = 'kakao-pin pin-picking';
      content.textContent = '🧭';
      const overlay = new kakao.maps.CustomOverlay({
        position: new kakao.maps.LatLng(pickedLocation.lat, pickedLocation.lng),
        content,
        yAnchor: 1,
      });
      overlay.setMap(map);
      pickMarkerRef.current = overlay;
    }
  }, [pickedLocation]);

  useEffect(() => {
    const { kakao } = window;
    const map = mapRef.current;
    if (!map || !myLocation) return;

    if (myLocationMarkerRef.current) {
      myLocationMarkerRef.current.setMap(null);
    }
    const position = new kakao.maps.LatLng(myLocation.lat, myLocation.lng);
    const content = document.createElement('div');
    content.className = 'kakao-my-location-dot';
    const overlay = new kakao.maps.CustomOverlay({ position, content, yAnchor: 0.5 });
    overlay.setMap(map);
    myLocationMarkerRef.current = overlay;

    map.panTo(position);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myLocation?.ts]);

  return (
    <div
      ref={containerRef}
      className={`kakao-map-container ${pickMode ? 'pick-mode' : ''}`}
      title={pickMode ? '지도를 클릭해 모임 위치를 지정하세요' : ''}
    />
  );
}
