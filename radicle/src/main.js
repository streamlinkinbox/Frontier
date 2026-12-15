import { startForest } from "./forest.js";
import { resolveStudy } from "./studies.js";
const picker = document.getElementById("demo-picker");
document
  .getElementById("switch-demo")
  .addEventListener("click", () => picker.showModal());
document
  .getElementById("close-demo-picker")
  .addEventListener("click", () => picker.close());
picker.addEventListener("click", (event) => {
  if (event.target === picker) {
    const r = picker.getBoundingClientRect();
    if (
      event.clientX < r.left ||
      event.clientX > r.right ||
      event.clientY < r.top ||
      event.clientY > r.bottom
    )
      picker.close();
  }
});
startForest({ study: resolveStudy(location.hash) });
window.addEventListener("hashchange", () =>
  window.radicle.setStudy(resolveStudy(location.hash)),
);
