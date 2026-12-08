import { useState, useEffect } from 'react';

import { birthdaySchoolClock } from './student-birthday-filters';

export function useBirthdaySchoolDay() {
  const [day, setDay] = useState(() => birthdaySchoolClock(Date.now()).schoolDate);
  useEffect(() => {
    let timer: number;
    const schedule = () => {
      window.clearTimeout(timer);
      const clock = birthdaySchoolClock(Date.now());
      setDay(clock.schoolDate);
      timer = window.setTimeout(schedule, clock.delay);
    };
    schedule();
    window.addEventListener('focus', schedule);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('focus', schedule);
    };
  }, []);
  return day;
}
