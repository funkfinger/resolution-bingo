/**
 * Ideas for when a square is hard to fill. Pure: no React, no storage.
 *
 * Every goal is something people enjoy doing, never a chore or a number to
 * hit, and short enough to fit a square's title.
 */
export const SAMPLE_GOALS: readonly string[] = [
  // Make something
  'Try a pottery class',
  'Bake bread from scratch',
  'Paint something and hang it up',
  'Knit or crochet a scarf',
  'Make fresh pasta by hand',
  'Build something out of wood',
  'Write a short story',
  'Make a photo book of the year',
  'Grow tomatoes from seed',
  'Make ice cream at home',
  'Learn to fold an origami crane',
  'Brew a batch of kombucha or beer',
  'Sew something you will wear',
  'Record a song, however rough',
  'Make a candle',
  'Press flowers and frame them',
  'Decorate a cake just for fun',
  'Make pizza with homemade dough',
  'Draw a comic strip',
  'Make jam from fresh fruit',

  // Learn something
  'Learn three songs on an instrument',
  'Take a dance class',
  'Learn to juggle',
  'Learn ten phrases in a new language',
  'Take a cooking class',
  'Learn a card trick',
  'Learn to identify five local birds',
  'Learn the constellations in your sky',
  'Try a new sport',
  'Learn to whistle with your fingers',
  'Take an improv class',
  'Learn a magic trick and perform it',
  'Learn to make a proper cocktail',
  'Learn to skateboard or roller skate',
  'Learn calligraphy basics',
  'Solve a Rubik’s cube',
  'Learn to play chess',
  'Take a photography walk',

  // Get outside
  'Watch a sunrise from somewhere high',
  'Go camping under the stars',
  'Swim in a lake or the sea',
  'Hike a trail you have never walked',
  'Have a picnic in a new park',
  'Go stargazing away from city lights',
  'Ride a bike somewhere new',
  'Paddle a kayak or canoe',
  'Fly a kite',
  'Visit a botanical garden',
  'Pick fruit at a farm',
  'Watch a meteor shower',
  'Walk barefoot on a beach',
  'Go sledding or build a snowman',
  'Find a waterfall',
  'Plant a tree',
  'Have a campfire and make s’mores',
  'Go for a walk in the rain',
  'Skip stones across a pond',
  'Catch a sunset by the water',

  // Go somewhere
  'Take a day trip to a nearby town',
  'Visit a museum you have never seen',
  'Ride a train just for the view',
  'Be a tourist in your own city',
  'Visit a national or state park',
  'Stay somewhere unusual for a night',
  'Go to a farmers market',
  'Explore a neighborhood on foot',
  'Visit an aquarium or zoo',
  'Take a road trip with no fixed plan',
  'Tour a local brewery or winery',
  'Visit a lighthouse',
  'Go to a planetarium',
  'Find the best view in your city',
  'Visit a bookstore in another town',

  // Eat and drink
  'Try a cuisine you have never tasted',
  'Eat at a restaurant alone with a book',
  'Cook a meal from another country',
  'Find the best taco in town',
  'Host a dinner party',
  'Have breakfast for dinner',
  'Try a food truck you keep passing',
  'Cook through five recipes in a book',
  'Have a fancy dessert, no occasion',
  'Go out for a proper afternoon tea',
  'Taste-test five kinds of chocolate',
  'Make a family recipe',
  'Try a new coffee shop every month',
  'Host a potluck',

  // With people
  'Host a game night',
  'Send a handwritten letter',
  'Call an old friend out of the blue',
  'Go to a live concert',
  'See a play or musical',
  'Sing karaoke',
  'Throw a party for no reason',
  'Take a friend to their first something',
  'Go bowling',
  'Have a movie marathon',
  'Join a club or a team',
  'Go to a trivia night',
  'Watch a local sports game',
  'Play mini golf',
  'Have a board game tournament',
  'Go to a comedy show',
  'Start a tradition with someone',
  'Surprise someone with a small gift',
  'Dance at a wedding or a party',
  'Go to an outdoor movie',

  // Just for you
  'Read a book in one sitting',
  'Finish a jigsaw puzzle',
  'Spend a whole day offline',
  'Re-read a childhood favorite',
  'Watch a classic film you missed',
  'Take yourself on a solo date',
  'Sleep in and have breakfast in bed',
  'Listen to an album start to finish',
  'Go to the movies in the afternoon',
  'Rearrange a room',
  'Buy yourself flowers',
  'Take a long bath with a good book',
  'Read a book a friend loves',
  'Wear something bold',
  'Start a collection',

  // A little brave
  'Try an escape room',
  'Ride a roller coaster',
  'Perform at an open mic',
  'Go ziplining',
  'Try rock climbing',
  'Say yes to a spontaneous plan',
  'Enter a contest or competition',
  'Try a food that scares you a little',
  'Take a trapeze or aerial class',
  'Go ice skating',
  'Ride a horse',
  'Do a cartwheel',
];

const normalize = (goal: string) => goal.trim().toLowerCase();

/**
 * Picks a sample goal that isn't one of `avoid` (goals already on the board
 * and ideas already shown), ignoring case. Once every sample has been used it
 * starts over, never repeating the most recent one.
 */
export function pickSampleGoal(
  avoid: readonly string[] = [],
  random: () => number = Math.random,
  goals: readonly string[] = SAMPLE_GOALS,
): string {
  const used = new Set(avoid.map(normalize));
  let candidates = goals.filter((goal) => !used.has(normalize(goal)));
  if (candidates.length === 0) {
    const last = avoid.length === 0 ? null : normalize(avoid[avoid.length - 1]);
    const others = goals.filter((goal) => normalize(goal) !== last);
    candidates = others.length === 0 ? goals.slice() : others;
  }
  // Math.random() is below 1, but guard the index for any injected source.
  return candidates[Math.min(Math.floor(random() * candidates.length), candidates.length - 1)];
}
