/* Moving from the sign-in page into a client's own page: that page does not take part in the page transition, so none is started. */
addEventListener('pageswap', function (e) {
  if (!e.viewTransition || !e.activation || !e.activation.entry) return;
  var to = new URL(e.activation.entry.url).pathname;
  if (!/^\/(services|systems|contact|privacy|hub)?\/?$/.test(to)) e.viewTransition.skipTransition();
});
