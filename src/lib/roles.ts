/** What people can say they are. The choice is shown on their profile; it gives no extra rights. */
export const ROLES: { value: string; label: string; text: string }[] = [
  { value: 'community_member', label: 'Community member', text: 'I take part and share' }, { value: 'student', label: 'Student', text: 'I am learning about our culture' }, { value: 'creator', label: 'Creator', text: 'I make art, music or video' },
  { value: 'elder', label: 'Elder', text: 'I keep and pass on knowledge' }, { value: 'researcher', label: 'Researcher', text: 'I study culture and history' }, { value: 'tourist_guide', label: 'Tour guide', text: 'I show places and customs' },
  { value: 'museum', label: 'Museum', text: 'We keep and show heritage' }, { value: 'cultural_institution', label: 'Cultural institution', text: 'We teach or protect culture' }, { value: 'organization', label: 'Organization', text: 'We run cultural projects' },
];
export const roleLabel = (r?: string | null) => ROLES.find(x => x.value === r)?.label || 'Member';
