const savedAgendaMarkup = (() => {
  try { return localStorage.getItem("glc-agenda-markup-v1"); } catch { return null; }
})();
const PAGE_REFRESH_INTERVAL_MS = 60 * 1000;
const FRESH_LOAD_PARAM = "_glc_refresh";
const SEARCH_RESTORE_KEY = "glc-search-on-refresh";
const pageUrl = new URL(window.location.href);
if (pageUrl.searchParams.has(FRESH_LOAD_PARAM)) {
  pageUrl.searchParams.delete(FRESH_LOAD_PARAM);
  window.history.replaceState(window.history.state, "", pageUrl);
} else {
  pageUrl.searchParams.set(FRESH_LOAD_PARAM, String(Date.now()));
  window.location.replace(pageUrl);
}
function loadLatestPage() {
  try { sessionStorage.setItem(SEARCH_RESTORE_KEY, searchInput.value); } catch { /* Refresh still works without session storage. */ }
  const freshUrl = new URL(window.location.href);
  freshUrl.searchParams.set(FRESH_LOAD_PARAM, String(Date.now()));
  window.location.replace(freshUrl);
}
const EXPIRING_BADGES = new Set(["new", "updated"]);
const linkedinBannersLink = document.querySelector("#linkedin-banners-link");
if (linkedinBannersLink) {
  const hidden = linkedinBannersLink.getAttribute("data-admin-hidden") === "true";
  const destination = linkedinBannersLink.getAttribute("href")?.trim();
  linkedinBannersLink.hidden = hidden;
  linkedinBannersLink.setAttribute("aria-disabled", String(!destination));
  if (destination) linkedinBannersLink.removeAttribute("tabindex");
  else linkedinBannersLink.setAttribute("tabindex", "-1");
}
if (savedAgendaMarkup) {
  const grid = document.querySelector(".resource-grid");
  if (grid) grid.innerHTML = savedAgendaMarkup;
}
for (const anchor of document.querySelectorAll(".resource-grid a")) {
  const fullLabel = anchor.textContent.trim();
  if (!anchor.title) anchor.title = fullLabel;
  if (!anchor.querySelector(":scope > .link-label")) {
    const label = document.createElement("span");
    label.className = "link-label";
    label.textContent = fullLabel;
    anchor.replaceChildren(label);
  }
  const badgeName = anchor.dataset.badge?.toLowerCase();
  if (EXPIRING_BADGES.has(badgeName)) {
    const expiresAt = Number(anchor.dataset.badgeExpiresAt);
    if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
      delete anchor.dataset.badge;
      delete anchor.dataset.badgeExpiresAt;
    }
  }
  let badge = anchor.querySelector(":scope > .agenda-badge");
  if (anchor.dataset.badge) {
    if (!badge) { badge = document.createElement("span"); anchor.append(badge); }
    badge.className = `agenda-badge badge-${anchor.dataset.badge.toLowerCase()}`;
    badge.textContent = anchor.dataset.badge;
  } else badge?.remove();
  anchor.classList.toggle("is-cancelled", anchor.dataset.badge?.toLowerCase() === "cancelled");
}
const searchInput = document.querySelector("#folder-search");
try {
  const pendingSearch = sessionStorage.getItem(SEARCH_RESTORE_KEY);
  if (pendingSearch) { searchInput.value = pendingSearch; sessionStorage.removeItem(SEARCH_RESTORE_KEY); }
} catch { /* Search still works without session storage. */ }
const status = document.querySelector("#search-status");
const cards = [...document.querySelectorAll(".resource-card")];
const monthOrder = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const monthColors = ["#3f69a8", "#92536f", "#347c71", "#a36b2e", "#5d783d", "#347d9b", "#95603d", "#6b5ba5", "#3e7880", "#a24f43", "#536e99", "#866033"];

function sortList(list, compare) {
  [...list.children].sort(compare).forEach((item) => list.append(item));
}
function masterclassMonthLabel(item) {
  return (item.querySelector(":scope > .masterclass-month-label") || item.querySelector(":scope > a"))
    ?.textContent.replace("↗", "").trim().toLowerCase() || "";
}

