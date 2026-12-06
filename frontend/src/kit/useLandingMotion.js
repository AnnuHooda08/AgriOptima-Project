import { useEffect } from "react";
import { mediaRevealState } from "./scroll-state.mjs";

export function useLandingMotion(rootRef) {
  useEffect(() => {
    const root = rootRef.current;
    const find = selector => root.querySelector(selector);
    const story = find(".welcome-scroll");
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const controller = new AbortController();
    const { signal } = controller;
    let revealObserver;
    let frame = 0;

    const films = [
      [find("#opening-video"), find(".opening-film"), "opening-film-ready"],
      [find("#hero-video"), story, "film-ready"],
    ].map(([video, container, readyClass]) => ({ video, container, readyClass, visible: false, failed: false }));

    function play(entry) {
      if (entry.failed || document.hidden || motion.matches) return;
      const { video } = entry;
      video.muted = true;
      if (!video.getAttribute("src")) {
        video.src = video.dataset.src;
        video.load();
      }
      video.play().catch(() => {});
    }

    const observers = films.map(entry => {
      const observer = new IntersectionObserver(([area]) => {
        entry.visible = area.isIntersecting;
        if (entry.visible) play(entry);
        else entry.video.pause();
      }, { threshold: 0.05 });
      observer.observe(entry.container);
      entry.video.addEventListener("playing", () => entry.container.classList.add(entry.readyClass), { signal });
      entry.video.addEventListener("error", () => {
        entry.failed = true;
        entry.container.classList.remove(entry.readyClass);
      }, { signal });
      return observer;
    });

    function updateScroll() {
      frame = 0;
      if (motion.matches) return;
      const progress = -story.getBoundingClientRect().top / Math.max(1, story.offsetHeight - innerHeight);
      for (const [key, value] of Object.entries(mediaRevealState(progress))) {
        story.style.setProperty(`--${key}`, value);
      }
    }

    function configure() {
      revealObserver?.disconnect();
      document.documentElement.classList.toggle("js-motion", !motion.matches);
      if (motion.matches) {
        films.forEach(entry => entry.video.pause());
        for (const key of Object.keys(mediaRevealState(0))) story.style.removeProperty(`--${key}`);
      } else {
        revealObserver = new IntersectionObserver(entries => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            if (entry.target.matches(".tool-directory > li")) {
            entry.target.classList.add("directory-arrive");
          } else {
            entry.target.classList.add("visible");
          }
            revealObserver.unobserve(entry.target);
          }
        }, { threshold: 0.14, rootMargin: "0px 0px -35px 0px" });
        root.querySelectorAll(".reveal, .reading-item, .faq-list details").forEach((element, index) => {
          element.classList.add("motion-reveal");
          element.style.setProperty("--reveal-delay", `${(index % 3) * 90}ms`);
          revealObserver.observe(element);
        });
        root.querySelectorAll(".tool-directory > li:not(.directory-arrive)").forEach(element => revealObserver.observe(element));
        films.filter(entry => entry.visible).forEach(play);
      }
      updateScroll();
    }

    configure();
    motion.addEventListener("change", configure, { signal });
    window.addEventListener("scroll", () => {
      if (!frame) frame = requestAnimationFrame(updateScroll);
    }, { passive: true, signal });
    window.addEventListener("resize", updateScroll, { passive: true, signal });
    document.addEventListener("visibilitychange", () => {
      for (const entry of films) {
        if (document.hidden) entry.video.pause();
        else if (entry.visible) play(entry);
      }
    }, { signal });
    if (films[0].container.getBoundingClientRect().bottom > 0) play(films[0]);

    return () => {
      controller.abort();
      cancelAnimationFrame(frame);
      revealObserver?.disconnect();
      observers.forEach(observer => observer.disconnect());
      films.forEach(entry => entry.video.pause());
      document.documentElement.classList.remove("js-motion");
    };
  }, [rootRef]);
}
