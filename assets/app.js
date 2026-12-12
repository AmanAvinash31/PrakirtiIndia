(function () {
  "use strict";

  var CFG = window.PB || {};
  var C = window.PB_CONTENT || {};
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var lang = "en";
  var db = null;

  if (window.supabase && CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY && !/YOUR_PROJECT/.test(CFG.SUPABASE_URL)) {
    db = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY, {
      auth: { persistSession: false }
    });
  }

  var I18N = {
    en: {
      skip: "Skip to main content",
      bar: "Prakirti Bharat is in public beta. Project and event listings open as each one completes field verification.",
      navAbout: "About", navIssues: "Issues", navAction: "Take Action", navProjects: "Projects", navResources: "Resources", navCta: "Volunteer",
      eyebrowHome: "Environmental action for India",
      h1Home: "Protect the India we grew up in.",
      leadHome: "Prakirti Bharat connects citizens with verified local projects on air, water, waste, forests and climate, so every small action adds up to a cleaner, greener country.",
      ctaAction: "Take Action", ctaIssues: "Understand the issues",
      proofHome: "Independent and non-partisan. Every project is field-verified before it is listed, and every figure we publish carries a named source and date.",
      h2Snapshot: "India's environmental snapshot",
      subSnapshot: "Six challenges that shape daily life across the country. Each links to a fuller explainer with the source and publication date for every figure.",
      h2Ways: "Three ways to act this month",
      subWays: "Everything here works on a phone and takes under five minutes to start.",
      actVol: "Volunteer", actVolText: "Join clean-ups, plantation drives, wetland work and school sessions as verified drives open near you.", actVolCta: "Register your interest →",
      actRep: "Report an issue", actRepText: "Illegal dumping, tree felling, open burning or polluted water. With your consent we forward it to the right authority.", actRepCta: "File a report →",
      actPledge: "Change a habit", actPledgeText: "Take the 30-day pledge: segregate waste, carry a bottle, cut standby power, fix a leaking tap.", actPledgeCta: "Take the pledge →",
      h2Featured: "Verified projects", subFeatured: "Projects appear here only after a field coordinator has checked the site, permissions, partner and budget.", ctaAllProjects: "See the full directory",
      h2Events: "Upcoming drives", subEvents: "Drives are listed after the organising partner confirms date, venue and safety arrangements.",
      nlTitle: "Get the monthly Prakirti letter", nlText: "One email a month: newly verified projects, drive dates, sourced data and one habit to try. No spam, and you can unsubscribe in one click.",
      lblName: "Your name", lblEmail: "Email address", lblState: "State", btnSubscribe: "Subscribe",
      bandTitle: "Start with one Sunday.", bandText: "Register your interest, and we will tell you when a verified drive opens near you.", bandCta: "Register as a volunteer",
      h1Issues: "What India is up against, explained plainly.",
      leadIssues: "Each explainer follows the same structure: why it matters here, what causes it, what it does, and what helps at the level of a household, a neighbourhood, a business and a government. Every figure names its source and year.",
      dataPolicy: "Data policy: we publish a figure only with a named source and publication date.",
      h1Action: "Volunteer, report, pledge.", leadAction: "Pick what fits your week. Everything here works on a phone, and we only ask for the details we actually need.", h2Vol: "Volunteer opportunities",
      comingSoon: "Coming soon", h2Donate: "Donations",
      donateText1: "Donations are not open yet. We are completing our legal registration and tax-exemption approval first, and we will not accept money before that is finished.",
      donateText2: "When giving opens, we will publish the registered entity name, the payment partner, the fund allocation and a quarterly report on where the money went. Until then, the most useful things you can give are your time and your reports.",
      donateCta1: "Volunteer instead", donateCta2: "Tell me when giving opens",
      donateNote: "No payment page, payment button or tax-benefit claim appears anywhere on this site while this notice is shown.",
      h2Register: "Volunteer registration", registerText: "Register once. We will contact you when a verified drive opens in your state, with the date, venue, safety brief and what to bring.",
      lblFullName: "Full name", lblMobile: "Mobile", hintMobile: "10 digits, starting 6 to 9", lblCity: "City or town", lblInterest: "What interests you most",
      consentAge: "I am 16 or older, or I will attend with a parent or guardian.", btnRegister: "Register",
      h2Report: "Report an environmental issue",
      reportText: "We check each report and, with your consent, forward it to the municipal body, state pollution control board or forest department. We do not pass on your name or contact details unless you ask us to.",
      lblCategory: "Category", lblLocation: "Location (address or PIN code)", lblDescribe: "Describe what you saw", hintDesc: "At least 20 characters.", lblPhoto: "Photo (optional, JPG, PNG or WebP, max 5 MB)", lblEmailOptional: "Your email (optional, for a status update)", btnReport: "Submit report",
      h2Pledge: "30-day pledge", pledgeText: "Pick three or more habits. We send one reminder a week for a month, then stop.",
      habitWaste: "Segregate wet and dry waste at home", habitBottle: "Carry a reusable bottle and bag", habitEnergy: "Switch off the geyser and standby power when not needed", habitTransport: "Use public transport or cycle twice a week", habitTap: "Fix one leaking tap", habitSapling: "Plant and care for one native sapling",
      hintPledge: "/3 selected (minimum)", lblEmailReminders: "Email for reminders", btnPledge: "Take the pledge",
      h3Partners: "Schools, colleges and companies", partnersText: "We run eco-club sessions for schools, campus audits for colleges, and structured partnerships with companies. Partnerships are listed publicly only after a signed agreement and a field check.", partnersCta: "How partnerships work →",
      h1Projects: "Verified projects across India.", leadProjects: "A project is listed only after a field coordinator has visited the site, checked permissions and partner credentials, and reviewed the budget.",
      h2ByState: "Projects by state", subByState: "Counts come from published, verified listings only.",
      h1Resources: "Guides, explainers and teaching material.", leadResources: "Every resource is reviewed before publication and carries a review date.", h2Faq: "Frequently asked questions",
      h1About: "A platform for everyday environmental action.", leadAbout: "Mission: make it easy for any person in India to protect the air, water, land and life around them.", aboutCta: "Work with us",
      h2Theory: "Theory of change", subTheory: "Awareness alone does not move the needle. We pair clear information with a nearby, low-friction action and visible results.",
      toc1: "1. Understand", toc1Text: "Plain-language explainers with a named source for every figure.", toc2: "2. Act locally", toc2Text: "Verified drives and projects, filtered by state and city.", toc3: "3. See results", toc3Text: "Monthly updates with photos and spend on every listed project.", toc4: "4. Make it a habit", toc4Text: "Pledges, reminders and school programmes that keep people engaged.",
      h2Governance: "Governance and transparency", governanceText: "Our commitments, in force from day one: we publish a source and date beside every figure; we list a project only after a field check; we name our partners only after a signed agreement.",
      docAnnual: "Annual report", docPending: "Due after first full year", docAudit: "Audited financials", docPending2: "Due after registration", docAllocation: "Fund allocation report", docPending3: "Due when donations open",
      h2Team: "Team", teamText: "We publish names and roles only for people who have agreed to appear publicly.", teamSoon: "Team profiles coming soon", teamSoonText: "If you want to reach a specific function in the meantime, write to us and we will route it internally.", teamSoonCta: "Contact the team →",
      h2Contact: "Contact", h2Partnership: "Partnership process", pp1: "Email a short proposal: what, where, who is involved and what you need.", pp2: "A 30-minute call within one week.", pp3: "Field verification for project partners, including permissions and budget.", pp4: "Signed agreement, public listing and an agreed reporting schedule.", ppNote: "We list a partner publicly only after step four is complete.",
      h1Privacy: "Privacy policy", h1Terms: "Terms of use", h1Safety: "Volunteer safety terms", h1Data: "Data access and deletion", leadData: "You can ask for a copy of your data, have it corrected, or have it deleted. There is no charge and you do not need to give a reason.",
      h1404: "Page not found", lead404: "The page you were looking for does not exist or has moved.", cta404: "Back to home",
      ftExplore: "Explore", ftInvolved: "Get involved", ftPolicies: "Policies", ftPartners: "Partnerships", ftPrivacy: "Privacy policy", ftTerms: "Terms of use", ftSafety: "Volunteer safety", ftData: "Data requests",
      footerAbout: "An independent, non-partisan platform for environmental action across India. We publish a source and date beside every figure, and we do not accept donations until our registration is complete.",
      footerEmergency: "Official helplines", footerNoCookies: "No advertising cookies · No third-party trackers · Donations closed",
      soonProjects: "The verified project directory opens as each project completes its field check. Register as a volunteer and we will tell you when one opens in your state.",
      soonEvents: "No verified drives are open right now. Register your interest and we will contact you when one opens near you.",
      soonResources: "Reviewed guides are being prepared and will appear here as each one clears review.",
      soonVolunteer: "No drives are open for these filters yet. Register your interest below and we will contact you when one opens.",
      sending: "Sending…", errGeneric: "Something went wrong. Please try again in a moment.", errOffline: "This form is not connected yet.",
      okNewsletter: "Thank you. You are subscribed.", okVolunteer: "Registered. We will contact you when a verified drive opens in your state.", okPledge: "Pledge saved. Your first reminder arrives next Monday.", okReport: "Report received. Your reference is ",
      errPledgeMin: "Please choose at least three habits.", errPhotoSize: "The photo must be under 5 MB.", errPhotoType: "The photo must be JPG, PNG or WebP.",
      sourceLabel: "Source: ", whyLabel: "Why it matters: ", causesLabel: "Causes: ", effectsLabel: "Effects: ", solutionsLabel: "What helps: ", readMore: "Read the explainer →"
    },
    hi: {
      skip:"मुख्य सामग्री पर जाएँ",bar:"प्रकृति भारत सार्वजनिक बीटा में है। परियोजनाएँ और कार्यक्रम सत्यापन पूरा होने पर सूचीबद्ध किए जाते हैं।",
      navAbout:"हमारे बारे में",navIssues:"पर्यावरणीय मुद्दे",navAction:"भाग लें",navProjects:"परियोजनाएँ",navResources:"संसाधन",navCta:"स्वयंसेवक बनें",
      eyebrowHome:"भारत के लिए पर्यावरणीय कार्रवाई",h1Home:"उस भारत की रक्षा करें जिसमें हम बड़े हुए।",
      leadHome:"प्रकृति भारत नागरिकों को वायु, जल, कचरे, जंगलों और जलवायु से जुड़ी सत्यापित स्थानीय परियोजनाओं से जोड़ता है।",
      ctaAction:"अभी भाग लें",ctaIssues:"मुद्दों को समझें",proofHome:"स्वतंत्र और गैर-पक्षपाती मंच। प्रकाशित आँकड़ों के साथ स्रोत और तारीख दी जाती है।",
      h2Snapshot:"भारत की पर्यावरणीय स्थिति",subSnapshot:"देश के दैनिक जीवन को प्रभावित करने वाली छह चुनौतियाँ।",
      h2Ways:"इस महीने कार्रवाई के तीन तरीके",subWays:"मोबाइल पर आसानी से शुरू करें।",
      actVol:"स्वयंसेवा करें",actVolText:"सफाई, वृक्षारोपण, आर्द्रभूमि और स्कूल कार्यक्रमों से जुड़ें।",actVolCta:"रुचि दर्ज करें →",
      actRep:"समस्या की रिपोर्ट करें",actRepText:"अवैध कचरा, पेड़ों की कटाई, खुले में कचरा जलाना या प्रदूषित पानी रिपोर्ट करें।",actRepCta:"रिपोर्ट दर्ज करें →",
      actPledge:"एक आदत बदलें",actPledgeText:"30 दिन का संकल्प लें: कचरा अलग करें, पानी बचाएँ और ऊर्जा का समझदारी से उपयोग करें।",actPledgeCta:"संकल्प लें →",
      h2Featured:"सत्यापित परियोजनाएँ",subFeatured:"मैदानी जाँच, अनुमति, साझेदार और बजट की समीक्षा के बाद ही परियोजनाएँ प्रकाशित होती हैं।",
      ctaAllProjects:"सभी परियोजनाएँ देखें",h2Events:"आगामी अभियान",subEvents:"कार्यक्रम की तारीख, स्थान और सुरक्षा व्यवस्था की पुष्टि के बाद ही सूचीबद्ध किए जाते हैं।",
      nlTitle:"मासिक प्रकृति पत्र पाएँ",nlText:"हर महीने सत्यापित परियोजनाओं, अभियानों और पर्यावरणीय जानकारी का एक ईमेल।",
      lblName:"आपका नाम",lblEmail:"ईमेल पता",lblState:"राज्य",btnSubscribe:"सदस्यता लें",
      bandTitle:"इस रविवार से शुरुआत करें।",bandText:"अपनी रुचि दर्ज करें। आपके राज्य में सत्यापित अभियान खुलने पर हम बताएँगे।",bandCta:"स्वयंसेवक बनें",
      h1Issues:"भारत की पर्यावरणीय चुनौतियों को सरल भाषा में समझें।",dataPolicy:"डेटा नीति: हर प्रकाशित आँकड़े के साथ स्रोत और प्रकाशन तिथि दी जाती है।",
      h1Action:"स्वयंसेवा करें, रिपोर्ट करें, संकल्प लें।",leadAction:"अपने सप्ताह के अनुसार कार्रवाई चुनें।",h2Vol:"स्वयंसेवा के अवसर",
      h2Donate:"दान",donateText1:"दान अभी उपलब्ध नहीं हैं। कानूनी पंजीकरण और कर छूट की स्वीकृति पूरी होने तक हम धन स्वीकार नहीं करेंगे।",
      h2Register:"स्वयंसेवक पंजीकरण",registerText:"एक बार पंजीकरण करें। आपके राज्य में सत्यापित अभियान खुलने पर हम संपर्क करेंगे।",
      lblFullName:"पूरा नाम",lblMobile:"मोबाइल",hintMobile:"6 से 9 से शुरू होने वाले 10 अंक",lblCity:"शहर या कस्बा",lblInterest:"आपकी रुचि",
      btnRegister:"पंजीकरण करें",h2Report:"पर्यावरणीय समस्या की रिपोर्ट करें",reportText:"आपकी सहमति से हम रिपोर्ट संबंधित स्थानीय निकाय या विभाग को भेज सकते हैं।",
      lblCategory:"श्रेणी",lblLocation:"स्थान (पता या पिन कोड)",lblDescribe:"आपने क्या देखा, बताएँ",hintDesc:"कम से कम 20 अक्षर।",
      lblPhoto:"फोटो (वैकल्पिक, JPG/PNG/WebP, अधिकतम 5 MB)",lblEmailOptional:"ईमेल (वैकल्पिक)",btnReport:"रिपोर्ट भेजें",
      h2Pledge:"30 दिन का संकल्प",pledgeText:"तीन या अधिक आदतें चुनें।",btnPledge:"संकल्प लें",
      h1Projects:"भारत भर में सत्यापित परियोजनाएँ।",leadProjects:"मैदानी जाँच, अनुमति और साझेदार की पुष्टि के बाद ही परियोजना सूचीबद्ध होती है।",
      h2ByState:"राज्य के अनुसार परियोजनाएँ",subByState:"गिनती केवल प्रकाशित और सत्यापित परियोजनाओं से है।",
      h1Resources:"मार्गदर्शिकाएँ, व्याख्याएँ और शिक्षण सामग्री।",h2Faq:"अक्सर पूछे जाने वाले प्रश्न",
      h1About:"रोज़मर्रा की पर्यावरणीय कार्रवाई का मंच।",aboutCta:"हमारे साथ काम करें",
      h2Theory:"परिवर्तन का तरीका",h2Governance:"प्रशासन और पारदर्शिता",
      h1Privacy:"गोपनीयता नीति",h1Terms:"उपयोग की शर्तें",h1Safety:"स्वयंसेवक सुरक्षा शर्तें",h1Data:"डेटा पहुँच और हटाना",
      h1404:"पृष्ठ नहीं मिला",cta404:"मुखपृष्ठ पर जाएँ",ftExplore:"जानें",ftInvolved:"जुड़ें",ftPolicies:"नीतियाँ",
      soonProjects:"सत्यापित परियोजनाएँ मैदानी जाँच पूरी होने पर यहाँ दिखाई देंगी।",soonEvents:"अभी कोई सत्यापित अभियान उपलब्ध नहीं है।",
      soonResources:"समीक्षा पूरी होने पर मार्गदर्शिकाएँ यहाँ उपलब्ध होंगी।",soonVolunteer:"इन फ़िल्टरों के लिए अभी कोई अभियान उपलब्ध नहीं है।",
      sending:"भेजा जा रहा है…",errGeneric:"कुछ गलत हुआ। कृपया थोड़ी देर बाद पुनः प्रयास करें।",errOffline:"यह फ़ॉर्म अभी कनेक्ट नहीं है।",
      okNewsletter:"धन्यवाद। आपकी सदस्यता दर्ज हो गई है।",okVolunteer:"पंजीकरण हो गया। सत्यापित अभियान खुलने पर संपर्क करेंगे।",
      okPledge:"आपका संकल्प दर्ज हो गया।",okReport:"रिपोर्ट प्राप्त हुई। आपका संदर्भ नंबर है ",
      errPledgeMin:"कृपया कम से कम तीन आदतें चुनें।",errPhotoSize:"फोटो 5 MB से कम होनी चाहिए।",errPhotoType:"फोटो JPG, PNG या WebP होनी चाहिए।",
      sourceLabel:"स्रोत: ",whyLabel:"यह क्यों महत्वपूर्ण है: ",causesLabel:"कारण: ",effectsLabel:"प्रभाव: ",solutionsLabel:"क्या मदद करता है: ",readMore:"विस्तार से पढ़ें →"
    }
  };

  function t(key) {
    return (I18N[lang] && I18N[lang][key]) || (I18N.en && I18N.en[key]) || key;
  }

  function el(tag, attrs) {
    var node = document.createElement(tag);
    attrs = attrs || {};
    Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v == null || v === false) return;
      if (k === "class") node.className = v;
      else if (k === "text") node.textContent = v;
      else if (k.indexOf("on") === 0 && typeof v === "function") node.addEventListener(k.slice(2), v);
      else node.setAttribute(k, v === true ? "" : v);
    });
    for (var i = 2; i < arguments.length; i++) {
      var child = arguments[i];
      if (child == null) continue;
      if (Array.isArray(child)) child.forEach(function (c) { if (c != null) node.append(c.nodeType ? c : document.createTextNode(String(c))); });
      else node.append(child.nodeType ? child : document.createTextNode(String(child)));
    }
    return node;
  }
  function svgIcon(path) {
    var ns = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    var p = document.createElementNS(ns, "path");
    p.setAttribute("d", path);
    svg.append(p);
    return svg;
  }

  function normalise(path) {
    // GitHub Pages project sites include the repository name in the URL.
    // Strip it before matching the site's internal route table.
    if (location.hostname.endsWith("github.io") && path.indexOf("/PrakirtiIndia/") === 0) {
      path = path.slice("/PrakirtiIndia".length) || "/";
    } else if (location.hostname.endsWith("github.io") && path === "/PrakirtiIndia") {
      path = "/";
    }
    path = path.replace(/\/index\.html$/, "/");
    if (path.length > 1) path = path.replace(/\/+$/, "/");
    if (!/\/$/.test(path) && path !== "/404") path += "/";
    return path;
  }

  var pages = $$(".page");
  var routes = {};
  pages.forEach(function (p) { routes[p.getAttribute("data-route")] = p; });

  function render(path, hash, push) {
    path = normalise(path);
    var page = routes[path] || routes["/404"];
    pages.forEach(function (p) { p.classList.toggle("on", p === page); });

    document.title = page.getAttribute("data-title") || "Prakirti Bharat";
    var meta = $('meta[name="description"]');
    if (meta) meta.setAttribute("content", page.getAttribute("data-desc") || "");
    var canonical = $('link[rel="canonical"]');
    if (canonical) canonical.setAttribute("href", (CFG.SITE_ORIGIN || location.origin) + (page === routes["/404"] ? "/404" : path));

    $$('a[data-link]').forEach(function (a) {
      if (!a.closest(".links")) return;
      var href = normalise(new URL(a.getAttribute("href"), location.origin).pathname);
      if (href === path) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    if (push) history.pushState({}, "", path + (hash || ""));
    closeMenu();

    if (hash) {
      requestAnimationFrame(function () { scrollToId(hash.slice(1)); });
    } else if (push) {
      window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
    }

    var main = $("#main");
    if (main) main.focus({ preventScroll: true });
  }

  function scrollToId(id) {
    var target = document.getElementById(id);
    if (!target) return;
    var y = target.getBoundingClientRect().top + window.scrollY - 84;
    window.scrollTo({ top: y, behavior: reduced ? "auto" : "smooth" });
    target.setAttribute("tabindex", "-1");
    target.focus({ preventScroll: true });
  }

  document.addEventListener("click", function (e) {
    var a = e.target.closest("a[data-link]");
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    var u = new URL(a.href, location.origin);
    if (u.origin !== location.origin) return;
    e.preventDefault();
    render(u.pathname, u.hash, true);
  });

  window.addEventListener("popstate", function () { render(location.pathname, location.hash, false); });

  var burger = $("#burger");
  var mob = $("#mobileNav");

  function closeMenu() {
    if (!mob) return;
    mob.hidden = true;
    if (burger) {
      burger.setAttribute("aria-expanded", "false");
      burger.setAttribute("aria-label", "Open menu");
    }
  }

  if (burger) {
    burger.addEventListener("click", function () {
      var open = mob.hidden;
      mob.hidden = !open;
      burger.setAttribute("aria-expanded", String(open));
      burger.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    });
  }

  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeMenu(); });

  function applyText() {
    $$("[data-i18n]").forEach(function (node) {
      if (node.querySelector("a")) return;
      var key = node.getAttribute("data-i18n");
      var value = t(key);
      if (value) node.textContent = value;
    });
  }

  var langToggle = $("#langToggle");
  if (langToggle) {
    try { lang = localStorage.getItem("pb:lang") === "hi" ? "hi" : "en"; } catch (e) {}
    document.documentElement.lang = lang;
    langToggle.textContent = lang === "en" ? "हिन्दी" : "English";
    langToggle.setAttribute("aria-label", lang === "en" ? "हिन्दी में बदलें" : "Switch to English");
    langToggle.addEventListener("click", function () {
      lang = lang === "en" ? "hi" : "en";
      document.documentElement.lang = lang;
      try { localStorage.setItem("pb:lang", lang); } catch (e) {}
      langToggle.textContent = lang === "en" ? "हिन्दी" : "English";
      langToggle.setAttribute("aria-label", lang === "en" ? "हिन्दी में बदलें" : "Switch to English");
      applyText();
    });
  }

  function fillConfigContent() {
    var email = CFG.CONTACT_EMAIL || "hello@prakirtibharat.org";
    var legalStatus = $("#legalStatus");
    if (legalStatus) {
      if (CFG.LEGAL_ENTITY_NAME) {
        legalStatus.textContent = "Registered as " + CFG.LEGAL_ENTITY_NAME +
          (CFG.LEGAL_REGISTRATION_NUMBER ? " (" + CFG.LEGAL_REGISTRATION_NUMBER + ")" : "") + ".";
      } else {
        legalStatus.textContent = "Legal registration is in progress. We will publish the registered entity name and number here as soon as it is confirmed, and we do not claim a status we do not yet hold.";
      }
    }

    var contactBlock = $("#contactBlock");
    if (contactBlock) {
      contactBlock.textContent = "";
      contactBlock.append(
        el("span", { text: "Prakirti Bharat" }), el("br"),
        el("span", { text: CFG.LEGAL_ADDRESS || "Postal address will be published after registration." }), el("br"),
        el("a", { href: "mailto:" + email, text: email }), el("br"),
        el("span", { text: "We reply Monday to Saturday, 10 am to 6 pm IST." })
      );
    }

    var contactLink = $("#contactLink");
    if (contactLink) contactLink.setAttribute("href", "mailto:" + email);

    var dataContact = $("#dataContact");
    if (dataContact) {
      dataContact.textContent = "";
      dataContact.append(
        el("span", { text: "Send your request to " }),
        el("a", { href: "mailto:" + email + "?subject=Data%20request", text: email }),
        el("span", { text: "." })
      );
    }

    var dates = C.policyDates || {};
    var pu = $("#privacyUpdated"); if (pu) pu.textContent = "Last updated " + (dates.privacy || "") + ".";
    var tu = $("#termsUpdated"); if (tu) tu.textContent = "Last updated " + (dates.terms || "") + ".";
    var su = $("#safetyUpdated"); if (su) su.textContent = "Last updated " + (dates.safety || "") + ".";

    var copyLine = $("#copyLine");
    if (copyLine) copyLine.textContent = "© " + new Date().getFullYear() + " Prakirti Bharat";

    var emergencyList = $("#emergencyList");
    if (emergencyList) {
      emergencyList.textContent = "";
      (C.emergency || []).forEach(function (item) {
        var numeric = /^[+\d][\d -]*$/.test(item.number);
        emergencyList.append(el("li", {},
          item.label + ": ",
          numeric ? el("a", { href: "tel:" + item.number.replace(/[^\d+]/g, ""), text: item.number }) : el("span", { text: item.number })
        ));
      });
    }
  }

  function populateStates() {
    $$("[data-states]").forEach(function (select) {
      var first = select.firstElementChild;
      select.textContent = "";
      if (first) select.append(first);
      (C.states || []).forEach(function (state) {
        select.append(el("option", { value: state, text: state }));
      });
    });
  }

  function renderEditorial() {
    var cards = $("#issueCards");
    if (cards) {
      cards.textContent = "";
      (C.issues || []).slice(0, 6).forEach(function (issue) {
        cards.append(el("article", { class: "card" },
          el("div", { class: "ic" }, svgIcon(issue.icon)),
          el("h3", { text: issue.title }),
          el("p", { text: issue.summary }),
          el("a", { class: "lk", href: "/issues/#" + issue.id, "data-link": "", text: t("readMore") })
        ));
      });
    }

    var acc = $("#issueAccordions");
    if (acc) {
      acc.textContent = "";
      (C.issues || []).forEach(function (issue, index) {
        var panelId = "issue-panel-" + issue.id;
        var btn = el("button", { type: "button", id: issue.id, "aria-expanded": index === 0 ? "true" : "false", "aria-controls": panelId, text: issue.title });
        var panel = el("div", { id: panelId, role: "region", "aria-labelledby": issue.id },
          el("p", {}, el("b", { text: t("whyLabel") }), issue.why),
          el("p", {}, el("b", { text: t("causesLabel") }), issue.causes),
          el("p", {}, el("b", { text: t("effectsLabel") }), issue.effects),
          el("p", {}, el("b", { text: t("solutionsLabel") }), issue.solutions),
          el("span", { class: "src", text: t("sourceLabel") + issue.source })
        );
        if (index !== 0) panel.hidden = true;
        btn.addEventListener("click", function () {
          var open = btn.getAttribute("aria-expanded") === "true";
          btn.setAttribute("aria-expanded", String(!open));
          panel.hidden = open;
        });
        acc.append(el("div", { class: "acc" }, btn, panel));
      });
    }

    var faq = $("#faqAccordions");
    if (faq) {
      faq.textContent = "";
      (C.faq || []).forEach(function (item, index) {
        var id = "faq-" + index;
        var btn = el("button", { type: "button", "aria-expanded": "false", "aria-controls": id, text: item.q });
        var panel = el("div", { id: id }, el("p", { text: item.a }));
        panel.hidden = true;
        btn.addEventListener("click", function () {
          var open = btn.getAttribute("aria-expanded") === "true";
          btn.setAttribute("aria-expanded", String(!open));
          panel.hidden = open;
        });
        faq.append(el("div", { class: "acc" }, btn, panel));
      });
    }
  }

  function emptyNote(message) {
    return el("div", { class: "card soft" }, el("p", { text: message }));
  }

  function fmtDate(iso) {
    var d = new Date(iso);
    return {
      day: String(d.getDate()).padStart(2, "0"),
      mon: d.toLocaleString("en-IN", { month: "short" }).toUpperCase(),
      time: d.toLocaleString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true }),
      full: d.toLocaleDateString("en-IN")
    };
  }

  function projectCard(p) {
    var card = el("article", { class: "card pcard" });
    if (p.image_url) {
      card.append(el("img", { src: p.image_url, alt: p.title + ", " + p.state, loading: "lazy", width: "800", height: "533" }));
    }
    var pct = Math.max(0, Math.min(100, Number(p.progress_percent) || 0));
    card.append(el("div", { class: "in" },
      el("span", { class: "pill gr", text: p.issue }),
      el("span", { class: "pill", text: p.state + (p.city ? " · " + p.city : "") }),
      el("h3", { text: p.title }),
      el("p", { text: p.summary }),
      el("div", { class: "prog", role: "progressbar", "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": String(pct) }, el("i", { style: "width:" + pct + "%" })),
      el("span", { class: "small", text: p.source_name ? (t("sourceLabel") + p.source_name) : "" }),
      el("button", { class: "project-detail-trigger", type: "button", text: "Explore project →", onclick: function () { openProjectDetail(p); } })
    ));
    return card;
  }

  function openProjectDetail(project) {
    var dialog = $("#projectDetailDialog");
    if (!dialog) {
      dialog = el("dialog", { id: "projectDetailDialog", class: "project-dialog", "aria-labelledby": "projectDialogTitle" });
      document.body.append(dialog);
      dialog.addEventListener("click", function (event) {
        if (event.target === dialog) dialog.close();
      });
    }
    dialog.textContent = "";
    var head = el("div", { class: "dialog-head" },
      el("button", { class: "dialog-close", type: "button", "aria-label": "Close project details", text: "×", onclick: function () { dialog.close(); } }),
      el("span", { class: "pill gr", text: project.issue || "Environment" }),
      el("h2", { id: "projectDialogTitle", text: project.title }),
      el("p", { text: [project.city, project.state].filter(Boolean).join(", ") })
    );
    var body = el("div", { class: "dialog-body" },
      el("p", { text: project.description || project.summary || "Project description will be added after editorial review." }),
      project.partner_name ? el("p", {}, el("b", { text: "Implementing partner: " }), project.partner_name) : null,
      project.budget_total != null ? el("p", {}, el("b", { text: "Published project budget: " }), "₹" + Number(project.budget_total).toLocaleString("en-IN")) : null,
      project.amount_raised != null ? el("p", {}, el("b", { text: "Reported funds raised: " }), "₹" + Number(project.amount_raised).toLocaleString("en-IN")) : null,
      el("p", {}, el("b", { text: "Progress: " }), String(Math.max(0, Math.min(100, Number(project.progress_percent) || 0))) + "%"),
      project.volunteer_needed != null ? el("p", {}, el("b", { text: "Volunteer opportunities: " }), String(project.volunteer_needed)) : null,
      project.source_name ? el("p", { class: "impact-note" }, "Verification source: " + project.source_name + (project.source_date ? " · " + project.source_date : "")) : null,
      project.source_url ? el("a", { class: "lk", href: project.source_url, target: "_blank", rel: "noopener noreferrer", text: "View verification source ↗" }) : null,
      el("p", { class: "impact-note", text: "Project information is shown from the published, verified directory. Contact the listed organiser before travelling to a site." })
    );
    dialog.append(head, body);
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
  }

  function renderProjectList(container, projects, emptyMessage, limit) {
    if (!container) return;
    container.textContent = "";
    var list = limit ? projects.slice(0, limit) : projects;
    if (!list.length) { container.append(emptyNote(emptyMessage)); return; }
    list.forEach(function (p) { container.append(projectCard(p)); });
  }

  function renderStateCounts(projects) {
    var wrap = $("#stateCountsWrap");
    var box = $("#stateCounts");
    var quick = $("#stateQuickFilters");
    var headline = $("#projectCountHeadline");
    if (headline) headline.textContent = String(projects.length) + (projects.length === 1 ? " project" : " projects");
    var counts = {};
    projects.forEach(function (p) { counts[p.state] = (counts[p.state] || 0) + 1; });
    if (box) {
      box.textContent = "";
      Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; }).forEach(function (state) {
        var button = el("button", { class: "st", type: "button", "aria-pressed": projState && projState.value === state ? "true" : "false",
          onclick: function () { if (projState) { projState.value = state; reloadProjects(); } } },
          el("b", { text: String(counts[state]) }), state);
        box.append(button);
      });
      if (wrap) wrap.hidden = !Object.keys(counts).length;
    }
    if (quick) {
      quick.textContent = "";
      Object.keys(counts).sort(function (a,b) { return counts[b]-counts[a]; }).slice(0,8).forEach(function (state) {
        quick.append(el("button", { type:"button", class:"state-chip" + (projState && projState.value === state ? " active" : ""),
          "aria-pressed": projState && projState.value === state ? "true" : "false",
          onclick:function(){ if(projState){projState.value=state;reloadProjects();} } }, state + " · " + counts[state]));
      });
      if (projState && projState.value) {
        quick.append(el("button", { type:"button", class:"state-chip", text:"Clear filter", onclick:function(){projState.value="";reloadProjects();} }));
      }
    }
  }

  function renderEvents(container, events, emptyMessage) {
    if (!container) return;
    container.textContent = "";
    if (!events.length) { container.append(emptyNote(emptyMessage)); return; }
    events.forEach(function (ev) {
      var d = fmtDate(ev.starts_at);
      container.append(el("div", { class: "ev" },
        el("div", { class: "date", "aria-label": d.full }, el("b", { text: d.day }), el("span", { text: d.mon })),
        el("div", {},
          el("h3", { text: ev.title }),
          el("p", { text: (ev.venue || ev.city || ev.state) + ", " + d.time + (ev.spots_available != null ? " · " + ev.spots_available + " spots" : "") })
        )
      ));
    });
  }

  function renderResources(container, resources) {
    if (!container) return;
    container.textContent = "";
    if (!resources.length) { container.append(emptyNote(t("soonResources"))); return; }
    resources.forEach(function (r) {
      var link = r.file_url || r.external_url;
      container.append(el("article", { class: "card" },
        el("span", { class: "pill gr", text: r.category }),
        el("h3", { text: r.title }),
        el("p", { text: r.summary }),
        link ? el("a", { class: "lk", href: link, rel: "noopener", target: "_blank", text: t("readMore") }) : el("span", { class: "small", text: t("comingSoon") })
      ));
    });
  }

  function renderImpact(metrics) {
    var strip = $("#impactStrip");
    var grid = $("#impactGrid");
    if (!strip || !grid) return;
    if (!CFG.SHOW_IMPACT_STRIP || !metrics.length) { strip.hidden = true; return; }
    grid.textContent = "";
    metrics.forEach(function (m) {
      var meta = [m.source_name, m.source_date ? "Updated " + new Date(m.source_date).toLocaleDateString() : ""].filter(Boolean).join(" · ");
      var item = el("div", {}, el("b", { text: m.display_value }), el("span", { text: m.label }));
      if (meta) item.append(el("small", { class: "impact-note", text: meta }));
      if (m.source_url) item.append(el("a", { class: "impact-note", href: m.source_url, target: "_blank", rel: "noopener noreferrer", text: "Source ↗" }));
      grid.append(item);
    });
    strip.hidden = false;
  }

  async function selectView(view, builder) {
    if (!db) return [];
    try {
      var q = builder(db.from(view).select("*"));
      var res = await q;
      if (res.error) return [];
      return res.data || [];
    } catch (err) {
      return [];
    }
  }
  var liveEvents = [];

  function filterVolunteerEvents(events) {
    var stateSel = $("#volState");
    var issueSel = $("#volIssue");
    var state = stateSel ? stateSel.value : "";
    var issue = issueSel ? issueSel.value : "";
    return events.filter(function (ev) {
      return (!state || ev.state === state) && (!issue || ev.issue === issue);
    });
  }

  // V7 Environmental Intelligence: every displayed figure comes from the public verified views.
  var intelProjects = [];
  var intelMetrics = [];
  function intelNode(tag, cls, value) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (value !== undefined) n.textContent = value;
    return n;
  }
  function renderIntel() {
    var kpis = $("#intelKpis");
    if (!kpis) return;
    kpis.replaceChildren();
    var states = Array.from(new Set(intelProjects.map(function (p) { return p.state; }).filter(Boolean))).sort();
    var issues = Array.from(new Set(intelProjects.map(function (p) { return p.issue; }).filter(Boolean))).sort();
    [
      ["Published projects", String(intelProjects.length), "Verified and currently published"],
      ["States represented", String(states.length), "With at least one published project"],
      ["Focus areas", String(issues.length), "Environmental categories represented"]
    ].forEach(function (item) {
      var card = intelNode("article", ""); card.append(intelNode("span", "", item[0]), intelNode("strong", "", item[1]), intelNode("small", "", item[2])); kpis.append(card);
    });
    var focus = $("#intelFocus");
    if (focus) {
      focus.replaceChildren();
      if (!intelProjects.length) focus.append(intelNode("p", "intel-empty", "No published project data is available yet."));
      else issues.forEach(function (issue) {
        var count = intelProjects.filter(function (p) { return p.issue === issue; }).length;
        var row = intelNode("div", "intel-bar-row");
        var top = intelNode("div", "intel-bar-top"); top.append(intelNode("span", "", issue), intelNode("strong", "", count + " · " + Math.round(count / intelProjects.length * 100) + "%"));
        var track = intelNode("div", "intel-track"); var fill = intelNode("span", "intel-fill"); fill.style.width = (count / intelProjects.length * 100) + "%"; track.append(fill); row.append(top, track); focus.append(row);
      });
    }
    var stateSel = $("#intelState");
    var selected = stateSel ? stateSel.value : "";
    var selectedProjects = selected ? intelProjects.filter(function (p) { return p.state === selected; }) : intelProjects;
    var result = $("#intelStateResult");
    if (result) {
      result.replaceChildren();
      result.append(intelNode("strong", "", selected || "All India"));
      result.append(intelNode("span", "", selectedProjects.length ? selectedProjects.length + " published, verified project" + (selectedProjects.length === 1 ? "" : "s") : "No currently published verified projects in this selection."));
      if (selectedProjects.length) {
        var cats = Array.from(new Set(selectedProjects.map(function (p) { return p.issue; }).filter(Boolean))).sort();
        result.append(intelNode("small", "", "Focus: " + (cats.join(" · ") || "Not specified")));
      }
    }
    var metricBox = $("#intelMetrics");
    if (metricBox) {
      metricBox.replaceChildren();
      var usable = intelMetrics.filter(function (m) { return m.display_value && m.display_value !== "Coming soon" && m.source_name && m.source_date; });
      if (!usable.length) metricBox.append(intelNode("p", "intel-empty", "No verified impact metrics are currently published."));
      else usable.forEach(function (m) {
        var row = intelNode("div", "intel-metric"); row.append(intelNode("strong", "", m.display_value), intelNode("span", "", m.label));
        var source = intelNode("small", "", "Source: " + m.source_name + " · " + m.source_date);
        if (m.source_url) { var link = intelNode("a", "", "View source"); link.href = m.source_url; link.target = "_blank"; link.rel = "noopener noreferrer"; source.append(" · ", link); }
        row.append(source); metricBox.append(row);
      });
    }
    var updated = $("#intelUpdated");
    if (updated) updated.textContent = intelProjects.length ? "Register refreshed " + new Date().toLocaleDateString() : "No published project records available";
  }
  async function loadIntelData() {
    if (!$("#intelKpis")) return;
    var results = await Promise.all([
      selectView("public_projects", function (q) { return q.order("updated_at", { ascending: false }); }),
      selectView("public_impact_metrics", function (q) { return q.order("sort_order", { ascending: true }); })
    ]);
    intelProjects = results[0] || []; intelMetrics = results[1] || [];
    renderIntel();
  }
  var intelStateSelect = $("#intelState");
  if (intelStateSelect) intelStateSelect.addEventListener("change", renderIntel);

  async function loadLiveData() {
    var metrics = await selectView("public_impact_metrics", function (q) { return q.order("sort_order", { ascending: true }); });
    renderImpact(metrics);

    var projects = await selectView("public_projects", function (q) { return q.order("updated_at", { ascending: false }); });
    renderProjectList($("#featuredProjects"), projects, t("soonProjects"), 3);
    renderProjectList($("#projectList"), projects, t("soonProjects"));
    renderStateCounts(projects);
    var freshness = $("#projectDataFreshness");
    if (freshness && projects.length) {
      var latest = projects.map(function (x) { return x.updated_at; }).filter(Boolean).sort().pop();
      freshness.textContent = latest ? "Latest verified listing update: " + new Date(latest).toLocaleDateString() : "Verified listings only.";
    }

    liveEvents = await selectView("public_events", function (q) { return q.order("starts_at", { ascending: true }); });
    renderEvents($("#eventList"), liveEvents.slice(0, 4), t("soonEvents"));
    renderEvents($("#volunteerList"), filterVolunteerEvents(liveEvents), t("soonVolunteer"));

    var resources = await selectView("public_resources", function (q) { return q.order("sort_order", { ascending: true }); });
    renderResources($("#resourceList"), resources);
  }

  var volState = $("#volState");
  var volIssue = $("#volIssue");
  if (volState) volState.addEventListener("change", function () { renderEvents($("#volunteerList"), filterVolunteerEvents(liveEvents), t("soonVolunteer")); });
  if (volIssue) volIssue.addEventListener("change", function () { renderEvents($("#volunteerList"), filterVolunteerEvents(liveEvents), t("soonVolunteer")); });

  var projState = $("#projState");
  var projCat = $("#projCategory");
  // V3: support state deep-links from the homepage state explorer.
  if (projState) {
    try {
      var requestedState = new URLSearchParams(window.location.search).get("state");
      if (requestedState) {
        var stateOption = Array.prototype.find.call(projState.options, function (o) {
          return o.value.toLowerCase() === requestedState.toLowerCase() || o.textContent.trim().toLowerCase() === requestedState.toLowerCase();
        });
        if (stateOption) projState.value = stateOption.value;
      }
    } catch (_) { /* Ignore malformed or unsupported query strings. */ }
  }

  async function reloadProjects() {
    if (!db) return;
    var builder = function (q) {
      q = q.order("updated_at", { ascending: false });
      if (projState && projState.value) q = q.eq("state", projState.value);
      if (projCat && projCat.value) q = q.eq("issue", projCat.value);
      return q;
    };
    var projects = await selectView("public_projects", builder);
    renderProjectList($("#projectList"), projects, t("soonProjects"));
    renderStateCounts(projects);
  }

  if (projState) projState.addEventListener("change", reloadProjects);
  if (projCat) projCat.addEventListener("change", reloadProjects);

  function turnstileToken(form) {
    var input = form.querySelector('[name="cf-turnstile-response"]');
    return input ? input.value : "";
  }

  function setBusy(form, busy) {
    $$("button, input, select, textarea", form).forEach(function (c) { c.disabled = busy; });
  }

  function showMessage(id, text, isError) {
    var node = document.getElementById(id);
    if (!node) return;
    node.textContent = text;
    node.classList.add("show");
    node.classList.toggle("err", !!isError);
  }

  async function callFunction(name, payload) {
    if (!CFG.FUNCTIONS_BASE || /YOUR_PROJECT/.test(CFG.FUNCTIONS_BASE)) throw new Error("offline");
    var res = await fetch(CFG.FUNCTIONS_BASE + "/" + name, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "apikey": CFG.SUPABASE_ANON_KEY,
        "Authorization": "Bearer " + CFG.SUPABASE_ANON_KEY
      },
      body: JSON.stringify(payload)
    });
    var data = await res.json().catch(function () { return {}; });
    if (!res.ok) {
      var e = new Error(data.error || "request_failed");
      e.status = res.status;
      throw e;
    }
    return data;
  }

  async function handleSubmit(form, msgId, action, successText) {
    if (!form.checkValidity()) { form.reportValidity(); return; }
    setBusy(form, true);
    showMessage(msgId, t("sending"));
    try {
      var result = await action();
      showMessage(msgId, typeof successText === "function" ? successText(result) : successText);
      form.reset();
      var count = form.querySelector("#pledgeCount");
      if (count) count.textContent = "0";
    } catch (err) {
      showMessage(msgId, err.message === "offline" ? t("errOffline") : t("errGeneric"), true);
    } finally {
      setBusy(form, false);
    }
  }

  var newsletterForm = $("#newsletterForm");
  if (newsletterForm) newsletterForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var f = e.currentTarget;
    handleSubmit(f, "newsletterMsg", function () {
      return callFunction("newsletter", {
        name: f.name.value,
        email: f.email.value,
        state: f.state.value,
        language: lang,
        consent: f.consent.checked,
        source: "website",
        turnstile_token: turnstileToken(f)
      });
    }, t("okNewsletter"));
  });

  var volunteerForm = $("#volunteerForm");
  if (volunteerForm) volunteerForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var f = e.currentTarget;
    handleSubmit(f, "volunteerMsg", function () {
      return callFunction("volunteer", {
        full_name: f.full_name.value,
        mobile: f.mobile.value,
        email: f.email.value,
        city: f.city.value,
        state: f.state.value,
        interest: f.interest.value,
        age_confirmed: f.age_confirmed.checked,
        consent: f.consent.checked,
        turnstile_token: turnstileToken(f)
      });
    }, t("okVolunteer"));
  });

  var pledgeHabits = $("#pledgeHabits");
  if (pledgeHabits) pledgeHabits.addEventListener("change", function () {
    var count = $$('input[name="habit"]:checked', $("#pledgeForm")).length;
    var counter = $("#pledgeCount");
    if (counter) counter.textContent = String(count);
  });

  var pledgeForm = $("#pledgeForm");
  if (pledgeForm) pledgeForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var f = e.currentTarget;
    var habits = $$('input[name="habit"]:checked', f).map(function (x) { return x.value; });
    if (habits.length < 3) { showMessage("pledgeMsg", t("errPledgeMin"), true); return; }
    handleSubmit(f, "pledgeMsg", function () {
      return callFunction("pledge", {
        email: f.email.value,
        habits: habits,
        language: lang,
        consent: f.consent.checked,
        turnstile_token: turnstileToken(f)
      });
    }, t("okPledge"));
  });

  var rpDesc = $("#rpDesc");
  if (rpDesc) rpDesc.addEventListener("input", function (e) {
    var c = $("#rpCount");
    if (c) c.textContent = String(e.target.value.length);
  });

  var reportForm = $("#reportForm");
  if (reportForm) reportForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var f = e.currentTarget;
    var photo = f.photo.files[0];

    if (photo && photo.size > 5 * 1024 * 1024) { showMessage("reportMsg", t("errPhotoSize"), true); return; }
    if (photo && ["image/jpeg", "image/png", "image/webp"].indexOf(photo.type) === -1) { showMessage("reportMsg", t("errPhotoType"), true); return; }

    handleSubmit(f, "reportMsg", async function () {
      var photo_path = null;

      if (photo) {
        var signed = await callFunction("report-upload-url", {
          content_type: photo.type,
          size: photo.size,
          turnstile_token: turnstileToken(f)
        });
        var up = await fetch(signed.signed_url, {
          method: "PUT",
          headers: { "Content-Type": photo.type },
          body: photo
        });
        if (!up.ok) throw new Error("request_failed");
        photo_path = signed.path;
      }

      return callFunction("report", {
        category: f.category.value,
        location_text: f.location_text.value,
        description: f.description.value,
        reporter_email: f.reporter_email.value,
        photo_path: photo_path,
        consent_to_forward: f.consent_to_forward.checked,
        turnstile_token: turnstileToken(f)
      });
    }, function (result) {
      return t("okReport") + (result.reference || "");
    });
  });

  var reportTrackForm = $("#reportTrackForm");
  if (reportTrackForm) reportTrackForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    var form = event.currentTarget;
    var result = $("#trackResult");
    if (!form.checkValidity()) { form.reportValidity(); return; }
    result.textContent = "Checking report status…";
    try {
      var status = await callFunction("report-status", {
        reference: form.reference.value.trim().toUpperCase(),
        email: form.email.value.trim().toLowerCase()
      });
      var labels = { new:"Received", reviewing:"Under review", approved:"Verified", forwarded:"Forwarded to relevant authority", closed:"Resolved / closed", rejected:"Not accepted" };
      var order = ["new","reviewing","approved","forwarded","closed"];
      var position = order.indexOf(status.status);
      var steps = el("div", { class:"status-track", "aria-label":"Report progress" });
      order.forEach(function (key, index) {
        steps.append(el("span", { class:"status-step" + (index <= position ? " done" : ""), text:labels[key] }));
      });
      result.textContent = "";
      result.append(el("strong", { text: labels[status.status] || "Status updated" }),
        el("p", { class:"impact-note", text:"Last updated: " + new Date(status.updated_at).toLocaleString() }),
        steps);
    } catch (error) {
      result.textContent = error.message === "not_found" ? "No matching report was found. Check the reference and email address." : "We could not check the status right now. Please try again later.";
    }
  });

  function loadTurnstile() {
    if (!CFG.TURNSTILE_SITE_KEY) return;
    var s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    s.async = true;
    s.onload = function () {
      $$("[data-turnstile]").forEach(function (node) {
        window.turnstile.render(node, { sitekey: CFG.TURNSTILE_SITE_KEY, theme: "light" });
      });
    };
    document.head.append(s);
  }

  fillConfigContent();
  populateStates();
  applyText();
  renderEditorial();
  loadTurnstile();

  try {
    var saved = sessionStorage.getItem("pb:path");
    if (saved) {
      sessionStorage.removeItem("pb:path");
      var savedUrl = new URL(saved, location.origin);
      history.replaceState({}, "", savedUrl.pathname + savedUrl.search + savedUrl.hash);
    }
  } catch (e) {}

  render(location.pathname, location.hash, false);
  loadLiveData();
  loadIntelData();

  // Environmental Intelligence Centre: public, no-key APIs; never merge model output with verified project metrics.
  (function initEnvironmentalCentre() {
    var citySelect = document.getElementById("envCity");
    if (!citySelect) return;
    var $env = function (id) { return document.getElementById(id); };
    var numberText = function (value, digits) {
      return value === null || value === undefined || !Number.isFinite(Number(value)) ? "—" : Number(value).toFixed(digits === undefined ? 1 : digits);
    };
    var setText = function (id, value) { var el = $env(id); if (el) el.textContent = value; };
    var status = function (message, isError) {
      var el = $env("envStatus");
      if (!el) return;
      el.textContent = message;
      el.classList.toggle("is-error", !!isError);
    };
    var weatherCode = function (code) {
      var labels = {0:"Clear sky",1:"Mainly clear",2:"Partly cloudy",3:"Overcast",45:"Fog",48:"Depositing rime fog",51:"Light drizzle",53:"Drizzle",55:"Dense drizzle",61:"Light rain",63:"Rain",65:"Heavy rain",71:"Light snow",73:"Snow",75:"Heavy snow",80:"Rain showers",81:"Rain showers",82:"Violent rain showers",95:"Thunderstorm",96:"Thunderstorm with hail",99:"Thunderstorm with heavy hail"};
      return labels[code] || "Weather conditions available";
    };
    var renderEvents = function (events) {
      var host = $env("envEvents");
      if (!host) return;
      host.replaceChildren();
      var list = (events || []).filter(function (event) { return event && event.title; }).slice(0, 8);
      if (!list.length) {
        var empty = document.createElement("p"); empty.className = "intel-empty"; empty.textContent = "NASA EONET currently has no open event records to display.";
        host.append(empty); return;
      }
      list.forEach(function (event) {
        var row = document.createElement("article"); row.className = "env-event";
        var copy = document.createElement("div");
        var title = document.createElement("h4"); title.textContent = event.title;
        var meta = document.createElement("p");
        var category = (event.categories || []).map(function (c) { return c.title; }).filter(Boolean).join(", ") || "Natural event";
        var date = event.geometry && event.geometry.length ? event.geometry[event.geometry.length - 1].date : "";
        meta.textContent = category + (date ? " · " + new Date(date).toLocaleDateString() : "");
        copy.append(title, meta); row.append(copy);
        var linkUrl = event.sources && event.sources.length ? event.sources[0].url : event.geometry && event.geometry.length ? event.geometry[event.geometry.length - 1].coordinates : "";
        if (event.sources && event.sources.length && event.sources[0].url) {
          var link = document.createElement("a"); link.href = event.sources[0].url; link.target = "_blank"; link.rel = "noopener noreferrer"; link.textContent = "Details ↗"; row.append(link);
        } else if (event.id) {
          var nasaLink = document.createElement("a"); nasaLink.href = "https://eonet.gsfc.nasa.gov/api/v3/events/" + encodeURIComponent(event.id); nasaLink.target = "_blank"; nasaLink.rel = "noopener noreferrer"; nasaLink.textContent = "NASA record ↗"; row.append(nasaLink);
        }
        host.append(row);
      });
    };
    var loadCity = async function () {
      var parts = citySelect.value.split(",");
      var lat = Number(parts[0]), lon = Number(parts[1]), city = parts.slice(2).join(",");
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
      setText("envAirCity", city);
      status("Fetching public data…", false);
      var airUrl = "https://air-quality-api.open-meteo.com/v1/air-quality?latitude=" + lat + "&longitude=" + lon + "&current=pm2_5,pm10,ozone,nitrogen_dioxide&timezone=auto";
      var weatherUrl = "https://api.open-meteo.com/v1/forecast?latitude=" + lat + "&longitude=" + lon + "&current=temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m,weather_code&wind_speed_unit=kmh&timezone=auto";
      var responses = await Promise.allSettled([fetch(airUrl, { headers: { "Accept": "application/json" } }), fetch(weatherUrl, { headers: { "Accept": "application/json" } })]);
      var successCount = 0;
      if (responses[0].status === "fulfilled" && responses[0].value.ok) {
        var air = await responses[0].value.json();
        var currentAir = air.current || {};
        setText("envPm25", numberText(currentAir.pm2_5));
        setText("envPm10", numberText(currentAir.pm10));
        setText("envOzone", numberText(currentAir.ozone));
        setText("envNo2", numberText(currentAir.nitrogen_dioxide));
        setText("envAirNote", currentAir.time ? "Model output for " + new Date(currentAir.time).toLocaleString() + " · " + (air.timezone || "local time") : "No current model timestamp was returned.");
        successCount++;
      } else {
        ["envPm25","envPm10","envOzone","envNo2"].forEach(function (id) { setText(id, "—"); });
        setText("envAirNote", "Air-quality data is temporarily unavailable for this location.");
      }
      if (responses[1].status === "fulfilled" && responses[1].value.ok) {
        var weather = await responses[1].value.json();
        var current = weather.current || {};
        setText("envTemp", numberText(current.temperature_2m));
        setText("envHumidity", numberText(current.relative_humidity_2m, 0));
        setText("envWind", numberText(current.wind_speed_10m));
        setText("envRain", numberText(current.precipitation));
        setText("envWeatherDescription", weatherCode(current.weather_code) + (current.time ? " · " + new Date(current.time).toLocaleString() : ""));
        successCount++;
      } else {
        ["envTemp","envHumidity","envWind","envRain"].forEach(function (id) { setText(id, "—"); });
        setText("envWeatherDescription", "Weather data is temporarily unavailable for this location.");
      }
      setText("envFetchedAt", "Checked " + new Date().toLocaleTimeString());
      status(successCount === 2 ? "Environmental feeds connected" : successCount === 1 ? "Partially connected · some data unavailable" : "Data feeds unavailable · retry later", successCount === 0);
    };
    var loadEvents = async function () {
      try {
        var response = await fetch("https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=8", { headers: { "Accept": "application/json" } });
        if (!response.ok) throw new Error("NASA event feed unavailable");
        var data = await response.json();
        renderEvents(data.events || []);
      } catch (_) {
        var host = $env("envEvents");
        if (host) {
          host.replaceChildren();
          var note = document.createElement("p"); note.className = "intel-empty"; note.textContent = "NASA event information is temporarily unavailable. Please try again later.";
          host.append(note);
        }
      }
    };
    var refresh = function () {
      loadCity().catch(function () { status("Could not load city data · retry later", true); });
      loadEvents();
    };
    citySelect.addEventListener("change", loadCity);
    var refreshButton = $env("envRefresh");
    if (refreshButton) refreshButton.addEventListener("click", refresh);
    refresh();
  })();


  // Interactive India map: each source is an independent, explicitly labelled layer.
  (function initIndiaEnvironmentalMap() {
    var mapHost = document.getElementById("indiaEnvMap");
    if (!mapHost) return;
    var statusEl = document.getElementById("envMapStatus");
    var setStatus = function (s) { if (statusEl) statusEl.textContent = s; };
    if (!window.L) {
      setStatus("Map library unavailable. Refresh or check the Leaflet CDN connection.");
      return;
    }
    var map = L.map(mapHost, { scrollWheelZoom: false, minZoom: 4, maxZoom: 12 }).setView([22.8, 80.8], 4.5);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'
    }).addTo(map);
    var layers = {
      air: L.layerGroup().addTo(map),
      openaq: L.layerGroup().addTo(map),
      firms: L.layerGroup().addTo(map),
      gbif: L.layerGroup()
    };
    var cityPoints = [
      ["New Delhi",28.6139,77.2090],["Mumbai",19.0760,72.8777],["Bengaluru",12.9716,77.5946],
      ["Chennai",13.0827,80.2707],["Kolkata",22.5726,88.3639],["Hyderabad",17.3850,78.4867],
      ["Ahmedabad",23.0225,72.5714],["Jaipur",26.9124,75.7873],["Pune",18.5204,73.8567],
      ["Lucknow",26.8467,80.9462],["Chandigarh",30.7333,76.7794],["Kochi",9.9312,76.2673],
      ["Coimbatore",11.0168,76.9558],["Patna",25.5941,85.1376]
    ];
    var circle = function (lat, lon, color, title, detail, layer, radius) {
      if (!Number.isFinite(Number(lat)) || !Number.isFinite(Number(lon))) return;
      L.circleMarker([Number(lat),Number(lon)], { radius: radius || 7, color: color, weight: 1.5, fillColor: color, fillOpacity: .75 })
        .bindPopup("<strong>" + String(title).replace(/[&<>"]/g, function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];}) + "</strong><br>" + String(detail || "").replace(/[&<>"]/g, function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;"}[c];}))
        .addTo(layer);
    };
    var loadAirCities = async function () {
      var count = 0;
      var results = await Promise.allSettled(cityPoints.map(async function (city) {
        var url = "https://air-quality-api.open-meteo.com/v1/air-quality?latitude=" + city[1] + "&longitude=" + city[2] + "&current=pm2_5&timezone=auto";
        var response = await fetch(url);
        if (!response.ok) throw new Error("air model unavailable");
        var data = await response.json(), value = data.current && data.current.pm2_5;
        if (value !== null && value !== undefined) {
          circle(city[1],city[2],"#d89a35",city[0],"Open-Meteo model PM2.5: " + Number(value).toFixed(1) + " µg/m³ · " + (data.current.time || "timestamp unavailable"),layers.air,8);
          count++;
        }
      }));
      return count;
    };
    var callSecureFeed = async function (action) {
      if (!window.PB || !window.PB.SUPABASE_URL || /YOUR_PROJECT/.test(window.PB.SUPABASE_URL) || !window.PB.SUPABASE_ANON_KEY || !window.supabase) {
        throw new Error("Supabase is not configured; secure API proxy is not available.");
      }
      var client = window.supabase.createClient(window.PB.SUPABASE_URL, window.PB.SUPABASE_ANON_KEY, { auth: { persistSession: false } });
      var result = await client.functions.invoke("environmental-data", { body: { action: action } });
      if (result.error) throw result.error;
      if (result.data && result.data.error) throw new Error(result.data.error);
      return result.data;
    };
    var loadOpenAQ = async function () {
      var data = await callSecureFeed("openaq");
      var rows = data.results || [];
      rows.forEach(function (station) {
        var coords = station.coordinates || {};
        var sensors = (station.sensors || []).map(function(s){return s.parameter && (s.parameter.displayName || s.parameter.name);}).filter(Boolean);
        circle(coords.latitude,coords.longitude,"#2679a8",station.name || "OpenAQ monitoring location",
          "OpenAQ location · " + (station.locality || station.country && station.country.name || "India") + "<br>Parameters: " + (sensors.join(", ") || "See station record"),layers.openaq,6);
      });
      return rows.length;
    };
    var loadFirms = async function () {
      var data = await callSecureFeed("firms");
      var rows = data.detections || [];
      rows.forEach(function (fire) {
        circle(fire.latitude,fire.longitude,"#d84a3a","Satellite fire detection",
          "NASA FIRMS " + (fire.satellite || "") + " · " + (fire.acq_date || "") + " " + (fire.acq_time || "") + " UTC · confidence: " + (fire.confidence || "not supplied"),layers.firms,5);
      });
      return rows.length;
    };
    var loadGbif = async function () {
      var url = "https://api.gbif.org/v1/occurrence/search?country=IN&hasCoordinate=true&limit=100";
      var response = await fetch(url);
      if (!response.ok) throw new Error("GBIF feed unavailable");
      var data = await response.json();
      (data.results || []).forEach(function (record) {
        circle(record.decimalLatitude,record.decimalLongitude,"#4a9362",record.species || record.scientificName || "Species observation",
          "GBIF occurrence · " + (record.eventDate || record.year || "date not supplied") + " · dataset: " + (record.datasetKey || "not supplied"),layers.gbif,4);
      });
      return (data.results || []).length;
    };
    var checkboxMap = [["layerAir","air"],["layerOpenAQ","openaq"],["layerFirms","firms"],["layerGbif","gbif"]];
    checkboxMap.forEach(function (pair) {
      var control = document.getElementById(pair[0]);
      if (!control) return;
      control.addEventListener("change", function () {
        if (control.checked) layers[pair[1]].addTo(map);
        else map.removeLayer(layers[pair[1]]);
      });
    });
    setStatus("Loading city model markers; connecting optional station and satellite feeds…");
    Promise.allSettled([loadAirCities(),loadOpenAQ(),loadFirms()]).then(function (results) {
      var labels = ["city model markers","OpenAQ stations","NASA FIRMS detections"];
      var summary = results.map(function(r,i){return r.status === "fulfilled" ? r.value + " " + labels[i] : labels[i] + " unavailable";});
      setStatus(summary.join(" · ") + ".");
    });
    // Biodiversity is opt-in because occurrence records can be numerous and spatially clustered.
    var gbifControl = document.getElementById("layerGbif");
    if (gbifControl) gbifControl.addEventListener("change", function () {
      if (!gbifControl.checked) return;
      if (layers.gbif.getLayers().length) return;
      setStatus("Loading GBIF occurrence sample…");
      loadGbif().then(function(n){setStatus(n + " GBIF occurrence records displayed (sample, not census).");})
        .catch(function(){setStatus("GBIF data temporarily unavailable.");});
    });
    setTimeout(function(){ map.invalidateSize(); }, 250);
    window.addEventListener("resize", function(){ map.invalidateSize(); });
  })();

})();
