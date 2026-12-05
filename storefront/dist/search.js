function searchText(value) {
  return value.toLocaleLowerCase('vi').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
}

const commonNames = {
  minecraft:['mc', 'minecraft pe', 'mcpe'],
  'red-dead-redemption':['rdr', 'rdr1', 'red dead'],
  'gta-iii':['gta 3', 'gta3', 'grand theft auto 3'],
  'gta-vice-city':['gta vc', 'gtavc', 'vice city'],
  'gta-san-andreas':['gta sa', 'gtasa', 'san andreas'],
  'gta-liberty-city-stories':['gta lcs', 'lcs'],
  'gta-chinatown-wars':['gta ctw', 'ctw'],
  'age-of-history-3':['aoh3', 'aoh 3'],
  'farming-simulator-23':['fs23', 'fs 23'],
  'farming-simulator-26-mobile':['fs26', 'fs 26'],
  'shadow-fight-2-special-edition':['sf2', 'sf2se'],
  'stardew-valley':['sdv'],
  'subnautica-below-zero':['subnautica bz']
};

function namesForGame(game) {
  const base = game.id.replace(/-definitive$/, '');
  const names = [game.title, game.id, ...(commonNames[base] || [])];
  if (game.id.endsWith('-definitive')) {
    for (const name of commonNames[base] || []) names.push(name + ' de', name + ' tan cung');
  }
  const initials = searchText(game.title).split(' ').map(word => word[0]).join('');
  if (initials.length > 1) names.push(initials);
  return names;
}

const searchIndex = [
  ...gameCatalog.games.filter(game => !isPapaGame(game)).map(game => ({
    key:game.id, title:game.title, icon:game.icon, href:'#' + game.section, names:namesForGame(game)
  })),
  {key:'combo-papas', title:'Combo Papa’s To Go!', icon:papaGames[0].icon, href:'#combo-papas',
    names:['papa', 'papas', 'combo papa', 'combo papas', 'papas to go', 'papas bundles', 'flipline studios']},
  ...Array.from(shopBundles.values(), bundle => ({
    key:bundle.slug, title:bundle.title, icon:bundle.games[0].icon, href:'#offer-' + bundle.slug,
    names:[bundle.title, englishCopy(bundle.title), 'combo ' + bundle.title, bundle.category + ' ' + bundle.title,
      'bundle ' + englishCopy(bundle.title)],
    members:bundle.games.flatMap(namesForGame)
  }))
].map(entry => ({...entry, names:[...new Set([entry.title, ...entry.names].map(searchText))],
  members:[...new Set((entry.members || []).map(searchText))]}));

// Token-level edit distance handles missing letters and adjacent transpositions.
function nearWord(typed, word) {
  if (typed.length < 3 || typed.length > 32) return false;
  const limit = typed.length >= 6 ? 2 : 1;
  if (Math.abs(typed.length - word.length) > limit) return false;
  let previous = Array.from({length:word.length + 1}, (_, index) => index);
  let beforePrevious;
  for (let i = 1; i <= typed.length; i++) {
    const row = [i];
    for (let j = 1; j <= word.length; j++) {
      row[j] = Math.min(previous[j] + 1, row[j - 1] + 1,
        previous[j - 1] + Number(typed[i - 1] !== word[j - 1]));
      if (i > 1 && j > 1 && typed[i - 1] === word[j - 2] && typed[i - 2] === word[j - 1]) {
        row[j] = Math.min(row[j], beforePrevious[j - 2] + 1);
      }
    }
    beforePrevious = previous;
    previous = row;
  }
  return previous[word.length] <= limit;
}

function rankName(name, typed, tokens, similar) {
  if (name === typed) return 100;
  if (name.startsWith(typed)) return 86;
  const words = name.split(' ');
  let score = 78;
  for (const token of tokens) {
    if (words.includes(token)) continue;
    if (words.some(word => word.startsWith(token))) score = Math.min(score, 65);
    else if (words.some(word => similar(token, word))) score = Math.min(score, 45);
    else return 0;
  }
  return score;
}

function findGames(input) {
  const typed = searchText(input);
  if (!typed || typed.length > 100) return [];
  const tokens = typed.split(' ');
  // A word can occur in several editions or bundles. Compare each pair once per search.
  const matchesByToken = new Map(tokens.map(token => [token, new Map()]));
  function similar(token, word) {
    const matches = matchesByToken.get(token);
    if (!matches.has(word)) matches.set(word, nearWord(token, word));
    return matches.get(word);
  }
  const scores = new Map();
  function scoreName(name) {
    if (!scores.has(name)) scores.set(name, rankName(name, typed, tokens, similar));
    return scores.get(name);
  }
  return searchIndex.map(entry => {
    const best = Math.max(...entry.names.map(scoreName));
    let score = best;
    if (best < 80 && entry.members.length) {
      score = Math.max(best, ...entry.members.map(name => scoreName(name) - 30));
    }
    return {entry, score};
  }).filter(hit => hit.score > 0).sort((a, b) => b.score - a.score).map(hit => hit.entry);
}
