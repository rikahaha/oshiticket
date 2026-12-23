export function missingFields(live) {
  const absent = (value) =>
    !value?.trim() ||
    /^(?:TBA|TBD|未定|後日発表|未公布|待定|[-—－]+)$/i.test(
      value.normalize("NFKC").trim(),
    );
  const fields = ["date", "time", "venue"].filter((k) => absent(live[k]));
  if (
    !live.rounds.some(
      (r) =>
        ["paid", "bought", "door"].includes(r.status) ||
        /^https?:\/\/[^\s/]+/i.test(r.saleUrl || ""),
    )
  )
    fields.push("saleUrl");
  return fields;
}
export function shadeFields(container, otherRounds = []) {
  const get = (k) => container.querySelector('[name="' + k + '"]')?.value || "";
  const missing = missingFields({
    date: get("date"),
    time: get("time"),
    venue: get("venue"),
    rounds: [
      { saleUrl: get("saleUrl"), status: get("status") },
      ...otherRounds,
    ],
  });
  for (const key of ["date", "time", "venue", "saleUrl"])
    container
      .querySelector('[name="' + key + '"]')
      ?.classList.toggle("missing-field", missing.includes(key));
  if (container.classList.contains("announcement-result"))
    container.classList.toggle("incomplete", !!missing.length);
}
export function filterRows(form) {
  const only = form.querySelector("#only-missing")?.checked;
  for (const row of form.querySelectorAll(".announcement-result"))
    row.hidden = only && !row.classList.contains("incomplete");
}
