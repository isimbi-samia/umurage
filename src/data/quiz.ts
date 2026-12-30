/** Questions for the culture quiz. The right answer is always written first; the page shuffles them. Have someone who knows the subject check new ones. */
export interface QuizQuestion { id: string; q: string; answers: string[]; why: string }
export const QUIZ: QuizQuestion[] = [
  { id: 'umuganura', q: 'Which celebration gives thanks for the harvest?', answers: ['Umuganura', 'Kwita Izina', 'Gusaba', 'Umuganda'], why: 'Umuganura is the harvest festival, now celebrated in August.' },
  { id: 'inyambo', q: 'What are the long-horned cattle of the royal court called?', answers: ['Inyambo', 'Friesian', 'Imigongo', 'Intore'], why: 'Inyambo were trained to walk in royal parades. You can still see them at the King\'s Palace in Nyanza.' },
  { id: 'nyanza', q: 'In which district is the King\'s Palace Museum?', answers: ['Nyanza', 'Musanze', 'Rubavu', 'Rwamagana'], why: 'Nyanza, in the Southern Province, was the seat of the royal court.' },
  { id: 'imigongo', q: 'Which art uses cow dung and natural colours to make raised patterns?', answers: ['Imigongo', 'Agaseke', 'Inanga', 'Amasunzu'], why: 'Imigongo comes from the Gisaka region in the east.' },
  { id: 'amasunzu', q: 'What is the traditional crested hairstyle called?', answers: ['Amasunzu', 'Ikondera', 'Agaseke', 'Umuduri'], why: 'Amasunzu was cut and shaped in many different ways.' },
  { id: 'abiru', q: 'Who were the Abiru?', answers: ['Keepers of the court\'s rituals', 'Traders', 'Potters', 'Archers'], why: 'The Abiru kept the ritual knowledge of the royal court.' },
  { id: 'inanga', q: 'Which string instrument goes with sung stories?', answers: ['Inanga', 'Ingoma', 'Ikondera', 'Ikinyuguri'], why: 'The inanga is a trough zither, played while telling a story.' },
  { id: 'agaseke', q: 'What is the woven basket with a pointed lid called?', answers: ['Agaseke', 'Imigongo', 'Icumu', 'Ingabo'], why: 'Agaseke is often given as a gift and has become a sign of peace.' },
  { id: 'intore', q: 'What are the dancers with long grass headdresses and spears called?', answers: ['Intore', 'Abiru', 'Inyambo', 'Ubudehe'], why: 'Intore means "the chosen ones". Their dance grew out of the training of young warriors.' },
  { id: 'ikigage', q: 'Which traditional drink is made from sorghum?', answers: ['Ikigage', 'Urwagwa', 'Ubuki', 'Amata'], why: 'Ikigage is sorghum beer. Urwagwa is made from bananas.' },
  { id: 'izina', q: 'What happens at Kwita Izina?', answers: ['Baby gorillas are named', 'The harvest is shared', 'Families agree on a wedding', 'Neighbours clean their street'], why: 'Kwita Izina follows the old custom of naming a new baby.' },
  { id: 'gusaba', q: 'At which ceremony does a family ask for a bride?', answers: ['Gusaba', 'Umuganura', 'Umuganda', 'Itorero'], why: 'Gusaba is the asking. Gukwa, the giving of the dowry, goes with it.' },
  { id: 'ikondera', q: 'Which instrument is a horn?', answers: ['Ikondera', 'Inanga', 'Umuduri', 'Ingoma'], why: 'Amakondera, the horns, were played together with the drums at court.' },
  { id: 'umuganda', q: 'What takes place on the last Saturday of each month?', answers: ['Umuganda', 'Umuganura', 'Kwibuka', 'Kwita Izina'], why: 'Umuganda is community work that neighbours do together.' },
  { id: 'huye', q: 'Which town has the Ethnographic Museum?', answers: ['Huye', 'Kigali', 'Musanze', 'Karongi'], why: 'It is in Huye, in the Southern Province.' },
];