function setupMasterclassOrderAndToggles() {
  const root = document.querySelector("#masterclasses-title")?.closest(".resource-card")?.querySelector(":scope > .subfolder-list");
  if (!root) return;

  sortList(root, (a, b) => Number(b.querySelector(":scope > a")?.textContent.match(/\d{4}/)?.[0] || 0) - Number(a.querySelector(":scope > a")?.textContent.match(/\d{4}/)?.[0] || 0));
  for (const yearItem of root.children) {
    const yearLink = yearItem.querySelector(":scope > a");
    const year = yearLink?.textContent.match(/\d{4}/)?.[0];
    yearItem.style.setProperty("--year-accent", year === "2027" ? "#315d9d" : year === "2026" ? "#33705f" : "#5b6190");
    const yearMonths = [...yearItem.children].find((child) => child.tagName === "UL");
    if (!yearMonths) continue;
    yearMonths.classList.add("masterclass-month-grid");
    sortList(yearMonths, (a, b) => monthOrder.indexOf(masterclassMonthLabel(b)) - monthOrder.indexOf(masterclassMonthLabel(a)));
    for (const monthItem of yearMonths.children) {
      const monthName = masterclassMonthLabel(monthItem);
      monthItem.style.setProperty("--month-accent", monthColors[Math.max(0, monthOrder.indexOf(monthName))]);
      const eventList = [...monthItem.children].find((child) => child.tagName === "UL");
      if (eventList) eventList.classList.add("masterclass-event-grid");
    }
  }

  for (const list of root.querySelectorAll(".nested-folder-list")) {
    const labels = [...list.children].map((item) => [...item.children].find((child) => child.tagName === "A")?.textContent.replace("↗", "").trim().toLowerCase());
    if (labels.length === 2 && labels.every((label) => label === "eu" || label === "us")) list.classList.add("edition-row");
  }

  let counter = 0;
  const toggleItems = [...root.children, ...[...root.children].flatMap((year) => { const months = [...year.children].find((child) => child.tagName === "UL"); return months ? [...months.children] : []; })];
  for (const item of toggleItems) {
    const childList = [...item.children].find((child) => child.tagName === "UL");
    const label = [...item.children].find((child) => child.tagName === "A" || child.classList.contains("masterclass-month-label"));
    if (!childList || !label) continue;
    const toggle = document.createElement("button");
    const id = `masterclass-tree-${++counter}`;
    childList.id = id;
    toggle.type = "button";
    toggle.className = "tree-toggle";
    toggle.setAttribute("aria-label", `Collapse ${label.textContent.trim()}`);
    toggle.setAttribute("aria-controls", id);
    toggle.setAttribute("aria-expanded", "true");
    toggle.setAttribute("data-expanded", "true");
    toggle.innerHTML = '<span class="toggle-chevron" aria-hidden="true"></span>';
    toggle.addEventListener("click", () => {
      const expanded = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", String(!expanded));
      toggle.setAttribute("aria-label", `${expanded ? "Expand" : "Collapse"} ${label.textContent.trim()}`);
      toggle.setAttribute("data-expanded", String(!expanded));
      childList.hidden = expanded;
    });
    item.classList.add("has-tree-toggle");
    item.append(toggle);
  }
}

function setupTrainingProgramToggles() {
  const root = document.querySelector("#training-title")
    ?.closest(".resource-card")
    ?.querySelector(":scope > .subfolder-list");
  if (!root) return;

  let counter = 0;
  for (const item of root.querySelectorAll("li")) {
    const childList = [...item.children].find((child) => child.tagName === "UL");
    const link = [...item.children].find((child) => child.tagName === "A");
    if (!childList || !link || link.textContent.trim().toLowerCase() !== "modules" || item.querySelector(":scope > .tree-toggle")) continue;

    const toggle = document.createElement("button");
    const id = `training-tree-${++counter}`;
    childList.id = id;
    toggle.type = "button";
    toggle.className = "tree-toggle";
    toggle.setAttribute("aria-label", `Collapse ${link.textContent.trim()}`);
    toggle.setAttribute("aria-controls", id);
    toggle.setAttribute("aria-expanded", "true");
    toggle.setAttribute("data-expanded", "true");
    toggle.innerHTML = '<span class="toggle-chevron" aria-hidden="true"></span>';
    toggle.addEventListener("click", () => {
      const expanded = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", String(!expanded));
      toggle.setAttribute("data-expanded", String(!expanded));
      toggle.setAttribute("aria-label", `${expanded ? "Expand" : "Collapse"} ${link.textContent.trim()}`);
      childList.hidden = expanded;
    });

    item.classList.add("has-tree-toggle");
    item.append(toggle);
  }
}

