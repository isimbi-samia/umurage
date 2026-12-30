/* Umurage Hub: the choices offered in forms and filters, kept in one place so every page uses the same words.
   In a page: <select name="region" data-options="regions" data-value="Kigali City"></select> */
const Lists = {
  regions: ['Kigali City', 'Northern Province', 'Southern Province', 'Eastern Province', 'Western Province', 'All Rwanda'],
  provinces: ['Kigali', 'Northern', 'Southern', 'Eastern', 'Western'],
  districts: ['Bugesera', 'Burera', 'Gakenke', 'Gasabo', 'Gatsibo', 'Gicumbi', 'Gisagara', 'Huye', 'Kamonyi', 'Karongi', 'Kayonza', 'Kicukiro', 'Kirehe', 'Muhanga', 'Musanze', 'Ngoma', 'Ngororero', 'Nyabihu', 'Nyagatare', 'Nyamagabe', 'Nyamasheke', 'Nyanza', 'Nyarugenge', 'Nyaruguru', 'Rubavu', 'Ruhango', 'Rulindo', 'Rusizi', 'Rutsiro', 'Rwamagana'],
  categories: ['History', 'Traditions', 'Language', 'Music', 'Dance', 'Arts', 'Ceremonies', 'Oral Heritage', 'Food', 'Nature', 'Education', 'General'],
  topics: ['General', 'History', 'Traditions', 'Language', 'Music', 'Dance', 'Arts', 'Ceremonies', 'Education', 'Nature'],
  languages: ['Kinyarwanda', 'English', 'French', 'Swahili', 'Kinyarwanda and English'],
  recordings: ['Oral Story', 'Traditional Song', 'Custom', 'Memory', 'Proverb', 'Family History'],
  events: ['Cultural', 'Ceremony', 'Music', 'Dance', 'Exhibition', 'Festival', 'Workshop', 'Talk'],
  crafts: ['Agaseke and baskets', 'Imigongo', 'Clothing', 'Jewellery', 'Drums and instruments', 'Pottery', 'Wood and sculpture', 'Books', 'Other'],
  interests: ['History', 'Music', 'Dance', 'Arts', 'Language', 'Traditions', 'Ceremonies', 'Oral heritage', 'Literature', 'Nature', 'Food', 'Crafts'],
  /* What people can say they are. It is shown on their profile and gives no extra rights. */
  roles: [['community_member', 'Community member'], ['student', 'Student'], ['creator', 'Creator'], ['elder', 'Elder'], ['researcher', 'Researcher'], ['tourist_guide', 'Tour guide'], ['museum', 'Museum'], ['cultural_institution', 'Cultural institution'], ['organization', 'Organization']],
  /* The same, with a few words more, when someone joins. */
  rolesLong: [['community_member', 'Community member: I take part and share'], ['student', 'Student: I am learning about our culture'], ['creator', 'Creator: I make art, music or video'], ['elder', 'Elder: I keep and pass on knowledge'], ['researcher', 'Researcher: I study culture and history'], ['tourist_guide', 'Tour guide: I show places and customs'], ['museum', 'Museum: We keep and show heritage'], ['cultural_institution', 'Cultural institution: We teach or protect culture'], ['organization', 'Organization: We run cultural projects']],
  /* Kinds of places on the map. The names are translated in lang.js. */
  places: [['museum', 'Museum'], ['heritage_site', 'Heritage Site'], ['historical_site', 'Historical Site'], ['cultural_institution', 'Cultural Institution'], ['cultural_landscape', 'Cultural Landscape'], ['other', 'Other']],
};
const roleName = r => (Lists.roles.find(x => x[0] === r) || [0, 'Member'])[1];
