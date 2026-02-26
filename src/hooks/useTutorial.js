import { useState, useCallback } from 'react';

const KEY = 'cricket_tutorial_done';
const ELEMENTS = ['Blitz', 'Guard', 'Pace', 'Force', 'Aim', 'Trick'];
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

export const useTutorial = () => {
  const [step, setStep] = useState(() => localStorage.getItem(KEY) ? null : 1);
  const [forcedElement, setForcedElement] = useState(() => pick(ELEMENTS));

  const advance = useCallback(() => {
    setStep(prev => {
      if (prev === null) return null;
      if (prev >= 5) { localStorage.setItem(KEY, '1'); return null; }
      return prev + 1;
    });
  }, []);

  const jumpTo = useCallback((target) => {
    setStep(prev => {
      if (prev === null) return null;
      if (target > 5) { localStorage.setItem(KEY, '1'); return null; }
      return target;
    });
  }, []);

  const dismiss = useCallback(() => {
    localStorage.setItem(KEY, '1');
    setStep(null);
  }, []);

  const init = useCallback(() => {
    if (!localStorage.getItem(KEY)) {
      setForcedElement(pick(ELEMENTS));
      setStep(1);
    }
  }, []);

  return { step, forcedElement, advance, jumpTo, dismiss, init };
};
