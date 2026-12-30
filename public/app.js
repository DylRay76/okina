import { SUSHI, sushiSvg } from "./sushi.js";

const DEFAULT_TAGLINE = "Choisis ta case, paie en Litecoin ou par PayPal, et récupère ta commande sur Discord.";
const ICONS = {
  ltc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 3 7.500 20H18M5 14.500l9-3.500"/></svg>',
  paypal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 21 9.500 4H14a4.500 4.500 0 0 1 0 9H8.500"/></svg>',
  left: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m14 5-7 7 7 7"/></svg>',
  right: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m10 5 7 7-7 7"/></svg>',
  close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="m5 5 14 14M19 5 5 19"/></svg>',
};

const $ = (id) => document.getElementById(id);
let shop = null;
let preview = false;
// Unsaved text per case id, so adding or moving a case never loses typing.
const drafts = new Map();

// Builds an element. Text always goes through textContent; `html` is only for our own SVGs.
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === false) continue;
    if (key === "html") node.innerHTML = value;
    else if (key === "text") node.textContent = value;
    else if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? "" : value);
  }
  node.append(...children.filter(Boolean));
  return node;
}

async function api(path, method = "GET", body) {
  let res;
  try {
    res = await fetch(path, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body && JSON.stringify(body),
    });
  } catch {
    throw new Error("Connexion impossible. Vérifie ton réseau et réessaie.");
  }
  const data = await res.json().catch(() => null);
  if (res.ok && data) return data;
  if (res.status === 429) throw new Error("Trop d'essais. Attends une minute puis recommence.");
  throw new Error(data?.error ?? "Le site ne répond pas correctement. Réessaie dans un instant.");
}

const money = (cents, currency = shop.currency) =>
  new Intl.NumberFormat("fr-FR", { style: "currency", currency }).format(cents / 100);