function setupTrainingYearGroups() {
  const root = document.querySelector("#training-title")
    ?.closest(".resource-card")
    ?.querySelector(":scope > .subfolder-list");
  if (!root || root.dataset.yearGroupsReady === "true") return;

  const grouped = new Map();
  const ungrouped = [];

  for (const item of [...root.children]) {
    const link = [...item.children].find((child) => child.tagName === "A");
    const year = link?.textContent.match(/\b(?:19|20)\d{2}\b/)?.[0];
    if (!year) {
      ungrouped.push(item);
      continue;
    }
    if (!grouped.has(year)) grouped.set(year, []);
    grouped.get(year).push(item);
  }

  if (!grouped.size) return;

  root.replaceChildren();
  const years = [...grouped.keys()].sort((a, b) => Number(b) - Number(a));

  for (const year of years) {
    const yearItem = document.createElement("li");
    yearItem.className = "training-year-group";
    yearItem.style.setProperty(
      "--training-year-accent",
      year === "2027" ? "#287453" : year === "2026" ? "#356bd2" : "#6557a6"
    );

    const heading = document.createElement("span");
    heading.className = "training-year-heading";
    heading.textContent = year;

    const programList = document.createElement("ul");
    programList.className = "nested-folder-list training-year-programs";
    const id = `training-year-${year}`;
    programList.id = id;
    grouped.get(year).forEach((program) => programList.append(program));

    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "tree-toggle";
    toggle.setAttribute("aria-label", `Collapse ${year}`);
    toggle.setAttribute("aria-controls", id);
    toggle.setAttribute("aria-expanded", "true");
    toggle.setAttribute("data-expanded", "true");
    toggle.innerHTML = '<span class="toggle-chevron" aria-hidden="true"></span>';
    toggle.addEventListener("click", () => {
      const expanded = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", String(!expanded));
      toggle.setAttribute("data-expanded", String(!expanded));
      toggle.setAttribute("aria-label", `${expanded ? "Expand" : "Collapse"} ${year}`);
      programList.hidden = expanded;
    });

    yearItem.classList.add("has-tree-toggle");
    yearItem.append(heading, programList, toggle);
    root.append(yearItem);
  }

  ungrouped.forEach((item) => root.append(item));
  root.dataset.yearGroupsReady = "true";
}

