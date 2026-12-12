(function () {
  "use strict";
  var select = document.getElementById("v3StateSelect");
  var button = document.getElementById("v3ExploreState");
  if (!select || !button) return;
  button.addEventListener("click", function () {
    var state = select.value.trim();
    var target = "/projects/" + (state ? "?state=" + encodeURIComponent(state) : "");
    window.location.assign(target);
  });
  select.addEventListener("keydown", function (event) {
    if (event.key === "Enter") button.click();
  });
})();