let toastTimer;
function toast(text) {
  $("toast").textContent = text;
  $("toast").classList.add("on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("toast").classList.remove("on"), 2600);
}

/* ---------- Shop ---------- */

function skeleton() {
  $("bento").setAttribute("aria-busy", "true");
  $("bento").replaceChildren(...Array.from({ length: 5 }, (_, i) => el("div", { class: "case", style: `--i:${i}` })));
}

async function load({ animate = false } = {}) {
  try {
    shop = await api("/api/shop");
  } catch (error) {
    $("bento").removeAttribute("aria-busy");
    $("bento").replaceChildren(
      el("div", { class: "message" },
        el("p", { text: `La boutique n'a pas pu s'afficher. ${error.message}` }),
        el("button", { class: "btn btn-wasabi", type: "button", text: "Réessayer", onclick: () => { skeleton(); load({ animate: true }); } })),
    );
    return;
  }
  render();
  if (animate) {
    $("bento").classList.add("enter");
    setTimeout(() => $("bento").classList.remove("enter"), 2000);
  }
}

function render() {
  const editing = shop.owner && !preview;
  document.body.classList.toggle("is-owner", shop.owner);
  $("tagline").textContent = shop.tagline || DEFAULT_TAGLINE;
  for (const id of ["discord-top", "discord-bottom"]) {
    $(id).hidden = !shop.discordUrl;
    if (shop.discordUrl) $(id).href = shop.discordUrl;
  }
  $("owner-bar").hidden = !shop.owner;
  $("open-login").hidden = shop.owner;
  renderSetup(editing);

  const bento = $("bento");
  bento.removeAttribute("aria-busy");
  if (shop.cases.length) bento.replaceChildren(...shop.cases.map(editing ? editCase : viewCase));
  else bento.replaceChildren(el("div", { class: "message" },
    el("p", { text: editing ? "Ton bento est vide. Ajoute une première case." : "Le comptoir est vide pour le moment. Reviens bientôt !" }),
    editing && el("button", { class: "btn btn-wasabi", type: "button", text: "Ajouter une case", onclick: addCase })));
}

function renderSetup(editing) {
  const missing = [
    !shop.methods.ltc && "ton adresse Litecoin",
    !shop.methods.paypal && "ton lien PayPal.Me",
    !shop.discordUrl && "ton invitation Discord",
  ].filter(Boolean);
  $("setup").hidden = !editing || !missing.length;
  $("setup").replaceChildren(
    el("p", { text: `Il manque ${new Intl.ListFormat("fr").format(missing)}. Les boutons de paiement s'activent une fois les réglages remplis.` }),
    el("button", { class: "btn btn-nori", type: "button", text: "Ouvrir les réglages", onclick: openSettings }),
  );
}

const payButton = (method, props) =>
  el("button", { class: `btn ${method === "ltc" ? "btn-nori" : "btn-line"}`, type: "button", ...props },
    el("span", { html: ICONS[method], style: "display:contents" }),
    method === "ltc" ? "Payer en LTC" : "Payer en PayPal");

function viewCase(item, i) {
  const ready = item.title && item.priceCents;
  const button = (method) =>
    payButton(method, {
      disabled: !ready || !shop.methods[method],
      "aria-label": item.title && `Payer ${item.title} ${method === "ltc" ? "en LTC" : "en PayPal"}`,
      onclick: (event) => checkout(item, method, event.currentTarget),
    });
  const closed = ready && !shop.methods.ltc && !shop.methods.paypal;
  return el("article", { class: "case", "data-sushi": item.sushi, style: `--i:${i}` },
    el("div", { class: "art", html: sushiSvg(item.sushi) }),
    item.title
      ? el("h3", { text: item.title })
      : !item.description && el("div", { class: "blank", "aria-hidden": "true" }, el("i"), el("i"), el("i")),
    item.description && el("p", { class: "desc", text: item.description }),
    el("div", { class: "foot" },
      item.priceCents ? el("p", { class: "price", text: money(item.priceCents) }) : null,
      !ready || closed ? el("p", { class: "soon", text: closed ? "Paiement bientôt ouvert" : "Bientôt au menu" }) : null,
      el("div", { class: "pay" }, button("ltc"), button("paypal"))));
}

/* ---------- Owner editing ---------- */

const priceText = (cents) => (cents ? (cents / 100).toFixed(2).replace(".", ",") : "");

function parsePrice(text) {
  const clean = text.replace(/[\s€$£]/g, "").replace(",", ".");
  if (!clean) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) throw new Error("Écris le prix en chiffres, par exemple 12,50.");
  return Math.round(Number(clean) * 100);
}