function setupConferenceTree() {
  const root = document.querySelector("#conferences-title")
    ?.closest(".resource-card")
    ?.querySelector(":scope > .subfolder-list");
  if (!root || root.dataset.conferenceTreeReady === "true") return;

  let toggleNumber = 0;
  const addToggle = (item, childList, label) => {
    if (!childList || item.querySelector(":scope > .tree-toggle")) return;
    const toggle = document.createElement("button");
    const id = `conference-tree-${++toggleNumber}`;
    childList.id = id;
    toggle.type = "button";
    toggle.className = "tree-toggle";
    toggle.setAttribute("aria-label", `Collapse ${label}`);
    toggle.setAttribute("aria-controls", id);
    toggle.setAttribute("aria-expanded", "true");
    toggle.setAttribute("data-expanded", "true");
    toggle.innerHTML = '<span class="toggle-chevron" aria-hidden="true"></span>';
    toggle.addEventListener("click", () => {
      const expanded = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", String(!expanded));
      toggle.setAttribute("data-expanded", String(!expanded));
      toggle.setAttribute("aria-label", `${expanded ? "Expand" : "Collapse"} ${label}`);
      childList.hidden = expanded;
    });
    item.classList.add("has-tree-toggle");
    item.append(toggle);
  };

  sortList(root, (a, b) => Number(b.querySelector(":scope > a")?.textContent.match(/\d{4}/)?.[0] || 0) - Number(a.querySelector(":scope > a")?.textContent.match(/\d{4}/)?.[0] || 0));
  for (const yearItem of root.children) {
    const yearLink = [...yearItem.children].find((child) => child.tagName === "A");
    const year = yearLink?.textContent.trim();
    const monthList = [...yearItem.children].find((child) => child.tagName === "UL");
    if (!year || !monthList) continue;

    yearItem.classList.add("conference-year-item");
    yearItem.style.setProperty("--conference-year-accent", year === "2027" ? "#287453" : "#356bd2");
    addToggle(yearItem, monthList, year);
    sortList(monthList, (a, b) => {
      const aName = a.querySelector(":scope > .conference-month-heading")?.textContent.trim().toLowerCase();
      const bName = b.querySelector(":scope > .conference-month-heading")?.textContent.trim().toLowerCase();
      return monthOrder.indexOf(bName) - monthOrder.indexOf(aName);
    });

    for (const monthItem of monthList.children) {
      const heading = [...monthItem.children].find((child) => child.classList.contains("conference-month-heading"));
      const eventList = [...monthItem.children].find((child) => child.tagName === "UL");
      if (!heading || !eventList) continue;
      const monthName = heading.textContent.trim();
      monthItem.classList.add("conference-month-item");
      monthItem.style.setProperty("--conference-month-accent", monthColors[Math.max(0, monthOrder.indexOf(monthName.toLowerCase()))]);
      eventList.classList.add("conference-event-list");
      addToggle(monthItem, eventList, monthName);
    }
  }
  root.dataset.conferenceTreeReady = "true";
}

function setupSponsorshipYearGroups() {
  const root = document.querySelector("#sponsorship-title")
    ?.closest(".resource-card")
    ?.querySelector(":scope > .subfolder-list");
  if (!root || root.dataset.sponsorshipYearsReady === "true") return;

  const grouped = new Map();
  const ungrouped = [];
  for (const item of [...root.children]) {
    const link = [...item.children].find((child) => child.tagName === "A");
    const year = link?.dataset.year || link?.textContent.match(/\b(?:19|20)\d{2}\b/)?.[0];
    const month = link?.dataset.month || "";
    if (!year || !month) { ungrouped.push(item); continue; }
    if (!grouped.has(year)) grouped.set(year, new Map());
    const yearMonths = grouped.get(year);
    if (!yearMonths.has(month)) yearMonths.set(month, []);
    yearMonths.get(month).push(item);
  }
  if (!grouped.size) return;

  root.replaceChildren();
  for (const year of [...grouped.keys()].sort((a, b) => Number(b) - Number(a))) {
    const yearItem = document.createElement("li");
    yearItem.className = "conference-year-item sponsorship-year-item has-tree-toggle";
    yearItem.style.setProperty("--conference-year-accent", year === "2027" ? "#287453" : year === "2026" ? "#356bd2" : "#6557a6");

    const heading = document.createElement("span");
    heading.className = "sponsorship-year-heading";
    heading.textContent = year;

    const monthList = document.createElement("ul");
    monthList.className = "nested-folder-list sponsorship-month-list";
    monthList.id = `sponsorship-year-${year}`;
    const months = [...grouped.get(year).keys()].sort((a, b) => monthOrder.indexOf(b.toLowerCase()) - monthOrder.indexOf(a.toLowerCase()));
    months.forEach((month, monthIndex) => {
      const monthItem = document.createElement("li");
      monthItem.className = "conference-month-item sponsorship-month-item has-tree-toggle";
      monthItem.style.setProperty("--conference-month-accent", monthColors[Math.max(0, monthOrder.indexOf(month.toLowerCase()))]);
      const monthHeading = document.createElement("span");
      monthHeading.className = "conference-month-heading";
      monthHeading.textContent = month;
      const events = document.createElement("ul");
      events.className = "nested-folder-list conference-event-list sponsorship-event-list";
      events.id = `sponsorship-${year}-month-${monthIndex + 1}`;
      grouped.get(year).get(month).forEach((event) => events.append(event));
      const monthToggle = document.createElement("button");
      monthToggle.type = "button";
      monthToggle.className = "tree-toggle";
      monthToggle.setAttribute("aria-label", `Collapse ${month}`);
      monthToggle.setAttribute("aria-controls", events.id);
      monthToggle.setAttribute("aria-expanded", "true");
      monthToggle.setAttribute("data-expanded", "true");
      monthToggle.innerHTML = '<span class="toggle-chevron" aria-hidden="true"></span>';
      monthToggle.addEventListener("click", () => {
        const expanded = monthToggle.getAttribute("aria-expanded") === "true";
        monthToggle.setAttribute("aria-expanded", String(!expanded));
        monthToggle.setAttribute("data-expanded", String(!expanded));
        monthToggle.setAttribute("aria-label", `${expanded ? "Expand" : "Collapse"} ${month}`);
        events.hidden = expanded;
      });
      monthItem.append(monthHeading, events, monthToggle);
      monthList.append(monthItem);
    });

    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "tree-toggle";
    toggle.setAttribute("aria-label", `Collapse ${year}`);
    toggle.setAttribute("aria-controls", monthList.id);
    toggle.setAttribute("aria-expanded", "true");
    toggle.setAttribute("data-expanded", "true");
    toggle.innerHTML = '<span class="toggle-chevron" aria-hidden="true"></span>';
    toggle.addEventListener("click", () => {
      const expanded = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", String(!expanded));
      toggle.setAttribute("data-expanded", String(!expanded));
      toggle.setAttribute("aria-label", `${expanded ? "Expand" : "Collapse"} ${year}`);
      monthList.hidden = expanded;
    });

    yearItem.append(heading, monthList, toggle);
    root.append(yearItem);
  }
  ungrouped.forEach((item) => root.append(item));
  root.dataset.sponsorshipYearsReady = "true";
}

