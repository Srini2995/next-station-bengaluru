'use client';
import { useId, useRef, useState } from 'react';
import { lineById } from '@/lib/metro';
import { search, type Target } from '@/lib/spots';

const NONE: readonly Target[] = [];

/** A search box with a list of matches. Works with the keyboard: arrows, Enter and Escape. */
export function Finder({
  label,
  value,
  placeholder,
  onPick,
  suggestions = NONE,
  extra,
  big = false,
}: {
  label: string;
  value?: string;
  placeholder: string;
  onPick: (t: Target) => void;
  suggestions?: readonly Target[];
  /** One more answer for what was typed, such as a bus number. */
  extra?: (text: string) => Target | null;
  big?: boolean;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const more = text ? extra?.(text) : null;
  const found = text ? [...(more ? [more] : []), ...search(text)] : suggestions.slice(0, 8);
  const none = Boolean(text && text.trim().length > 1 && found.length === 0);
  const choose = (t: Target) => {
    onPick(t);
    setText(null);
    setOpen(false);
    input.current?.blur();
  };
  return (
    <div className="finder" data-big={big || undefined}>
      <label htmlFor={id} className={big ? 'hush' : undefined}>
        {label}
      </label>
      <input
        ref={input}
        id={id}
        type="text"
        inputMode="search"
        enterKeyHint="go"
        role="combobox"
        aria-expanded={open && found.length > 0}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={open && found[at] ? `${id}-${at}` : undefined}
        autoComplete="off"
        spellCheck={false}
        placeholder={placeholder}
        value={text ?? value ?? ''}
        onChange={(e) => {
          setText(e.target.value);
          setAt(0);
          setOpen(true);
        }}
        onFocus={(e) => {
          e.target.select();
          setOpen(true);
          setAt(0);
        }}
        onBlur={() => {
          setOpen(false);
          setText(null);
        }}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            setOpen(true);
            setAt((n) =>
              found.length === 0
                ? 0
                : (n + (e.key === 'ArrowDown' ? 1 : -1) + found.length) % found.length,
            );
          } else if (e.key === 'Enter' && found[at]) {
            e.preventDefault();
            choose(found[at]);
          } else if (e.key === 'Escape') {
            setText(null);
            setOpen(false);
            e.currentTarget.blur();
          }
        }}
      />
      <div
        className="finder-list"
        id={`${id}-list`}
        role="listbox"
        aria-label={label}
        hidden={!open || found.length === 0}
      >
        {found.map((t, i) => (
          <div
            className="finder-item"
            tabIndex={-1}
            key={t.id}
            id={`${id}-${i}`}
            role="option"
            aria-selected={i === at}
            onPointerEnter={() => setAt(i)}
            onPointerDown={(e) => {
              // Before the input loses focus and closes the list.
              e.preventDefault();
              choose(t);
            }}
          >
            <span>
              {t.name} <span lang="kn">{t.kn}</span>
            </span>
            {t.lines ? (
              <span className="dots" aria-label={t.note}>
                {t.lines.map((l) => (
                  <i key={l} style={{ background: lineById.get(l)!.color }} />
                ))}
              </span>
            ) : null}
          </div>
        ))}
      </div>
      {open && none ? (
        <p className="finder-none" role="status">
          Nothing by that name. Try a station or an area, such as “Indiranagar”.
        </p>
      ) : null}
    </div>
  );
}