function editCase(item, i) {
  const draft = drafts.get(item.id) ?? {
    title: item.title,
    description: item.description,
    price: priceText(item.priceCents),
    sushi: item.sushi,
  };
  const error = el("p", { class: "error", role: "alert" });
  const save = el("button", { class: "btn btn-nori", type: "submit", text: "Enregistrer", disabled: !drafts.has(item.id) });

  const change = (patch) => {
    Object.assign(draft, patch);
    drafts.set(item.id, draft);
    save.disabled = false;
    save.textContent = "Enregistrer";
  };
  const field = (label, tag, name, props) => {
    const input = el(tag, { ...props, oninput: () => change({ [name]: input.value }) });
    input.value = draft[name];
    return el("label", {}, label, input);
  };

  const picker = el("div", { class: "picker", role: "group", "aria-label": "Sushi de la case" },
    ...Object.entries(SUSHI).map(([kind, name]) =>
      el("button", {
        type: "button",
        title: name,
        "aria-label": name,
        "aria-pressed": String(kind === draft.sushi),
        html: sushiSvg(kind),
        onclick: (event) => {
          change({ sushi: kind });
          form.dataset.sushi = kind;
          for (const b of picker.children) b.setAttribute("aria-pressed", String(b === event.currentTarget));
        },
      })));

  const run = async (button, action) => {
    button.disabled = true;
    error.textContent = "";
    try {
      await action();
    } catch (e) {
      error.textContent = e.message;
      button.disabled = false;
    }
  };

  const move = (step) => (event) =>
    run(event.currentTarget, async () => {
      await api(`/api/cases/${item.id}`, "PUT", { move: step });
      const from = shop.cases.indexOf(item);
      shop.cases.splice(from, 1);
      shop.cases.splice(from + step, 0, item);
      render();
    });

  // Two clicks to delete, so a slip never loses a product.
  const remove = (event) => {
    const button = event.currentTarget;
    if (!button.classList.contains("sure")) {
      button.classList.add("sure");
      button.textContent = "Confirmer ?";
      setTimeout(() => { button.classList.remove("sure"); button.textContent = "Supprimer"; }, 4000);
      return;
    }
    run(button, async () => {
      await api(`/api/cases/${item.id}`, "DELETE");
      drafts.delete(item.id);
      shop.cases = shop.cases.filter((c) => c !== item);
      render();
      toast("Case supprimée");
    });
  };

  const form = el("form", {
    class: "case edit",
    novalidate: true,
    "data-sushi": draft.sushi,
    "data-id": item.id,
    onsubmit: (event) => {
      event.preventDefault();
      run(save, async () => {
        const sent = JSON.stringify(draft);
        const saved = await api(`/api/cases/${item.id}`, "PUT", {
          title: draft.title,
          description: draft.description,
          priceCents: parsePrice(draft.price),
          sushi: draft.sushi,
        });
        Object.assign(item, { title: saved.title, description: saved.description, priceCents: saved.priceCents, sushi: saved.sushi });
        // Keep the draft if the owner typed again while saving.
        if (JSON.stringify(draft) === sent) {
          drafts.delete(item.id);
          save.textContent = "Enregistré";
        } else save.disabled = false;
      });
    },
  },
    el("div", { class: "case-tools" },
      el("button", { type: "button", "aria-label": "Avancer la case", title: "Avancer", html: ICONS.left, disabled: i === 0, onclick: move(-1) }),
      el("button", { type: "button", "aria-label": "Reculer la case", title: "Reculer", html: ICONS.right, disabled: i === shop.cases.length - 1, onclick: move(1) }),
      el("button", { type: "button", class: "delete", text: "Supprimer", onclick: remove })),
    picker,
    field("Nom", "input", "title", { maxlength: 80, placeholder: "Nom du produit" }),
    field("Texte", "textarea", "description", { maxlength: 600, rows: 3, placeholder: "Décris ce que reçoit le client" }),
    field(`Prix (${shop.currency})`, "input", "price", { inputmode: "decimal", placeholder: "ex. 12,50" }),
    el("div", { class: "foot" },
      el("div", { class: "pay", "aria-hidden": "true" }, payButton("ltc", { disabled: true }), payButton("paypal", { disabled: true })),
      el("div", { class: "save-row" }, error, save)));
  return form;
}

async function addCase() {
  try {
    shop.cases.push(await api("/api/cases", "POST"));
    render();
    const added = $("bento").lastElementChild;
    added.scrollIntoView({ behavior: "smooth", block: "center" });
    added.querySelector("input").focus({ preventScroll: true });
  } catch (error) {
    toast(error.message);
  }
}

/* ---------- Checkout ---------- */

function copyRow(text, { big = false, label, copy = text }) {
  const value = el("span", { class: big ? "big" : undefined, text });
  const button = el("button", {
    type: "button",
    text: "Copier",
    "aria-label": `Copier ${label}`,
    onclick: async () => {
      try {
        await navigator.clipboard.writeText(copy);
        button.textContent = "Copié";
        setTimeout(() => (button.textContent = "Copier"), 1800);
      } catch {
        // Clipboard blocked: select the text so it can be copied by hand.
        getSelection().selectAllChildren(value);
      }
    },
  });
  return el("div", { class: "copy" }, value, button);
}

let pendingCheckout;
function checkout(item, method, trigger) {
  pendingCheckout = { item, method, trigger };
  $("customer").querySelector("form").reset();
  $("customer").showModal();
}

