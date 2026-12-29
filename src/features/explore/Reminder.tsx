import { useState } from 'react';
import { CalendarPlus } from 'lucide-react';
import { addDays, todayISO } from '../../lib/date';
import s from './Explore.module.css';

function calendarEvent(date: string, now: Date, url: string) {
  const key = date.replaceAll('-', '');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Euro Passport//Explore//KO',
    'BEGIN:VEVENT',
    'UID:explore-' + key + '@europass',
    'DTSTAMP:' + now.toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z',
    'DTSTART;VALUE=DATE:' + key,
    'SUMMARY:여권 펼쳐보기',
    'URL:' + url,
    'DESCRIPTION:' + url,
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}
export function Reminder() {
  const [date, setDate] = useState(() => addDays(todayISO(), 7));
  return (
    <details className={s.reminder}>
      <summary>
        <CalendarPlus size={18} />
        다시 탐험할 날 정하기
      </summary>
      <p>
        일회성 일정 파일을 받아 캘린더에 추가하세요. 탐험 화면 링크만 담고 개인 기록은 넣지 않아요. 알림은
        캘린더에서 설정할 수 있어요.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const link = new URL('?explore', location.href);
          const blob = new Blob([calendarEvent(date, new Date(), link.href)], {
            type: 'text/calendar;charset=utf-8',
          });
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = 'EuroPassport-' + date + '.ics';
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 10000);
        }}
      >
        <input
          aria-label="탐험 날짜"
          required
          type="date"
          min={todayISO()}
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
        <button className={s.primary}>일정 받기 (.ics)</button>
      </form>
    </details>
  );
}
