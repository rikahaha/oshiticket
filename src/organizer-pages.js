import { esc, meta } from "./ui.js?v=organizer1";
import { button, heading, idAttr } from "./controls.js";
import { imageSource } from "./image-view.js";
import { lives, memories } from "./state.js";
import { byShow, jstDate, archived } from "./domain.js?v=ink1";
import {
  artistScope,
  ticketAccess,
  walletEligible,
  profiles,
  memoItems,
} from "./organizer.js?v=organizer1";
import {
  profileCard,
  walletCard,
  memoBrowser,
} from "./organizer-ui.js?v=organizer1";
export function organizerPages({
  t,
  lang,
  empty,
  dateLabel,
  dateShort,
  statusBadge,
  primaryStatus,
  showButton,
  savedArtistNames,
  hidden = new Set(),
  oshiName,
  walletMode,
  ticketSearch,
  listCards,
}) {
  function walletResults(now) {
    const eligible = lives.filter(walletEligible);
    const q = ticketSearch.trim().toLowerCase();
    const rows = eligible
      .filter(
        (l) =>
          walletMode === "all" || (walletMode === "past") === archived(l, now),
      )
      .filter(
        (l) =>
          !q ||
          [l.name, l.venue, ...l.artists, ...ticketAccess(l).platforms].some(
            (x) => String(x).toLowerCase().includes(q),
          ),
      )
      .sort((a, b) =>
        walletMode === "past"
          ? byShow(b, a)
          : Number(archived(a, now)) - Number(archived(b, now)) || byShow(a, b),
      );
    const card = (l) =>
      walletCard(l, t, {
        dateLabel,
        status: statusBadge(l.notGoing ? "notGoing" : primaryStatus(l)),
        showButton: showButton(l),
        editButton: button(t("editAccess"), "access-edit", "soft", idAttr(l)),
        detailButton: button(
          l.name,
          "detail",
          "wallet-title-button",
          idAttr(l),
        ),
      });
    return rows.length
      ? rows
          .map(
            (l, i) =>
              (l.date === jstDate(now) &&
              (i === 0 || rows[i - 1].date !== l.date)
                ? "<h2>" + t("ticketToday") + "</h2>"
                : "") + card(l),
          )
          .join("")
      : empty("noWallet");
  }
  function wallet(now) {
    return (
      heading(t("walletTab")) +
      `<div class="actions">${button(t("addTicket"), "wallet-add", "primary")}</div><div class="seg wallet-switch">${["upcoming", "all", "past"].map((k) => button(t("wallet" + k[0].toUpperCase() + k.slice(1)), "wallet-filter", walletMode === k ? "chosen" : "", `data-key="${k}" aria-pressed="${walletMode === k}"`)).join("")}</div>
  <input id="wallet-search" type="search" value="${esc(ticketSearch)}" placeholder="${esc(t("search"))}" aria-label="${esc(t("search"))}"><section id="wallet-results">${walletResults(now)}</section>`
    );
  }
  function walletAdd() {
    return (
      heading(t("chooseTicketLive")) +
      (lives.length
        ? lives
            .slice()
            .sort(byShow)
            .map(
              (l) =>
                `<article class="card ticket-choice"><div><strong>${esc(l.name)}</strong>${meta(dateShort(l.date), l.venue)}</div>${button(t("ticketAddShort"), "access-edit", "soft", `${idAttr(l)} aria-label="${esc(t("addTicket") + " · " + l.name)}"`)}</article>`,
            )
            .join("")
        : empty("noTicketLive")) +
      '<div class="actions">' +
      button("＋ " + t("add"), "wallet-new", "primary") +
      button(t("pasteAnnouncement"), "wallet-paste", "soft") +
      "</div>"
    );
  }
  function oshiList() {
    return (
      heading(t("oshiTab")) +
      `<div class="actions">${button(t("newProfile"), "profile-new", "primary")}${button(t("oshi"), "oshi", "soft")}${savedArtistNames().length ? button(t("manage"), "oshi-manage", "text") : ""}</div><section>${
        savedArtistNames()
          .filter((name) => !hidden.has(name))
          .sort((a, b) => a.localeCompare(b, lang))
          .map((name) => profileCard(name, memories, lives, t))
          .join("") || empty("noOshi")
      }</section>`
    );
  }
  function pastShows(now) {
    const scope = artistScope(memories, oshiName);
    return lives.filter(
      (l) => scope.show(l) && archived(l, now) && !l.notGoing,
    );
  }
  function oshiHistory(now) {
    const shows = pastShows(now).sort((a, b) => byShow(b, a, oshiName));
    return heading(t("liveHistory"), oshiName) + listCards(shows, "list");
  }
  function oshiDetail(now) {
    const scope = artistScope(memories, oshiName);
    const p = profiles(memories).find((p) => p.name === oshiName),
      items = memoItems(memories).filter((m) => m.artist === oshiName);
    const photos = memories.photos.filter(scope.photo),
      avatar = p?.avatar || photos[0]?.src;
    const anniversaries = memories.anniversaries.filter(
      (a) =>
        lives.some((l) => l.id === a.liveId && scope.show(l)) ||
        photos.some((p) => p.id === a.photoId),
    );
    return `<div class="profile-hero">${avatar ? `<img class="oshi-avatar" ${imageSource(avatar)} alt="">` : `<span class="oshi-avatar avatar-fallback">${esc([...oshiName][0] || "♡")}</span>`}<div><div class="profile-name">${heading(oshiName)}<button type="button" data-act="profile-edit" aria-label="${esc(t("editProfile"))}"><svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="m4 16 12-12a2.8 2.8 0 0 1 4 4L8 20l-5 1zM14 6l4 4"/></svg></button></div>${p?.group ? meta(p.group) : ""}${p?.since ? meta(t("fanDays").replace("{n}", Math.max(0, Math.round((Date.parse(jstDate()) - Date.parse(p.since)) / 86400000)))) : ""}</div></div>
 <p class="notes">${esc(p?.bio || "")}</p><div class="profile-stats"><button type="button" data-act="oshi-history"><strong>${pastShows(now).length}</strong><small>${t("liveTab")} ›</small></button><button type="button" data-act="oshi-memory"><strong>${photos.length}</strong><small>${t("memoryPhotos")}</small></button><div><strong>${items.length}</strong><small>${t("memoTab")}</small></div></div>
 <div class="actions">${button(t("newMemo"), "memo-new", "primary")}</div>${anniversaries.length ? `<section><h2>${t("anniversaries")}</h2>${anniversaries.map((a) => button(a.name, "oshi-anniversary", "soft wide", `data-id="${esc(a.id)}"`)).join("")}</section>` : ""}<section>${memoBrowser(items, oshiName, lives, t, memories)}</section>`;
  }
  function memoArtistPicker() {
    const names = savedArtistNames().filter((name) => !hidden.has(name));
    return (
      heading(t("memoArtist")) +
      names
        .map((a) =>
          button(a, "memo-artist", "soft wide", `data-value="${esc(a)}"`),
        )
        .join("") +
      (!names.length ? empty("noOshi") : "")
    );
  }
  return {
    wallet,
    walletResults,
    walletAdd,
    oshiList,
    oshiDetail,
    oshiHistory,
    memoArtistPicker,
  };
}