async function performCheckout(item, method, trigger, customerName, discordId) {
  trigger.disabled = true;
  trigger.setAttribute("aria-busy", "true");
  let order;
  try {
    order = await api("/api/checkout", "POST", { caseId: item.id, method, customerName, discordId });
  } catch (error) {
    throw error;
  } finally {
    trigger.disabled = false;
    trigger.removeAttribute("aria-busy");
  }

  const price = money(order.priceCents, order.currency);
  const paid = method === "paypal" ? `${price} par PayPal` : order.ltcAmount ? `${order.ltcAmount} LTC (${price})` : `${price} en LTC`;
  const message = `Commande ${order.code}\nProduit : ${order.title}\nPaiement : ${paid}`;

  const payStep = method === "ltc"
    ? el("li", {},
        el("h3", { text: "Envoie tes Litecoins" }),
        order.ltcAmount
          ? copyRow(order.ltcAmount + " LTC", { big: true, label: "le montant", copy: order.ltcAmount })
          : el("p", { text: `Le cours du LTC est indisponible. Envoie l'équivalent de ${price} depuis ton portefeuille.` }),
        el("img", { class: "qr", src: order.qr, alt: "QR code de l'adresse Litecoin", width: 176, height: 176 }),
        copyRow(order.ltcAddress, { label: "l'adresse" }),
        el("a", { class: "btn btn-line", href: order.uri, text: "Ouvrir mon portefeuille" }),
        el("p", { text: "Envoie uniquement du LTC, sur le réseau Litecoin." + (order.ltcAmount ? " Le montant suit le cours actuel : paie sans attendre." : "") }))
    : el("li", {},
        el("h3", { text: "Paie sur PayPal" }),
          el("p", { text: "Valide le paiement sur PayPal, puis reviens ici." }),
        el("a", { class: "btn btn-nori", href: order.paypalUrl, target: "_blank", rel: "noopener", text: `Payer ${price} sur PayPal` }));

  const dialog = $("checkout");
  dialog.replaceChildren(el("div", { class: "ticket-in" },
    el("div", { class: "ticket-head" },
      el("h2", { id: "checkout-title", text: order.code }),
      el("button", { class: "close", type: "button", "aria-label": "Fermer", html: ICONS.close, onclick: () => dialog.close() })),
    el("div", { class: "ticket-line" }, el("span", { text: order.title }), el("b", { text: price })),
    el("ol", {},
      payStep,
      el("li", {},
          el("h3", { text: "Suivi de la commande" }),
          el("p", { id: "payment-progress", text: "En attente de confirmation du paiement…" }),
        order.discordUrl && el("a", { class: "btn btn-wasabi", href: order.discordUrl, target: "_blank", rel: "noopener", text: "Ouvrir Discord" }),
          el("p", { text: "Le ticket Discord sera créé automatiquement après confirmation." })))));
  dialog.showModal();
  dialog.scrollTop = 0;
  const progress = dialog.querySelector("#payment-progress");
  const poll = async () => {
    if (!progress?.isConnected || !dialog.open) return;
    try {
      const result = await api("/api/payment-status?id=" + encodeURIComponent(order.code), "GET");
      if (result.status === "created") {
        progress.textContent = "Paiement confirmé. Ton ticket Discord est ouvert.";
        return;
      }
      if (result.status === "payment_confirmed") progress.textContent = "Paiement confirmé. Création du ticket en cours…";
    } catch { progress.textContent = "Vérification temporairement indisponible. Nouvel essai automatique…"; }
    setTimeout(poll, 15000);
  };
  setTimeout(poll, 5000);
}

/* ---------- Login and settings ---------- */

function bindForm(dialog, submit) {
  const form = dialog.querySelector("form");
  const error = form.querySelector(".error");
  const button = form.querySelector("[type=submit]");
  form.querySelector("[data-close]").addEventListener("click", () => dialog.close());
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    error.textContent = "";
    button.disabled = true;
    try {
      await submit(Object.fromEntries(new FormData(form)));
      dialog.close();
    } catch (e) {
      error.textContent = e.message;
    } finally {
      button.disabled = false;
    }
  });
}