function treeItemLabel(item) {
  return [...item.children].find((child) => child.tagName === "A")?.textContent.trim()
    || [...item.children].find((child) => child.classList.contains("training-year-heading"))?.textContent.trim()
    || [...item.children].find((child) => child.classList.contains("sponsorship-year-heading"))?.textContent.trim()
    || [...item.children].find((child) => child.classList.contains("conference-month-heading"))?.textContent.trim()
    || "section";
}

function showTree(list) {
  list.hidden = false;
  for (const item of list.children) {
    item.hidden = item.hasAttribute("data-admin-hidden");
    const childList = [...item.children].find((child) => child.tagName === "UL");
    if (!childList) continue;
    const toggle = [...item.children].find((child) => child.classList.contains("tree-toggle"));
    if (toggle) {
      toggle.setAttribute("aria-expanded", "true");
      toggle.setAttribute("data-expanded", "true");
      toggle.setAttribute("aria-label", `Collapse ${treeItemLabel(item)}`);
    }
    showTree(childList);
  }
}

function resetTree(list) {
  for (const item of list.children) {
    item.hidden = item.hasAttribute("data-admin-hidden");
    const childList = [...item.children].find((child) => child.tagName === "UL");
    if (childList) resetTree(childList);
  }
}

const masterclassEntryOrder = new WeakMap();
function arrangeMasterclassEventRows() {
  const grid = document.querySelector(".resource-grid");
  if (!grid?.matches(".layout-two, .layout-three")) return;

  for (const list of grid.querySelectorAll(".masterclass-event-grid")) {
    if (list.hidden || list.closest("[hidden]")) continue;
    const visibleItems = [...list.children].filter((item) => !item.hidden && !item.hasAttribute("data-admin-hidden"));
    if (visibleItems.length < 2 || getComputedStyle(list).display !== "grid") continue;

    const columns = Math.max(1, getComputedStyle(list).gridTemplateColumns.trim().split(/\s+/).length);
    const previousAlign = list.style.alignItems;
    list.style.alignItems = "start";
    const measured = visibleItems.map((item, index) => {
      if (!masterclassEntryOrder.has(item)) masterclassEntryOrder.set(item, index);
      const title = item.querySelector(":scope > a > .link-label") || item.querySelector(":scope > a");
      const titleStyle = title ? getComputedStyle(title) : null;
      const lineHeight = Number.parseFloat(titleStyle?.lineHeight) || (Number.parseFloat(titleStyle?.fontSize) || 15) * 1.4;
      const height = item.getBoundingClientRect().height;
      return { item, height, size: Math.round(height / lineHeight), order: masterclassEntryOrder.get(item) };
    });
    if (previousAlign) list.style.alignItems = previousAlign;
    else list.style.removeProperty("align-items");

    const sizeGroups = new Map();
    for (const entry of measured) {
      if (!sizeGroups.has(entry.size)) sizeGroups.set(entry.size, []);
      sizeGroups.get(entry.size).push(entry);
    }
    const completeRows = [];
    const leftovers = [];
    const sizes = [...sizeGroups.keys()].sort((a, b) => b - a);
    for (const size of sizes) {
      const group = sizeGroups.get(size).sort((a, b) => a.order - b.order);
      while (group.length >= columns) completeRows.push(group.splice(0, columns));
      leftovers.push(...group);
    }
    leftovers.sort((a, b) => b.size - a.size || b.height - a.height || a.order - b.order);
    const mixedRows = [];
    for (let start = 0; start < leftovers.length; start += columns) mixedRows.push(leftovers.slice(start, start + columns));
    const arranged = [...completeRows, ...mixedRows].flat();
    for (const entry of arranged) list.append(entry.item);
  }
}

