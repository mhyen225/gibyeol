// 페이지 전환을 지원하지 않는 브라우저에서만: 탭을 누르면 잠깐 흐려진 뒤 이동
const root = document.documentElement;
if (root.classList.contains("pg-fallback") && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
  document.querySelectorAll(".top a[href$='.html']").forEach((a) => a.addEventListener("click", (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || a.getAttribute("aria-current") === "page") return;
    e.preventDefault();
    root.classList.add("pg-leaving");
    setTimeout(() => { location.href = a.href; }, 200);
  }));
  addEventListener("pageshow", (e) => { if (e.persisted) root.classList.remove("pg-leaving"); });
}
