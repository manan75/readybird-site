// The customer order form page's script (site/f/index.html). Kept out of the page so the
// Content-Security-Policy can allow scripts from this site only.
// Never inside another site's frame (clickjacking). GitHub Pages can't send
// X-Frame-Options, and a CSP meta tag can't set frame-ancestors.
if (window.top !== window.self) {
  document.documentElement.style.display = "none";
  try { window.top.location.replace(window.self.location.href); } catch (e) {}
  throw new Error("framed");
}
(function () {
  "use strict";
  var CFG = window.READYBIRD_FORM_CONFIG || {};
  var FN = String(CFG.supabaseUrl || "").replace(/\/$/, "") + "/functions/v1/";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var WEEK = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var CALLING = { IN: "+91", NL: "+31", ES: "+34", GB: "+44", US: "+1", AE: "+971", AU: "+61", CA: "+1", SG: "+65", DE: "+49", FR: "+33", BE: "+32", AR: "+54" };
  var FLAG_LABEL = { eggless: "Eggless", nut_free: "Nut-free", sugar_free: "Sugar-free", jain: "Jain", gluten_free: "Gluten-free", dairy_free: "Dairy-free", vegan: "Vegan" };

  // Labels per business type (the same idea as seg.* in the app). Bakery words are labels only.
  var SEG = {
    home_baker: { lookPh: "Theme, colours, style", notesPh: "e.g. please add candles", step2: "Your cake", item: "What would you like?", itemPh: "e.g. Cake, cupcakes", itemDefault: "Cake", variant: "Flavour", variantPh: "e.g. Chocolate truffle", size: "Size", sizePh: "e.g. 3 kg, 2 tiers", message: "Message on the cake", messagePh: "e.g. Happy Birthday Dhruvi",
      sizes: [["0.5 kg", "½ kg", "5–6 people"], ["1 kg", "1 kg", "10–12 people"], ["1.5 kg", "1.5 kg", "15–18 people"], ["2 kg", "2 kg", "20–24 people"]], qty: false },
    home_food: { lookPh: "How you would like it packed or served", notesPh: "e.g. please pack the gravy separately", step2: "Your order", item: "What would you like?", itemPh: "e.g. Veg thali", variant: "Type", variantPh: "e.g. Jain, less spicy", size: "Portion", sizePh: "e.g. Serves 4", message: "", qty: true },
    gifts: { lookPh: "Theme, colours, wrapping", notesPh: "e.g. please remove the price tags", step2: "Your order", item: "What would you like?", itemPh: "e.g. Diwali hamper", variant: "Theme", variantPh: "e.g. Pastel, gold", size: "Size", sizePh: "e.g. Large box", message: "Gift note", messagePh: "e.g. With love, Riya", qty: true },
    florist: { lookPh: "Flowers, colours, wrapping", notesPh: "e.g. please add a vase", step2: "Your flowers", item: "What would you like?", itemPh: "e.g. Bouquet of roses", variant: "Colours", variantPh: "e.g. Red and white", size: "Size", sizePh: "e.g. 12 stems", message: "Card message", messagePh: "e.g. Happy anniversary, love Sam", qty: true },
    art: { lookPh: "Style, colours, background", notesPh: "e.g. please add a frame", step2: "Your piece", item: "What would you like?", itemPh: "e.g. Family portrait", variant: "Style or medium", variantPh: "e.g. Watercolour", size: "Size", sizePh: "e.g. A3", message: "Names or words on the piece", messagePh: "e.g. The Shah Family", qty: true },
    handmade: { lookPh: "Colours, pattern, style", notesPh: "e.g. please gift wrap it", step2: "Your order", item: "What would you like?", itemPh: "e.g. Crochet tote bag", variant: "Colour", variantPh: "e.g. Mustard", size: "Size", sizePh: "e.g. Medium", message: "Name or text to add", messagePh: "e.g. Anaya", qty: true },
    clothing: { lookPh: "Colours, fabric, style", notesPh: "e.g. please leave extra margin at the seams", step2: "Your order", item: "What would you like?", itemPh: "e.g. Cotton kurta", variant: "Colour", variantPh: "e.g. Navy", size: "Size", sizePh: "e.g. M", message: "Name or text to print", messagePh: "e.g. Team Riya", qty: true },
    other: { lookPh: "Colours, style, details", notesPh: "Anything we should know", step2: "Your order", item: "What would you like?", itemPh: "What you'd like to order", variant: "Type", variantPh: "", size: "Size", sizePh: "e.g. Large", message: "Message or name to print", messagePh: "Exact words", qty: true }
  };

  var token = (new URLSearchParams(location.search).get("t") || "").trim().toLowerCase();
  var form = $("[data-form]");
  var F = null; // the form details from form-get
  var L = SEG.other;
  var step = 1;
  var photos = []; // { url, base64 }
  var KEY = "rb-form-" + token;

  function call(name, body) {
    return fetch(FN + name, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: CFG.publishableKey || "" },
      body: JSON.stringify(body)
    }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { status: r.status, body: j }; }); });
  }

  function problem(title, body) {
    $("[data-loading]").hidden = true;
    form.hidden = true;
    $("[data-problem]").hidden = false;
    $("[data-problem-title]").textContent = title;
    $("[data-problem-body]").textContent = body;
  }

  /* ---------- dates ---------- */
  function addDays(iso, n) { var p = iso.split("-").map(Number); var d = new Date(Date.UTC(p[0], p[1] - 1, p[2] + n)); return d.toISOString().slice(0, 10); }
  function fmtDate(iso) { var p = iso.split("-").map(Number); var d = new Date(Date.UTC(p[0], p[1] - 1, p[2])); return WEEK[d.getUTCDay()] + ", " + d.getUTCDate() + " " + MON[d.getUTCMonth()]; }
  /* ---------- calendar (today to a year ahead, in the seller's time zone) ---------- */
  var MONTH_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var calMonth = null; // "YYYY-MM" on show
  function shiftMonth(ym, n) {
    var y = Number(ym.slice(0, 4)), m = Number(ym.slice(5, 7)) - 1 + n;
    y += Math.floor(m / 12); m = ((m % 12) + 12) % 12;
    return y + "-" + String(m + 1).padStart(2, "0");
  }
  function renderCal(focusSel) {
    var val = $("[data-date]").value, min = F.today, max = addDays(F.today, 365);
    if (!calMonth) calMonth = (val || F.today).slice(0, 7);
    var y = Number(calMonth.slice(0, 4)), m = Number(calMonth.slice(5, 7)), first = calMonth + "-01";
    var lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7, count = new Date(Date.UTC(y, m, 0)).getUTCDate();
    var h = '<div class="cal-head"><button type="button" class="cal-nav" data-cal-move="-1" aria-label="Previous month"' + (calMonth <= min.slice(0, 7) ? " disabled" : "") + ">&#8249;</button>" +
      "<b>" + MONTH_LONG[m - 1] + " <span>" + y + "</span></b>" +
      '<button type="button" class="cal-nav" data-cal-move="1" aria-label="Next month"' + (calMonth >= max.slice(0, 7) ? " disabled" : "") + ">&#8250;</button></div>" +
      '<div class="cal-grid">' + ["M", "T", "W", "T", "F", "S", "S"].map(function (w) { return '<span class="wd" aria-hidden="true">' + w + "</span>"; }).join("");
    for (var i = 0; i < lead; i++) h += "<span></span>";
    for (var d = 1; d <= count; d++) {
      var iso = addDays(first, d - 1), off = iso < min || iso > max;
      h += '<button type="button" class="cal-day' + (iso === F.today ? " today" : "") + '" data-day="' + iso + '" aria-pressed="' + (iso === val) +
        '" aria-label="' + (iso === F.today ? "Today, " : "") + fmtDate(iso) + '"' + (off ? " disabled" : "") + ">" + d + "</button>";
    }
    $("[data-cal]").innerHTML = h + "</div>";
    var picked = $("[data-cal-picked]");
    picked.hidden = !val;
    picked.textContent = val ? (val === F.today ? "Today, " : val === addDays(F.today, 1) ? "Tomorrow, " : "") + fmtDate(val) : "";
    if (focusSel) { var f = $(focusSel, $("[data-cal]")); if (f && !f.disabled) f.focus(); }
  }
  function fmtTime(hhmm) { var h = Number(hhmm.slice(0, 2)), m = hhmm.slice(3, 5); return (h % 12 || 12) + (m === "00" ? "" : ":" + m) + (h < 12 ? " am" : " pm"); }
  function money(minor) {
    var cur = F.currency || "INR", loc = "en-" + (F.country || "IN");
    var digits = new Intl.NumberFormat(loc, { style: "currency", currency: cur }).resolvedOptions().maximumFractionDigits;
    var major = minor / Math.pow(10, digits);
    return new Intl.NumberFormat(loc, { style: "currency", currency: cur, minimumFractionDigits: Number.isInteger(major) ? 0 : digits }).format(major);
  }

  /* ---------- set up from form-get ---------- */
  function setup() {
    L = SEG[F.segment] || SEG.other;
    var pre = F.prefill || {};
    var name = F.business_name || "Order form";
    document.title = "Order form · " + name;
    $("[data-shop]").textContent = name;
    $("[data-avatar]").textContent = name.split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0); }).join("").toUpperCase() || "·";
    $("[data-sub]").textContent = "Order form";
    $("[data-cc]").textContent = CALLING[F.country] || "+";
    $("[data-cc]").hidden = !CALLING[F.country];
    var hasPre = Object.keys(pre).length > 0;
    $("[data-hello]").textContent = hasPre
      ? (pre.name ? "Hi " + pre.name.split(" ")[0] + "! " : "Hi! ") + "Here's what we have so far. Please check it, fill in the rest and send. It takes about a minute."
      : "Fill this in and we'll confirm your order on WhatsApp. It takes about 2 minutes.";
    $("[data-hello]").hidden = false;
    $("[data-progress]").hidden = false;
    $$("[data-pre]").forEach(function (el) { el.textContent = "Filled in by " + name + " · please check"; });

    $$("[data-l]").forEach(function (el) { var k = el.getAttribute("data-l"); if (L[k]) el.textContent = L[k]; });
    $$("[data-ph]").forEach(function (el) { el.placeholder = L[el.getAttribute("data-ph")] || ""; });
    $("[data-agree-text]").textContent = "I've checked these details. " + name + " will make my order exactly as written here.";


    // Sizes as taps where the business has common ones.
    if (L.sizes) {
      $("[data-sizes]").innerHTML = L.sizes.map(function (s) {
        return '<label class="chip"><input type="radio" name="size" value="' + esc(s[0]) + '"><span>' + esc(s[1]) + "<small>" + esc(s[2]) + "</small></span></label>";
      }).join("") + '<label class="chip"><input type="radio" name="size" value="other"><span>Other</span></label>';
      $("[data-sizes]").hidden = false;
    }
    $("[data-qty-q]").hidden = !L.qty;
    $("[data-message-q]").hidden = !L.message;

    // Diet: asked only of food businesses, from the market's closed list. Never defaulted.
    var flags = F.flags || [];
    $("[data-egg-q]").hidden = flags.indexOf("eggless") < 0;
    var others = flags.filter(function (f) { return f !== "eggless"; });
    $("[data-flags]").innerHTML = others.map(function (f) {
      return '<label class="chip"><input type="checkbox" name="flag" value="' + esc(f) + '"><span>' + esc(FLAG_LABEL[f] || f) + "</span></label>";
    }).join("");
    $("[data-flags-q]").hidden = others.length === 0;
    $("[data-allergy-q]").hidden = flags.length === 0;

    if (pre.total_minor != null) { $("[data-price]").textContent = money(pre.total_minor); $("[data-money]").hidden = false; }
    if (F.policy_text) { $("[data-terms]").innerHTML = "<b>" + esc(name) + "'s terms:</b> " + esc(F.policy_text); $("[data-terms]").hidden = false; }
    renderCustomFields();

    var saved = null;
    try { saved = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) {}
    // The business's own form: step 2 from its definition.
    D = F.definition && Array.isArray(F.definition.fields) && F.definition.fields.some(function (f) { return f.type === "products"; }) ? F.definition : null;
    if (own()) {
      renderOwn();
      if (D.title) $('[data-l="step2"]').textContent = D.title;
      restoreItems(saved && saved.items);
      renderItems();
    }
    $("[data-preview-note]").hidden = F.kind !== "preview";
    // Answers saved by the older page kept a far date as "other" + date_other.
    if (saved && saved.v && saved.v.date === "other") saved.v.date = saved.v.date_other || "";
    fill(saved ? saved.v : fromPrefill(pre));
    renderCal();
    $$("[data-pre]").forEach(function (el) {
      var q = el.parentNode.getAttribute("data-q");
      var on = { name: !!pre.name, phone: !!pre.phone_e164, date: !!pre.date, item: !!pre.item, variant: !!pre.variant, size: !!pre.size, message: !!pre.message }[q];
      el.hidden = !on;
      el.parentNode.classList.toggle("prefilled", !!on);
    });

    $("[data-loading]").hidden = true;
    form.hidden = false;
    sync();
    go(saved && saved.step ? saved.step : 1, false);
  }

  /* ---------- the seller's own questions ----------
     Same rules as supabase/functions/_shared/form/custom.ts: form-submit checks them again. */
  var CUSTOM_MAX = { text: 120, textarea: 300, number: 20 };
  function customFields() { return Array.isArray(F.custom_fields) ? F.custom_fields.slice(0, 5) : []; }
  function renderCustomFields() {
    $("[data-custom-fields]").innerHTML = customFields().map(function (f) {
      var name = "custom_" + esc(f.id);
      var opt = f.required ? "" : ' <span class="opt">(optional)</span>';
      var open = '<div class="q" data-q="' + name + '"';
      if (f.type === "yes_no" || f.type === "select") {
        var options = f.type === "yes_no" ? [["yes", "Yes"], ["no", "No"]]
          : (Array.isArray(f.options) ? f.options : []).map(function (o) { return [o, o]; });
        return open + ' role="group" aria-labelledby="' + name + '-l"><span class="qlabel" id="' + name + '-l">' + esc(f.label) + opt + "</span>" +
          '<div class="chips">' + options.map(function (o) {
            return '<label class="chip"><input type="radio" name="' + name + '" value="' + esc(o[0]) + '"><span>' + esc(o[1]) + "</span></label>";
          }).join("") + "</div></div>";
      }
      var label = '<label for="' + name + '">' + esc(f.label) + opt + "</label>";
      if (f.type === "textarea") return open + ">" + label + '<textarea id="' + name + '" name="' + name + '" maxlength="300"></textarea></div>';
      if (f.type === "number") return open + ">" + label + '<input type="number" inputmode="decimal" id="' + name + '" name="' + name + '"></div>';
      return open + ">" + label + '<input type="text" id="' + name + '" name="' + name + '" maxlength="120"></div>';
    }).join("");
  }
  function customProblems(v) {
    var p = [];
    customFields().forEach(function (f) {
      var value = String(v["custom_" + f.id] || "").trim();
      if (!value) { if (f.required) p.push(["custom_" + f.id, "Please answer this."]); return; }
      if (f.type === "number" && (!isFinite(Number(value)) || value.length > CUSTOM_MAX.number)) p.push(["custom_" + f.id, "Please enter a number."]);
    });
    return p;
  }
  function customText(f, value) { return f.type === "yes_no" ? (value === "yes" ? "Yes" : "No") : value; }

  /* ---------- the business's own form (docs/custom-form-phase-2-spec.md) ----------
     Step 2 drawn from F.definition: the business's fields in their order. Same rules as
     supabase/functions/_shared/form/definition.ts; form-submit checks everything again.
     The diet questions and the photo picker are the fixed form's own elements, moved here. */
  var D = null;          // F.definition; null: the fixed step 2 (older links)
  var items = [];        // the product list's item cards: { product: null | "__other" | id, other, choices, qty, notes }
  var MAX_ITEMS = 10, OTHER = "__other";
  function own() { return !!D; }
  function productsField() { return D ? D.fields.filter(function (f) { return f.type === "products"; })[0] || null : null; }
  function dietField() { return D ? D.fields.filter(function (f) { return f.type === "diet"; })[0] || null : null; }
  function productById(id) {
    var pf = productsField();
    return pf ? pf.products.filter(function (p) { return p.id === id; })[0] || null : null;
  }
  function blankItem() {
    var pf = productsField();
    return { product: pf && !pf.products.length ? OTHER : null, other: "", choices: {}, qty: 1, notes: "" };
  }
  function fieldOpt(f) { return f.required ? "" : ' <span class="opt">(optional)</span>'; }

  function renderOwn() {
    var html = D.intro ? '<p class="help intro">' + esc(D.intro) + "</p>" : "";
    D.fields.forEach(function (f) {
      var q = "field_" + esc(f.id), name = "fld_" + esc(f.id), id = "fld-" + esc(f.id), opt = fieldOpt(f);
      var help = f.help ? '<p class="help">' + esc(f.help) + "</p>" : "";
      if (f.type === "products") {
        html += '<div class="q" data-q="' + q + '" role="group" aria-labelledby="' + q + '-l"><span class="qlabel" id="' + q + '-l">' + esc(f.label) + opt + "</span>" + help +
          '<div class="items" data-items></div><button type="button" class="add-item" data-item-add>+ Add another item</button></div>';
        return;
      }
      if (f.type === "diet") { html += '<div class="own-diet" data-slot="diet"></div>'; return; }
      if (f.type === "photos") {
        html += '<div class="q" data-q="' + q + '"><span class="qlabel">' + esc(f.label) + opt + "</span>" + help + '<div data-slot="photos"></div></div>';
        return;
      }
      var label = '<label for="' + id + '">' + esc(f.label) + opt + "</label>";
      var chipsOf = function (type, opts, multi) {
        return '<div class="q" data-q="' + q + '" role="group" aria-labelledby="' + q + '-l"><span class="qlabel" id="' + q + '-l">' + esc(f.label) + opt +
          (multi ? ' <span class="opt">· pick any</span>' : "") + "</span>" + help + '<div class="chips">' + opts.map(function (o) {
            return '<label class="chip"><input type="' + type + '" name="' + name + '" value="' + esc(o[0]) + '"' + (multi ? " data-multi" : "") + "><span>" + esc(o[1]) + "</span></label>";
          }).join("") + "</div></div>";
      };
      if (f.type === "textarea") html += '<div class="q" data-q="' + q + '">' + label + help + '<textarea id="' + id + '" name="' + name + '" maxlength="300"></textarea></div>';
      else if (f.type === "number") html += '<div class="q" data-q="' + q + '">' + label + help + '<input type="number" inputmode="decimal" id="' + id + '" name="' + name + '"></div>';
      else if (f.type === "message") html += '<div class="q" data-q="' + q + '">' + label + help + '<input type="text" id="' + id + '" name="' + name + '" maxlength="200"><p class="help">We\'ll write exactly what you type here.</p></div>';
      else if (f.type === "yes_no") html += chipsOf("radio", [["yes", "Yes"], ["no", "No"]], false);
      else if (f.type === "checkboxes") html += chipsOf("checkbox", f.options.map(function (o) { return [o, o]; }), true);
      else if (f.type === "select" && f.options.length <= 6) html += chipsOf("radio", f.options.map(function (o) { return [o, o]; }), false);
      else if (f.type === "select") html += '<div class="q" data-q="' + q + '">' + label + help + '<select id="' + id + '" name="' + name + '"><option value="">Choose…</option>' +
        f.options.map(function (o) { return '<option value="' + esc(o) + '">' + esc(o) + "</option>"; }).join("") + "</select></div>";
      else html += '<div class="q" data-q="' + q + '">' + label + help + '<input type="text" id="' + id + '" name="' + name + '" maxlength="120"></div>';
    });
    var box = $("[data-own2]");
    box.innerHTML = html;
    // Diet: the fixed form's questions, moved into place. Food businesses always have this field.
    var dietSlot = $('[data-slot="diet"]', box);
    if (dietSlot) {
      ["[data-egg-q]", "[data-flags-q]", "[data-allergy-q]"].forEach(function (sel) { dietSlot.appendChild($(sel)); });
      $("[data-allergy-q]").hidden = false; // asked whenever the form has a diet field
    }
    var photoSlot = $('[data-slot="photos"]', box);
    if (photoSlot) photoSlot.appendChild($("[data-photo-picker]"));
    box.hidden = false;
    $("[data-fixed2]").hidden = true;
  }

  function renderItems(focusIndex) {
    var pf = productsField(), box = $("[data-items]");
    if (!pf || !box) return;
    var many = pf.products.length > 8;
    var choices = pf.products.map(function (p) { return [p.id, p.name]; });
    if (pf.allow_other && pf.products.length) choices.push([OTHER, "Something else"]);
    box.innerHTML = items.map(function (it, i) {
      var h = '<div class="item" data-item="' + i + '">';
      if (items.length > 1) h += '<div class="item-head"><span>Item ' + (i + 1) + '</span><button type="button" class="link" data-item-rm aria-label="Remove item ' + (i + 1) + '">Remove</button></div>';
      if (pf.products.length) {
        if (many) {
          h += '<select data-item-product aria-label="What would you like?"><option value="">Choose…</option>' + choices.map(function (c) {
            return '<option value="' + esc(c[0]) + '"' + (it.product === c[0] ? " selected" : "") + ">" + esc(c[1]) + "</option>";
          }).join("") + "</select>";
        } else {
          h += '<div class="chips">' + choices.map(function (c) {
            return '<label class="chip"><input type="radio" name="it_' + i + '_p" value="' + esc(c[0]) + '" data-item-product' + (it.product === c[0] ? " checked" : "") + "><span>" + esc(c[1]) + "</span></label>";
          }).join("") + "</div>";
        }
      }
      if (it.product === OTHER) {
        h += '<input type="text" maxlength="120" data-item-other value="' + esc(it.other) + '" aria-label="What would you like?" placeholder="' +
          (pf.products.length ? "Tell us what you'd like" : "What would you like?") + '">';
      }
      var p = productById(it.product);
      if (p) p.groups.forEach(function (g) {
        var sel = it.choices[g.id], multi = g.pick === "any";
        h += '<div class="grp" role="group" aria-label="' + esc(g.label) + '"><span class="glabel">' + esc(g.label) + (g.required ? "" : ' <span class="opt">(optional)</span>') +
          (multi ? ' <span class="opt">· pick any</span>' : "") + '</span><div class="chips">' + g.options.map(function (o) {
            var on = multi ? (sel || []).indexOf(o.id) >= 0 : sel === o.id;
            return '<label class="chip"><input type="' + (multi ? "checkbox" : "radio") + '" name="it_' + i + "_g_" + esc(g.id) + '" value="' + esc(o.id) + '" data-item-group="' + esc(g.id) + '"' +
              (on ? " checked" : "") + "><span>" + esc(o.name) + "</span></label>";
          }).join("") + "</div></div>";
      });
      if (it.product) {
        h += '<div class="qty"><button type="button" data-qty-step="-1" aria-label="One less">−</button><input type="number" min="1" max="999" inputmode="numeric" data-item-qty value="' + it.qty + '" aria-label="How many"><button type="button" data-qty-step="1" aria-label="One more">+</button><span>How many</span></div>' +
          '<input type="text" maxlength="120" data-item-notes value="' + esc(it.notes) + '" aria-label="Notes for this item" placeholder="Notes for this item (optional)">';
      }
      return h + "</div>";
    }).join("");
    $("[data-item-add]").hidden = items.length >= MAX_ITEMS;
    if (focusIndex != null) {
      var card = $('[data-item="' + focusIndex + '"]', box), first = card && $("input, select", card);
      if (first) first.focus();
    }
  }

  /* Items the customer actually filled in (an untouched card is not an item). */
  function filledItems() {
    return items.filter(function (it) { return it.product === OTHER ? !!it.other.trim() : !!it.product; });
  }
  function itemChoices(it) {
    var p = productById(it.product), out = {};
    if (!p) return out;
    p.groups.forEach(function (g) {
      var v = it.choices[g.id];
      if (g.pick === "any") { v = (v || []).filter(function (id) { return g.options.some(function (o) { return o.id === id; }); }); if (v.length) out[g.id] = v; }
      else if (v && g.options.some(function (o) { return o.id === v; })) out[g.id] = v;
    });
    return out;
  }
  function itemText(it) {
    var p = productById(it.product), name = p ? p.name : it.other.trim(), picked = [];
    if (p) p.groups.forEach(function (g) {
      var v = itemChoices(it)[g.id];
      if (!v) return;
      var names = (g.pick === "any" ? v : [v]).map(function (id) { return g.options.filter(function (o) { return o.id === id; })[0].name; });
      picked.push(names.join(" + "));
    });
    return (it.qty > 1 ? it.qty + " × " : "") + name + (picked.length ? " (" + picked.join(", ") + ")" : "") + (it.notes.trim() ? ", " + it.notes.trim() : "");
  }

  function ownProblems(v) {
    var p = [], flags = F.flags || [];
    D.fields.forEach(function (f) {
      var q = "field_" + f.id, val = v["fld_" + f.id];
      if (f.type === "products") {
        var msg = null;
        items.forEach(function (it, i) {
          if (msg) return;
          var n = items.length > 1 ? "Item " + (i + 1) + ": " : "";
          var empty = it.product === OTHER ? !it.other.trim() : !it.product;
          if (empty) {
            if (items.length > 1 || f.required) msg = n + (productsField().products.length ? "please pick what you'd like" + (items.length > 1 ? ", or remove it." : ".") : "please tell us what you'd like.");
            return;
          }
          var pr = productById(it.product), ch = itemChoices(it);
          if (pr) pr.groups.forEach(function (g) { if (!msg && g.required && !ch[g.id]) msg = n + "please pick " + g.label.toLowerCase() + "."; });
          if (!msg && !(it.qty >= 1 && it.qty <= 999 && Math.floor(it.qty) === it.qty)) msg = n + "how many?";
        });
        if (msg) p.push([q, msg.charAt(0).toUpperCase() + msg.slice(1)]);
      } else if (f.type === "diet") {
        if (f.required && flags.indexOf("eggless") >= 0 && !v.egg) p.push(["egg", "Please tell us: egg or eggless?"]);
        if (f.required && !v.allergy) p.push(["allergy", "Please tell us about allergies, even if there are none."]);
        else if (v.allergy === "yes" && !v.allergy_detail) p.push(["allergy", "Which allergies?"]);
      } else if (f.type === "photos") {
        if (f.required && !photos.length) p.push([q, "Please add at least one photo."]);
      } else if (f.type === "checkboxes") {
        if (f.required && !(val || []).length) p.push([q, "Please pick at least one."]);
      } else if (!val) {
        if (f.required) p.push([q, "Please answer this."]);
      } else if (f.type === "number" && (!isFinite(Number(val)) || val.length > 20)) {
        p.push([q, "Please enter a number."]);
      }
    });
    return p;
  }

  /* What form-submit expects in answers.fields (see the spec, "Progress"). */
  function ownFields(v) {
    var out = {};
    D.fields.forEach(function (f) {
      if (f.type === "products") {
        out[f.id] = filledItems().map(function (it) {
          var o = { product: it.product === OTHER ? null : it.product, qty: it.qty };
          if (it.product === OTHER) o.other = it.other.trim(); else o.choices = itemChoices(it);
          if (it.notes.trim()) o.notes = it.notes.trim();
          return o;
        });
      } else if (f.type === "diet") {
        out[f.id] = { egg: v.egg || null, flags: v.flag || [], allergy: v.allergy || null, allergy_detail: v.allergy === "yes" ? v.allergy_detail || null : null };
      } else if (f.type === "checkboxes") {
        out[f.id] = v["fld_" + f.id] || [];
      } else if (f.type !== "photos") {
        out[f.id] = v["fld_" + f.id] || "";
      }
    });
    return out;
  }

  /* Step 2 for the review and the WhatsApp copy: [label, text, html?]. */
  function ownRows(a) {
    var rows = [], flags = F.flags || [];
    D.fields.forEach(function (f) {
      var val = a.fields[f.id];
      if (f.type === "products") {
        var list = filledItems();
        list.forEach(function (it, i) { rows.push([list.length > 1 ? "Item " + (i + 1) : "Order", itemText(it)]); });
      } else if (f.type === "diet") {
        if (flags.length) { var dl = dietLine({ egg: val.egg, flags: val.flags }); rows.push(["Diet", dl || "No special needs", dl ? '<span class="tag tag-diet">' + esc(dl) + "</span>" : null]); }
        rows.push(["Allergies", val.allergy === "yes" ? val.allergy_detail : "None", val.allergy === "yes" ? '<span class="tag tag-red">' + esc(val.allergy_detail) + "</span>" : null]);
      } else if (f.type === "photos") {
        if (photos.length) rows.push([f.label, photos.length + " photo" + (photos.length > 1 ? "s" : "")]);
      } else if (f.type === "message") {
        if (val) rows.push([f.label, "“" + val + "”"]);
      } else if (val && val.length) {
        rows.push([f.label, Array.isArray(val) ? val.join(", ") : f.type === "yes_no" ? (val === "yes" ? "Yes" : "No") : val]);
      }
    });
    return rows;
  }

  function restoreItems(saved) {
    var pf = productsField();
    items = (Array.isArray(saved) ? saved : []).slice(0, MAX_ITEMS).map(function (it) {
      if (!it || typeof it !== "object") return null;
      var product = it.product === OTHER ? (pf.allow_other || !pf.products.length ? OTHER : null) : productById(it.product) ? it.product : null;
      var qty = Math.floor(Number(it.qty)) || 1;
      return { product: product, other: String(it.other || ""), choices: it.choices && typeof it.choices === "object" ? it.choices : {}, qty: Math.min(999, Math.max(1, qty)), notes: String(it.notes || "") };
    }).filter(Boolean);
    if (!items.length) items = [blankItem()];
  }

  $("[data-own2]").addEventListener("change", function (e) {
    var card = e.target.closest("[data-item]");
    if (!card) return;
    var it = items[Number(card.getAttribute("data-item"))];
    if (e.target.hasAttribute("data-item-product")) {
      it.product = e.target.value || null;
      it.choices = {};
      renderItems();
      var again = $('[data-item="' + items.indexOf(it) + '"] [data-item-other]');
      if (again) again.focus();
    } else if (e.target.hasAttribute("data-item-group")) {
      var gid = e.target.getAttribute("data-item-group");
      it.choices[gid] = e.target.type === "checkbox"
        ? $$('[data-item-group="' + gid + '"]', card).filter(function (x) { return x.checked; }).map(function (x) { return x.value; })
        : e.target.value;
    }
    save();
  });
  $("[data-own2]").addEventListener("input", function (e) {
    var card = e.target.closest("[data-item]");
    if (!card) return;
    var it = items[Number(card.getAttribute("data-item"))];
    if (e.target.hasAttribute("data-item-other")) it.other = e.target.value;
    if (e.target.hasAttribute("data-item-notes")) it.notes = e.target.value;
    if (e.target.hasAttribute("data-item-qty")) it.qty = Math.floor(Number(e.target.value)) || 0;
    save();
  });
  $("[data-own2]").addEventListener("click", function (e) {
    if (e.target.closest("[data-item-add]")) {
      if (items.length < MAX_ITEMS) { items.push(blankItem()); renderItems(items.length - 1); save(); }
      return;
    }
    var card = e.target.closest("[data-item]");
    if (!card) return;
    var i = Number(card.getAttribute("data-item"));
    if (e.target.closest("[data-item-rm]")) { items.splice(i, 1); if (!items.length) items.push(blankItem()); renderItems(); save(); return; }
    var stepBtn = e.target.closest("[data-qty-step]");
    if (stepBtn) {
      items[i].qty = Math.min(999, Math.max(1, (items[i].qty || 1) + Number(stepBtn.getAttribute("data-qty-step"))));
      $("[data-item-qty]", card).value = items[i].qty;
      save();
    }
  });

  function fromPrefill(pre) {
    var v = {};
    if (pre.name) v.name = pre.name;
    if (pre.phone_e164) {
      var cc = CALLING[F.country];
      v.phone = cc && pre.phone_e164.indexOf(cc) === 0 ? pre.phone_e164.slice(cc.length) : pre.phone_e164;
    }
    if (pre.date && pre.date >= F.today) v.date = pre.date;
    v.item = pre.item || L.itemDefault || "";
    if (pre.variant) v.variant = pre.variant;
    if (pre.size) {
      var known = (L.sizes || []).some(function (s) { return s[0] === pre.size; });
      if (L.sizes) { v.size = known ? pre.size : "other"; if (!known) v.size_text = pre.size; } else v.size_text = pre.size;
    }
    if (pre.qty) v.qty = String(pre.qty);
    if (pre.message) v.message = pre.message;
    return v;
  }

  /* ---------- save and restore on this phone ---------- */
  function values() {
    var o = { flag: [] };
    $$("input, textarea, select", form).forEach(function (el) {
      if (!el.name || el.type === "file" || el.name === "website" || /^it_/.test(el.name)) return;
      if (el.type === "radio") { if (el.checked) o[el.name] = el.value; }
      else if (el.type === "checkbox" && el.hasAttribute("data-multi")) { o[el.name] = o[el.name] || []; if (el.checked) o[el.name].push(el.value); }
      else if (el.type === "checkbox") { if (el.name === "flag") { if (el.checked) o.flag.push(el.value); } else o[el.name] = el.checked ? "yes" : ""; }
      else o[el.name] = el.value.trim();
    });
    return o;
  }
  function fill(o) {
    $$("input, textarea, select", form).forEach(function (el) {
      if (!el.name || el.type === "file" || el.name === "website" || /^it_/.test(el.name)) return;
      if (el.type === "radio") el.checked = o[el.name] === el.value;
      else if (el.type === "checkbox" && el.hasAttribute("data-multi")) el.checked = (o[el.name] || []).indexOf(el.value) >= 0;
      else if (el.type === "checkbox") el.checked = el.name === "flag" ? (o.flag || []).indexOf(el.value) >= 0 : o[el.name] === "yes";
      else if (o[el.name] != null) el.value = o[el.name];
    });
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify({ v: values(), step: step, items: own() ? items : undefined })); } catch (e) {} }

  function sync() {
    var v = values();
    $("[data-address]").hidden = v.fulfilment !== "delivery";
    $("[data-allergy]").hidden = v.allergy !== "yes";
    if (L.sizes) $("[data-size-text]").hidden = v.size !== "other";
    var msg = v.message || "";
    $("[data-count]").textContent = msg.length + " / 60";
    $("[data-preview]").innerHTML = msg ? "We'll write exactly: <b>" + esc(msg) + "</b>" : "Leave it empty for no message.";
  }

  /* ---------- steps ---------- */
  var LABELS = ["You and when", "", "Check and send"];
  function go(n, focus) {
    step = n;
    $$(".step").forEach(function (s) { s.hidden = Number(s.getAttribute("data-step")) !== n; });
    $$("[data-progress] span").forEach(function (s, i) { s.classList.toggle("on", i < n); });
    $("[data-step-label]").textContent = "Step " + n + " of 3 · " + (n === 2 ? (own() && D.title ? D.title : L.step2) : LABELS[n - 1]);
    $("[data-back]").hidden = n === 1;
    var preview = F.kind === "preview";
    $("[data-next]").textContent = n === 3 ? (preview ? "Preview: can't be sent" : "Send to " + F.business_name) : "Next";
    $("[data-next]").disabled = n === 3 && preview;
    if (n === 3) renderReview();
    save();
    if (focus) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      var lg = $("legend", $('.step[data-step="' + n + '"]'));
      lg.setAttribute("tabindex", "-1");
      lg.focus({ preventScroll: true });
    }
  }

  /* ---------- checks (the server checks again) ---------- */
  function phoneOk(p) {
    var x = String(p || "").replace(/[^\d+]/g, "");
    if (F.country === "IN" && x.charAt(0) !== "+") {
      x = x.replace(/\D/g, "");
      if (x.length === 12 && x.indexOf("91") === 0) x = x.slice(2);
      if (x.length === 11 && x.charAt(0) === "0") x = x.slice(1);
      return /^[6-9]\d{9}$/.test(x);
    }
    return x.replace(/\D/g, "").length >= 7;
  }
  function chosenDate(v) { return v.date; }
  function problems(n) {
    // A preview is for the business to click through its own form: nothing is required.
    if (F.kind === "preview") return [];
    var v = values(), p = [], flags = F.flags || [];
    if (n === 1) {
      if (!v.name) p.push(["name", "Please add your name."]);
      if (!phoneOk(v.phone)) p.push(["phone", "Please check the WhatsApp number."]);
      var d = chosenDate(v);
      if (!d || d < F.today) p.push(["date", "Please pick a date."]);
      if (!v.tod && !v.time) p.push(["time", "Please pick a time."]);
      if (!v.fulfilment) p.push(["fulfilment", "Pickup or delivery?"]);
      else if (v.fulfilment === "delivery" && !v.address) p.push(["fulfilment", "Please add the delivery address."]);
    }
    if (n === 2 && own()) return ownProblems(v);
    if (n === 2) {
      if (!v.item) p.push(["item", "Please tell us what you'd like."]);
      if (L.sizes && v.size === "other" && !v.size_text) p.push(["size", "Which size?"]);
      if (flags.indexOf("eggless") >= 0 && !v.egg) p.push(["egg", "Please tell us: egg or eggless?"]);
      if (flags.length) {
        if (!v.allergy) p.push(["allergy", "Please tell us about allergies, even if there are none."]);
        else if (v.allergy === "yes" && !v.allergy_detail) p.push(["allergy", "Which allergies?"]);
      }
      p = p.concat(customProblems(v));
    }
    if (n === 3 && !v.confirmed) p.push(["confirmed", "Please tick the box to confirm the details."]);
    return p;
  }
  function clearErrors() {
    $$(".err-inline").forEach(function (e) { e.remove(); });
    $$(".invalid").forEach(function (e) { e.classList.remove("invalid"); });
    $("[data-err]").hidden = true;
  }
  function showErrors(p) {
    clearErrors();
    p.forEach(function (x) {
      var q = $('[data-q="' + x[0] + '"]');
      if (!q) return;
      q.classList.add("invalid");
      if (!q.classList.contains("agree")) q.insertAdjacentHTML("beforeend", '<p class="err err-inline">' + esc(x[1]) + "</p>");
    });
    var e = $("[data-err]");
    e.textContent = p.length === 1 ? p[0][1] : "A few answers are missing. They're marked in red above.";
    e.hidden = false;
    var first = $('[data-q="' + p[0][0] + '"]');
    if (first) {
      first.scrollIntoView({ behavior: "smooth", block: "center" });
      var input = $("input:not([type=hidden]), textarea, select", first);
      if (input) input.focus({ preventScroll: true });
    }
  }

  /* ---------- answers and summary ---------- */
  function sizeOf(v) { return L.sizes ? (v.size === "other" ? v.size_text : v.size || "") : v.size_text || ""; }
  function answers() {
    var v = values();
    if (own()) {
      return {
        name: v.name, phone: v.phone, date: chosenDate(v),
        part_of_day: v.time ? null : v.tod || null, time: v.time || null,
        fulfilment: v.fulfilment, address: v.fulfilment === "delivery" ? v.address : null, landmark: v.fulfilment === "delivery" ? v.landmark || null : null,
        notes: v.notes || null,
        confirmed: v.confirmed === "yes",
        fields: ownFields(v)
      };
    }
    var customAnswers = {};
    customFields().forEach(function (f) {
      customAnswers[f.id] = String(v["custom_" + f.id] || "").trim();
    });
    return {
      name: v.name, phone: v.phone, date: chosenDate(v),
      part_of_day: v.time ? null : v.tod || null, time: v.time || null,
      fulfilment: v.fulfilment, address: v.fulfilment === "delivery" ? v.address : null, landmark: v.fulfilment === "delivery" ? v.landmark || null : null,
      item: v.item, variant: v.variant || null, size: sizeOf(v) || null, qty: L.qty ? Math.max(1, parseInt(v.qty, 10) || 1) : 1,
      egg: v.egg || null, flags: v.flag || [], allergy: v.allergy || null, allergy_detail: v.allergy === "yes" ? v.allergy_detail : null,
      message: L.message ? v.message || null : null, look: v.look || null, occasion: v.occasion || null, notes: v.notes || null,
      confirmed: v.confirmed === "yes",
      custom_answers: customAnswers
    };
  }
  function when(a) {
    return (a.date ? fmtDate(a.date) : "") + (a.time ? ", " + fmtTime(a.time) : a.part_of_day ? ", " + a.part_of_day : "");
  }
  function orderLine(a) {
    return [a.qty > 1 ? a.qty + " ×" : "", a.size, a.variant, a.item].filter(Boolean).join(" ");
  }
  function dietLine(a) {
    var parts = [];
    if (a.egg) parts.push(a.egg === "eggless" ? "Eggless" : "With egg");
    a.flags.forEach(function (f) { parts.push(FLAG_LABEL[f] || f); });
    return parts.join(", ");
  }
  function renderReview() {
    var a = answers(), flags = F.flags || [];
    var rows = [
      [1, "Name", esc(a.name)],
      [1, "WhatsApp", esc(a.phone)],
      [1, "When", esc(when(a))],
      [1, a.fulfilment === "delivery" ? "Delivery to" : "Pickup", a.fulfilment === "delivery" ? esc(a.address + (a.landmark ? " (near " + a.landmark + ")" : "")) : "From " + esc(F.business_name)]
    ];
    if (own()) {
      ownRows(a).forEach(function (r) { rows.push([2, r[0], r[2] || esc(r[1])]); });
    } else {
    rows.push([2, "Order", esc(orderLine(a))]);
    if (flags.length) {
      var dl = dietLine(a);
      rows.push([2, "Diet", dl ? '<span class="tag tag-diet">' + esc(dl) + "</span>" : "No special needs"]);
      rows.push([2, "Allergies", a.allergy === "yes" ? '<span class="tag tag-red">' + esc(a.allergy_detail) + "</span>" : "None"]);
    }
    if (L.message) rows.push([2, L.message.split(" ")[0] === "Message" ? "Message" : L.message, a.message ? "“" + esc(a.message) + "”" : "None"]);
    var look = [a.look, photos.length ? photos.length + " photo" + (photos.length > 1 ? "s" : "") : ""].filter(Boolean).join(" · ");
    if (look) rows.push([2, "Look", esc(look)]);
    if (a.occasion) rows.push([2, "Occasion", esc(a.occasion)]);
    customFields().forEach(function (f) {
      var value = a.custom_answers && a.custom_answers[f.id];
      if (value) rows.push([2, f.label, esc(customText(f, value))]);
    });
    }
    $("[data-review]").innerHTML = rows.map(function (r) {
      return "<div><dt>" + esc(r[1]) + "</dt><dd>" + r[2] + '</dd><button type="button" data-edit="' + r[0] + '" aria-label="Change ' + esc(r[1]) + '">Change</button></div>';
    }).join("");
  }
  function copyText(a, ref, at) {
    var lines = ["*Order for " + F.business_name + "* (" + ref + ")", "Name: " + a.name, "When: " + when(a),
      a.fulfilment === "delivery" ? "Delivery to: " + a.address + (a.landmark ? " (near " + a.landmark + ")" : "") : "Pickup"];
    if (own()) {
      ownRows(a).forEach(function (r) { lines.push(r[0] + ": " + r[1]); });
      if (a.notes) lines.push("Notes: " + a.notes);
    } else {
    lines.push("Order: " + orderLine(a));
    if ((F.flags || []).length) {
      lines.push("Diet: " + (dietLine(a) || "No special needs"));
      lines.push("Allergies: " + (a.allergy === "yes" ? a.allergy_detail : "None"));
    }
    if (L.message) lines.push((L.message) + ": " + (a.message ? "“" + a.message + "”" : "None"));
    if (a.look) lines.push("Look: " + a.look);
    if (a.notes) lines.push("Notes: " + a.notes);
    customFields().forEach(function (f) {
      var value = a.custom_answers && a.custom_answers[f.id];
      if (value) lines.push(f.label + ": " + customText(f, value));
    });
    }
    if (F.prefill && F.prefill.total_minor != null) lines.push("Agreed price: " + money(F.prefill.total_minor));
    lines.push("", "I've checked these details. Sent " + at + " with Readybird.");
    return lines.join("\n");
  }

  /* ---------- photos: shrunk on the phone before sending ---------- */
  function shrink(file) {
    return new Promise(function (resolve, reject) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var scale = Math.min(1, 1280 / Math.max(img.width, img.height));
        var c = document.createElement("canvas");
        c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        var data = c.toDataURL("image/jpeg", 0.72);
        resolve({ url: data, base64: data.split(",")[1] });
        URL.revokeObjectURL(url);
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error("bad image")); };
      img.src = url;
    });
  }
  function renderPhotos() {
    var box = $("[data-photos]");
    $$(".ph", box).forEach(function (p) { p.remove(); });
    photos.forEach(function (p, i) {
      box.insertAdjacentHTML("beforeend", '<div class="ph"><img src="' + p.url + '" alt="Reference photo ' + (i + 1) + '"><button type="button" data-rm="' + i + '" aria-label="Remove photo ' + (i + 1) + '">×</button></div>');
    });
    $("[data-add-photo]").hidden = photos.length >= 3;
    box.appendChild($("[data-add-photo]"));
  }
  $("[data-add-photo] input").addEventListener("change", function (e) {
    var files = Array.prototype.slice.call(e.target.files || []).slice(0, 3 - photos.length);
    e.target.value = "";
    Promise.all(files.map(function (f) { return shrink(f).catch(function () { return null; }); })).then(function (list) {
      list.forEach(function (p) { if (p && photos.length < 3) photos.push(p); });
      renderPhotos();
    });
  });
  $("[data-photos]").addEventListener("click", function (e) {
    var b = e.target.closest("[data-rm]");
    if (b) { photos.splice(Number(b.getAttribute("data-rm")), 1); renderPhotos(); }
  });

  /* ---------- send ---------- */
  var FIELD_STEP = { name: 1, phone: 1, date: 1, time: 1, fulfilment: 1, address: 1, item: 2, egg: 2, allergy: 2, confirmed: 3 };
  function send() {
    if (F.kind === "preview") return;
    var a = answers();
    var btn = $("[data-next]");
    btn.disabled = true; btn.textContent = "Sending…";
    call("form-submit", { token: token, answers: a, photos: photos.map(function (p) { return { base64: p.base64 }; }), website: (form.elements.website || {}).value || "" })
      .then(function (r) {
        btn.disabled = false; btn.textContent = "Send to " + F.business_name;
        if (r.body && r.body.ok) return done(a, r.body.ref, r.body.at);
        var err = r.body && r.body.error;
        if (err === "invalid" && r.body.fields && r.body.fields.length) {
          var f = r.body.fields[0];
          go(FIELD_STEP[f] || (/^(custom|field)_/.test(f) ? 2 : 1), true);
          // The diet field's questions keep their own names (egg, allergy).
          var dq = own() && dietField() && f === "field_" + dietField().id ? "allergy" : f;
          showErrors([[f === "address" ? "fulfilment" : dq, "Please check this answer."]]);
          return;
        }
        if (err === "preview") return showErrors([["confirmed", "This is a preview: it can't be sent."]]);
        if (err === "used") return problem("Already sent", "This form was already sent to " + F.business_name + ". Message them on WhatsApp if something needs changing.");
        if (err === "expired") return problem("This link has expired", "Ask " + F.business_name + " to send you a new one.");
        if (err === "bad_photo" || err === "too_large") { showErrors([["look", "One of the photos could not be sent. Remove it and try again."]]); return; }
        showErrors([["confirmed", "Could not send. Check your internet and try again."]]);
      })
      .catch(function () {
        btn.disabled = false; btn.textContent = "Send to " + F.business_name;
        showErrors([["confirmed", "Could not send. Check your internet and try again."]]);
      });
  }
  function done(a, ref, atIso) {
    var d = new Date(atIso || Date.now());
    var at = WEEK[d.getDay()] + " " + d.getDate() + " " + MON[d.getMonth()] + ", " + fmtTime(String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"));
    var text = copyText(a, ref, at);
    form.hidden = true;
    $("[data-done-title]").textContent = "Sent to " + F.business_name;
    $("[data-done-meta]").textContent = "Order " + ref + " · sent " + at;
    $("[data-copy]").innerHTML = esc(text).replace(/\*([^*\n]+)\*/g, "<b>$1</b>");
    var wa = F.whatsapp_number ? "https://wa.me/" + F.whatsapp_number.replace(/^\+/, "") + "?text=" + encodeURIComponent(text) : "https://wa.me/?text=" + encodeURIComponent(text);
    $("[data-wa]").href = wa;
    $("[data-wa]").hidden = false;
    $("[data-done]").hidden = false;
    $("[data-done]").focus();
    $("[data-step-label]").textContent = "Sent";
    $$("[data-progress] span").forEach(function (s) { s.classList.add("on"); });
    try { localStorage.removeItem(KEY); } catch (e) {}
  }

  /* ---------- events ---------- */
  form.addEventListener("input", function () { sync(); save(); });
  form.addEventListener("change", function (e) {
    sync(); save();
    var q = e.target.closest(".q, .agree");
    if (q && q.classList.contains("invalid")) { q.classList.remove("invalid"); var er = $(".err-inline", q); if (er) er.remove(); }
    if (e.target.name === "fulfilment" && e.target.value === "delivery") $("#address").focus();
    if (e.target.name === "allergy" && e.target.value === "yes") $("#allergy_detail").focus();
    if (e.target.name === "size" && e.target.value === "other") $("[data-size-text]").focus();
  });
  $("[data-cal]").addEventListener("click", function (e) {
    var mv = e.target.closest("[data-cal-move]");
    if (mv) { var n = Number(mv.getAttribute("data-cal-move")); calMonth = shiftMonth(calMonth, n); renderCal('[data-cal-move="' + n + '"]'); return; }
    var day = e.target.closest("[data-day]");
    if (!day || day.disabled) return;
    var inp = $("[data-date]");
    inp.value = day.getAttribute("data-day");
    renderCal('[data-day="' + inp.value + '"]');
    inp.dispatchEvent(new Event("change", { bubbles: true }));
  });
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var p = problems(step);
    if (p.length) { showErrors(p); return; }
    clearErrors();
    if (step < 3) go(step + 1, true); else send();
  });
  $("[data-back]").addEventListener("click", function () { clearErrors(); go(step - 1, true); });
  $("[data-review]").addEventListener("click", function (e) {
    var b = e.target.closest("[data-edit]");
    if (b) go(Number(b.getAttribute("data-edit")), true);
  });

  /* ---------- start ---------- */
  if (!/^[0-9a-f]{32}$/.test(token)) { problem("This link doesn't work", "Check that you opened the whole link, or ask for a new one."); return; }
  if (!CFG.supabaseUrl || CFG.supabaseUrl.indexOf("YOUR-") >= 0) { problem("Not set up yet", "This form page has not been connected yet."); return; }
  call("form-get", { token: token }).then(function (r) {
    var s = r.body && r.body.state;
    if (s === "open") { F = r.body.form; setup(); return; }
    if (s === "used") return problem("Already sent", "This order form was already filled in. Message the seller on WhatsApp if something needs changing.");
    if (s === "expired") return problem("This link has expired", "Ask the seller to send you a new one.");
    problem("This link doesn't work", "Check that you opened the whole link, or ask the seller for a new one.");
  }).catch(function () { problem("Could not open the form", "Check your internet and reload the page."); });
})();