function filterTree(list, query) {
  let found = false;
  for (const item of list.children) {
    const link = [...item.children].find((child) => child.tagName === "A");
    const childList = [...item.children].find((child) => child.tagName === "UL");
    const itemLabel = link?.textContent
      || [...item.children].find((child) => child.classList.contains("training-year-heading"))?.textContent
      || [...item.children].find((child) => child.classList.contains("sponsorship-year-heading"))?.textContent
      || [...item.children].find((child) => child.classList.contains("conference-month-heading"))?.textContent
      || "";
    const directMatch = itemLabel.toLocaleLowerCase().includes(query);
    const descendantMatch = childList ? filterTree(childList, query) : false;
    item.hidden = item.hasAttribute("data-admin-hidden") || !(directMatch || descendantMatch);
    if (childList && (directMatch || descendantMatch)) {
      childList.hidden = false;
      const toggle = [...item.children].find((child) => child.classList.contains("tree-toggle"));
      if (toggle) {
        toggle.setAttribute("aria-expanded", "true");
        toggle.setAttribute("data-expanded", "true");
      }
      if (directMatch) showTree(childList);
    }
    found ||= directMatch || descendantMatch;
  }
  return found;
}

function applySearch() {
  const query = searchInput.value.trim().toLocaleLowerCase();
  document.querySelector(".resource-grid")?.classList.toggle("search-active", query.length > 0);
  let visibleCategories = 0;
  let visibleFolders = 0;

  for (const card of cards) {
    const title = card.querySelector(".resource-title");
    const titleMatches = title?.textContent.toLocaleLowerCase().includes(query) ?? false;
    const lists = [...card.querySelectorAll(":scope > .subfolder-list")];
    let treeMatches = false;
    for (const list of lists) {
      if (query) treeMatches = filterTree(list, query) || treeMatches;
      else resetTree(list);
      if (query && titleMatches) showTree(list);
    }
    const visible = !card.hasAttribute("data-admin-hidden") && (!query || titleMatches || treeMatches);
    card.hidden = !visible;
    if (visible) {
      visibleCategories += 1;
      visibleFolders += 1 + card.querySelectorAll(".subfolder-list li:not([hidden]) > a").length;
    }
  }

  for (const column of document.querySelectorAll(".resource-column")) {
    column.hidden = !column.querySelector(".resource-card:not([hidden])");
  }

  if (!query) {
    status.innerHTML = 'Search event names, programs, and editions';
  } else if (!visibleCategories) {
    status.textContent = "No matching folders found.";
  } else {
    status.textContent = `Showing ${visibleFolders} folder links in ${visibleCategories} categor${visibleCategories === 1 ? "y" : "ies"}`;
  }
  arrangeMasterclassEventRows();
}

