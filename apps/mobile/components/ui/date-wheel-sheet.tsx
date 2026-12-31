import React, { useState } from "react";
import WheelSheet, { Wheel } from "./wheel-sheet";

const months = Array.from({ length: 12 }, (_, i) =>
  new Date(2024, i, 1).toLocaleDateString(undefined, { month: "long" }));
const years = Array.from({ length: 9000 }, (_, i) => String(1000 + i));
const days = Array.from({ length: 31 }, (_, i) => String(i + 1));

export default function DateWheelSheet({ value, onChange, onClose }: {
  value: Date;
  onChange: (date: Date) => void;
  onClose: () => void;
}) {
  const [year, setYear] = useState(value.getFullYear());
  const [month, setMonth] = useState(value.getMonth());
  const [day, setDay] = useState(value.getDate());
  const count = new Date(year, month + 1, 0).getDate();
  const selectedDay = Math.min(day, count);
  const apply = () => {
    const next = new Date(value);
    next.setFullYear(year, month, selectedDay);
    onChange(next);
  };

  return (
    <WheelSheet label="date" onClose={onClose} onApply={apply}>
      <Wheel label="Month" items={months} index={month} onSelect={setMonth} flex={2} />
      <Wheel key={count} label="Day" items={days.slice(0, count)} index={selectedDay - 1} onSelect={i => setDay(i + 1)} flex={1} />
      <Wheel label="Year" items={years} index={year - 1000} onSelect={i => setYear(i + 1000)} flex={1.3} />
    </WheelSheet>
  );
}
