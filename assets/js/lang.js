/* Umurage Hub: the translations. One line for each English text, with Kinyarwanda (rw), French (fr) and Swahili (sw).
   To translate something new:
     1. put data-i18n on it in the page:   <button data-i18n>Save</button>
     2. add a line here:                   'Save': { rw: '...', fr: '...', sw: '...' },
   The English must be the same in both places. What has no line here simply stays in English.
   When one English word needs two translations, add the difference in brackets: data-i18n="Following (button)". */
window.UMURAGE_WORDS = {
  // The menu
  'Home': { rw: 'Ahabanza', fr: 'Accueil', sw: 'Nyumbani' },
  'Library': { rw: 'Isomero', fr: 'Bibliothèque', sw: 'Maktaba' },
  'Stories': { rw: 'Inkuru z\'Amasaha 24', fr: 'Histoires 24h', sw: 'Hadithi za Masaa 24' },
  'Oral History': { rw: 'Ubuhamya bw\'Inararibonye', fr: 'Histoire Orale', sw: 'Historia ya Mdomo' },
  'Heritage Archive': { rw: 'Ububiko bw\'Umuco', fr: 'Archives du Patrimoine', sw: 'Kumbukumbu za Urithi' },
  'Cultural Map': { rw: 'Ikarita y\'Umuco', fr: 'Carte Culturelle', sw: 'Ramani ya Utamaduni' },
  'AI Cultural Guide': { rw: 'Umuyobozi w\'Umuco AI', fr: 'Guide Culturel IA', sw: 'Mwongozo wa Utamaduni wa AI' },
  'Messages': { rw: 'Ubutumwa', fr: 'Messages', sw: 'Ujumbe' },
  'Discussions': { rw: 'Ibiganiro', fr: 'Discussions', sw: 'Majadiliano' },
  'Events': { rw: 'Ibirori n\'Ibyabaye', fr: 'Événements', sw: 'Matukio' },
  'Marketplace': { rw: 'Isoko y\'Umuco', fr: 'Marché Culturel', sw: 'Soko la Utamaduni' },
  'Courses': { rw: 'Amasomo y\'Umuco', fr: 'Cours Culturels', sw: 'Kozi za Utamaduni' },
  'My Heritage': { rw: 'Urumuri Rwanjye', fr: 'Mon Patrimoine', sw: 'Urithi Wangu' },
  'Settings': { rw: 'Igenamiterere', fr: 'Paramètres', sw: 'Mipangilio' },
  'Review': { rw: 'Gusuzuma', fr: 'Vérifier', sw: 'Ukaguzi' },
  'Discover': { rw: 'Shakisha', fr: 'Découvrir', sw: 'Gundua' },
  'Community': { rw: 'Umuryango', fr: 'Communauté', sw: 'Jamii' },
  'You': { rw: 'Wowe', fr: 'Vous', sw: 'Wewe' },
  'More': { rw: 'Ibindi', fr: 'Plus', sw: 'Zaidi' },
  'Search': { rw: 'Shakisha', fr: 'Rechercher', sw: 'Tafuta' },
  'Profile': { rw: 'Umwirondoro', fr: 'Profil', sw: 'Profaili' },
  'Get Verified': { rw: 'Kubona Ikirango', fr: 'Obtenir la Vérification', sw: 'Pata Uthibitisho' },
  'Upload': { rw: 'Ohereza', fr: 'Publier', sw: 'Pakia' },

  // The feed
  'For You': { rw: 'Ibyakugenerwa', fr: 'Pour Vous', sw: 'Kwa Ajili Yako' },
  'Following': { rw: 'Abo Ukurikira', fr: 'Abonnements', sw: 'Unaowafuata' },
  'Latest': { rw: 'Ibiheruka', fr: 'Plus récents', sw: 'Mpya Zaidi' },
  'Most Popular': { rw: 'Bikunzwe Cyane', fr: 'Plus populaires', sw: 'Maarufu Zaidi' },
  'No posts from accounts you follow': { rw: 'Nta makuru y\'abo ukurikira arahagera', fr: 'Aucune publication de vos abonnements', sw: 'Hakuna machapisho kutoka kwa unaowafuata' },
  'No posts yet': { rw: 'Nta nkuru zirahashyirwa', fr: 'Aucune publication pour le moment', sw: 'Hakuna machapisho bado' },

  // Notifications
  'Notifications': { rw: 'Ibyimenyeshejo', fr: 'Notifications', sw: 'Arifa' },
  'Mark all as read': { rw: 'Soma byose', fr: 'Tout marquer comme lu', sw: 'Weka zote kuwa zimesomwa' },
  'No notifications yet': { rw: 'Nta byimenyeshejo bihari', fr: 'Aucune notification pour le moment', sw: 'Hakuna arifa bado' },

  // Buttons and search
  'Follow': { rw: 'Kurikira', fr: 'Suivre', sw: 'Fuata' },
  'Following (button)': { rw: 'Urakurikira', fr: 'Abonné', sw: 'Unamfuata' },
  'Log Out': { rw: 'Sohoka', fr: 'Déconnexion', sw: 'Ondoka' },
  'Language': { rw: 'Ururimi', fr: 'Langue', sw: 'Lugha' },
  'Search culture, stories, books, videos...': { rw: 'Shakisha umuco, inkuru, ibitabo, amashusho...', fr: 'Rechercher culture, histoires, livres, vidéos...', sw: 'Tafuta utamaduni, hadithi, vitabu, video...' },
  'Ask anything about Rwandan culture...': { rw: 'Baza ikintu cyose ku muco...', fr: 'Posez votre question sur la culture...', sw: 'Uliza kuhusu utamaduni...' },

  // The cultural map
  'Search cultural places, districts, sectors...': { rw: 'Shakisha ahantu ndangamuco, utarere, imirenge...', fr: 'Rechercher lieux culturels, districts, secteurs...', sw: 'Tafuta maeneo ya utamaduni, wilaya, sekta...' },
  'Sources & Citations': { rw: 'Inkomoko n\'Inyandiko', fr: 'Sources & Citations', sw: 'Vyanzo na Nukuu' },
  'No verified cultural locations are available yet.': { rw: 'Nta hantu ndangamuco hemejwe harashyirwaho.', fr: 'Aucun lieu culturel vérifié n\'est encore disponible.', sw: 'Hakuna maeneo ya utamaduni yaliyothibitishwa yanayopatikana bado.' },
  'Verified heritage locations will appear here as they are reviewed and published.': { rw: 'Ahantu ndangamuco hemejwe hazagaragara hano mu gihe haba hamaze gusuzumwa no kwemezwa.', fr: 'Les lieux du patrimoine vérifiés apparaîtront ici au fur et à mesure de leur révision et publication.', sw: 'Maeneo ya urithi yaliyothibitishwa yataonekana hapa yakikaguliwa na kuchapishwa.' },
  'No cultural locations match your search.': { rw: 'Nta hantu ndangamuco gahuye n\'ibyo washakishije.', fr: 'Aucun lieu culturel ne correspond à votre recherche.', sw: 'Hakuna maeneo ya utamaduni yanayolingana na utafutaji wako.' },
  'We couldn\'t load cultural locations right now.': { rw: 'Ntitwabashije gupakurura ahantu ndangamuco ubu.', fr: 'Impossible de charger les lieux culturels pour le moment.', sw: 'Hatukuweza kupakia maeneo ya utamaduni kwa sasa.' },
  'Province': { rw: 'Intara', fr: 'Province', sw: 'Mkoa' },
  'District': { rw: 'Akarere', fr: 'District', sw: 'Wilaya' },
  'Category': { rw: 'Icyiciro', fr: 'Catégorie', sw: 'Kipengele' },
  'All Categories': { rw: 'Ibyiciro byose', fr: 'Toutes les catégories', sw: 'Aina zote' },
  'Museum': { rw: 'Ingoro ndangamurage', fr: 'Musée', sw: 'Makumbusho' },
  'Heritage Site': { rw: 'Ahantu h\'umurage', fr: 'Site patrimonial', sw: 'Eneo la urithi' },
  'Historical Site': { rw: 'Ahantu h\'amateka', fr: 'Site historique', sw: 'Eneo la kihistoria' },
  'Cultural Institution': { rw: 'Ikigo cy\'umuco', fr: 'Institution culturelle', sw: 'Taasisi ya utamaduni' },
  'Cultural Landscape': { rw: 'Ahantu nyaburanga h\'umuco', fr: 'Paysage culturel', sw: 'Mandhari ya kitamaduni' },
  'Other': { rw: 'Ibindi', fr: 'Autre', sw: 'Nyingine' },
};
