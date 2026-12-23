// Addresses for the notes, such as #/glossary/danger or #/hexagrams/39/walker/first-line
export const slug = (s) => s.normalize('NFD').replace(/[\u0300-\u036f’']/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const nameOf = (path) => path.split('/').pop().replace(/\.md$/, '');
const LISTS = { Glossary: 'glossary', 'Hatcher Extras': 'books' };      // these two notes are the list pages themselves

// Turns the name in a [[link]] into an address, or null when there is no such note
export function addresses(index) {
  const byName = {};
  for (const path of Object.keys(index.notes)) {
    if (!path.endsWith('.md')) continue;
    const name = nameOf(path), n = name.match(/^(Walker|Reifler|Hatcher|DeKorne) (\d\d)$/);
    byName[name] = n ? `#/hexagrams/${+n[2]}/${n[1].toLowerCase()}` : LISTS[name] ? `#/${LISTS[name]}` : `#/${path.startsWith('Glossary/') ? 'glossary' : 'books'}/${slug(name)}`;
  }
  return (to) => {
    const [name, heading] = to.split('#'), at = byName[name.split('/').pop().replace(/\\$/, '').normalize('NFC').trim()];
    return at ? at + (heading ? `/${slug(heading)}` : '') : null;
  };
}
