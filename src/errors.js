export function storageMessage(error, t) {
  if (error.name === "QuotaExceededError") return t("quotaError");
  if (error.message === "stale") return t("staleError");
  if (error.message === "checksum") return t("checksumError");
  return t("error");
}
export function report(root, notice) {
  const old = root.querySelector(".notice");
  if (old) old.textContent = notice;
  else {
    const p = document.createElement("p");
    p.className = "notice";
    p.setAttribute("role", "status");
    p.textContent = notice;
    root.querySelector("main").prepend(p);
  }
}
