(function () {
  function initChapter1() {
    const chapter = document.querySelector("#chapter1");
    if (!chapter) return;

    const revealTargets = chapter.querySelectorAll(
      ".ch1-hero, .ch1-section-head, .ch1-method-card, .ch1-framework-step, .ch1-site-card, .ch1-comparison-item, .ch1-closing"
    );

    revealTargets.forEach((el) => el.classList.add("ch1-reveal"));

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      {
        threshold: 0.16,
        rootMargin: "0px 0px -6% 0px"
      }
    );

    revealTargets.forEach((el, index) => {
      el.style.transitionDelay = `${Math.min(index * 40, 240)}ms`;
      observer.observe(el);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initChapter1);
  } else {
    initChapter1();
  }

  window.initChapter1 = initChapter1;
})();