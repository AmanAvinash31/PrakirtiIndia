(function () {
  "use strict";
  var CFG = window.PB || {};
  var client = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY);
  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var app = $("#app"), signedOut = $("#signedOut"), userEmail = $("#userEmail");
  var tableWrap = $("#tableWrap"), sectionTitle = $("#sectionTitle"), sectionHint = $("#sectionHint");
  var newBtn = $("#newBtn"), formPanel = $("#formPanel"), formTitle = $("#formTitle");
  var recordForm = $("#recordForm"), alertBox = $("#alert");

  var currentTable = "impact_metrics";
  var currentRows = [];

  var TABLES = {
    impact_metrics: { title: "Impact metrics", key: "metric_key",
      list: ["metric_key","label","display_value","published","verified","review_due"],
      fields: [["metric_key","text",true],["label","text",true],
["value_number","number",false],
        ["display_value","text",true],["unit","text",false],["source_name","text",false],
        ["source_url","url",false],["source_date","date",false],
["verified","checkbox",false],
        ["verified_by","text",false],["verified_at","datetime-local",false],
["review_due","date",false],
        ["published","checkbox",false],["sort_order","number",false]] },
    projects: { title: "Projects", key: "project_slug",
      list: ["project_slug","title","issue","state","published","verified","review_due"],
      fields: [["project_slug","text",true],["title","text",true],["issue","text",true],
        ["state","text",true],["city","text",false],["summary","textarea",true],
        ["description","textarea",false],["partner_name","text",false],
        ["permission_status","select",true,
["unknown","pending","approved","not_required","rejected"]],
        ["budget_total","number",false],["amount_raised","number",false],
["volunteer_needed","number",false],
        ["progress_percent","number",false],["image_url","url",false],
["source_name","text",false],
        ["source_url","url",false],["source_date","date",false],
["verified","checkbox",false],
        ["verified_by","text",false],["verified_at","datetime-local",false],
["review_due","date",false],
        ["published","checkbox",false]] },
    events: { title: "Events", key: "event_slug",
      list: ["event_slug","title","state","starts_at","published","verified","review_due"],
      fields: [["event_slug","text",true],["title","text",true],["issue","text",true],
["state","text",true],
        ["city","text",false],["venue","text",false],["starts_at","datetime-local",true],
        ["ends_at","datetime-local",false],["capacity","number",false],
["spots_available","number",false],
        ["age_rule","text",false],["safety_note","textarea",false],
["source_name","text",false],
        ["source_url","url",false],["source_date","date",false],
["verified","checkbox",false],
        ["verified_by","text",false],["verified_at","datetime-local",false],
["review_due","date",false],
        ["published","checkbox",false]] },
    resources: { title: "Resources", key: "resource_slug",
      list: ["resource_slug","title","category","published","review_due"],
      fields: [["resource_slug","text",true],["title","text",true],
["category","text",true],
        ["audience","text",false],["summary","textarea",true],["file_url","url",false],
        ["external_url","url",false],["source_name","text",false],
["source_url","url",false],
        ["source_date","date",false],["reviewed_by","text",false],
["reviewed_at","datetime-local",false],
        ["review_due","date",false],["published","checkbox",false],
["sort_order","number",false]] },
    partners: { title: "Partners", key: "partner_slug",
      list: ["partner_slug","name","partner_type","signed_mou","published","verified","review_due"],
      fields: [["partner_slug","text",true],["name","text",true],
["partner_type","text",true],
        ["state","text",false],["city","text",false],["website_url","url",false],
        ["signed_mou","checkbox",false],["mou_date","date",false],
["verified","checkbox",false],
        ["verified_by","text",false],["verified_at","datetime-local",false],
["review_due","date",false],
        ["published","checkbox",false]] },
    environment_reports: { title: "Environmental reports", key: "id", workflow: true,
      list: ["public_reference","category","location_text","status","created_at"],
      fields: [["status","select",true,["new","reviewing","approved","forwarded","closed","rejected"]]] },
    volunteer_registrations: { title: "Volunteer registrations", key: "id", workflow: true,
      list: ["full_name","email","mobile","city","state","interest","status","created_at"],
      fields: [["status","select",true,["new","reviewing","approved","forwarded","closed","rejected"]]] },
    data_review_log: { title: "Review log", key: "id",
      list: ["created_at","table_name","record_key","action","reason"], fields: [] }
  };

  function showAlert(message) {
    alertBox.textContent = message;
    alertBox.hidden = false;
    setTimeout(function () { alertBox.hidden = true; }, 6000);
  }

  function esc(v) {
    return String(v == null ? "" : v)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#039;");
  }

  function fmt(v) {
    if (v === null || v === undefined || v === "") return "\u2014";
    if (typeof v === "string" && v.length > 70) return v.slice(0, 70) + "\u2026";
    return String(v);
  }

  function toLocal(value) {
    if (!value) return "";
    var d = new Date(value);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  }

  function slugify(v) {
    return v.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  }

  async function init() {
    var session = (await client.auth.getSession()).data.session;
    update(session);
    client.auth.onAuthStateChange(function (_e, s) { update(s); });
  }

  async function update(session) {
    if (!session) {
      app.hidden = true; signedOut.hidden = false;
      $("#loginBtn").hidden = false; $("#logoutBtn").hidden = true;
      userEmail.textContent = "Not signed in";
      return;
    }
    var email = session.user.email;
    userEmail.textContent = email;
    $("#loginBtn").hidden = true; $("#logoutBtn").hidden = false;

    var res = await client.from("admin_users").select("role,active").eq("email", email).eq("active", true).maybeSingle();
    if (res.error || !res.data) {
      app.hidden = true; signedOut.hidden = false;
      signedOut.innerHTML = "<h2>Access denied</h2><p>This email is signed in but is not an approved Prakirti Bharat admin.</p>";
      return;
    }
    app.hidden = false; signedOut.hidden = true;
    loadTable(currentTable);
  }

  $("#loginBtn").addEventListener("click", async function () {
    var email = prompt("Enter your admin email:");
    if (!email) return;
    var res = await client.auth.signInWithOtp({ email: email, options: { emailRedirectTo: location.href } });
    showAlert(res.error ? res.error.message : "Magic link sent. Check your email.");
  });

  $("#logoutBtn").addEventListener("click", function () { client.auth.signOut(); });

  $$(".tab").forEach(function (b) {
    b.addEventListener("click", function () {
      $$(".tab").forEach(function (x) { x.classList.remove("active"); });
      b.classList.add("active");
      currentTable = b.dataset.table;
      formPanel.hidden = true;
      loadTable(currentTable);
    });
  });

  async function loadTable(name) {
    var cfg = TABLES[name];
    sectionTitle.textContent = cfg.title;
    sectionHint.textContent = name === "data_review_log"
      ? "Records automatically unpublished because their review date passed."
      : cfg.workflow ? "Operational workflow: update only the case status. Personal details are read-only."
      : "Published records require a source, a verifier and a review date.";
    newBtn.hidden = name === "data_review_log" || !!cfg.workflow;

    var q = client.from(name).select("*");
    q = name === "data_review_log"
      ? q.order("created_at", { ascending: false }).limit(100)
      : q.order("updated_at", { ascending: false });

    var res = await q;
    if (res.error) { tableWrap.innerHTML = "<p class='muted'>Could not load: " + esc(res.error.message) + "</p>"; return; }
    currentRows = res.data || [];
    renderTable(name, currentRows);
  }
  function renderTable(name, rows) {
    var cfg = TABLES[name];
    if (!rows.length) { tableWrap.innerHTML = "<p class='muted'>No records yet.</p>"; return; }

    var head = cfg.list.map(function (c) { return "<th>" + esc(c) + "</th>"; }).join("");
    var body = rows.map(function (row) {
      var cells = cfg.list.map(function (c) {
        var v = row[c];
        if (typeof v === "boolean") return "<td><span class='badge " + (v ? "ok" : "no") + "'>" + (v ? "Yes" : "No") + "</span></td>";
        return "<td>" + esc(fmt(v)) + "</td>";
      }).join("");
      var actions = name === "data_review_log" ? "" :
        "<td class='actions'><button class='small-btn' data-edit='" + esc(row.id) + "'>Edit</button>" +
        (cfg.workflow ? "" : "<button class='small-btn danger' data-delete='" + esc(row.id) + "'>Delete</button>") + "</td>";
      return "<tr>" + cells + actions + "</tr>";
    }).join("");

    tableWrap.innerHTML = "<table><thead><tr>" + head +
      (name === "data_review_log" ? "" : "<th>Actions</th>") + "</tr></thead><tbody>" + body + "</tbody></table>";

    $$("[data-edit]", tableWrap).forEach(function (b) {
      b.addEventListener("click", function () {
        openForm(currentRows.filter(function (r) { return r.id === b.dataset.edit; })
[0]);
      });
    });
    $$("[data-delete]", tableWrap).forEach(function (b) {
      b.addEventListener("click", function () {
        if (confirm("Delete this record? This cannot be undone.")) remove(b.dataset.delete);
      });
    });
  }

  newBtn.addEventListener("click", function () { openForm(null); });
  $("#closeFormBtn").addEventListener("click", function () { formPanel.hidden = true; });
  function openForm(row) {
    var cfg = TABLES[currentTable];
    formPanel.hidden = false;
    formTitle.textContent = row ? (cfg.workflow ? "Update status" : ("Edit " + cfg.title)) : ("New " + cfg.title);
    recordForm.innerHTML = "";

    cfg.fields.forEach(function (f) {
      var name = f[0], type = f[1], required = f[2], options = f[3];
      var wrap = document.createElement("div");
      wrap.className = type === "textarea" ? "field full" : "field";

      var label = document.createElement("label");
      label.textContent = name;
      label.htmlFor = "f-" + name;

      var input;
      if (type === "textarea") input = document.createElement("textarea");
      else if (type === "select") {
        input = document.createElement("select");
        options.forEach(function (o) {
          var opt = document.createElement("option");
          opt.value = o; opt.textContent = o;
          input.appendChild(opt);
        });
      } else { input = document.createElement("input"); input.type = type; }

      input.id = "f-" + name; input.name = name; input.required = !!required;

      if (row) {
        if (type === "checkbox") input.checked = !!row[name];
        else if (type === "datetime-local") input.value = toLocal(row[name]);
        else input.value = row[name] == null ? "" : row[name];
      }

      wrap.appendChild(label); wrap.appendChild(input);
      recordForm.appendChild(wrap);
    });

    var actions = document.createElement("div");
    actions.className = "form-actions";
    actions.innerHTML = "<button class='btn' type='submit'>Save</button>" +
      "<button class='btn secondary' type='button' id='cancelBtn'>Cancel</button>";
    recordForm.appendChild(actions);

    $("#cancelBtn").addEventListener("click", function () { formPanel.hidden = true; });
    recordForm.onsubmit = function (e) { e.preventDefault(); save(row); };
  }

  function collect() {
    var cfg = TABLES[currentTable];
    var payload = {};
    cfg.fields.forEach(function (f) {
      var name = f[0], type = f[1];
      var elx = recordForm.elements[name];
      if (!elx) return;
      if (type === "checkbox") { payload[name] = elx.checked; return; }
      var value = elx.value;
      if (value === "") { payload[name] = null; return; }
      if (type === "number") { payload[name] = Number(value); return; }
      if (type === "datetime-local") { payload[name] = new Date(value).toISOString(); return; }
      payload[name] = value;
    });
    return payload;
  }

  function validate(payload) {
    if (!payload.published) return null;
    var need = {
      impact_metrics: ["source_name","source_url","source_date","verified","verified_by","verified_at","review_due"],
      projects: ["source_name","source_url","source_date","verified","verified_by","verified_at","review_due"],
      events: ["source_name","source_url","source_date","verified","verified_by","verified_at","review_due"],
      resources: ["reviewed_by","reviewed_at","review_due"],
      partners: ["signed_mou","mou_date","verified","verified_by","verified_at","review_due"]
    }[currentTable] || [];

    for (var i = 0; i < need.length; i++) {
      if (!payload[need[i]]) return "Cannot publish: " + need[i] + " is required.";
    }
    if (currentTable === "projects" && ["approved","not_required"].indexOf(payload.permission_status) === -1) {
      return "Cannot publish: permission_status must be approved or not_required.";
    }
    return null;
  }

  async function save(existing) {
    var payload = collect();
    var problem = validate(payload);
    if (problem) { showAlert(problem); return; }

    var cfg = TABLES[currentTable];
    if (!existing && !payload[cfg.key] && payload.title) payload[cfg.key] = slugify(payload.title);

    var res = existing
      ? await client.from(currentTable).update(payload).eq("id", existing.id)
      : await client.from(currentTable).insert(payload);

    if (res.error) { showAlert(res.error.message); return; }

    await client.from("audit_log").insert({
      actor_email: userEmail.textContent,
      table_name: currentTable,
      record_key: payload[cfg.key] || (existing ? existing[cfg.key] : null),
      action: existing ? "admin_update" : "admin_create",
      payload: payload
    });

    formPanel.hidden = true;
    showAlert("Saved.");
    loadTable(currentTable);
  }

  async function remove(id) {
    var cfg = TABLES[currentTable];
    var row = currentRows.filter(function (r) { return r.id === id; })[0];
    var res = await client.from(currentTable).delete().eq("id", id);
    if (res.error) { showAlert(res.error.message); return; }
    await client.from("audit_log").insert({
      actor_email: userEmail.textContent,
      table_name: currentTable,
      record_key: row ? row[cfg.key] : id,
      action: "admin_delete",
      payload: row || {}
    });

    showAlert("Deleted.");
    loadTable(currentTable);
  }

  init();
})();
