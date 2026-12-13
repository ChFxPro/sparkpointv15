// Fills {{EV:…}} placeholders in a template with an event's facts, so print,
// invitation and deck templates carry no typed dates, venues or prices.
//
//   {{EV:dateLong}}        a derived wording (see load.mjs and format.mjs)
//   {{EV:venue.name}}      any path into the source
//   {{EV:raw:summary}}     the same, not HTML-escaped (for text the template trusts)
//   {{IF:path}}…{{/IF}}    kept only when the path has a value (an optional line)
//
// An unknown placeholder stops the render: a template never prints a blank.

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const walk = (obj, path) => path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);

export function lookup(ev, path) {
  const derived = ev.derived ? walk(ev.derived, path) : undefined;
  return derived !== undefined ? derived : walk(ev, path);
}

export function fillEvent(text, ev, where = 'template') {
  // {{IF:path}}…{{/IF}} keeps its contents only when the path has a value, e.g. a
  // ticket price line for an event whose price isn't set yet.
  text = text.replace(/\{\{IF:([\w.-]+)\}\}([\s\S]*?)\{\{\/IF\}\}/g, (m, path, inner) => {
    const value = lookup(ev, path);
    return value == null || value === '' ? '' : inner;
  });
  return text.replace(/\{\{EV:(raw:)?([\w.-]+)\}\}/g, (match, raw, path) => {
    const value = lookup(ev, path);
    if (value == null || typeof value === 'object') throw new Error(`${where}: ${match} has no value in events/${ev.id}/event.json`);
    return raw ? String(value) : esc(value);
  });
}
