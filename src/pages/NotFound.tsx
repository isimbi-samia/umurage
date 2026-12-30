import React from 'react';
import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { EmptyState } from '@/components/common/Page';
const NotFound = () => <div className="mx-auto max-w-lg px-4 py-10"><EmptyState icon={<Compass size={24} />} title="This page doesn't exist" text="The link may be old, or a letter may be missing." action={<Link to="/" className="btn-gold">Go to the feed</Link>} /></div>;
export default NotFound;
