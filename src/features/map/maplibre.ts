import { setWorkerUrl } from 'maplibre-gl';
import workerSource from 'maplibre-gl/dist/maplibre-gl-worker.mjs?raw';

// 첫 오프라인 지도에서도 네트워크 요청 없이 워커를 시작한다. 이 URL은 지도를 다시 열 때도 사용한다.
if (typeof URL.createObjectURL === 'function')
  setWorkerUrl(URL.createObjectURL(new Blob([workerSource], { type: 'text/javascript' })));

export { LngLatBounds, Map as MapLibreMap, MercatorCoordinate } from 'maplibre-gl';
