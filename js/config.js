/* config.js
   The one file you edit to make the site yours.
   Change the college name, your name, departments, and so on.
   Every other file reads from this object. */

const CONFIG = {
  siteName: 'BookLoop',
  college: '[YOUR COLLEGE]',
  builtBy: '[YOUR NAME]',
  currency: '৳',

  // What the bookshop pays for a used book (20% of the new price).
  // Used by the price calculator on the home page and the "My shelf" summary.
  shopRate: 0.2,

  departments: ['Computer Science', 'Electrical & Electronics', 'Architecture', 'Grapics', 'Tourinsm', 'Civil', 'Textile','Talecommunicaton', 'Other'],
  semesters: [1, 2, 3, 4, 5, 6, 7, 8],

  conditions: [
    { key: 'like-new', label: 'Like new', hint: 'No marks. Spine still tight.' },
    { key: 'good', label: 'Good', hint: 'A few pencil notes, nothing torn.' },
    { key: 'okay', label: 'Okay', hint: 'Highlighting, soft corners, every page there.' },
    { key: 'worn', label: 'Well used', hint: 'Heavy use. Readable, but rough.' }
  ],

  meetSpots: ['Library entrance', 'Canteen', 'Main gate', 'Department corridor', "We'll decide in chat"],

  // One-tap starters in the chat box (they fill the box, you can edit before sending).
  quickRepliesBuyer: [
    'Is this still available?',
    'Can I see the highlighted pages?',
    'Can we meet at the library today?'
  ],
  quickRepliesSeller: [
    'Yes, still available.',
    "Sure. I'm free after class.",
    'Sorry, the price is fixed.'
  ]
};