setupMasterclassOrderAndToggles();
setupTrainingYearGroups();
setupConferenceTree();
setupSponsorshipYearGroups();
setupTrainingProgramToggles();
const layoutButtons = [...document.querySelectorAll("[data-page-layout]")];
const resourceGrid = document.querySelector(".resource-grid");
const categoryTabs = document.querySelector("#category-tabs");
const categoryTabButtons = [...document.querySelectorAll("[data-category-tab]")];
const CATEGORY_TAB_KEY = "glc-agenda-category";
const CATEGORY_TAB_COLORS = {
  "conferences-title": "#00664e",
  "training-title": "#244b9e",
  "masterclasses-title": "#7154d7",
  "sponsorship-title": "#cc4e68",
  "contracts-title": "#ad7419",
  "qaqc-title": "#008d98"
};
function setCategoryTab(titleId) {
  const button = categoryTabButtons.find((item) => item.dataset.categoryTab === titleId);
  const card = document.getElementById(titleId)?.closest(".resource-card");
  if (!button || !card) return;
  categoryTabButtons.forEach((item) => item.setAttribute("aria-pressed", String(item === button)));
  resourceGrid?.querySelectorAll(".resource-card").forEach((item) => item.classList.toggle("category-active", item === card));
  const accent = CATEGORY_TAB_COLORS[titleId] || "#5b6cff";
  categoryTabs?.style.setProperty("--tab-accent", accent);
  document.querySelector(".page")?.style.setProperty("--tab-accent", accent);
  try { localStorage.setItem(CATEGORY_TAB_KEY, titleId); } catch { /* Tabs still work when storage is unavailable. */ }
}
function setPageLayout(layout) {
  const selectedLayout = ["three", "tabs"].includes(layout) ? layout : "two";
  resourceGrid?.classList.toggle("layout-two", selectedLayout === "two");
  resourceGrid?.classList.toggle("layout-three", selectedLayout === "three");
  resourceGrid?.classList.toggle("layout-tabs", selectedLayout === "tabs");
  layoutButtons.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.pageLayout === selectedLayout)));
  if (categoryTabs) categoryTabs.hidden = selectedLayout !== "tabs";
  if (selectedLayout === "tabs") {
    let savedCategory = "conferences-title";
    try { savedCategory = localStorage.getItem(CATEGORY_TAB_KEY) || savedCategory; } catch { /* Use the first category. */ }
    if (!categoryTabButtons.some((item) => item.dataset.categoryTab === savedCategory)) savedCategory = "conferences-title";
    setCategoryTab(savedCategory);
  }
  try { localStorage.setItem("glc-agenda-layout", selectedLayout); } catch { /* Layout still works when storage is unavailable. */ }
  arrangeMasterclassEventRows();
}
let savedLayout = "two";
try {
  const storedLayout = localStorage.getItem("glc-agenda-layout");
  if (["three", "tabs"].includes(storedLayout)) savedLayout = storedLayout;
} catch { /* Use the default layout. */ }
setPageLayout(savedLayout);
layoutButtons.forEach((button) => button.addEventListener("click", () => setPageLayout(button.dataset.pageLayout)));
categoryTabButtons.forEach((button) => button.addEventListener("click", () => setCategoryTab(button.dataset.categoryTab)));
searchInput.addEventListener("input", applySearch);
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && document.activeElement === searchInput) {
    searchInput.value = "";
    applySearch();
    searchInput.blur();
  }
});

applySearch();

let masterclassArrangeFrame = 0;
window.addEventListener("resize", () => {
  window.cancelAnimationFrame(masterclassArrangeFrame);
  masterclassArrangeFrame = window.requestAnimationFrame(arrangeMasterclassEventRows);
});
document.fonts?.ready.then(arrangeMasterclassEventRows);

// Periodically reload the published static page so visitors pick up new deployments.
window.setInterval(() => {
  if (!document.hidden) loadLatestPage();
}, PAGE_REFRESH_INTERVAL_MS);

// Browsers may restore a previously visited page from the back/forward cache.
// Reload that restored document so a return visit picks up the latest published page.
window.addEventListener("pageshow", (event) => {
  if (event.persisted && !document.hidden) loadLatestPage();
});
let wasDocumentHidden = document.hidden;
document.addEventListener("visibilitychange", () => {
  const becameVisible = wasDocumentHidden && !document.hidden;
  wasDocumentHidden = document.hidden;
  if (becameVisible) loadLatestPage();
});
