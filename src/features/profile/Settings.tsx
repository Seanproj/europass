import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ChevronRight,
  Database,
  Cloud,
  Download,
  HardDrive,
  House,
  Info,
  Scale,
  SunMoon,
  Trash2,
  Upload,
  Volume2,
  WifiOff,
  UserRound,
} from 'lucide-react';
import { useUI } from '../../app/store';
import { ATTRIBUTIONS } from '../../data/attributions';
import { LICENSES } from '../../data/licenses';
import {
  BackupFormatError,
  backupFileName,
  deleteAllData,
  exportBackup,
  importBackup,
  importMessage,
} from '../../db/backup';
import { db } from '../../db/db';
import type { Profile } from '../../db/types';
import { markBadgesSeen } from './badgeSync';
import { cloudEnabled } from '../../cloud/config';
import { useCloud } from '../../cloud/controller';
import { CloudSheet } from '../cloud/CloudSheet';
import { cloudSummary } from '../cloud/status';
import { Dialog } from '../../components/Dialog/Dialog';
import { homeLabel } from '../../data/home';
import styles from './Settings.module.css';
import ui from '../../components/Dialog/ui.module.css';
import { loadTheme, setTheme, type ThemePref } from './theme';
import { loadPrefetchSetting, savePrefetchSetting } from '../map/prefetch';
import { loadSoundSetting, saveSoundSetting } from '../checkin/stampSound';
import { estimateStorage, formatBytes, STORAGE_WARN_RATIO, type StorageUsage } from '../../lib/storage';

const THEMES: { value: ThemePref; label: string }[] = [
  { value: 'auto', label: '자동' },
  { value: 'light', label: '라이트' },
  { value: 'dark', label: '다크' },
];

type Sheet = 'delete' | 'licenses' | 'sources' | 'cloud' | null;

