'use client';
import { useEffect, useRef, useState } from 'react';
import type { Station } from '@/lib/metro';

/** Reads the next station aloud, in Kannada when the device has a Kannada voice, then in English. Silent until asked. */
export function Announcer({ next, stopped }: { next: Station; stopped: boolean }) {
  const [on, setOn] = useState(false);
  const last = useRef('');
  useEffect(() => {
    if (!on) return;
    const key = `${next.id}-${stopped}`;
    if (key === last.current) return;
    last.current = key;
    speechSynthesis.cancel();
    const voices = speechSynthesis.getVoices();
    const say = (lang: string, text: string) => {
      const voice = voices.find((v) => v.lang.replace('_', '-') === lang);
      if (!voice && lang !== 'en-IN') return;
      const u = new SpeechSynthesisUtterance(text);
      u.lang = lang;
      u.rate = 0.92;
      if (voice) u.voice = voice;
      speechSynthesis.speak(u);
    };
    say('kn-IN', stopped ? next.kn : `ಮುಂದಿನ ನಿಲ್ದಾಣ, ${next.kn}`);
    say('en-IN', stopped ? next.name : `Next station, ${next.name}`);
  }, [on, next, stopped]);
  useEffect(() => () => speechSynthesis?.cancel(), []);
  return (
    <button
      type="button"
      className="announce"
      aria-pressed={on}
      onClick={() => {
        last.current = '';
        if (on) speechSynthesis.cancel();
        setOn(!on);
      }}
    >
      Announcements {on ? 'on' : 'off'}
    </button>
  );
}
