import { Pause, Play } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';

/**
 * A time slider with play / pause for a path (see PathOverlay): `value` and `duration` in the plugin's units of time;
 * playing advances `value` by `speed` units a second and stops at the end.
 */
export function TimeSlider({
  value,
  duration,
  onChange,
  speed = 1,
}: {
  value: number;
  duration: number;
  onChange: (t: number) => void;
  speed?: number;
}) {
  const { t } = useTranslation();
  const [playing, setPlaying] = useState(false);
  const current = useRef(value);
  useEffect(() => {
    current.current = value;
  }, [value]);
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const next = Math.min(duration, current.current + ((now - last) / 1000) * speed);
      last = now;
      current.current = next;
      onChange(next);
      if (next >= duration) setPlaying(false);
      else frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, duration, speed, onChange]);
  return (
    <div className="flex items-center gap-2">
      <Button
        variant="outline"
        size="icon"
        className="size-8 shrink-0"
        aria-label={playing ? t('plugins.pause') : t('plugins.play')}
        onClick={() => {
          if (!playing && value >= duration) onChange(0);
          setPlaying((p) => !p);
        }}
      >
        {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
      </Button>
      <Slider
        min={0}
        max={duration}
        step={duration / 1000 || 1}
        value={[value]}
        onValueChange={(v) => onChange(Array.isArray(v) ? v[0] : v)}
        aria-label={t('plugins.time')}
      />
    </div>
  );
}