/** 프로필 맨 아래 설정 목록 */
export function Settings({
  profile,
  visitCount,
  onEditProfile,
}: {
  profile: Profile;
  visitCount: number;
  onEditProfile: () => void;
}) {
  const [theme, setThemeState] = useState(loadTheme);
  const [prefetch, setPrefetch] = useState(loadPrefetchSetting);
  const [sound, setSound] = useState(loadSoundSetting);
  const [usage, setUsage] = useState<StorageUsage | null>(null);
  // 기록 수가 바뀌면(사진 추가·삭제 포함) 다시 잰다
  useEffect(() => {
    let alive = true;
    void estimateStorage().then((u) => alive && setUsage(u));
    return () => {
      alive = false;
    };
  }, [visitCount]);
  const full = !!usage && usage.ratio >= STORAGE_WARN_RATIO;
  const [sheet, setSheet] = useState<Sheet>(null);
  const hasGame = useLiveQuery(() => db.settings.get('explore'), []);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const toast = (message: string) => useUI.getState().showToast({ message });
  const cloud = useCloud();

  const doExport = async () => {
    setBusy(true);
    try {
      const zip = await exportBackup(db);
      const url = URL.createObjectURL(
        new Blob([zip as Uint8Array<ArrayBuffer>], { type: 'application/zip' }),
      );
      const a = document.createElement('a');
      a.href = url;
      a.download = backupFileName();
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      toast('백업 파일을 저장했어요');
    } catch (err) {
      console.error('[backup]', err);
      toast('백업을 만들지 못했어요');
    } finally {
      setBusy(false);
    }
  };

  const doImport = async (file: File) => {
    setBusy(true);
    try {
      const result = await importBackup(db, new Uint8Array(await file.arrayBuffer()));
      // 가져온 기록으로 얻은 배지는 알리지 않는다
      await markBadgesSeen(db);
      toast(importMessage(result));
    } catch (err) {
      toast(err instanceof BackupFormatError ? err.message : '백업을 가져오지 못했어요');
    } finally {
      setBusy(false);
    }
  };

  const doDelete = async () => {
    setSheet(null);
    await deleteAllData(db);
    toast('모든 기록을 지웠어요');
  };

  return (
    <section className={styles.section} aria-labelledby="settings-title">
      <h2 id="settings-title" className={styles.title}>
        설정
      </h2>

      <ul className={styles.group}>
        <Row icon={<UserRound />} label="이름" value={profile.name} onClick={onEditProfile} />
        <Row icon={<House />} label="출발지" value={homeLabel(profile.homeCityId)} onClick={onEditProfile} />
        <li className={styles.row}>
          <span className={styles.icon} aria-hidden>
            <SunMoon />
          </span>
          <span className={styles.label} id="theme-label">
            테마
          </span>
          <span className={styles.segment} role="radiogroup" aria-labelledby="theme-label">
            {THEMES.map((t) => (
              <button
                key={t.value}
                type="button"
                role="radio"
                aria-checked={theme === t.value}
                onClick={() => {
                  setTheme(t.value);
                  setThemeState(t.value);
                }}
              >
                {t.label}
              </button>
            ))}
          </span>
        </li>
        <li>
          <label className={styles.row}>
            <span className={styles.icon} aria-hidden>
              <Volume2 />
            </span>
            <span className={styles.label}>
              도장 소리
              <span className={styles.hint}>도장을 찍을 때 "쾅" 하고 울려요</span>
            </span>
            <input
              type="checkbox"
              role="switch"
              className={styles.switch}
              checked={sound}
              onChange={(e) => {
                saveSoundSetting(e.target.checked);
                setSound(e.target.checked);
              }}
            />
          </label>
        </li>
        <li>
          <label className={styles.row}>
            <span className={styles.icon} aria-hidden>
              <WifiOff />
            </span>
            <span className={styles.label}>
              오프라인 지도 미리 받기
              <span className={styles.hint}>
                체크인 시 주변 지도 저장 · 연결 종류를 모르면 모바일 데이터가 사용될 수 있어요
              </span>
            </span>
            <input
              type="checkbox"
              role="switch"
              className={styles.switch}
              checked={prefetch}
              onChange={(e) => {
                savePrefetchSetting(e.target.checked);
                setPrefetch(e.target.checked);
              }}
            />
          </label>
        </li>
      </ul>

      <ul className={styles.group}>
        {/* 클라우드 키가 있을 때만 (docs/CLOUD_SETUP.md) */}
        {cloudEnabled && (
          <Row
            icon={<Cloud />}
            label="기기 간 동기화"
            value={cloudSummary(cloud.status, cloud.lastSyncAt)}
            onClick={() => setSheet('cloud')}
          />
        )}
        <Row
          icon={<Download />}
          label="백업 내보내기"
          hint="사진·탐험 카드·찜·우승 기록 포함 zip"
          onClick={doExport}
          disabled={busy}
        />
        <Row
          icon={<Upload />}
          label="백업 가져오기"
          hint="zip 또는 이전 버전 JSON"
          onClick={() => fileRef.current?.click()}
          disabled={busy}
        />
        {usage && (
          <li className={styles.row} data-danger={full}>
            <span className={styles.icon} aria-hidden>
              <HardDrive />
            </span>
            <span className={styles.label}>
              저장 공간
              <span className={styles.hint}>
                {full
                  ? '거의 찼어요. 백업을 내보낸 뒤 사진을 정리해 주세요'
                  : `기기에서 이 앱이 쓸 수 있는 공간 ${formatBytes(usage.quota)}`}
              </span>
            </span>
            <span className={styles.value}>{formatBytes(usage.usage)} 사용</span>
          </li>
        )}
        <Row
          icon={<Trash2 />}
          label="모든 기록 삭제"
          danger
          onClick={() => setSheet('delete')}
          disabled={busy || (visitCount === 0 && !hasGame)}
        />
      </ul>
      <input
        ref={fileRef}
        type="file"
        accept=".zip,.json,application/zip,application/json"
        className={styles.file}
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) void doImport(file);
        }}
      />

      <ul className={styles.group}>
        <li className={styles.row}>
          <span className={styles.icon} aria-hidden>
            <Info />
          </span>
          <span className={styles.label}>버전</span>
          <span className={styles.value}>{__APP_VERSION__}</span>
        </li>
        <Row icon={<Scale />} label="오픈소스 라이선스" onClick={() => setSheet('licenses')} />
        <Row icon={<Database />} label="데이터 출처" onClick={() => setSheet('sources')} />
      </ul>

      <Dialog
        open={sheet === 'delete'}
        title="모든 기록 삭제"
        onClose={() => setSheet(null)}
        footer={
          <>
            <button type="button" className={ui.button} onClick={() => setSheet(null)}>
              취소
            </button>
            <button type="button" className={ui.danger} onClick={() => void doDelete()}>
              모두 삭제
            </button>
          </>
        }
      >
        <p className={ui.text}>
          방문 기록 <b>{visitCount}개</b>와 메모, 사진, 탐험 기록이 모두 지워지고 되돌릴 수 없어요. 먼저
          백업을 내보내 두세요. 이름과 홈 도시는 그대로 남아요. 친구 투표의 관리 권한도 이 기기에서 지워져요.
          서버의 투표까지 지우려면 먼저 해당 투표에서 삭제해 주세요.
          {cloud.user && ' 동기화 중이라 다른 기기와 클라우드에서도 지워져요.'}
        </p>
      </Dialog>

      <CloudSheet open={sheet === 'cloud'} onClose={() => setSheet(null)} />

      <Dialog open={sheet === 'licenses'} title="오픈소스 라이선스" onClose={() => setSheet(null)}>
        <ul className={styles.credits}>
          {LICENSES.map((l) => (
            <li key={l.name}>
              <a href={l.url} target="_blank" rel="noreferrer">
                {l.name}
              </a>
              <span>{l.license}</span>
            </li>
          ))}
        </ul>
      </Dialog>

      <Dialog open={sheet === 'sources'} title="데이터 출처" onClose={() => setSheet(null)}>
        <ul className={styles.credits}>
          {ATTRIBUTIONS.map((a) => (
            <li key={a.name}>
              <a href={a.url} target="_blank" rel="noreferrer">
                {a.name}
              </a>
              <span>
                {a.usage} · {a.license}
              </span>
            </li>
          ))}
        </ul>
      </Dialog>
    </section>
  );
}

function Row({
  icon,
  label,
  value,
  hint,
  danger,
  disabled,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  value?: string;
  hint?: string;
  danger?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <li>
      <button type="button" className={styles.row} data-danger={danger} disabled={disabled} onClick={onClick}>
        <span className={styles.icon} aria-hidden>
          {icon}
        </span>
        <span className={styles.label}>
          {label}
          {hint && <span className={styles.hint}>{hint}</span>}
        </span>
        {value && <span className={styles.value}>{value}</span>}
        <ChevronRight className={styles.chevron} aria-hidden />
      </button>
    </li>
  );
}
