import React, { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown, Globe } from "lucide-react";
import { useLanguage } from "../i18n";

const options = [
  ["en", "English"],
  ["hi", "हिन्दी"],
  ["pa", "ਪੰਜਾਬੀ"],
];

export default function LanguageSelect({ onOpen }) {
  const { t, language, setLanguage } = useLanguage();
  const [expanded, setExpanded] = useState(false);
  const control = useRef(null);
  const trigger = useRef(null);
  const panel = useRef(null);
  const initialFocus = useRef(null);
  const id = useId();
  const selectedLabel = options.find(([code]) => code === language)[1];

  useEffect(() => {
    if (!expanded) return;
    const focusIndex = initialFocus.current;
    initialFocus.current = null;
    if (focusIndex !== null) panel.current.children[focusIndex]?.focus();

    function outside(event) {
      if (!control.current?.contains(event.target)) setExpanded(false);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [expanded]);

  function open(focusIndex = null) {
    initialFocus.current = focusIndex;
    onOpen?.();
    setExpanded(true);
  }

  function close() {
    setExpanded(false);
    trigger.current?.focus();
  }

  function handleKey(event) {
    if (expanded && event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close();
      return;
    }
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    if (!expanded && !event.key.startsWith("Arrow")) return;
    event.preventDefault();
    const buttons = Array.from(panel.current.children);
    const first = event.key === "Home" || event.key === "ArrowDown";
    if (!expanded) {
      open(first ? 0 : buttons.length - 1);
      return;
    }
    const current = buttons.indexOf(event.target);
    const last = buttons.length - 1;
    const index = event.key === "Home" || current < 0 && first ? 0
      : event.key === "End" || current < 0 ? last
      : (current + (first ? 1 : -1) + buttons.length) % buttons.length;
    buttons[index].focus();
  }

  return (
    <div className="language-control" ref={control} onKeyDown={handleKey} onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) setExpanded(false);
    }}>
      <button
        ref={trigger} className="language-trigger" type="button" aria-expanded={expanded}
        aria-controls={id} aria-label={t("Language") + " · " + selectedLabel}
        onClick={() => expanded ? close() : open()}
      >
        <Globe size={17} aria-hidden="true" />
        <span lang={language}>{selectedLabel}</span>
        <ChevronDown className="language-chevron" size={15} aria-hidden="true" />
      </button>
      <div className="language-options" id={id} ref={panel} data-open={expanded} inert={!expanded}>
        {options.map(([code, label]) => (
          <button type="button" key={code} lang={code} aria-pressed={code === language} onClick={() => {
            setLanguage(code);
            close();
          }}>
            {label}{code === language && <Check size={16} aria-hidden="true" />}
          </button>
        ))}
      </div>
    </div>
  );
}
