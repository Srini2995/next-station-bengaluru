'use client';
import { useEffect, useRef } from 'react';
import { City } from '@/engine/city';

export default function Dev() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const city = new City(ref.current!);
    (window as unknown as { city: City }).city = city;
    city.start().then(() => document.body.setAttribute('data-ready', ''), () => {});
    return () => city.dispose();
  }, []);
  return <canvas ref={ref} style={{ position: 'fixed', inset: 0, width: '100%', height: '100%' }} />;
}
