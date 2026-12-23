import { esc } from "./ui.js?v=organizer1";
import { resolveImage, isReference } from "./database.js?v=storage4";

export const imageSource = (src) =>
  isReference(src) ? `data-image="${esc(src)}"` : `src="${esc(src)}"`;

// Only the active screen owns observers. Removed nodes must not retain image bytes.
export function imageLoader(onError) {
  async function show(img) {
    const ref = img.dataset.image;
    try {
      const src = await resolveImage(ref);
      if (img.isConnected && img.dataset.image === ref) img.src = src;
    } catch (error) {
      if (img.isConnected) onError(error);
    }
  }
  const observer =
    typeof IntersectionObserver === "undefined"
      ? null
      : new IntersectionObserver(
          (entries) => {
            for (const { target, isIntersecting } of entries) {
              if (isIntersecting) {
                observer.unobserve(target);
                show(target);
              }
            }
          },
          { rootMargin: "300px" },
        );
  return (root) => {
    observer?.disconnect();
    for (const img of root.querySelectorAll("img[data-image]:not([src])")) {
      if (observer && img.loading === "lazy") observer.observe(img);
      else show(img);
    }
  };
}
