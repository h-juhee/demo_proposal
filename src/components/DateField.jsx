import { useRef } from 'react';
import CalendarIcon from './CalendarIcon.jsx';

// 숫자만 이어붙여 입력해도 연-월-일 자리에 맞게 자동으로 하이픈을 끼워 넣는다.
// 숫자가 아닌 문자는 버리고, 최대 8자리(YYYYMMDD)까지만 사용한다.
const formatDateDigits = (raw) => {
  const digits = String(raw || '').replace(/\D/g, '').slice(0, 8);
  const year = digits.slice(0, 4);
  const month = digits.slice(4, 6);
  const day = digits.slice(6, 8);
  return [year, month, day].filter(Boolean).join('-');
};

// 달력에서 고르는 것 외에, 사용자가 날짜를 직접 타이핑할 수도 있게 하는
// 입력창. 보이는 입력은 type="text"이고 숫자를 입력하면 formatDateDigits가
// YYYY-MM-DD 자리에 맞게 하이픈을 자동으로 넣어 준다. 달력 아이콘을 누르면
// 화면에는 보이지 않는 type="date" 입력의 네이티브 달력을 열어 고른 값을
// 그대로 텍스트 칸에 반영한다.
function DateField({ value, onChange }) {
  const nativeDateInputRef = useRef(null);
  const isoValue = /^\d{4}-\d{2}-\d{2}$/.test(value || '') ? value : '';

  const openPicker = () => {
    const input = nativeDateInputRef.current;
    if (!input) return;
    if (typeof input.showPicker === 'function') {
      input.showPicker();
    } else {
      input.focus();
    }
  };

  return (
    <div className="date-field">
      <input
        type="text"
        inputMode="numeric"
        value={value}
        onChange={(event) => onChange(formatDateDigits(event.target.value))}
        placeholder="YYYY-MM-DD"
        maxLength={10}
      />
      <button type="button" className="date-field-picker-button" aria-label="달력에서 날짜 선택" onClick={openPicker}>
        <CalendarIcon />
      </button>
      <input
        ref={nativeDateInputRef}
        type="date"
        value={isoValue}
        onChange={(event) => onChange(event.target.value)}
        className="date-field-native-picker"
        tabIndex={-1}
        aria-hidden="true"
      />
    </div>
  );
}

export default DateField;
