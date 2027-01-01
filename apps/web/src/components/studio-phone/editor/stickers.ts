/** Emoji stickers: pictures from Noto Emoji (Apache 2.0), kept on our own site. */
const S: Array<[string, string]> = [
  ['dua', 'Hands in du\'a'], ['mosque', 'Mosque'], ['kaaba', 'Kaaba'], ['beads', 'Prayer beads'], ['book', 'Book'], ['lantern', 'Lantern'], ['moon', 'Crescent'], ['star', 'Star'], ['glow-star', 'Glowing star'], ['sparkles', 'Sparkles'],
  ['heart', 'Heart'], ['white-heart', 'White heart'], ['green-heart', 'Green heart'], ['two-hearts', 'Two hearts'], ['broken-heart', 'Broken heart'],
  ['up', 'Point up'], ['down', 'Point down'], ['left', 'Point left'], ['right', 'Point right'], ['index', 'One finger'], ['thumb', 'Thumb up'], ['strong', 'Strong'],
  ['rose', 'Rose'], ['blossom', 'Blossom'], ['tulip', 'Tulip'], ['bouquet', 'Bouquet'], ['sprig', 'Sprig'], ['leaves', 'Leaves'], ['autumn', 'Autumn leaves'], ['palm', 'Palm tree'],
  ['sun', 'Sun'], ['sunrise', 'Sunrise'], ['cloud', 'Cloud'], ['rain', 'Rain'], ['rainbow', 'Rainbow'], ['snowflake', 'Snowflake'], ['lightning', 'Lightning'], ['fire', 'Fire'], ['drop', 'Drop'], ['wave', 'Wave'], ['mountain', 'Mountain'], ['night', 'Night'], ['milky-way', 'Milky way'], ['globe', 'Earth'],
  ['dove', 'Dove'], ['butterfly', 'Butterfly'], ['camel', 'Camel'], ['tear', 'Tear'], ['pleading', 'Pleading'], ['smile', 'Smile'], ['thinking', 'Thinking'], ['eyes', 'Eyes'],
  ['headphones', 'Headphones'], ['microphone', 'Microphone'], ['speaker', 'Speaker'], ['bell', 'Bell'], ['pin', 'Pin'], ['link', 'Link'], ['arrow-down', 'Arrow down'], ['arrow-right', 'Arrow right'], ['check', 'Check'], ['cross', 'Cross'], ['warning', 'Warning'], ['question', 'Question'], ['exclamation', 'Exclamation'], ['hundred', 'Hundred'], ['bulb', 'Light bulb'], ['hourglass', 'Hourglass'], ['calendar', 'Calendar'], ['gem', 'Gem'], ['crown', 'Crown'], ['gift', 'Gift'], ['candle', 'Candle'],
];
export const STICKERS = S.map(([id, label]) => ({ id, label, url: `/studio/stickers/${id}.svg` }));