function openLogin() {
  $("login").querySelector("form").reset();
  $("login").querySelector(".error").textContent = "";
  $("login").showModal();
}

function openSettings() {
  const form = $("settings").querySelector("form");
  for (const [name, value] of Object.entries(shop.settings)) if (form.elements[name]) form.elements[name].value = value;
  form.elements.tagline.placeholder = DEFAULT_TAGLINE;
  if (shop.settings.paypalUsername) form.elements.paypalUsername.value = `paypal.me/${shop.settings.paypalUsername}`;
  form.querySelector(".error").textContent = "";
  $("settings").showModal();
}

bindForm($("login"), async ({ password }) => {
  await api("/api/session", "POST", { password });
  preview = false;
  await load();
});
bindForm($("customer"), async ({ customerName, discordId }) => {
  const { item, method, trigger } = pendingCheckout;
  await performCheckout(item, method, trigger, customerName, discordId);
});
async function showOrders() {
  const orders = await api("/api/orders", "GET");
  const list = $("order-list");
  list.replaceChildren();
  if (!orders.length) list.append(el("p", { text: "Aucune commande." }));
  for (const order of orders) {
    const row = el("div", { class: "ticket-line" },
      el("p", { text: `${order.id} · ${order.product} · ${order.customerName} · ${order.method} · ${(order.totalCents / 100).toFixed(2)} ${order.currency} · ${order.status}` }));
    if (order.status !== "created") {
      row.append(el("button", { class: "btn btn-nori", type: "button", text: "Confirmer le paiement", onclick: async () => {
        if (!confirm("As-tu vérifié la réception des fonds pour cette commande ?")) return;
        try {
          await api("/api/orders", "POST", { id: order.id, confirmed: true });
          await showOrders();
          toast("Ticket Discord créé.");
        } catch (error) { toast(error.message); }
      }}));
    }
    list.append(row);
  }
}
$("review-orders").addEventListener("click", async () => {
  try { await showOrders(); $("orders").showModal(); } catch (error) { toast(error.message); }
});
$("close-orders").addEventListener("click", () => $("orders").close());
bindForm($("settings"), async (values) => {
  await api("/api/settings", "PUT", values);
  await load();
  toast("Réglages enregistrés");
});

$("open-login").addEventListener("click", openLogin);
$("open-settings").addEventListener("click", openSettings);
$("add-case").addEventListener("click", () => {
  if (preview) $("toggle-preview").click();
  addCase();
});
$("toggle-preview").addEventListener("click", (event) => {
  preview = !preview;
  event.currentTarget.setAttribute("aria-pressed", String(preview));
  render();
  if (preview && drafts.size) toast("Certaines cases ne sont pas encore enregistrées");
});
$("logout").addEventListener("click", async () => {
  if (drafts.size && !confirm("Des cases ne sont pas enregistrées. Quitter quand même ?")) return;
  try {
    await api("/api/session", "DELETE");
    drafts.clear();
    preview = false;
    $("toggle-preview").setAttribute("aria-pressed", "false");
    await load();
  } catch (error) {
    toast(error.message);
  }
});
addEventListener("beforeunload", (event) => {
  if (drafts.size) event.preventDefault();
});

skeleton();
await load({ animate: true });
if (location.pathname.replace(/\/$/, "") === "/gerant" && shop && !shop.owner) openLogin();
const returnedPayment = new URLSearchParams(location.search).get("payment");
if (returnedPayment && /^OKI-[A-Z2-9]{6}$/.test(returnedPayment)) {
  history.replaceState(null, "", location.pathname);
  const checkReturn = async () => {
    try {
      const result = await api("/api/payment-status?id=" + encodeURIComponent(returnedPayment), "GET");
      if (result.status === "created") { toast("Paiement confirmé. Ticket Discord ouvert."); return; }
      toast(result.status === "payment_confirmed" ? "Création du ticket en cours." : "Paiement en attente.");
    } catch { toast("Vérification temporairement indisponible."); }
    setTimeout(checkReturn, 15000);
  };
  await checkReturn();
}
